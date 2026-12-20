import * as pdfjsLib from "pdfjs-dist";

const PDFJS_CDN_WORKER_URL =
  "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/pdf.worker.min.mjs";

if (typeof window !== "undefined") {
  const workerShim = new Blob([`import "${PDFJS_CDN_WORKER_URL}";`], {
    type: "text/javascript",
  });
  pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(workerShim);
}

export { pdfjsLib };

export async function countPdfPages(pdfBytes: Uint8Array): Promise<number> {
  // Pass a copy because PDF.js transfers the buffer to its worker thread.
  const copy = new Uint8Array(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const doc = await loadingTask.promise;
  try {
    return doc.numPages;
  } finally {
    await loadingTask.destroy();
  }
}

export async function extractTextFromPdfFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const doc = await loadingTask.promise;
  try {
    const pages: string[] = [];
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = "";
      let lastY: number | null = null;

      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 3) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = item.str;
        } else {
          currentLine += (currentLine && item.str && !currentLine.endsWith(" ") ? " " : "") + item.str;
        }
        if (y !== null) lastY = y;
      }

      if (currentLine.trim()) lines.push(currentLine.trim());
      pages.push(lines.join("\n"));
    }
    return pages.join("\n\n").trim();
  } finally {
    await loadingTask.destroy();
  }
}
