import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Scissors,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from "lucide-react";
import { TextLayer, type PDFDocumentProxy, type PDFPageProxy } from "pdfjs-dist";
import { pdfjsLib } from "../pdf/pdfjsSetup.ts";
import type { AutoFitResult } from "../pdf/autoFitEngine.ts";
import type { PageSize } from "../../shared/resume.ts";

interface PdfPreviewPaneProps {
  autoFit: AutoFitResult | null;
  isRendering: boolean;
  isTrimming: boolean;
  pageSize: PageSize;
  filename: string;
  onTrimToOnePage: () => void;
}

type ZoomOption = "fit" | 0.85 | 1 | 1.2;

interface RenderedPageProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
}

function RenderedPdfPage({ pdfDoc, pageNumber, scale }: RenderedPageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 612,
    height: 792,
  });

  useEffect(() => {
    let cancelled = false;
    let renderTask: ReturnType<PDFPageProxy["render"]> | null = null;
    let textLayerInstance: TextLayer | null = null;

    async function renderPage() {
      const page = await pdfDoc.getPage(pageNumber);
      if (cancelled) return;

      const viewport = page.getViewport({ scale });
      setDimensions({ width: viewport.width, height: viewport.height });

      const canvas = canvasRef.current;
      if (!canvas) return;
      const context = canvas.getContext("2d");
      if (!context) return;

      const outputScale = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;

      const transform =
        outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

      renderTask = page.render({
        canvas,
        canvasContext: context,
        viewport,
        transform,
      });

      await renderTask.promise;
      if (cancelled) return;

      const textContainer = textLayerRef.current;
      if (textContainer) {
        textContainer.innerHTML = "";
        textContainer.style.setProperty("--scale-factor", String(viewport.scale));
        const textContent = await page.getTextContent();
        if (cancelled) return;

        textLayerInstance = new TextLayer({
          textContentSource: textContent,
          container: textContainer,
          viewport,
        });
        await textLayerInstance.render();
      }
    }

    renderPage().catch((err: unknown) => {
      if (cancelled) return;
      if (err && typeof err === "object" && "name" in err && err.name === "RenderingCancelledException") {
        return;
      }
      console.error("PDF page render error:", err);
    });

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
      if (textLayerInstance) {
        try {
          textLayerInstance.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, pageNumber, scale]);

  const isOverflowPage = pageNumber > 1;

  return (
    <div className="flex flex-col items-center">
      {isOverflowPage ? (
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-xs font-medium text-amber-900">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
          Overflow — Page {pageNumber}
        </div>
      ) : null}
      <div
        className={`relative bg-white transition-shadow ${
          isOverflowPage
            ? "ring-2 ring-amber-400/80 shadow-[0_10px_32px_rgba(180,83,9,0.14)]"
            : "shadow-[0_12px_36px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-black/6"
        }`}
        style={{
          width: `${dimensions.width}px`,
          height: `${dimensions.height}px`,
        }}
      >
        <canvas ref={canvasRef} className="block" />
        <div ref={textLayerRef} className="pdf-text-layer" />
      </div>
    </div>
  );
}

export function PdfPreviewPane({
  autoFit,
  isRendering,
  isTrimming,
  pageSize,
  filename,
  onTrimToOnePage,
}: PdfPreviewPaneProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [loadedPdf, setLoadedPdf] = useState<{
    source: Uint8Array;
    doc: PDFDocumentProxy;
  } | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(680);
  const [zoomMode, setZoomMode] = useState<ZoomOption>("fit");

  // Track available container width for Fit-Width scaling.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.max(320, el.clientWidth - 48);
      setContainerWidth(next);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load PDFDocumentProxy whenever the rendered PDF bytes change.
  const sourceBytes = autoFit?.bytes ?? null;
  useEffect(() => {
    if (!sourceBytes) return;

    let cancelled = false;
    const copy = new Uint8Array(sourceBytes);
    const loadingTask = pdfjsLib.getDocument({ data: copy });

    loadingTask.promise
      .then((doc) => {
        if (cancelled) return;
        setLoadedPdf({ source: sourceBytes, doc });
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("Failed to load rendered PDF preview:", err);
        }
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy();
    };
  }, [sourceBytes]);

  const pdfDoc = sourceBytes && loadedPdf?.source === sourceBytes ? loadedPdf.doc : null;

  const basePagePointsWidth = pageSize === "A4" ? 595.28 : 612;
  const computedScale =
    zoomMode === "fit"
      ? Math.min(1.22, Math.max(0.55, containerWidth / basePagePointsWidth))
      : zoomMode;

  const pageNumbers = pdfDoc
    ? Array.from({ length: pdfDoc.numPages }, (_, idx) => idx + 1)
    : [];

  return (
    <section
      aria-label="Live PDF Preview"
      className="flex h-full min-h-0 flex-col bg-[#E7E4DD]"
    >
      {/* Viewer Sub-Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8D4CB] bg-[#F1EFEA] px-4 py-2 text-xs text-[#44423D]">
        <div className="flex flex-wrap items-center gap-2">
          {autoFit ? (
            <span
              id="pdf-page-count-badge"
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono-code text-[11px] font-medium ${
                autoFit.overflow
                  ? "border border-amber-300 bg-amber-100 text-amber-900"
                  : "border border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {autoFit.overflow ? (
                <AlertTriangle className="h-3 w-3 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
              )}
              {autoFit.numPages} / 1 Page
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D8D4CB] bg-white px-2.5 py-0.5 font-mono-code text-[11px] text-[#6B6860]">
              Rendering…
            </span>
          )}

          {autoFit ? (
            <span
              className="hidden rounded-md bg-white/80 px-2 py-0.5 font-mono-code text-[11px] text-[#57544E] ring-1 ring-black/6 sm:inline-block"
              title="Auto-Fit Engine typography level"
            >
              Auto-fit: {autoFit.preset.label}
            </span>
          ) : null}

          <span
            className="hidden truncate font-mono-code text-[11px] text-[#6B6860] 2xl:inline-block max-w-[200px]"
            title={filename}
          >
            {filename}
          </span>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1 rounded-lg bg-white/90 p-0.5 ring-1 ring-black/8">
          <button
            type="button"
            id="zoom-fit-btn"
            onClick={() => setZoomMode("fit")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              zoomMode === "fit"
                ? "bg-[#161615] text-white"
                : "text-[#57544E] hover:bg-[#F1EFEA]"
            }`}
            title="Fit to panel width"
          >
            <Maximize2 className="h-3 w-3" />
            Fit
          </button>
          <button
            type="button"
            onClick={() => setZoomMode(0.85)}
            className={`rounded-md px-2 py-1 font-mono-code text-[11px] transition-colors ${
              zoomMode === 0.85
                ? "bg-[#161615] text-white"
                : "text-[#57544E] hover:bg-[#F1EFEA]"
            }`}
            title="85% zoom"
          >
            <ZoomOut className="h-3 w-3 inline mr-0.5" />
            85%
          </button>
          <button
            type="button"
            onClick={() => setZoomMode(1)}
            className={`rounded-md px-2 py-1 font-mono-code text-[11px] transition-colors ${
              zoomMode === 1
                ? "bg-[#161615] text-white"
                : "text-[#57544E] hover:bg-[#F1EFEA]"
            }`}
          >
            100%
          </button>
          <button
            type="button"
            onClick={() => setZoomMode(1.2)}
            className={`rounded-md px-2 py-1 font-mono-code text-[11px] transition-colors ${
              zoomMode === 1.2
                ? "bg-[#161615] text-white"
                : "text-[#57544E] hover:bg-[#F1EFEA]"
            }`}
            title="120% zoom"
          >
            <ZoomIn className="h-3 w-3 inline mr-0.5" />
            120%
          </button>
        </div>
      </div>

      {/* Overflow Alert Bar with 1-Click Trim to 1 Page */}
      {autoFit?.overflow ? (
        <div
          id="overflow-warning-banner"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Page overflow detected ({autoFit.numPages} pages)</strong> even at{" "}
              <span className="font-mono-code">9.2pt</span> minimum readable density. Trim copy to
              lock a strict 1-page PDF.
            </span>
          </div>
          <button
            type="button"
            id="trim-to-1-page-btn"
            onClick={onTrimToOnePage}
            disabled={isTrimming}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-800 disabled:opacity-60"
          >
            {isTrimming ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Scissors className="h-3.5 w-3.5" />
            )}
            {isTrimming ? "Trimming…" : "Trim to 1 Page"}
          </button>
        </div>
      ) : null}

      {/* Scrollable Paper Stage */}
      <div
        ref={scrollContainerRef}
        className="studio-scroll relative flex-1 overflow-auto px-6 py-6"
      >
        {isRendering ? (
          <div className="pointer-events-none fixed bottom-5 right-6 z-20 inline-flex items-center gap-2 rounded-full bg-[#161615]/90 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Updating PDF…
          </div>
        ) : null}

        {pdfDoc && pageNumbers.length > 0 ? (
          <div className="mx-auto flex flex-col items-center gap-6 pb-8">
            {pageNumbers.map((pageNumber) => (
              <RenderedPdfPage
                key={`${pageSize}-${pageNumber}`}
                pdfDoc={pdfDoc}
                pageNumber={pageNumber}
                scale={computedScale}
              />
            ))}
          </div>
        ) : (
          <div className="flex h-full min-h-[420px] flex-col items-center justify-center gap-3 text-sm text-[#6B6860]">
            <Loader2 className="h-5 w-5 animate-spin text-[#1B4332]" />
            <span>Compiling live ATS PDF…</span>
          </div>
        )}
      </div>
    </section>
  );
}
