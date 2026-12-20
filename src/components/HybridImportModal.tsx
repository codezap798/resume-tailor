import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Sparkles,
  X,
} from "lucide-react";
import type { PageSize, ResumeData } from "../../shared/resume.ts";
import {
  buildHybridTailorPrompt,
  parseHybridTailorReply,
} from "../lib/hybridPrompts.ts";

interface HybridImportModalProps {
  open: boolean;
  baseResume: ResumeData;
  jobDescription: string;
  pageSize: PageSize;
  onImport: (result: {
    resume: ResumeData;
    company?: string;
    role?: string;
    rationale?: string;
  }) => void;
  onClose: () => void;
}

export function HybridImportModal({
  open,
  baseResume,
  jobDescription,
  pageSize,
  onImport,
  onClose,
}: HybridImportModalProps) {
  const [copied, setCopied] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [pastedReply, setPastedReply] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);

  const promptText = useMemo(
    () => buildHybridTailorPrompt(baseResume, jobDescription, pageSize),
    [baseResume, jobDescription, pageSize]
  );

  if (!open) return null;

  async function handleCopyPrompt() {
    setError(null);
    setClipboardNotice(null);
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      // Fallback for mobile browsers that restrict navigator.clipboard
      setShowPromptPreview(true);
      setClipboardNotice("Tap inside the prompt box below to select all and copy.");
    }
  }

  async function handlePasteFromClipboard() {
    setError(null);
    setClipboardNotice(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipboardNotice("Clipboard is empty. Copy Gemini's JSON reply first.");
        return;
      }
      setPastedReply(text);
    } catch {
      setClipboardNotice(
        "Browser blocked one-tap paste — long-press inside the box below and tap Paste."
      );
    }
  }

  function handleImportReply() {
    setError(null);
    try {
      const parsed = parseHybridTailorReply(pastedReply);
      onImport(parsed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse JSON reply.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hybrid-import-modal-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[#DFDCD4] bg-[#FDFCFA] shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E5DD] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1B4332]/10 text-[#1B4332]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="hybrid-import-modal-title"
                className="text-base font-semibold text-[#161615]"
              >
                Use Gemini App (Neon High)
              </h2>
              <p className="text-xs text-[#6B6860]">
                Draft with your Pro subscription at $0 API cost, then refine in Folio
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-[#6B6860] transition hover:bg-[#F1EFEA] hover:text-[#161615]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          ) : null}

          {clipboardNotice ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
              {clipboardNotice}
            </div>
          ) : null}

          {/* Step 1: Copy Prompt */}
          <div className="rounded-xl border border-[#E8E5DD] bg-white p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#161615]">
                Step 1 · Copy prompt &amp; run in Gemini app
              </h3>
              <a
                href="https://gemini.google.com/app"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B4332] hover:underline"
              >
                Open Gemini
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#57544E]">
              Includes your Base Resume JSON, target JD, and strict 1-page JSON rules so Gemini
              Neon High returns ready-to-import JSON.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="copy-hybrid-prompt-btn"
                onClick={() => void handleCopyPrompt()}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:flex-none sm:py-2 ${
                  copied
                    ? "bg-emerald-600 text-white"
                    : "bg-[#1B4332] text-white hover:bg-[#143326]"
                }`}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied! Paste into Gemini App" : "Copy Prompt for Gemini"}
              </button>

              <button
                type="button"
                onClick={() => setShowPromptPreview((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#DDDAD1] bg-[#FAFAF8] px-3 py-2.5 text-xs font-medium text-[#44423D] transition hover:bg-[#F1EFEA] sm:py-2"
              >
                <span>{showPromptPreview ? "Hide Prompt" : "Preview"}</span>
                {showPromptPreview ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {showPromptPreview ? (
              <textarea
                readOnly
                value={promptText}
                rows={7}
                onFocus={(e) => e.currentTarget.select()}
                className="studio-scroll font-mono-code mt-3 w-full rounded-xl border border-[#DDDAD1] bg-[#FAFAF8] p-3 text-xs leading-relaxed text-[#3C3A36] focus:border-[#1B4332] focus:outline-none"
              />
            ) : null}
          </div>

          {/* Step 2: Paste JSON Reply */}
          <div className="rounded-xl border border-[#E8E5DD] bg-white p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#161615]">
                Step 2 · Paste Gemini&apos;s JSON reply
              </h3>
              <button
                type="button"
                id="paste-clipboard-reply-btn"
                onClick={() => void handlePasteFromClipboard()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D3CFC4] bg-[#FAFAF8] px-2.5 py-1 text-[11px] font-medium text-[#161615] transition hover:bg-[#F1EFEA]"
              >
                <ClipboardPaste className="h-3 w-3 text-[#1B4332]" />
                Paste Clipboard
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#57544E]">
              Paste the entire reply from Gemini — Folio automatically strips markdown code fences
              or intro text and renders your 1-page ATS PDF.
            </p>

            <textarea
              id="hybrid-reply-textarea"
              value={pastedReply}
              onChange={(e) => setPastedReply(e.target.value)}
              rows={7}
              spellCheck={false}
              placeholder='Paste Gemini reply here (```json { "company": ..., "role": ..., "resume": { ... } } ```)'
              className="studio-scroll font-mono-code mt-2.5 w-full rounded-xl border border-[#DDDAD1] bg-[#FAFAF8] p-3 text-base leading-relaxed text-[#161615] placeholder:text-[#9A968C] focus:border-[#1B4332] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15 sm:text-xs"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[#E8E5DD] bg-[#F7F6F2] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#57544E] transition hover:bg-[#EAE7DF]"
          >
            Cancel
          </button>
          <button
            type="button"
            id="import-hybrid-resume-btn"
            onClick={handleImportReply}
            disabled={!pastedReply.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#143326] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Check className="h-3.5 w-3.5" />
            Import &amp; Render PDF
          </button>
        </div>
      </div>
    </div>
  );
}
