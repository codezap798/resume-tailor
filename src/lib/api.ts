import type { ChatMessage, GeminiModelId, PageSize, ResumeData } from "../../shared/resume.ts";

export interface HealthResponse {
  ok: boolean;
  geminiConfigured: boolean;
  model: string;
}

export interface ApiErrorPayload {
  error?: string;
  code?: string;
}

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiPost<T>(
  path: string,
  payload: unknown,
  sessionApiKey?: string
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (sessionApiKey?.trim()) {
    headers["X-Gemini-Api-Key"] = sessionApiKey.trim();
  }

  const response = await fetch(path, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as T & ApiErrorPayload;

  if (!response.ok) {
    throw new ApiClientError(
      response.status,
      data.code || "REQUEST_FAILED",
      data.error || `Request failed with status ${response.status}.`
    );
  }

  return data;
}

export async function fetchApiHealth(): Promise<HealthResponse> {
  const response = await fetch("/api/health");
  if (!response.ok) {
    throw new Error(`Health check failed (${response.status})`);
  }
  return (await response.json()) as HealthResponse;
}

export async function parseResumeText(
  rawText: string,
  sessionApiKey?: string,
  model?: GeminiModelId
): Promise<{ resume: ResumeData; model?: string }> {
  return apiPost<{ resume: ResumeData; model?: string }>(
    "/api/parse",
    { rawText, model },
    sessionApiKey
  );
}

export async function tailorResume(
  params: {
    baseResume: ResumeData;
    jobDescription: string;
    pageSize: PageSize;
    model?: GeminiModelId;
  },
  sessionApiKey?: string
): Promise<{
  resume: ResumeData;
  meta: { company: string; role: string; rationale: string };
  model?: string;
}> {
  return apiPost("/api/tailor", params, sessionApiKey);
}

export async function editResumeViaChat(
  params: {
    currentResume: ResumeData;
    baseResume?: ResumeData;
    jobDescription?: string;
    instruction: string;
    history?: ChatMessage[];
    model?: GeminiModelId;
  },
  sessionApiKey?: string
): Promise<{ resume: ResumeData; reply: string; model?: string }> {
  return apiPost("/api/edit", params, sessionApiKey);
}

export async function trimResumeToOnePage(
  params: {
    currentResume: ResumeData;
    pageCount: number;
    pageSize: PageSize;
    model?: GeminiModelId;
  },
  sessionApiKey?: string
): Promise<{ resume: ResumeData; reply: string; model?: string }> {
  return apiPost("/api/trim", params, sessionApiKey);
}
