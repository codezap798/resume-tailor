import { Document, Font, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { PageSize, ResumeData } from "../../shared/resume.ts";
import { DENSITY_PRESETS, type DensityPreset } from "./densityPresets.ts";

// Prevent awkward mid-word hyphenation (e.g. "Stake-holder") on wrapped lines.
Font.registerHyphenationCallback((word) => [word]);

// Built-in PDF Type1 Helvetica uses WinAnsiEncoding; replace common unsupported Unicode
// symbols (e.g. "→", "≥", "≤", "₹") so they never render as garbled apostrophes/boxes.
function sanitizePdfText(raw: string): string {
  return raw
    .replace(/\s*[→⟶➜⇒]\s*/g, " to ")
    .replace(/\s*[←⟵⇐]\s*/g, " <- ")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/≈/g, "~")
    .replace(/₹\s*/g, "INR ")
    .replace(/[✓✔]/g, "")
    .replace(/\u00A0/g, " ");
}

interface ResumePdfDocumentProps {
  data: ResumeData;
  pageSize: PageSize;
  densityLevel?: 0 | 1 | 2 | 3;
}

function formatLinkHref(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function formatLinkLabel(raw: string): string {
  return sanitizePdfText(raw.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""));
}

function createStyles(preset: DensityPreset) {
  return StyleSheet.create({
    page: {
      fontFamily: "Helvetica",
      fontSize: preset.bodySize,
      lineHeight: preset.lineHeight,
      color: "#111827",
      backgroundColor: "#FFFFFF",
      paddingHorizontal: preset.pagePaddingX,
      paddingVertical: preset.pagePaddingY,
    },
    header: {
      marginBottom: preset.headerMarginBottom,
      paddingBottom: 6,
      borderBottomWidth: 1,
      borderBottomColor: "#111827",
    },
    nameRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 2,
    },
    name: {
      fontFamily: "Helvetica-Bold",
      fontSize: preset.nameSize,
      letterSpacing: 0.2,
      color: "#0F172A",
      lineHeight: 1.15,
    },
    title: {
      fontFamily: "Helvetica",
      fontSize: preset.titleSize,
      color: "#334155",
      marginBottom: 4,
      lineHeight: 1.2,
    },
    metaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      fontSize: preset.metaSize,
      color: "#334155",
      lineHeight: 1.25,
    },
    metaSeparator: {
      marginHorizontal: 5,
      color: "#94A3B8",
    },
    link: {
      color: "#1E3A5F",
      textDecoration: "none",
    },
    section: {
      marginTop: preset.sectionMarginTop,
    },
    firstSection: {
      marginTop: 2,
    },
    sectionHeading: {
      fontFamily: "Helvetica-Bold",
      fontSize: preset.sectionHeadingSize,
      letterSpacing: 0.9,
      color: "#0F172A",
      textTransform: "uppercase",
      borderBottomWidth: 0.65,
      borderBottomColor: "#CBD5E1",
      paddingBottom: 2,
      marginBottom: preset.sectionHeadingMarginBottom,
      lineHeight: 1.15,
    },
    summaryText: {
      color: "#1E293B",
    },
    experienceItem: {
      marginBottom: preset.itemMarginBottom,
    },
    experienceItemLast: {
      marginBottom: 0,
    },
    rowBetween: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      gap: 8,
    },
    roleText: {
      fontFamily: "Helvetica-Bold",
      color: "#0F172A",
    },
    companyText: {
      fontFamily: "Helvetica",
      color: "#334155",
    },
    datesText: {
      fontFamily: "Helvetica",
      fontSize: preset.metaSize,
      color: "#475569",
      flexShrink: 0,
    },
    locationSubtle: {
      fontFamily: "Helvetica-Oblique",
      fontSize: preset.metaSize,
      color: "#475569",
    },
    companyIntroText: {
      fontFamily: "Helvetica-Oblique",
      fontSize: preset.metaSize,
      color: "#475569",
      marginTop: 1.5,
      marginBottom: 1.5,
    },
    bulletList: {
      marginTop: 2.2,
    },
    bulletRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: preset.bulletMarginBottom,
    },
    bulletRowLast: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: 0,
    },
    bulletGlyph: {
      width: 10,
      fontSize: preset.bodySize,
      color: "#334155",
    },
    bulletText: {
      flex: 1,
      color: "#1E293B",
    },
    skillRow: {
      flexDirection: "row",
      marginBottom: preset.skillRowMarginBottom,
    },
    skillRowLast: {
      flexDirection: "row",
      marginBottom: 0,
    },
    skillText: {
      flex: 1,
      color: "#1E293B",
    },
    skillCategory: {
      fontFamily: "Helvetica-Bold",
      color: "#0F172A",
    },
    educationRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 2.5,
      gap: 8,
    },
    educationRowLast: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 0,
      gap: 8,
    },
    projectRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 2.2,
      gap: 8,
    },
    projectRowLast: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 0,
      gap: 8,
    },
  });
}

export function ResumePdfDocument({
  data,
  pageSize,
  densityLevel = 0,
}: ResumePdfDocumentProps) {
  const preset = DENSITY_PRESETS[densityLevel] ?? DENSITY_PRESETS[0];
  const styles = createStyles(preset);

  const contactItems: Array<{ key: string; label: string; href?: string }> = [];
  if (data.header.location) {
    contactItems.push({ key: "loc", label: sanitizePdfText(data.header.location) });
  }
  if (data.header.email) {
    contactItems.push({
      key: "email",
      label: sanitizePdfText(data.header.email),
      href: `mailto:${data.header.email}`,
    });
  }
  if (data.header.phone) {
    contactItems.push({ key: "phone", label: sanitizePdfText(data.header.phone) });
  }
  data.header.links.forEach((link, idx) => {
    contactItems.push({
      key: `link-${idx}`,
      label: formatLinkLabel(link),
      href: formatLinkHref(link),
    });
  });

  const hasSummary = Boolean(data.summary.trim());
  const hasExperience = data.experience.length > 0;
  const hasSkills = data.skills.length > 0;
  const hasEducation = data.education.length > 0;
  const projectsOrCerts = data.projects_or_certs ?? [];
  const hasProjects = projectsOrCerts.length > 0;

  return (
    <Document
      title={`${sanitizePdfText(data.header.name || "Resume")} - ${sanitizePdfText(data.header.title || "Resume")}`}
      author={sanitizePdfText(data.header.name || "Candidate")}
      creator="1-Page AI Resume Tailor"
    >
      <Page size={pageSize} style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{sanitizePdfText(data.header.name || "Your Name")}</Text>
          </View>
          {data.header.title ? (
            <Text style={styles.title}>{sanitizePdfText(data.header.title)}</Text>
          ) : null}
          {contactItems.length > 0 ? (
            <View style={styles.metaRow}>
              {contactItems.map((item, idx) => (
                <View key={item.key} style={{ flexDirection: "row", alignItems: "center" }}>
                  {idx > 0 ? <Text style={styles.metaSeparator}>|</Text> : null}
                  {item.href ? (
                    <Link src={item.href} style={styles.link}>
                      {item.label}
                    </Link>
                  ) : (
                    <Text>{item.label}</Text>
                  )}
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* Summary */}
        {hasSummary ? (
          <View style={styles.firstSection}>
            <Text style={styles.sectionHeading}>Summary</Text>
            <Text style={styles.summaryText}>{sanitizePdfText(data.summary)}</Text>
          </View>
        ) : null}

        {/* Experience */}
        {hasExperience ? (
          <View style={hasSummary ? styles.section : styles.firstSection}>
            <Text style={styles.sectionHeading}>Experience</Text>
            {data.experience.map((exp, expIdx) => {
              const isLastExp = expIdx === data.experience.length - 1;
              return (
                <View
                  key={`${exp.company}-${exp.role}-${expIdx}`}
                  style={isLastExp ? styles.experienceItemLast : styles.experienceItem}
                >
                  <View style={styles.rowBetween}>
                    <Text style={{ flex: 1 }}>
                      <Text style={styles.roleText}>{sanitizePdfText(exp.role)}</Text>
                      {exp.company ? (
                        <Text style={styles.companyText}> — {sanitizePdfText(exp.company)}</Text>
                      ) : null}
                    </Text>
                    <Text style={styles.datesText}>
                      {sanitizePdfText([exp.dates, exp.location].filter(Boolean).join(" · "))}
                    </Text>
                  </View>

                  {exp.companyIntro ? (
                    <Text style={styles.companyIntroText}>{sanitizePdfText(exp.companyIntro)}</Text>
                  ) : null}

                  {exp.bullets.length > 0 ? (
                    <View style={styles.bulletList}>
                      {exp.bullets.map((bullet, bIdx) => (
                        <View
                          key={`${expIdx}-b-${bIdx}`}
                          style={
                            bIdx === exp.bullets.length - 1
                              ? styles.bulletRowLast
                              : styles.bulletRow
                          }
                        >
                          <Text style={styles.bulletGlyph}>•</Text>
                          <Text style={styles.bulletText}>{sanitizePdfText(bullet)}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Skills */}
        {hasSkills ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>Skills</Text>
            {data.skills.map((group, idx) => (
              <View
                key={`${group.category}-${idx}`}
                style={idx === data.skills.length - 1 ? styles.skillRowLast : styles.skillRow}
              >
                <Text style={styles.skillText}>
                  {group.category ? (
                    <Text style={styles.skillCategory}>{sanitizePdfText(group.category)}: </Text>
                  ) : null}
                  {sanitizePdfText(group.items.join(", "))}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Education */}
        {hasEducation ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>Education</Text>
            {data.education.map((edu, idx) => (
              <View
                key={`${edu.school}-${idx}`}
                style={
                  idx === data.education.length - 1
                    ? styles.educationRowLast
                    : styles.educationRow
                }
              >
                <Text style={{ flex: 1 }}>
                  <Text style={styles.roleText}>{sanitizePdfText(edu.school)}</Text>
                  {edu.degree ? (
                    <Text style={styles.companyText}> — {sanitizePdfText(edu.degree)}</Text>
                  ) : null}
                </Text>
                {edu.year ? <Text style={styles.datesText}>{sanitizePdfText(edu.year)}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}

        {/* Optional Projects or Certifications */}
        {hasProjects ? (
          <View style={styles.section}>
            <Text style={styles.sectionHeading}>Projects &amp; Certifications</Text>
            {projectsOrCerts.map((item, idx) => (
              <View
                key={`${item.name}-${idx}`}
                style={
                  idx === projectsOrCerts.length - 1 ? styles.projectRowLast : styles.projectRow
                }
              >
                <Text style={{ flex: 1 }}>
                  <Text style={styles.roleText}>{sanitizePdfText(item.name)}</Text>
                  {item.detail ? (
                    <Text style={styles.companyText}> — {sanitizePdfText(item.detail)}</Text>
                  ) : null}
                </Text>
                {item.date ? (
                  <Text style={styles.datesText}>{sanitizePdfText(item.date)}</Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </Page>
    </Document>
  );
}
