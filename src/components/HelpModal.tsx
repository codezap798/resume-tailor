import {
  BookOpen,
  Download,
  Eye,
  FileUp,
  MessageSquareText,
  Scissors,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  onOpenBaseSetup: () => void;
}

const STEPS = [
  {
    icon: FileUp,
    title: "1. Save your Base Resume (one-time)",
    body: "Tap Base in the top bar, upload your resume (.pdf, .txt, .md, or .json) or paste plain text, then either tap Copy Prompt for Gemini App (no API key needed) or Parse with API, and Save Base Resume.",
  },
  {
    icon: Sparkles,
    title: "2. Draft with Gemini App (Neon) or 1-Tap API",
    body: "Tap + for a new version and paste a job description. Tap Gemini App to copy a ready-made prompt for Neon High on your Gemini Pro plan and paste the JSON reply back — or tap Generate to run directly via API.",
  },
  {
    icon: MessageSquareText,
    title: "3. Refine with Live Chat (Free-Tier API)",
    body: 'Use the Live Chat Editor for fast selective edits (like "Make bullet 2 more metric-focused"). Tap the AI Settings icon in the top bar to switch between free thinking models (Hydrogen, 3.8 Flash) or Neon.',
  },
  {
    icon: Eye,
    title: "4. Preview & Auto-Fit to 1 Page",
    body: "Switch to the PDF tab (or view the right panel on desktop) to check the real, ATS-selectable PDF in Letter or A4. Folio automatically adjusts spacing down to 9.2pt minimum to stay on 1 page.",
  },
  {
    icon: Scissors,
    title: "5. Handle Overflow with 1 Tap",
    body: "If your resume still spills past 1 page at 9.2pt, an amber overflow banner appears. Tap Trim to 1 Page to have your selected Gemini API model tighten verbose bullets automatically.",
  },
  {
    icon: Download,
    title: "6. Export Your Final PDF",
    body: "Tap PDF / Download PDF to save the exact previewed file named [Name]_[Company]_[Role].pdf directly in the same tab.",
  },
];

export function HelpModal({ open, onClose, onOpenBaseSetup }: HelpModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-[#DFDCD4] bg-[#FDFCFA] shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E5DD] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1B4332]/10 text-[#1B4332]">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 id="help-modal-title" className="text-base font-semibold text-[#161615]">
                How to Use Folio
              </h2>
              <p className="text-xs text-[#6B6860]">
                1-page ATS resume tailoring with honest JD gap checks in 6 quick steps
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-[#6B6860] transition hover:bg-[#F1EFEA] hover:text-[#161615]"
            aria-label="Close help"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="studio-scroll flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="flex items-start gap-3 rounded-xl border border-[#E8E5DD] bg-white p-3.5"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F4F2EC] text-[#1B4332]">
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-semibold text-[#161615]">{step.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#57544E]">{step.body}</p>
                </div>
              </div>
            );
          })}

          <div className="flex items-start gap-2.5 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] p-3.5 text-xs text-[#44423D]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4332]" />
            <div className="leading-relaxed">
              <strong className="text-[#161615]">Storage &amp; Privacy:</strong> Your base resume
              and tailored versions are saved locally in your browser (
              <span className="font-mono-code">localStorage</span>) with zero account required.
              Copy your Base JSON from <strong>Base → JSON Editor</strong> anytime if you want a
              portable backup.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[#E8E5DD] bg-[#F7F6F2] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBaseSetup();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D3CFC4] bg-white px-3 py-2 text-xs font-medium text-[#161615] transition hover:bg-[#F1EFEA]"
          >
            <FileUp className="h-3.5 w-3.5 text-[#1B4332]" />
            Open Base Setup
          </button>
          <button
            type="button"
            id="close-help-modal-btn"
            onClick={onClose}
            className="rounded-lg bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#143326]"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
