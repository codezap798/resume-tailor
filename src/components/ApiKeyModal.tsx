import { useState } from "react";
import { Check, Cpu, KeyRound, ShieldCheck, Sparkles, X } from "lucide-react";
import { GEMINI_MODELS, type GeminiModelId } from "../../shared/resume.ts";

interface ApiKeyModalProps {
  open: boolean;
  serverConfigured: boolean;
  sessionApiKey: string;
  selectedModel: GeminiModelId;
  onSelectModel: (model: GeminiModelId) => void;
  onSaveSessionKey: (key: string) => void;
  onClose: () => void;
}

export function ApiKeyModal({
  open,
  serverConfigured,
  sessionApiKey,
  selectedModel,
  onSelectModel,
  onSaveSessionKey,
  onClose,
}: ApiKeyModalProps) {
  const [draftKey, setDraftKey] = useState(sessionApiKey);
  const [draftModel, setDraftModel] = useState<GeminiModelId>(selectedModel);

  if (!open) return null;

  function handleSave() {
    onSelectModel(draftModel);
    if (!serverConfigured) {
      onSaveSessionKey(draftKey.trim());
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#DFDCD4] bg-[#FDFCFA] shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E5DD] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#1B4332]" />
            <h2 id="api-key-modal-title" className="text-sm font-semibold text-[#161615]">
              AI Model &amp; API Settings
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
          {/* Model Selection */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-semibold text-[#161615]">
                Gemini API Model (Live Chat, Trim &amp; 1-Tap)
              </span>
            </div>
            <div className="space-y-2" role="radiogroup" aria-label="Select Gemini API model">
              {GEMINI_MODELS.map((option) => {
                const selected = draftModel === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    id={`model-option-${option.id}`}
                    onClick={() => setDraftModel(option.id)}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition ${
                      selected
                        ? "border-[#1B4332] bg-[#1B4332]/6 ring-1 ring-[#1B4332]/25"
                        : "border-[#E3E0D8] bg-white hover:border-[#CBC6BA] hover:bg-[#FAFAF8]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#161615]">{option.label}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            option.tier === "free"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {option.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-[#57544E]">
                        {option.description}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-[#1B4332] bg-[#1B4332] text-white"
                          : "border-[#CBC6BA] bg-white"
                      }`}
                    >
                      {selected ? <Check className="h-2.5 w-2.5" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hybrid Tip Banner */}
          <div className="flex items-start gap-2.5 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] p-3 text-[11px] text-[#44423D]">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B4332]" />
            <div>
              <strong className="text-[#161615]">Hybrid Workflow Tip:</strong> Use{" "}
              <strong>Gemini App</strong> (Copy Prompt → Paste JSON) to draft with{" "}
              <strong>Gemini 4 Neon High</strong> on your Pro subscription at $0 extra cost, then
              use a free-tier API key here for quick <strong>Live Chat</strong> edits and{" "}
              <strong>Trim to 1 Page</strong>.
            </div>
          </div>

          {/* API Key Status / Input */}
          <div className="border-t border-[#ECEAE2] pt-3.5">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-[#161615]">
              <KeyRound className="h-3.5 w-3.5 text-[#1B4332]" />
              <span>API Key Status</span>
            </div>

            {serverConfigured ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">Cloudflare Worker Secret Active</p>
                  <p className="mt-0.5 text-[11px] text-emerald-800">
                    <span className="font-mono-code">GEMINI_API_KEY</span> is securely stored in the
                    Worker environment. Live Chat and Auto-Trim run automatically.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="session-gemini-key-input"
                    className="mb-1.5 block font-medium text-[#161615]"
                  >
                    Temporary Session API Key (Memory Only)
                  </label>
                  <input
                    id="session-gemini-key-input"
                    type="password"
                    value={draftKey}
                    onChange={(e) => setDraftKey(e.target.value)}
                    placeholder="AIza..."
                    className="font-mono-code w-full rounded-xl border border-[#DDDAD1] bg-white px-3 py-2.5 text-base text-[#161615] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15 sm:py-2 sm:text-xs"
                  />
                  <p className="mt-1.5 text-[11px] text-[#6B6860]">
                    Get a free key at{" "}
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[#1B4332] underline"
                    >
                      aistudio.google.com/apikey
                    </a>
                    . Kept in memory for this tab only — never saved to{" "}
                    <span className="font-mono-code">localStorage</span>.
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-950">
                  <p className="font-semibold">For permanent mobile access (never re-paste)</p>
                  <p className="mt-0.5">
                    Add <span className="font-mono-code">GEMINI_API_KEY</span> under{" "}
                    <strong>Cloudflare Dashboard → Workers → resume-tailor → Settings → Secrets</strong>.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E8E5DD] bg-[#F7F6F2] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#57544E] hover:bg-[#EAE7DF]"
          >
            Cancel
          </button>
          <button
            type="button"
            id="save-session-key-btn"
            onClick={handleSave}
            className="rounded-lg bg-[#1B4332] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143326] sm:py-1.5"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
