import { useState } from "react";
import { KeyRound, ShieldCheck, X } from "lucide-react";

interface ApiKeyModalProps {
  open: boolean;
  serverConfigured: boolean;
  sessionApiKey: string;
  onSaveSessionKey: (key: string) => void;
  onClose: () => void;
}

export function ApiKeyModal({
  open,
  serverConfigured,
  sessionApiKey,
  onSaveSessionKey,
  onClose,
}: ApiKeyModalProps) {
  const [draft, setDraft] = useState(sessionApiKey);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#DFDCD4] bg-[#FDFCFA] shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E5DD] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#1B4332]" />
            <h2 id="api-key-modal-title" className="text-sm font-semibold text-[#161615]">
              Gemini API Configuration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6B6860] transition hover:bg-[#F1EFEA]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-4 text-xs leading-relaxed text-[#44423D] sm:p-5">
          {serverConfigured ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">Cloudflare Worker Secret Active</p>
                <p className="mt-0.5 text-emerald-800">
                  <span className="font-mono-code">GEMINI_API_KEY</span> is securely stored in the
                  Worker environment. All AI requests run server-side automatically.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-950">
                <p className="font-semibold">Worker secret not set yet</p>
                <p className="mt-1">
                  For permanent zero-cost hosting, add{" "}
                  <span className="font-mono-code">GEMINI_API_KEY</span> to your Cloudflare Worker
                  secrets:
                </p>
                <pre className="font-mono-code mt-2 overflow-x-auto rounded-lg bg-amber-950/90 px-3 py-2 text-[11px] text-amber-50">
                  npx wrangler secret put GEMINI_API_KEY --name resume-tailor
                </pre>
              </div>

              <div>
                <label
                  htmlFor="session-gemini-key-input"
                  className="mb-1.5 block font-medium text-[#161615]"
                >
                  Optional: Temporary Session Key (Memory Only)
                </label>
                <input
                  id="session-gemini-key-input"
                  type="password"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="AIza..."
                  className="font-mono-code w-full rounded-xl border border-[#DDDAD1] bg-white px-3 py-2.5 text-base text-[#161615] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15 sm:py-2 sm:text-xs"
                />
                <p className="mt-1.5 text-[11px] text-[#6B6860]">
                  Kept only in React state for this tab and sent to your Worker proxy header — never
                  saved to <span className="font-mono-code">localStorage</span>.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E8E5DD] bg-[#F7F6F2] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#57544E] hover:bg-[#EAE7DF]"
          >
            Close
          </button>
          {!serverConfigured ? (
            <button
              type="button"
              id="save-session-key-btn"
              onClick={() => {
                onSaveSessionKey(draft.trim());
                onClose();
              }}
              className="rounded-lg bg-[#1B4332] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#143326] sm:py-1.5"
            >
              Use for This Session
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
