export const SUMMARY_MAX_CHARS = 220;
export const BULLET_MAX_CHARS = 135;

export type PageSize = "LETTER" | "A4";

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
        .map((item) => ({
          company: asCleanString(item.company),
          role: asCleanString(item.role),
          dates: asCleanString(item.dates),
          location: asCleanString(item.location),
          bullets: asStringArray(item.bullets),
        }))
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

export const SAMPLE_BASE_RESUME: ResumeData = {
  header: {
    name: "Priya Nair",
    title: "Senior Full-Stack & Platform Engineer",
    location: "San Francisco, CA",
    email: "priya.nair@example.com",
    phone: "+1 (415) 555-0194",
    links: ["linkedin.com/in/priyanair", "github.com/priyanair"],
  },
  summary:
    "Full-stack engineer with 7+ years building low-latency web apps, developer tools, and edge APIs in TypeScript, React, and Go. Track record of shipping zero-downtime migrations and cutting cloud spend by 40%.",
  experience: [
    {
      company: "Northstar Cloud",
      role: "Senior Software Engineer, Developer Experience",
      dates: "2023 – Present",
      location: "San Francisco, CA",
      bullets: [
        "Architected edge API gateway on Cloudflare Workers serving 18M daily requests at p99 latency under 24ms.",
        "Led React + TypeScript workspace redesign that cut dashboard Time-to-Interactive by 48% across 65K active teams.",
        "Automated multi-region CI/CD preview deployments, shrinking PR merge-to-production cycle time from 42m to 6m.",
        "Partnered with security to achieve SOC 2 Type II readiness, enforcing strict CSP headers and secret rotation.",
      ],
    },
    {
      company: "Kestrel Commerce",
      role: "Software Engineer II, Core Platform",
      dates: "2020 – 2023",
      location: "Seattle, WA",
      bullets: [
        "Built real-time checkout telemetry pipeline processing $420M annual GMV with 99.98% uptime during peak events.",
        "Migrated 14 legacy REST endpoints to typed edge services, trimming compute infrastructure costs by $190K/year.",
        "Mentored 4 junior engineers through design reviews and established automated visual regression testing in CI.",
      ],
    },
    {
      company: "Banyan Labs",
      role: "Software Engineer",
      dates: "2018 – 2020",
      location: "Austin, TX",
      bullets: [
        "Developed collaborative document editor with offline-first localStorage sync supporting 12K weekly users.",
        "Reduced PDF export failure rates from 7.2% to 0.3% by replacing headless Chrome jobs with deterministic rendering.",
      ],
    },
  ],
  skills: [
    {
      category: "Languages",
      items: ["TypeScript", "JavaScript", "Go", "Python", "SQL", "HTML/CSS"],
    },
    {
      category: "Frontend",
      items: ["React", "Vite", "Tailwind CSS", "Next.js", "Web Performance", "Accessibility"],
    },
    {
      category: "Cloud & Infra",
      items: ["Cloudflare Workers", "PostgreSQL", "Redis", "Docker", "GitHub Actions", "OpenTelemetry"],
    },
  ],
  education: [
    {
      school: "University of Texas at Austin",
      degree: "B.S. in Computer Science",
      year: "2018",
    },
  ],
  projects_or_certs: [
    {
      name: "AWS Certified Solutions Architect – Associate",
      detail: "Cloud architecture, IAM governance, and cost optimization",
      date: "2024",
    },
  ],
};

export const SAMPLE_JOB_DESCRIPTION = `Staff Frontend Platform Engineer — Stripe (San Francisco, CA / Hybrid)

About the role:
We are looking for a Staff Frontend Platform Engineer to own the architecture, performance, and developer experience of Stripe's merchant dashboard and embedded financial tooling.

What you'll do:
- Lead technical direction for high-throughput React and TypeScript applications used by millions of businesses globally.
- Partner with infrastructure teams to move latency-sensitive UI APIs to edge compute and improve Core Web Vitals (LCP, INP).
- Establish security, observability, and automated testing standards across frontend teams.
- Mentor engineers and drive pragmatic, measurable improvements in build speed and deployment reliability.

Requirements:
- 6+ years of production experience with TypeScript, React, and modern web bundlers (Vite / Webpack).
- Proven experience improving frontend performance metrics and reducing operational/cloud costs.
- Experience with edge runtimes, CI/CD pipelines, telemetry/observability, and security compliance (SOC 2 / ISO 27001).`;
