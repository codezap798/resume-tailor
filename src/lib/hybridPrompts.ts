import {
  BULLET_MAX_CHARS,
  SUMMARY_MAX_CHARS,
  normalizeResumeData,
  type PageSize,
  type ResumeData,
} from "../../shared/resume.ts";

const RESUME_SCHEMA_EXAMPLE = `{
  "header": {
    "name": "Full Name",
    "title": "Target Role Title",
    "location": "City, Country",
    "email": "email@example.com",
    "phone": "+1 555-0100",
    "links": ["linkedin.com/in/handle", "github.com/handle"]
  },
  "summary": "2 concise sentences max (<= ${SUMMARY_MAX_CHARS} chars).",
  "experience": [
    {
      "company": "Company Name",
      "role": "Role Title",
      "dates": "2022 – Present",
      "location": "City, Country",
      "companyIntro": "Optional 1-line company description (omit if none).",
      "bullets": [
        "Action verb + concrete impact/metric (<= ${BULLET_MAX_CHARS} chars)."
      ]
    }
  ],
  "skills": [
    { "category": "Category Name", "items": ["Skill 1", "Skill 2"] }
  ],
  "education": [
    { "school": "University", "degree": "Degree", "year": "2020" }
  ],
  "projects_or_certs": []
}`;

const STRICT_BUDGET_BLOCK = `HARD 1-PAGE RULES (MANDATORY):
- summary: strictly <= ${SUMMARY_MAX_CHARS} characters (2 crisp sentences max).
- Every experience[].bullets item: strictly <= ${BULLET_MAX_CHARS} characters (1–2 lines, strong action verb + metric/outcome). No leading "•" or "-".
- experience[].companyIntro: OPTIONAL 1-line italic company context (e.g., product type/scale). Keep it separate from bullets[], or omit it if tight on 1-page space.
- Curate 8–12 high-impact bullets total across roles so the resume fits cleanly on 1 page.
- skills: 3–4 compact categories with concise, JD-aligned skill names.
- projects_or_certs: OPTIONAL. Include at most 1–2 concise items ONLY if highly relevant; otherwise return [].
- 100% TRUTHFUL: Never fabricate employers, titles, degrees, dates, or metrics not grounded in the base resume.`;

const BASE_RESUME_SCHEMA_EXAMPLE = `{
  "header": {
    "name": "Full Name",
    "title": "Current Role Title",
    "location": "City, Country",
    "email": "email@example.com",
    "phone": "+1 555-0100",
    "links": ["linkedin.com/in/handle", "github.com/handle"]
  },
  "summary": "Full summary verbatim from the resume (do NOT shorten or drop sentences).",
  "experience": [
    {
      "company": "Full Company Name",
      "role": "Full Role Title",
      "dates": "2022 – Present",
      "location": "City, Country",
      "companyIntro": "Optional 1-line company description/tagline if present (do NOT put this in bullets).",
      "bullets": [
        "Every single bullet verbatim from the resume (only strip leading bullet symbol)."
      ]
    }
  ],
  "skills": [
    { "category": "Exact Category Name", "items": ["Every", "Skill", "And", "Tool"] }
  ],
  "education": [
    { "school": "University", "degree": "Full Degree", "year": "2018 - 2022 · City | GPA: 8.6" }
  ],
  "projects_or_certs": []
}`;

const LOSSLESS_BASE_PARSE_RULES = `LOSSLESS EXTRACTION RULES (MANDATORY):
- This is the candidate's MASTER BASE RESUME — the complete source of truth used to pick content for future tailored 1-page resumes.
- DO NOT trim, shorten, summarize, paraphrase, or drop ANY content.
- If a role has a 1-line italic company description/tagline (e.g. "B2B pharma platform with 125K+ MAU."), put it in experience[].companyIntro — NOT in bullets[].
- Keep EVERY bullet point from EVERY role verbatim (only remove leading "•", "-", or "*" symbols and fix awkward PDF line breaks).
- Keep EVERY skill category and EVERY individual skill/tool (do not merge or drop categories).
- Preserve full company names, role titles (including parentheticals like "prev. UX Designer"), dates, locations, links, and education details (including GPA/city).
- Put any projects, certifications, awards, or publications into projects_or_certs (otherwise return []).
- NEVER fabricate details not present in the raw resume.`;

export function buildHybridBaseParsePrompt(rawResumeText: string): string {
  return `You are a lossless ATS resume parser. Your ONLY job is to convert the raw resume below into STRICT valid JSON for Folio without losing or shortening any information.

${LOSSLESS_BASE_PARSE_RULES}

OUTPUT FORMAT:
Return ONLY a single valid JSON object inside a \`\`\`json code block (no extra prose) matching this exact schema:
${BASE_RESUME_SCHEMA_EXAMPLE}

RAW RESUME TEXT:
${rawResumeText.trim()}`;
}

export function buildHybridTailorPrompt(
  baseResume: ResumeData,
  jobDescription: string,
  pageSize: PageSize
): string {
  return `You are a precision executive resume editor specializing in strict 1-page ATS-safe resumes (${pageSize}).

Tailor the candidate's BASE RESUME JSON to the TARGET JOB DESCRIPTION below:
1. Extract short, clean "company" and "role" strings for the PDF filename (e.g. "Stripe", "Senior Product Manager").
2. Tailor header.title, summary, experience bullets, and skills ordering to mirror the JD's highest-priority keywords and competencies while staying 100% truthful to the base resume.
3. Write a 1–2 sentence "rationale" summarizing the key tailoring decisions.

${STRICT_BUDGET_BLOCK}

OUTPUT FORMAT:
Return ONLY a single valid JSON object inside a \`\`\`json code block (no extra commentary) with this exact shape:
{
  "company": "Target Company",
  "role": "Target Role",
  "rationale": "1-2 sentence summary of tailoring changes.",
  "resume": ${RESUME_SCHEMA_EXAMPLE}
}

BASE RESUME JSON:
${JSON.stringify(baseResume, null, 2)}

TARGET JOB DESCRIPTION:
${jobDescription.trim()}`;
}

export function extractJsonFromAiReply(rawReply: string): unknown {
  const trimmed = rawReply.trim();
  if (!trimmed) {
    throw new Error("Paste Gemini's JSON response first.");
  }

  // 1. Direct JSON parse
  try {
    return JSON.parse(trimmed);
  } catch {
    // Continue to fence/object extraction
  }

  // 2. Extract fenced ```json ... ``` or ``` ... ``` block
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // Continue to balanced brace extraction
    }
  }

  // 3. Extract outermost JSON object between first '{' and last '}'
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const candidate = trimmed.slice(firstBrace, lastBrace + 1);
    try {
      return JSON.parse(candidate);
    } catch {
      // Fall through to helpful error
    }
  }

  throw new Error(
    "Could not find valid JSON in that text. Copy Gemini's full JSON block and try pasting again."
  );
}

export function parseHybridTailorReply(rawReply: string): {
  resume: ResumeData;
  company?: string;
  role?: string;
  rationale?: string;
} {
  const parsed = extractJsonFromAiReply(rawReply);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Expected a JSON object from Gemini.");
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.resume && typeof obj.resume === "object") {
    const resume = normalizeResumeData(obj.resume);
    return {
      resume,
      company: typeof obj.company === "string" ? obj.company.trim() : undefined,
      role: typeof obj.role === "string" ? obj.role.trim() : undefined,
      rationale: typeof obj.rationale === "string" ? obj.rationale.trim() : undefined,
    };
  }

  // Also support pasting a direct ResumeData object without the wrapper
  const resume = normalizeResumeData(obj);
  return {
    resume,
    role: resume.header.title || undefined,
    rationale: "Imported tailored resume JSON from Gemini app.",
  };
}

export function parseHybridBaseReply(rawReply: string): ResumeData {
  const parsed = extractJsonFromAiReply(rawReply);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Expected a JSON object from Gemini.");
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.resume && typeof obj.resume === "object") {
    return normalizeResumeData(obj.resume);
  }
  return normalizeResumeData(obj);
}
