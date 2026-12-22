import {
  normalizeResumeData,
  type PageSize,
  type ResumeData,
} from "../../shared/resume.ts";
import {
  BASE_RESUME_SCHEMA_EXAMPLE,
  LOSSLESS_BASE_PARSE_RULES,
  RESUME_SCHEMA_EXAMPLE,
  buildTailorSystemInstruction,
} from "../../shared/prompts.ts";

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
  return `${buildTailorSystemInstruction(pageSize)}

OUTPUT FORMAT:
Return ONLY a single valid JSON object inside a \`\`\`json code block (no extra commentary) with this exact shape:
{
  "company": "Target Company",
  "role": "Target Role",
  "rationale": "2-3 sentences: positioning angle, top reframings/pruning, and 'Gaps: ...' flagging key JD requirements absent from the base resume.",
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
