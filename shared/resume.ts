export const SUMMARY_MAX_CHARS = 220;
export const BULLET_MAX_CHARS = 135;

export type PageSize = "LETTER" | "A4";

export interface GeminiModelOption {
  id: GeminiModelId;
  label: string;
  shortLabel: string;
  tier: "free" | "paid";
  badge: string;
  description: string;
}

export type GeminiModelId =
  | "gemini-4-hydrogen"
  | "gemini-3.8-flash"
  | "gemini-4-neon"
  | "gemini-3.5-flash-lite";

export const DEFAULT_GEMINI_MODEL: GeminiModelId = "gemini-4-hydrogen";

export const GEMINI_MODELS: readonly GeminiModelOption[] = [
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    shortLabel: "Hydrogen",
    tier: "free",
    badge: "Free · Thinking",
    description: "Best free-tier default for live chat edits, parsing, and trimming with reasoning.",
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    shortLabel: "3.8 Flash",
    tier: "free",
    badge: "Free · Thinking",
    description: "Strong Flash reasoning model available on the Gemini API free tier.",
  },
  {
    id: "gemini-4-neon",
    label: "Gemini 4 Neon",
    shortLabel: "Neon",
    tier: "paid",
    badge: "Paid / Pro Credits",
    description: "Frontier High-thinking model. Requires a paid API key (covered by Pro $10/mo credits).",
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    shortLabel: "Flash-Lite",
    tier: "free",
    badge: "Free · Fastest",
    description: "Ultra-fast, lightweight model ideal for quick one-line tweaks and trimming.",
  },
] as const;

export function isValidGeminiModel(value: unknown): value is GeminiModelId {
  return (
    typeof value === "string" &&
    GEMINI_MODELS.some((option) => option.id === value)
  );
}

export interface ResumeHeader {
  name: string;
  title: string;
  location: string;
  email: string;
  phone: string;
  links: string[];
}

export interface ResumeExperience {
  company: string;
  role: string;
  dates: string;
  location: string;
  companyIntro?: string;
  bullets: string[];
}

export interface ResumeSkillCategory {
  category: string;
  items: string[];
}

export interface ResumeEducation {
  school: string;
  degree: string;
  year: string;
}

export interface ResumeProjectOrCert {
  name: string;
  detail: string;
  date?: string;
}

export interface ResumeData {
  header: ResumeHeader;
  summary: string;
  experience: ResumeExperience[];
  skills: ResumeSkillCategory[];
  education: ResumeEducation[];
  projects_or_certs?: ResumeProjectOrCert[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export interface TailoredVersion {
  id: string;
  company: string;
  role: string;
  jobDescription: string;
  resume: ResumeData;
  chatHistory: ChatMessage[];
  pageSize: PageSize;
  createdAt: number;
  updatedAt: number;
}

export interface ResumeMetrics {
  summaryChars: number;
  summaryOverBudget: boolean;
  totalBullets: number;
  longestBulletChars: number;
  overBudgetBullets: number;
  hasProjectsOrCerts: boolean;
}

function asCleanString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(asCleanString).filter(Boolean);
}

export function normalizeResumeData(input: unknown): ResumeData {
  if (!input || typeof input !== "object") {
    throw new Error("Resume JSON must be an object.");
  }

  const raw = input as Record<string, unknown>;
  const rawHeader =
    raw.header && typeof raw.header === "object"
      ? (raw.header as Record<string, unknown>)
      : {};

  const header: ResumeHeader = {
    name: asCleanString(rawHeader.name),
    title: asCleanString(rawHeader.title),
    location: asCleanString(rawHeader.location),
    email: asCleanString(rawHeader.email),
    phone: asCleanString(rawHeader.phone),
    links: asStringArray(rawHeader.links),
  };

  const summary = asCleanString(raw.summary);

  const experience: ResumeExperience[] = Array.isArray(raw.experience)
    ? raw.experience
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .map((item) => {
          const companyIntro = asCleanString(item.companyIntro);
          return {
            company: asCleanString(item.company),
            role: asCleanString(item.role),
            dates: asCleanString(item.dates),
            location: asCleanString(item.location),
            ...(companyIntro ? { companyIntro } : {}),
            bullets: asStringArray(item.bullets),
          };
        })
        .filter((item) => item.company || item.role || item.bullets.length > 0)
    : [];

  const skills: ResumeSkillCategory[] = Array.isArray(raw.skills)
    ? raw.skills
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .map((item) => ({
          category: asCleanString(item.category),
          items: asStringArray(item.items),
        }))
        .filter((item) => item.category || item.items.length > 0)
    : [];

  const education: ResumeEducation[] = Array.isArray(raw.education)
    ? raw.education
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .map((item) => ({
          school: asCleanString(item.school),
          degree: asCleanString(item.degree),
          year: asCleanString(item.year),
        }))
        .filter((item) => item.school || item.degree)
    : [];

  let projects_or_certs: ResumeProjectOrCert[] | undefined;
  if (Array.isArray(raw.projects_or_certs)) {
    const normalized = raw.projects_or_certs
      .map((item): ResumeProjectOrCert | null => {
        if (typeof item === "string") {
          const text = item.trim();
          return text ? { name: text, detail: "" } : null;
        }
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          const name = asCleanString(obj.name || obj.title);
          const detail = asCleanString(obj.detail || obj.description);
          const date = asCleanString(obj.date || obj.year);
          if (!name && !detail) return null;
          return date ? { name, detail, date } : { name, detail };
        }
        return null;
      })
      .filter((item): item is ResumeProjectOrCert => item !== null);

    if (normalized.length > 0) {
      projects_or_certs = normalized;
    }
  }

  if (!header.name && experience.length === 0 && !summary) {
    throw new Error("Resume JSON must include at least a header name, summary, or experience.");
  }

  return projects_or_certs
    ? { header, summary, experience, skills, education, projects_or_certs }
    : { header, summary, experience, skills, education };
}

export function computeResumeMetrics(data: ResumeData): ResumeMetrics {
  const bullets = data.experience.flatMap((exp) => exp.bullets);
  let longestBulletChars = 0;
  let overBudgetBullets = 0;

  for (const bullet of bullets) {
    if (bullet.length > longestBulletChars) longestBulletChars = bullet.length;
    if (bullet.length > BULLET_MAX_CHARS) overBudgetBullets += 1;
  }

  return {
    summaryChars: data.summary.length,
    summaryOverBudget: data.summary.length > SUMMARY_MAX_CHARS,
    totalBullets: bullets.length,
    longestBulletChars,
    overBudgetBullets,
    hasProjectsOrCerts: Boolean(data.projects_or_certs && data.projects_or_certs.length > 0),
  };
}

function sanitizeFilenameSegment(value: string, fallback: string): string {
  const cleaned = value
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || fallback;
}

export function buildPdfFilename(name: string, company: string, role: string): string {
  const safeName = sanitizeFilenameSegment(name, "Resume");
  const safeCompany = sanitizeFilenameSegment(company, "Target");
  const safeRole = sanitizeFilenameSegment(role, "Role");
  return `${safeName}_${safeCompany}_${safeRole}.pdf`;
}

export const EMPTY_RESUME_TEMPLATE: ResumeData = {
  header: {
    name: "",
    title: "",
    location: "",
    email: "",
    phone: "",
    links: [],
  },
  summary: "",
  experience: [
    {
      company: "",
      role: "",
      dates: "",
      location: "",
      bullets: [""],
    },
  ],
  skills: [
    {
      category: "",
      items: [""],
    },
  ],
  education: [
    {
      school: "",
      degree: "",
      year: "",
    },
  ],
  projects_or_certs: [],
};
