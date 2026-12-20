import {
  DEFAULT_GEMINI_MODEL,
  isValidGeminiModel,
  normalizeResumeData,
  type GeminiModelId,
  type ResumeData,
  type TailoredVersion,
} from "../../shared/resume.ts";

const BASE_RESUME_KEY = "folio_base_resume_v1";
const VERSIONS_KEY = "folio_tailored_versions_v1";
const ACTIVE_VERSION_KEY = "folio_active_version_id_v1";
const SELECTED_MODEL_KEY = "folio_selected_model_v1";

export function loadBaseResume(): ResumeData | null {
  try {
    const raw = window.localStorage.getItem(BASE_RESUME_KEY);
    if (!raw) return null;
    return normalizeResumeData(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveBaseResume(data: ResumeData): void {
  window.localStorage.setItem(BASE_RESUME_KEY, JSON.stringify(data));
}

export function loadTailoredVersions(): TailoredVersion[] {
  try {
    const raw = window.localStorage.getItem(VERSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const hasSavedBase = loadBaseResume() !== null;
    const versions: TailoredVersion[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      try {
        const resume = normalizeResumeData(item.resume);
        const chatHistory = Array.isArray(item.chatHistory) ? item.chatHistory : [];
        const jobDescription =
          typeof item.jobDescription === "string" ? item.jobDescription : "";
        // Automatically clear untouched legacy sample draft if user hasn't added their own base resume
        if (
          !hasSavedBase &&
          resume.header.email === "priya.nair@example.com" &&
          chatHistory.length === 0 &&
          !jobDescription.trim()
        ) {
          continue;
        }
        versions.push({
          id: typeof item.id === "string" ? item.id : crypto.randomUUID(),
          company: typeof item.company === "string" ? item.company : "Target",
          role: typeof item.role === "string" ? item.role : "Role",
          jobDescription,
          resume,
          chatHistory,
          pageSize: item.pageSize === "A4" ? "A4" : "LETTER",
          createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now(),
          updatedAt: typeof item.updatedAt === "number" ? item.updatedAt : Date.now(),
        });
      } catch {
        // Skip corrupted entries safely.
      }
    }
    return versions;
  } catch {
    return [];
  }
}

export function saveTailoredVersions(versions: TailoredVersion[]): void {
  window.localStorage.setItem(VERSIONS_KEY, JSON.stringify(versions));
}

export function loadActiveVersionId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_VERSION_KEY);
  } catch {
    return null;
  }
}

export function saveActiveVersionId(id: string | null): void {
  if (id) {
    window.localStorage.setItem(ACTIVE_VERSION_KEY, id);
  } else {
    window.localStorage.removeItem(ACTIVE_VERSION_KEY);
  }
}

export function loadSelectedModel(): GeminiModelId {
  try {
    const saved = window.localStorage.getItem(SELECTED_MODEL_KEY);
    if (isValidGeminiModel(saved)) return saved;
    return DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

export function saveSelectedModel(model: GeminiModelId): void {
  window.localStorage.setItem(SELECTED_MODEL_KEY, model);
}
