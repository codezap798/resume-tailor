import {
  BULLET_MAX_CHARS,
  DEFAULT_GEMINI_MODEL,
  SUMMARY_MAX_CHARS,
  isValidGeminiModel,
  normalizeResumeData,
  type ChatMessage,
  type PageSize,
} from "../shared/resume.ts";

const MAX_REQUEST_BYTES = 120_000;

interface GeminiApiError {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
    finishReason?: string;
  }>;
  error?: GeminiApiError["error"];
}

const RESUME_JSON_SCHEMA = {
  type: "OBJECT",
  required: ["header", "summary", "experience", "skills", "education"],
  properties: {
    header: {
      type: "OBJECT",
      required: ["name", "title", "location", "email", "phone", "links"],
      properties: {
        name: { type: "STRING" },
        title: { type: "STRING" },
        location: { type: "STRING" },
        email: { type: "STRING" },
        phone: { type: "STRING" },
        links: { type: "ARRAY", items: { type: "STRING" } },
      },
    },
    summary: { type: "STRING" },
    experience: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["company", "role", "dates", "location", "bullets"],
        properties: {
          company: { type: "STRING" },
          role: { type: "STRING" },
          dates: { type: "STRING" },
          location: { type: "STRING" },
          companyIntro: { type: "STRING" },
          bullets: { type: "ARRAY", items: { type: "STRING" } },
        },
      },
    },
    skills: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["category", "items"],
        properties: {
          category: { type: "STRING" },
          items: { type: "ARRAY", items: { type: "STRING" } },
        },
      },
    },
    education: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["school", "degree", "year"],
        properties: {
          school: { type: "STRING" },
          degree: { type: "STRING" },
          year: { type: "STRING" },
        },
      },
    },
    projects_or_certs: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["name", "detail"],
        properties: {
          name: { type: "STRING" },
          detail: { type: "STRING" },
          date: { type: "STRING" },
        },
      },
    },
  },
} as const;

const TAILOR_RESPONSE_SCHEMA = {
  type: "OBJECT",
  required: ["resume", "company", "role", "rationale"],
  properties: {
    resume: RESUME_JSON_SCHEMA,
    company: { type: "STRING" },
    role: { type: "STRING" },
    rationale: { type: "STRING" },
  },
} as const;

const EDIT_RESPONSE_SCHEMA = {
  type: "OBJECT",
  required: ["resume", "reply"],
  properties: {
    resume: RESUME_JSON_SCHEMA,
    reply: { type: "STRING" },
  },
} as const;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function readJsonBody<T>(request: Request): Promise<T> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 120KB limit.");
  }

  const rawText = await request.text();
  if (rawText.length > MAX_REQUEST_BYTES) {
    throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 120KB limit.");
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new HttpError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
}

class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function resolveApiKey(request: Request, env: Env): string {
  const serverKey = env.GEMINI_API_KEY?.trim();
  if (serverKey) return serverKey;

  const headerKey = request.headers.get("x-gemini-api-key")?.trim();
  if (headerKey) return headerKey;

  throw new HttpError(
    503,
    "MISSING_API_KEY",
    "GEMINI_API_KEY is not configured on this Cloudflare Worker yet. Set it with `wrangler secret put GEMINI_API_KEY` or enter a temporary session key in API Settings."
  );
}

function resolveModel(requestedModel: unknown, env: Env): string {
  if (isValidGeminiModel(requestedModel)) return requestedModel;
  const envModel = env.GEMINI_MODEL?.trim();
  if (envModel && isValidGeminiModel(envModel)) return envModel;
  return DEFAULT_GEMINI_MODEL;
}

async function callGeminiJson<T>(options: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  responseSchema: unknown;
  temperature?: number;
}): Promise<T> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    options.model
  )}:generateContent?key=${encodeURIComponent(options.apiKey)}`;

  const isGemini3Or4 =
    options.model.startsWith("gemini-3") || options.model.startsWith("gemini-4");

  const generationConfig: Record<string, unknown> = {
    responseMimeType: "application/json",
    responseSchema: options.responseSchema,
  };
  if (!isGemini3Or4 && typeof options.temperature === "number") {
    generationConfig.temperature = options.temperature;
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: options.systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: options.userPrompt }],
        },
      ],
      generationConfig,
    }),
  });

  const body = (await response.json().catch(() => ({}))) as GeminiGenerateResponse;

  if (!response.ok) {
    const message =
      body.error?.message || `Gemini API returned HTTP ${response.status}.`;
    const code =
      response.status === 429
        ? "RATE_LIMITED"
        : response.status === 401 || response.status === 403
          ? "INVALID_API_KEY"
          : "GEMINI_API_ERROR";
    throw new HttpError(response.status === 429 ? 429 : 502, code, message);
  }

  const parts = body.candidates?.[0]?.content?.parts ?? [];
  const answerPart =
    parts.find((part) => typeof part.text === "string" && part.text.trim() && !part.thought) ??
    parts.find((part) => typeof part.text === "string" && part.text.trim());
  const text = answerPart?.text;

  if (!text) {
    throw new HttpError(
      502,
      "EMPTY_GEMINI_RESPONSE",
      "Gemini returned an empty response. Please try again."
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    const cleaned = text
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      throw new HttpError(
        502,
        "MALFORMED_GEMINI_JSON",
        "Gemini returned malformed JSON. Please retry."
      );
    }
  }
}

const BUDGET_RULES = `
HARD 1-PAGE CHARACTER BUDGETS (MANDATORY):
- summary: strictly <= ${SUMMARY_MAX_CHARS} characters (2 concise sentences max).
- Every bullet in experience[].bullets: strictly <= ${BULLET_MAX_CHARS} characters (1–2 crisp lines, strong action verb + concrete outcome/metric).
- experience[].companyIntro: OPTIONAL 1-line italic company context (e.g., product type/scale). Keep it separate from bullets[], or omit it if tight on 1-page space.
- Keep total experience bullets tightly curated (typically 8–12 total bullets across roles) so the entire resume fits comfortably on a SINGLE page.
- skills: 3–4 compact categories with concise, JD-aligned skill names.
- projects_or_certs: OPTIONAL. Include at most 1–2 concise items ONLY if space allows and they add high relevance; otherwise return an empty array [].
- NEVER fabricate employers, degrees, dates, or fake metrics that contradict the base resume. Only reframe, sharpen, prioritize, and align truthful details from the base resume.
- Return valid JSON matching the exact schema with no markdown fences or extra commentary outside JSON fields.
`.trim();

async function handleParse(request: Request, env: Env, apiKey: string): Promise<Response> {
  const { rawText, model: requestedModel } = await readJsonBody<{
    rawText?: string;
    model?: string;
  }>(request);
  const cleaned = typeof rawText === "string" ? rawText.trim() : "";

  if (cleaned.length < 30) {
    throw new HttpError(
      400,
      "INPUT_TOO_SHORT",
      "Please paste at least 30 characters of your resume text."
    );
  }

  const model = resolveModel(requestedModel, env);
  const parsed = await callGeminiJson<unknown>({
    apiKey,
    model,
    temperature: 0.1,
    responseSchema: RESUME_JSON_SCHEMA,
    systemInstruction: `You are a lossless ATS resume parser. Your ONLY job is to convert the user's raw resume text into the exact JSON schema without losing, summarizing, shortening, or dropping ANY information.
This is the user's MASTER BASE RESUME — it will be used as the complete source of truth for tailoring future 1-page resumes, so it is expected to be longer than 1 page.

LOSSLESS EXTRACTION RULES (MANDATORY):
- DO NOT shorten, paraphrase, summarize, or drop the summary, bullets, skills, tools, GPA, locations, or projects/certifications.
- If a role has a 1-line italic company description/tagline (e.g. "B2B pharma platform with 125K+ MAU."), put it in experience[].companyIntro — NOT in bullets[].
- Keep EVERY single bullet point from every role verbatim (only strip leading "•", "-", or "*" bullet symbols and normalize line breaks).
- Keep EVERY skill category and EVERY individual skill/tool listed in the resume (do not merge or drop categories).
- Keep full company names, role titles (including parentheticals like "prev. UX Designer"), dates, locations, links, and education details (e.g. GPA, location inside year/degree).
- Put any projects, certifications, awards, or publications into projects_or_certs (otherwise return []).
- NEVER fabricate employers, degrees, dates, metrics, or details not present in the raw text.
- Return valid JSON matching the exact schema with no markdown fences or extra commentary outside JSON fields.`,
    userPrompt: `Convert the following raw resume into complete, lossless structured JSON:\n\n${cleaned}`,
  });

  const resume = normalizeResumeData(parsed);
  return jsonResponse({ resume, model });
}

async function handleTailor(request: Request, env: Env, apiKey: string): Promise<Response> {
  const body = await readJsonBody<{
    baseResume?: unknown;
    jobDescription?: string;
    pageSize?: PageSize;
    model?: string;
  }>(request);

  const baseResume = normalizeResumeData(body.baseResume);
  const jobDescription = typeof body.jobDescription === "string" ? body.jobDescription.trim() : "";
  const pageSize: PageSize = body.pageSize === "A4" ? "A4" : "LETTER";

  if (jobDescription.length < 30) {
    throw new HttpError(
      400,
      "JD_TOO_SHORT",
      "Please paste a job description (at least 30 characters)."
    );
  }

  const model = resolveModel(body.model, env);
  const result = await callGeminiJson<{
    resume: unknown;
    company?: string;
    role?: string;
    rationale?: string;
  }>({
    apiKey,
    model,
    temperature: 0.25,
    responseSchema: TAILOR_RESPONSE_SCHEMA,
    systemInstruction: `You are a precision executive resume editor specializing in strict 1-page ATS-safe resumes (${pageSize}).
Given a candidate's Base Resume JSON and a target Job Description:
1. Extract the target "company" and "role" cleanly (short strings suitable for a PDF filename like "Stripe" and "Staff Frontend Engineer").
2. Tailor header.title, summary, experience bullets, and skills ordering to mirror the JD's highest-priority keywords and competencies while remaining 100% truthful to the base resume.
3. Provide a concise 1–2 sentence "rationale" summarizing the key tailoring changes made.
${BUDGET_RULES}`,
    userPrompt: `BASE RESUME JSON:\n${JSON.stringify(baseResume)}\n\nTARGET JOB DESCRIPTION:\n${jobDescription}`,
  });

  const resume = normalizeResumeData(result.resume);
  return jsonResponse({
    resume,
    model,
    meta: {
      company: (result.company || "").trim() || "Target",
      role: (result.role || "").trim() || resume.header.title || "Role",
      rationale:
        (result.rationale || "").trim() ||
        "Tailored summary, experience bullets, and skills to align with the job description within 1-page budgets.",
    },
  });
}

async function handleEdit(request: Request, env: Env, apiKey: string): Promise<Response> {
  const body = await readJsonBody<{
    currentResume?: unknown;
    baseResume?: unknown;
    jobDescription?: string;
    instruction?: string;
    history?: ChatMessage[];
    model?: string;
  }>(request);

  const currentResume = normalizeResumeData(body.currentResume);
  const baseResume = body.baseResume ? normalizeResumeData(body.baseResume) : undefined;
  const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "";

  if (!instruction) {
    throw new HttpError(400, "EMPTY_INSTRUCTION", "Please enter an edit instruction.");
  }

  const recentHistory = Array.isArray(body.history)
    ? body.history
        .slice(-6)
        .map((msg) => `${msg.role === "user" ? "User" : "Editor"}: ${msg.content}`)
        .join("\n")
    : "";

  const model = resolveModel(body.model, env);
  const result = await callGeminiJson<{ resume: unknown; reply?: string }>({
    apiKey,
    model,
    temperature: 0.2,
    responseSchema: EDIT_RESPONSE_SCHEMA,
    systemInstruction: `You are a precision 1-page resume editor operating inside a live split-screen editor.
Apply ONLY the user's requested edit(s) to CURRENT RESUME JSON while preserving all unaffected fields intact.
Refer to BASE RESUME JSON (if provided) so you can pull truthful background details when asked to swap or emphasize other skills/experiences.
Return the complete updated "resume" JSON and a brief, concrete 1–2 sentence "reply" confirming exactly what changed.
${BUDGET_RULES}`,
    userPrompt: [
      `CURRENT RESUME JSON:\n${JSON.stringify(currentResume)}`,
      baseResume ? `BASE RESUME JSON (for truthful reference):\n${JSON.stringify(baseResume)}` : "",
      body.jobDescription ? `TARGET JOB DESCRIPTION:\n${body.jobDescription.slice(0, 4000)}` : "",
      recentHistory ? `RECENT CHAT CONTEXT:\n${recentHistory}` : "",
      `USER EDIT REQUEST:\n${instruction}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  });

  const resume = normalizeResumeData(result.resume);
  return jsonResponse({
    resume,
    model,
    reply: (result.reply || "").trim() || "Applied your requested edits to the resume.",
  });
}

async function handleTrim(request: Request, env: Env, apiKey: string): Promise<Response> {
  const body = await readJsonBody<{
    currentResume?: unknown;
    pageCount?: number;
    pageSize?: PageSize;
    model?: string;
  }>(request);

  const currentResume = normalizeResumeData(body.currentResume);
  const pageCount = Math.max(2, Number(body.pageCount) || 2);
  const pageSize: PageSize = body.pageSize === "A4" ? "A4" : "LETTER";

  const model = resolveModel(body.model, env);
  const result = await callGeminiJson<{ resume: unknown; reply?: string }>({
    apiKey,
    model,
    temperature: 0.15,
    responseSchema: EDIT_RESPONSE_SCHEMA,
    systemInstruction: `You are a ruthless 1-page resume condenser.
The rendered ${pageSize} PDF currently overflows onto ${pageCount} pages even at the minimum readable font size (9.2pt).
Your job is to tighten the resume so it GUARANTEES fitting on 1 page while keeping maximum impact:
1. Cut summary to <= 175 characters.
2. Drop optional projects_or_certs (set to []) if present.
3. Trim any bullet > 110 characters down to 1–2 tight lines, and remove the 1–2 least impactful bullets from older roles.
4. Keep skills to 3 concise single-line categories.
5. Preserve all key metrics, employer names, roles, and dates truthfully.
Return the updated "resume" JSON and a short "reply" explaining what was trimmed.
${BUDGET_RULES}`,
    userPrompt: `CURRENT OVERFLOWING RESUME JSON (${pageCount} pages on ${pageSize}):\n${JSON.stringify(
      currentResume
    )}`,
  });

  const resume = normalizeResumeData(result.resume);
  return jsonResponse({
    resume,
    model,
    reply:
      (result.reply || "").trim() ||
      "Trimmed verbose bullets and optional sections to bring the resume back to 1 page.",
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const startMs = Date.now();

    if (!url.pathname.startsWith("/api/")) {
      return new Response("Not Found", { status: 404 });
    }

    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return jsonResponse({
          ok: true,
          geminiConfigured: Boolean(env.GEMINI_API_KEY?.trim()),
          model: resolveModel(undefined, env),
        });
      }

      if (request.method !== "POST") {
        throw new HttpError(405, "METHOD_NOT_ALLOWED", "Only POST is supported on this endpoint.");
      }

      const apiKey = resolveApiKey(request, env);
      let response: Response;

      switch (url.pathname) {
        case "/api/parse":
          response = await handleParse(request, env, apiKey);
          break;
        case "/api/tailor":
          response = await handleTailor(request, env, apiKey);
          break;
        case "/api/edit":
          response = await handleEdit(request, env, apiKey);
          break;
        case "/api/trim":
          response = await handleTrim(request, env, apiKey);
          break;
        default:
          throw new HttpError(404, "NOT_FOUND", `Unknown API route: ${url.pathname}`);
      }

      console.log(
        JSON.stringify({
          event: "api_request",
          method: request.method,
          path: url.pathname,
          status: response.status,
          durationMs: Date.now() - startMs,
        })
      );

      return response;
    } catch (error) {
      if (error instanceof HttpError) {
        console.error(
          JSON.stringify({
            event: "api_error",
            path: url.pathname,
            status: error.status,
            code: error.code,
            message: error.message,
            durationMs: Date.now() - startMs,
          })
        );
        return jsonResponse({ error: error.message, code: error.code }, error.status);
      }

      const message = error instanceof Error ? error.message : "Unexpected server error.";
      console.error(
        JSON.stringify({
          event: "api_unhandled_error",
          path: url.pathname,
          message,
          durationMs: Date.now() - startMs,
        })
      );
      return jsonResponse({ error: message, code: "INTERNAL_ERROR" }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
