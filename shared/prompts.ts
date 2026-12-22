import { BULLET_MAX_CHARS, SUMMARY_MAX_CHARS, type PageSize } from "./resume.ts";

export const RESUME_SCHEMA_EXAMPLE = `{
  "header": {
    "name": "Full Name",
    "title": "Target Role Title (1 crisp line, truthful to level)",
    "location": "City, Country",
    "email": "email@example.com",
    "phone": "+1 555-0100",
    "links": ["linkedin.com/in/handle", "portfolio.example.com"]
  },
  "summary": "2–3 crisp, natural sentences (<= ${SUMMARY_MAX_CHARS} chars).",
  "experience": [
    {
      "company": "Concise Company Name",
      "role": "Concise Role Title",
      "dates": "2023 - Present",
      "location": "City, Country",
      "companyIntro": "Optional 1-line italic company context (omit if household brand or tight on space).",
      "bullets": [
        "Action verb + JD-aligned framing + concrete metric/outcome (<= ${BULLET_MAX_CHARS} chars)."
      ]
    }
  ],
  "skills": [
    { "category": "JD-Priority Category", "items": ["Skill 1", "Skill 2", "Skill 3", "Skill 4", "Skill 5"] }
  ],
  "education": [
    { "school": "University", "degree": "Full Degree", "year": "2018 - 2022 | GPA: 8.6" }
  ],
  "projects_or_certs": []
}`;

export const BASE_RESUME_SCHEMA_EXAMPLE = `{
  "header": {
    "name": "Full Name",
    "title": "Current Role Title",
    "location": "City, Country",
    "email": "email@example.com",
    "phone": "+1 555-0100",
    "links": ["linkedin.com/in/handle", "portfolio.example.com"]
  },
  "summary": "Full summary verbatim from the resume (do NOT shorten or drop sentences).",
  "experience": [
    {
      "company": "Full Company Name",
      "role": "Full Role Title",
      "dates": "2022 - Present",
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
    { "school": "University", "degree": "Full Degree", "year": "2018 - 2022 | City | GPA: 8.6" }
  ],
  "projects_or_certs": []
}`;

export const LOSSLESS_BASE_PARSE_RULES = `LOSSLESS EXTRACTION RULES (MANDATORY):
- This is the candidate's MASTER BASE RESUME — the complete source of truth used to pick content for future tailored 1-page resumes.
- DO NOT trim, shorten, summarize, paraphrase, or drop ANY content.
- If a role has a 1-line italic company description/tagline (e.g. "B2B pharma platform with 125K+ MAU."), put it in experience[].companyIntro — NOT in bullets[].
- Keep EVERY single bullet point from EVERY role verbatim (only remove leading "•", "-", or "*" symbols and fix awkward PDF line breaks).
- Keep EVERY skill category and EVERY individual skill/tool listed in the resume (do not merge or drop categories).
- Preserve full company names, role titles (including parentheticals like "prev. UX Designer"), dates, locations, links, and education details (including GPA/city).
- Put any projects, certifications, awards, or publications into projects_or_certs (otherwise return []).
- NEVER fabricate details not present in the raw resume.`;

export const TAILOR_STRATEGY_RULES = `STRATEGIC TAILORING PLAYBOOK (FOLLOW IN ORDER):
1. DECODE THE JD FIRST:
   - Identify the role's core mandate, seniority band, top 5–7 must-have competencies, and exact domain terminology before editing.
2. CALIBRATE POSITIONING & SENIORITY:
   - header.title: Mirror the target role's focus in 1 short, credible line truthful to the candidate's actual career level (e.g., "Product Manager | AI & Workflow Platforms").
   - summary: Write 2–3 natural, recruiter-ready sentences (<= ${SUMMARY_MAX_CHARS} chars) leading with the strongest JD-relevant value proposition and measurable proof. Match seniority framing to the JD (avoid leading with an inflated total-years count when targeting an early-career band; emphasize end-to-end ownership for mid/senior roles). Never awkwardly tack tool names onto unrelated metrics (e.g., avoid "...conversion lift via SQL and PRDs").
3. TRUTHFUL SEMANTIC REFRAMING (BRIDGE VOCABULARY WITHOUT INVENTING):
   - Translate the candidate's real achievements into the JD's authentic domain terminology whenever the underlying work genuinely matches (e.g., expressing cross-system sync accuracy as reconciliation/data quality, automated review gates as production guardrails, or controlled tests as experimentation/growth impact).
   - Keep concrete proof points intact (before→after deltas, test durations, scale) instead of stripping the details that make a bullet believable.
   - STRICT TRUTHFULNESS: NEVER invent employers, titles, dates, metrics, or hard skills/tools/domains absent from the Base Resume. Reframe how real work is described; never fabricate what was done.
4. RELEVANCE-FIRST CURATION & PRUNING:
   - Allocate space proportionally to JD relevance, not equally across roles.
   - Order bullets inside each role so the 2–3 highest-relevance achievements come FIRST.
   - Do NOT keep every bullet from the current role by default — actively drop 1–2 off-topic bullets from ANY role (including the most recent role) when they dilute the target narrative.
   - If an older internship or unrelated early stint adds noise rather than signal for this role, condense it to 1 razor-sharp line or omit it entirely (never omit recent full-time roles that would create an unexplained career gap).
5. LAYOUT & TYPOGRAPHY HYGIENE (1-PAGE ATS PDF):
   - Keep experience[].company and experience[].role concise enough to sit cleanly on 1 line (drop verbose legal or "(prev. ...)" parentheticals when they aren't needed and would cause a 2-line header wrap).
   - Put 1-line company context (business model/scale) in experience[].companyIntro — NEVER inside bullets[]. Omit companyIntro for well-known household brands or when tightening 1-page space.
   - skills: 3–4 JD-prioritized categories, 4–6 concise items each, keeping each full skill row (category name + ": " + comma-separated items) <= 95 characters total so EVERY category fits cleanly on 1 single line with zero wraps. Lead with JD-critical competencies; drop generic filler tools (e.g., Slack, basic office apps) unless requested. Include ONLY skills grounded in the Base Resume.
   - education: Preserve high-signal credentials from the Base Resume (GPA/CGPA, honors, institution) inside year or degree — do not strip GPA just to shorten the line.
   - Use standard ATS-safe punctuation: write "to" (e.g., "6.4s to 3.2s") instead of Unicode arrows ("→"), and ASCII "<=", ">=" instead of "≤", "≥".
6. ACTIONABLE RATIONALE & HONEST GAP ANALYSIS:
   - In "rationale" (2–3 concise sentences): first summarize the positioning angle, top reframings, and anything pruned; then end with "Gaps: ..." explicitly flagging any key JD requirements/tools missing from the Base Resume that were intentionally omitted for truthfulness (or "Gaps: None — strong direct match.").`;

export const STRICT_BUDGET_BLOCK = `HARD 1-PAGE BUDGETS (MANDATORY):
- summary: strictly <= ${SUMMARY_MAX_CHARS} characters (2–3 crisp, natural sentences).
- Every experience[].bullets item: strictly <= ${BULLET_MAX_CHARS} characters (1–2 lines, strong action verb + domain context + concrete metric/outcome). No leading "•" or "-".
- Total bullets across all roles: 7–10 tightly curated, high-relevance bullets (drop off-topic bullets even from recent roles) so the resume breathes cleanly on 1 single page.
- experience[].companyIntro: OPTIONAL 1-line italic context (<= 95 chars), separate from bullets[].
- skills: 3–4 compact categories, <= 95 chars per full row (category + items) so every row sits cleanly on 1 line.
- projects_or_certs: OPTIONAL. At most 1–2 concise items ONLY if directly relevant and space allows; otherwise return [].
- 100% TRUTHFUL: Never fabricate employers, titles, degrees, dates, tools, or metrics not grounded in the Base Resume.`;

export const EDIT_BUDGET_RULES = `HARD 1-PAGE EDITING RULES (MANDATORY):
- summary: strictly <= ${SUMMARY_MAX_CHARS} characters (2–3 crisp, natural sentences).
- Every experience[].bullets item: strictly <= ${BULLET_MAX_CHARS} characters (1–2 lines, strong action verb + concrete outcome/metric). No leading "•" or "-".
- experience[].companyIntro: OPTIONAL 1-line italic context (<= 95 chars), separate from bullets[].
- Keep total bullets curated (typically 7–10 total) so the resume stays on a single page.
- skills: 3–4 compact categories, <= 95 chars per full row (category + items) so every row stays on 1 line.
- Preserve education credentials (such as GPA/honors) unless asked to remove them.
- Use "to" instead of Unicode arrows ("→") for ATS PDF font safety.
- projects_or_certs: OPTIONAL (at most 1–2 items if space allows; otherwise []).
- 100% TRUTHFUL: Never fabricate employers, titles, degrees, dates, tools, or metrics not grounded in the Base Resume.`;

export function buildTailorSystemInstruction(pageSize: PageSize): string {
  return `You are a sharp hiring-manager-caliber resume editor specializing in high-impact, 1-page ATS-safe resumes (${pageSize}).

Given a candidate's BASE RESUME JSON and a TARGET JOB DESCRIPTION:
- Extract clean, short "company" and "role" strings for the PDF filename (e.g., "Razorpay", "Product Manager II").
- Follow the Strategic Tailoring Playbook and Hard 1-Page Budgets below to produce a focused, truthful, interview-winning 1-page resume.

${TAILOR_STRATEGY_RULES}

${STRICT_BUDGET_BLOCK}`;
}
