export interface DensityPreset {
  level: 0 | 1 | 2 | 3;
  label: string;
  bodySize: number;
  lineHeight: number;
  nameSize: number;
  titleSize: number;
  metaSize: number;
  sectionHeadingSize: number;
  pagePaddingX: number;
  pagePaddingY: number;
  headerMarginBottom: number;
  sectionMarginTop: number;
  sectionHeadingMarginBottom: number;
  itemMarginBottom: number;
  bulletMarginBottom: number;
  skillRowMarginBottom: number;
}

export const DENSITY_PRESETS: readonly DensityPreset[] = [
  {
    level: 0,
    label: "Standard · 10.0pt",
    bodySize: 10,
    lineHeight: 1.36,
    nameSize: 18,
    titleSize: 10.5,
    metaSize: 8.8,
    sectionHeadingSize: 9.2,
    pagePaddingX: 38,
    pagePaddingY: 32,
    headerMarginBottom: 10,
    sectionMarginTop: 10,
    sectionHeadingMarginBottom: 4.5,
    itemMarginBottom: 6.5,
    bulletMarginBottom: 2.2,
    skillRowMarginBottom: 2.5,
  },
  {
    level: 1,
    label: "Snug · 9.7pt",
    bodySize: 9.7,
    lineHeight: 1.29,
    nameSize: 17,
    titleSize: 10,
    metaSize: 8.6,
    sectionHeadingSize: 8.9,
    pagePaddingX: 34,
    pagePaddingY: 26,
    headerMarginBottom: 8,
    sectionMarginTop: 8.5,
    sectionHeadingMarginBottom: 3.8,
    itemMarginBottom: 5.2,
    bulletMarginBottom: 1.8,
    skillRowMarginBottom: 2.0,
  },
  {
    level: 2,
    label: "Compact · 9.4pt",
    bodySize: 9.4,
    lineHeight: 1.23,
    nameSize: 16,
    titleSize: 9.6,
    metaSize: 8.4,
    sectionHeadingSize: 8.6,
    pagePaddingX: 30,
    pagePaddingY: 22,
    headerMarginBottom: 6.5,
    sectionMarginTop: 7,
    sectionHeadingMarginBottom: 3.2,
    itemMarginBottom: 4.2,
    bulletMarginBottom: 1.3,
    skillRowMarginBottom: 1.5,
  },
  {
    level: 3,
    label: "Min Safe · 9.2pt",
    bodySize: 9.2,
    lineHeight: 1.17,
    nameSize: 15.2,
    titleSize: 9.4,
    metaSize: 8.2,
    sectionHeadingSize: 8.4,
    pagePaddingX: 26,
    pagePaddingY: 18,
    headerMarginBottom: 5,
    sectionMarginTop: 5.5,
    sectionHeadingMarginBottom: 2.6,
    itemMarginBottom: 3.2,
    bulletMarginBottom: 1.0,
    skillRowMarginBottom: 1.2,
  },
] as const;
