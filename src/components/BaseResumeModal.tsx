import { useRef, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  X,
  AlertCircle,
} from "lucide-react";
import {
  EMPTY_RESUME_TEMPLATE,
  normalizeResumeData,
  type GeminiModelId,
  type ResumeData,
} from "../../shared/resume.ts";
import { parseResumeText } from "../lib/api.ts";
import {
  buildHybridBaseParsePrompt,
  parseHybridBaseReply,
} from "../lib/hybridPrompts.ts";
import { extractTextFromPdfFile } from "../pdf/pdfjsSetup.ts";

interface BaseResumeModalProps {
  open: boolean;
  baseResume: ResumeData | null;
  sessionApiKey?: string;
  selectedModel?: GeminiModelId;
  onSave: (resume: ResumeData) => void;
  onClose: () => void;
  onNeedApiKey: () => void;
}

export function BaseResumeModal({
  open,
  baseResume,
  sessionApiKey,
  selectedModel,
  onSave,
  onClose,
  onNeedApiKey,
}: BaseResumeModalProps) {
  const [tab, setTab] = useState<"import" | "json">(baseResume ? "json" : "import");
  const [rawText, setRawText] = useState("");
  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify(baseResume ?? EMPTY_RESUME_TEMPLATE, null, 2)
  );
  const [isParsing, setIsParsing] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    setError(null);
    setNotice(null);
    setIsReadingFile(true);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".json")) {
        const text = await file.text();
        const normalized = normalizeResumeData(JSON.parse(text));
        setJsonText(JSON.stringify(normalized, null, 2));
        setTab("json");
        setNotice(`Loaded structured JSON from ${file.name}. Review and tap Save Base Resume.`);
      } else if (lower.endsWith(".pdf")) {
        const extracted = await extractTextFromPdfFile(file);
        if (!extracted) {
          throw new Error("No selectable text found in that PDF. Please paste plain text instead.");
        }
        setRawText(extracted);
        setNotice(
          `Extracted text from ${file.name}. Tap "Parse with API" or "Copy Prompt for Gemini App".`
        );
      } else {
        const text = await file.text();
        setRawText(text);
        setNotice(
          `Loaded text from ${file.name}. Tap "Parse with API" or "Copy Prompt for Gemini App".`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read file.");
    } finally {
      setIsReadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleParseWithAi() {
    setError(null);
    setNotice(null);
    if (rawText.trim().length < 30) {
      setError("Paste at least 30 characters of your resume text first.");
      return;
    }
    setIsParsing(true);
    try {
      const { resume } = await parseResumeText(rawText, sessionApiKey, selectedModel);
      setJsonText(JSON.stringify(resume, null, 2));
      setTab("json");
      setNotice("Parsed successfully into the locked schema. Review and tap Save Base Resume.");
    } catch (err: unknown) {
      const code =
        err && typeof err === "object" && "code" in err ? String(err.code) : "";
      if (code === "MISSING_API_KEY") {
        onNeedApiKey();
      }
      setError(err instanceof Error ? err.message : "Failed to parse resume.");
    } finally {
      setIsParsing(false);
    }
  }

  async function handleCopyBasePrompt() {
    setError(null);
    setNotice(null);
    if (rawText.trim().length < 30) {
      setError("Paste at least 30 characters of your resume text first.");
      return;
    }
    const prompt = buildHybridBaseParsePrompt(rawText);
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      setNotice(
        'Prompt copied! Paste it into your Gemini app, copy the JSON reply, then switch to "JSON Editor" and paste it.'
      );
      window.setTimeout(() => setCopiedPrompt(false), 3000);
    } catch {
      setError("Clipboard copy was blocked by your browser. Try allowing clipboard access.");
    }
  }

  function handleSaveJson() {
    setError(null);
    try {
      const normalized = parseHybridBaseReply(jsonText);
      onSave(normalized);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="base-resume-modal-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-[#DFDCD4] bg-[#FDFCFA] shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E5DD] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2
              id="base-resume-modal-title"
              className="text-base font-semibold text-[#161615]"
            >
              Base Resume Setup
            </h2>
            <p className="mt-0.5 text-xs text-[#6B6860]">
              Saved locally in your browser (<span className="font-mono-code">localStorage</span>).
            </p>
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

        {/* Mobile-friendly Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E5DD] bg-[#F7F6F2] px-4 py-2 sm:px-6">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              id="base-tab-import"
              onClick={() => setTab("import")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition sm:px-3 ${
                tab === "import"
                  ? "bg-white text-[#161615] shadow-xs ring-1 ring-black/8"
                  : "text-[#6B6860] hover:text-[#161615]"
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span>Paste / Upload</span>
            </button>
            <button
              type="button"
              id="base-tab-json"
              onClick={() => setTab("json")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition sm:px-3 ${
                tab === "json"
                  ? "bg-white text-[#161615] shadow-xs ring-1 ring-black/8"
                  : "text-[#6B6860] hover:text-[#161615]"
              }`}
            >
              <Code2 className="h-3.5 w-3.5 shrink-0" />
              <span>JSON Editor</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="studio-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          {error ? (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          ) : null}

          {notice ? (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{notice}</span>
            </div>
          ) : null}

          {tab === "import" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#D3CFC4] bg-[#F8F7F3] px-3.5 py-3">
                <div className="min-w-0 flex-1 text-xs text-[#57544E]">
                  <span className="font-medium text-[#161615]">Upload a file</span> (.pdf, .txt,
                  .md, or .json) or paste your resume text below.
                </div>
                <div className="shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,.json"
                    className="hidden"
                    onChange={(e) => void handleFileUpload(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isReadingFile}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D3CFC4] bg-white px-3 py-1.5 text-xs font-medium text-[#161615] transition hover:bg-[#F1EFEA]"
                  >
                    {isReadingFile ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileUp className="h-3.5 w-3.5" />
                    )}
                    Choose File
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="raw-resume-input"
                  className="mb-1.5 block text-xs font-medium text-[#3C3A36]"
                >
                  Raw Resume Text
                </label>
                <textarea
                  id="raw-resume-input"
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={9}
                  placeholder="Paste your existing resume text here (plain text copy-paste works best)..."
                  className="studio-scroll w-full rounded-xl border border-[#DDDAD1] bg-white px-3.5 py-3 text-base leading-relaxed text-[#161615] placeholder:text-[#9A968C] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15 sm:text-sm"
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  id="copy-base-prompt-btn"
                  onClick={() => void handleCopyBasePrompt()}
                  disabled={rawText.trim().length < 30}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#1B4332]/30 bg-white px-4 py-2.5 text-xs font-semibold text-[#1B4332] transition hover:bg-[#1B4332]/6 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto sm:py-2"
                >
                  {copiedPrompt ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedPrompt ? "Prompt Copied!" : "Copy Prompt for Gemini App"}
                </button>
                <button
                  type="button"
                  id="parse-resume-ai-btn"
                  onClick={() => void handleParseWithAi()}
                  disabled={isParsing || rawText.trim().length < 30}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B4332] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#143326] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:py-2"
                >
                  {isParsing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {isParsing ? "Parsing with API…" : "Parse with API"}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-[11px] leading-relaxed text-[#6B6860]">
                Paste raw JSON or a full Gemini reply (markdown fences are stripped automatically).
                Schema: <span className="font-mono-code">header</span>,{" "}
                <span className="font-mono-code">summary</span>,{" "}
                <span className="font-mono-code">experience[]</span>,{" "}
                <span className="font-mono-code">skills[]</span>,{" "}
                <span className="font-mono-code">education[]</span>
              </div>
              <textarea
                id="base-resume-json-textarea"
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                rows={13}
                spellCheck={false}
                className="studio-scroll font-mono-code w-full rounded-xl border border-[#DDDAD1] bg-[#FAFAF8] p-3 text-sm leading-relaxed text-[#161615] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15 sm:p-3.5 sm:text-xs"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[#E8E5DD] bg-[#F7F6F2] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#57544E] transition hover:bg-[#EAE7DF]"
          >
            Cancel
          </button>

          {tab === "json" ? (
            <button
              type="button"
              id="save-base-resume-btn"
              onClick={handleSaveJson}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#143326]"
            >
              <Check className="h-3.5 w-3.5" />
              Save Base Resume
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTab("json")}
              className="rounded-lg border border-[#D3CFC4] bg-white px-3.5 py-2 text-xs font-medium text-[#161615] transition hover:bg-[#F1EFEA]"
            >
              Edit JSON Directly
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
