import { pdf } from "@react-pdf/renderer";
import type { PageSize, ResumeData } from "../../shared/resume.ts";
import { DENSITY_PRESETS, type DensityPreset } from "./densityPresets.ts";
import { countPdfPages } from "./pdfjsSetup.ts";
import { ResumePdfDocument } from "./ResumePdfDocument.tsx";

export interface AutoFitResult {
  blob: Blob;
  bytes: Uint8Array;
  numPages: number;
  preset: DensityPreset;
  overflow: boolean;
  stepsAttempted: number;
}

export async function renderAutoFitPdf(
  data: ResumeData,
  pageSize: PageSize,
  signal?: AbortSignal
): Promise<AutoFitResult | null> {
  let latestResult: AutoFitResult | null = null;

  for (let i = 0; i < DENSITY_PRESETS.length; i += 1) {
    if (signal?.aborted) return null;

    const preset = DENSITY_PRESETS[i];
    const element = ResumePdfDocument({
      data,
      pageSize,
      densityLevel: preset.level,
    });

    const blob = await pdf(element).toBlob();
    if (signal?.aborted) return null;

    const bytes = new Uint8Array(await blob.arrayBuffer());
    const numPages = await countPdfPages(bytes);
    if (signal?.aborted) return null;

    latestResult = {
      blob,
      bytes,
      numPages,
      preset,
      overflow: numPages > 1,
      stepsAttempted: i + 1,
    };

    if (numPages <= 1) {
      return latestResult;
    }
  }

  return latestResult;
}
