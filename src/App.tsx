import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Copy,
  Cpu,
  Download,
  Eye,
  FileText,
  FileUp,
  FolderOpen,
  KeyRound,
  Loader2,
  MessageSquareText,
  Plus,
  RotateCcw,
  Scissors,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  BULLET_MAX_CHARS,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODELS,
  SUMMARY_MAX_CHARS,
  buildPdfFilename,
  computeResumeMetrics,
  type ChatMessage,
  type GeminiModelId,
  type PageSize,
  type ResumeData,
  type TailoredVersion,
} from "../shared/resume.ts";
import {
  editResumeViaChat,
  fetchApiHealth,
  tailorResume,
  trimResumeToOnePage,
  type HealthResponse,
} from "./lib/api.ts";
import {
  loadActiveVersionId,
  loadBaseResume,
  loadSelectedModel,
  loadTailoredVersions,
  saveActiveVersionId,
  saveBaseResume,
  saveSelectedModel,
  saveTailoredVersions,
} from "./lib/storage.ts";
import { renderAutoFitPdf, type AutoFitResult } from "./pdf/autoFitEngine.ts";

const PdfPreviewPane = lazy(() =>
  import("./components/PdfPreviewPane.tsx").then((m) => ({ default: m.PdfPreviewPane }))
);
const ApiKeyModal = lazy(() =>
  import("./components/ApiKeyModal.tsx").then((m) => ({ default: m.ApiKeyModal }))
);
const BaseResumeModal = lazy(() =>
  import("./components/BaseResumeModal.tsx").then((m) => ({ default: m.BaseResumeModal }))
);
const HelpModal = lazy(() =>
  import("./components/HelpModal.tsx").then((m) => ({ default: m.HelpModal }))
);
const HybridImportModal = lazy(() =>
  import("./components/HybridImportModal.tsx").then((m) => ({ default: m.HybridImportModal }))
);

function createNewVersion(baseResume: ResumeData): TailoredVersion {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    company: "",
    role: baseResume.header.title || "",
    jobDescription: "",
    resume: structuredClone(baseResume),
    chatHistory: [],
    pageSize: "LETTER",
    createdAt: now,
    updatedAt: now,
  };
}

export default function App() {
  const [baseResume, setBaseResume] = useState<ResumeData | null>(() => loadBaseResume());
  const [versions, setVersions] = useState<TailoredVersion[]>(() => {
    const stored = loadTailoredVersions();
    if (stored.length > 0) return stored;
    const savedBase = loadBaseResume();
    return savedBase ? [createNewVersion(savedBase)] : [];
  });
  const [activeVersionId, setActiveVersionId] = useState<string>(() => {
    const savedId = loadActiveVersionId();
    const stored = loadTailoredVersions();
    if (savedId && stored.some((v) => v.id === savedId)) return savedId;
    return stored[0]?.id ?? "";
  });

  const activeVersion = useMemo(() => {
    if (versions.length === 0) return null;
    return versions.find((v) => v.id === activeVersionId) ?? versions[0];
  }, [versions, activeVersionId]);

  useEffect(() => {
    saveTailoredVersions(versions);
  }, [versions]);

  useEffect(() => {
    saveActiveVersionId(activeVersion?.id ?? null);
  }, [activeVersion?.id]);

  // API health, model preference, & optional in-memory session key
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [sessionApiKey, setSessionApiKey] = useState("");
  const [selectedModel, setSelectedModel] = useState<GeminiModelId>(() => loadSelectedModel());
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);

  // Modals, mobile tab, & UI panels
  const [mobileTab, setMobileTab] = useState<"editor" | "preview">("editor");
  const [isBaseModalOpen, setIsBaseModalOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isHybridModalOpen, setIsHybridModalOpen] = useState(false);
  const [isVersionsOpen, setIsVersionsOpen] = useState(false);
  const [isJdExpanded, setIsJdExpanded] = useState(true);

  useEffect(() => {
    saveSelectedModel(selectedModel);
  }, [selectedModel]);

  // Chat & operation states
  const [chatInput, setChatInput] = useState("");
  const [isTailoring, setIsTailoring] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isTrimming, setIsTrimming] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [undoStacks, setUndoStacks] = useState<Record<string, ResumeData[]>>({});

  // Live Auto-Fit PDF state
  const [autoFit, setAutoFit] = useState<AutoFitResult | null>(null);
  const [isRenderingPdf, setIsRenderingPdf] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const desktopVersionsRef = useRef<HTMLDivElement | null>(null);
  const mobileVersionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetchApiHealth()
      .then(setHealth)
      .catch(() =>
        setHealth({ ok: false, geminiConfigured: false, model: DEFAULT_GEMINI_MODEL })
      );
  }, []);

  // Close versions dropdown when clicking outside either mobile or desktop trigger
  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      const insideDesktop = desktopVersionsRef.current?.contains(target);
      const insideMobile = mobileVersionsRef.current?.contains(target);
      if (!insideDesktop && !insideMobile) {
        setIsVersionsOpen(false);
      }
    }
    if (isVersionsOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      return () => document.removeEventListener("mousedown", handleOutsideClick);
    }
  }, [isVersionsOpen]);

  // Auto-scroll chat log when new messages arrive
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeVersion?.chatHistory.length]);

  // Re-run deterministic Auto-Fit 1-Page PDF Engine whenever active resume or page size changes
  const activeResume = activeVersion?.resume ?? null;
  const activePageSize = activeVersion?.pageSize ?? "LETTER";

  useEffect(() => {
    if (!activeResume) return;

    const controller = new AbortController();

    const timer = window.setTimeout(() => {
      setIsRenderingPdf(true);
      renderAutoFitPdf(activeResume, activePageSize, controller.signal)
        .then((result) => {
          if (controller.signal.aborted || !result) return;
          setAutoFit(result);
        })
        .catch((err) => {
          if (!controller.signal.aborted) {
            console.error("Auto-fit PDF render failed:", err);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsRenderingPdf(false);
          }
        });
    }, 120);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeResume, activePageSize]);

  const currentAutoFit = activeResume ? autoFit : null;

  const updateActiveVersion = useCallback(
    (updater: (prev: TailoredVersion) => TailoredVersion) => {
      if (!activeVersion) return;
      const targetId = activeVersion.id;
      setVersions((prev) =>
        prev.map((v) => (v.id === targetId ? { ...updater(v), updatedAt: Date.now() } : v))
      );
    },
    [activeVersion]
  );

  function pushUndoSnapshot(versionId: string, snapshot: ResumeData) {
    setUndoStacks((prev) => {
      const existing = prev[versionId] ?? [];
      return {
        ...prev,
        [versionId]: [...existing.slice(-14), structuredClone(snapshot)],
      };
    });
  }

  function handleUndo() {
    if (!activeVersion) return;
    const stack = undoStacks[activeVersion.id] ?? [];
    if (stack.length === 0) return;

    const previousResume = stack[stack.length - 1];
    setUndoStacks((prev) => ({
      ...prev,
      [activeVersion.id]: stack.slice(0, -1),
    }));
    updateActiveVersion((v) => ({
      ...v,
      resume: previousResume,
    }));
  }

  function handleSaveBaseResume(nextBase: ResumeData) {
    saveBaseResume(nextBase);
    setBaseResume(nextBase);

    if (versions.length === 0) {
      const fresh = createNewVersion(nextBase);
      setVersions([fresh]);
      setActiveVersionId(fresh.id);
      setIsJdExpanded(true);
      return;
    }

    if (
      activeVersion &&
      activeVersion.chatHistory.length === 0 &&
      !activeVersion.jobDescription.trim()
    ) {
      updateActiveVersion((v) => ({
        ...v,
        role: nextBase.header.title || v.role,
        resume: structuredClone(nextBase),
      }));
    }
  }

  function handleNewResume() {
    if (!baseResume) {
      setIsVersionsOpen(false);
      setIsBaseModalOpen(true);
      return;
    }
    const fresh = createNewVersion(baseResume);
    setVersions((prev) => [fresh, ...prev]);
    setActiveVersionId(fresh.id);
    setIsJdExpanded(true);
    setMobileTab("editor");
    setActionError(null);
    setIsVersionsOpen(false);
  }

  function handleDeleteVersion(id: string) {
    setVersions((prev) => {
      const filtered = prev.filter((v) => v.id !== id);
      if (filtered.length === 0) {
        if (baseResume) {
          const replacement = createNewVersion(baseResume);
          setActiveVersionId(replacement.id);
          return [replacement];
        }
        setActiveVersionId("");
        return [];
      }
      if (id === activeVersion?.id) {
        setActiveVersionId(filtered[0].id);
      }
      return filtered;
    });
  }

  function handleApiError(err: unknown) {
    const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
    if (code === "MISSING_API_KEY") {
      setIsApiKeyModalOpen(true);
    }
    setActionError(err instanceof Error ? err.message : "Something went wrong.");
  }

  function handleImportHybridTailored(imported: {
    resume: ResumeData;
    company?: string;
    role?: string;
    rationale?: string;
  }) {
    if (!activeVersion) return;
    setActionError(null);
    pushUndoSnapshot(activeVersion.id, activeVersion.resume);

    const nextCompany = imported.company || activeVersion.company || "Target";
    const nextRole =
      imported.role || imported.resume.header.title || activeVersion.role || "Role";
    const rationaleText =
      imported.rationale ||
      "Imported tailored resume from Gemini App and auto-fitted to 1 page.";

    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: `Imported from Gemini App for ${nextCompany} — ${nextRole}.\n${rationaleText}`,
      timestamp: Date.now(),
    };

    updateActiveVersion((v) => ({
      ...v,
      company: nextCompany,
      role: nextRole,
      resume: imported.resume,
      chatHistory: [...v.chatHistory, assistantMsg],
    }));

    setIsJdExpanded(false);
  }

  async function handleGenerateTailored() {
    if (!activeVersion) return;
    setActionError(null);

    if (activeVersion.jobDescription.trim().length < 30) {
      setActionError("Paste a job description (at least 30 characters) before generating.");
      return;
    }

    const sourceBase = baseResume ?? activeVersion.resume;
    setIsTailoring(true);

    try {
      const result = await tailorResume(
        {
          baseResume: sourceBase,
          jobDescription: activeVersion.jobDescription,
          pageSize: activeVersion.pageSize,
          model: selectedModel,
        },
        sessionApiKey
      );

      pushUndoSnapshot(activeVersion.id, activeVersion.resume);

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: `Tailored for ${result.meta.company} — ${result.meta.role}.\n${result.meta.rationale}`,
        timestamp: Date.now(),
      };

      updateActiveVersion((v) => ({
        ...v,
        company: result.meta.company || v.company,
        role: result.meta.role || v.role,
        resume: result.resume,
        chatHistory: [...v.chatHistory, assistantMsg],
      }));

      setIsJdExpanded(false);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsTailoring(false);
    }
  }

  async function handleSendChatEdit(overridePrompt?: string) {
    if (!activeVersion) return;
    const instruction = (overridePrompt ?? chatInput).trim();
    if (!instruction || isEditing || isTailoring || isTrimming) return;

    setActionError(null);
    setChatInput("");
    setIsEditing(true);

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: instruction,
      timestamp: Date.now(),
    };

    const nextHistory = [...activeVersion.chatHistory, userMsg];
    updateActiveVersion((v) => ({ ...v, chatHistory: nextHistory }));

    try {
      const result = await editResumeViaChat(
        {
          currentResume: activeVersion.resume,
          baseResume: baseResume ?? undefined,
          jobDescription: activeVersion.jobDescription || undefined,
          instruction,
          history: nextHistory,
          model: selectedModel,
        },
        sessionApiKey
      );

      pushUndoSnapshot(activeVersion.id, activeVersion.resume);

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.reply,
        timestamp: Date.now(),
      };

      updateActiveVersion((v) => ({
        ...v,
        resume: result.resume,
        chatHistory: [...v.chatHistory, assistantMsg],
      }));
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsEditing(false);
    }
  }

  async function handleTrimToOnePage() {
    if (!activeVersion || !currentAutoFit || isTrimming) return;
    setActionError(null);
    setIsTrimming(true);

    try {
      const result = await trimResumeToOnePage(
        {
          currentResume: activeVersion.resume,
          pageCount: currentAutoFit.numPages,
          pageSize: activeVersion.pageSize,
          model: selectedModel,
        },
        sessionApiKey
      );

      pushUndoSnapshot(activeVersion.id, activeVersion.resume);

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: `Trimmed to 1 page: ${result.reply}`,
        timestamp: Date.now(),
      };

      updateActiveVersion((v) => ({
        ...v,
        resume: result.resume,
        chatHistory: [...v.chatHistory, assistantMsg],
      }));
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsTrimming(false);
    }
  }

  function handleDownloadPdf() {
    if (!currentAutoFit?.blob || !activeVersion) return;
    const filename = buildPdfFilename(
      activeVersion.resume.header.name,
      activeVersion.company,
      activeVersion.role
    );
    const url = URL.createObjectURL(currentAutoFit.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  const metrics = useMemo(
    () => (activeVersion ? computeResumeMetrics(activeVersion.resume) : null),
    [activeVersion]
  );

  const downloadFilename = activeVersion
    ? buildPdfFilename(
        activeVersion.resume.header.name,
        activeVersion.company,
        activeVersion.role
      )
    : "Resume_Target_Role.pdf";

  const canUndo = Boolean(activeVersion && (undoStacks[activeVersion.id]?.length ?? 0) > 0);
  const apiReady = Boolean(health?.geminiConfigured || sessionApiKey.trim());
  const selectedModelMeta = useMemo(
    () => GEMINI_MODELS.find((m) => m.id === selectedModel) ?? GEMINI_MODELS[0],
    [selectedModel]
  );

  const versionLabel = activeVersion
    ? [activeVersion.company || "New Resume", activeVersion.role].filter(Boolean).join(" · ")
    : "No resume yet";

  const versionsDropdownList = (
    <div className="overflow-hidden rounded-xl border border-[#DFDCD4] bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-[#ECEAE2] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#6B6860]">
        <span>Saved Versions ({versions.length})</span>
        <button
          type="button"
          onClick={handleNewResume}
          className="inline-flex items-center gap-1 text-[#1B4332] hover:underline"
        >
          <Plus className="h-3 w-3" /> New
        </button>
      </div>
      <div className="studio-scroll max-h-64 overflow-y-auto p-1.5">
        {versions.length === 0 ? (
          <div className="px-2.5 py-3 text-xs text-[#6B6860]">
            Save a Base Resume first to create tailored versions.
          </div>
        ) : (
          versions.map((ver) => {
            const isSelected = ver.id === activeVersion?.id;
            return (
              <div
                key={ver.id}
                className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition ${
                  isSelected
                    ? "bg-[#1B4332]/10 font-semibold text-[#143326]"
                    : "text-[#2D2C29] hover:bg-[#F6F5F1]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveVersionId(ver.id);
                    setIsVersionsOpen(false);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate">{ver.company || "Untitled"}</div>
                  <div className="truncate text-[11px] font-normal text-[#6B6860]">
                    {ver.role || "No target role yet"}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteVersion(ver.id)}
                  className="rounded p-1 text-[#8C887E] transition hover:bg-red-50 hover:text-red-600 lg:opacity-0 lg:group-hover:opacity-100"
                  title="Delete version"
                  aria-label={`Delete ${ver.company || "version"}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#F6F5F1] text-[#161615]">
      {/* Studio Header: 1 crisp row on desktop, 2 clean non-overlapping rows on mobile */}
      <header className="z-30 shrink-0 border-b border-[#E3E0D8] bg-white">
        {/* Primary Top Bar */}
        <div className="flex h-12 items-center justify-between gap-1.5 px-3 sm:h-13 sm:gap-2 sm:px-4">
          {/* Left: Brand + Desktop Version Switcher & New Resume */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="flex shrink-0 items-center gap-2 lg:border-r lg:border-[#E8E5DD] lg:pr-2.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1B4332] text-white shadow-xs">
                <FileText className="h-3.5 w-3.5" />
              </div>
              <div className="leading-tight">
                <h1 className="text-sm font-bold tracking-tight text-[#161615]">Folio</h1>
                <p className="hidden text-[10px] font-medium text-[#6B6860] lg:block">
                  1-Page AI Resume Tailor
                </p>
              </div>
            </div>

            {/* Desktop Saved Versions Dropdown */}
            <div ref={desktopVersionsRef} className="relative hidden lg:block">
              <button
                type="button"
                id="versions-switcher-btn"
                onClick={() => setIsVersionsOpen((prev) => !prev)}
                className="inline-flex max-w-[240px] items-center gap-1.5 rounded-lg border border-[#E3E0D8] bg-[#FAFAF8] px-2.5 py-1.5 text-xs font-medium text-[#161615] transition hover:bg-[#F1EFEA]"
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#6B6860]" />
                <span className="truncate">{versionLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6B6860]" />
              </button>

              {isVersionsOpen ? (
                <div className="absolute left-0 top-full z-40 mt-1.5 w-72">
                  {versionsDropdownList}
                </div>
              ) : null}
            </div>

            {/* Desktop New Resume */}
            <button
              type="button"
              id="new-resume-btn"
              onClick={handleNewResume}
              className="hidden shrink-0 items-center gap-1 rounded-lg border border-[#1B4332]/25 bg-[#1B4332]/8 px-2.5 py-1.5 text-xs font-semibold text-[#1B4332] whitespace-nowrap transition hover:bg-[#1B4332]/14 lg:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Resume</span>
            </button>
          </div>

          {/* Right: Compact Action Controls (zero wrapping / zero overlap at 360px+) */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Help / How to Use button */}
            <button
              type="button"
              id="help-modal-btn"
              onClick={() => setIsHelpModalOpen(true)}
              aria-label="How to use Folio"
              title="How to use Folio"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1 rounded-lg border border-[#E3E0D8] bg-white text-xs font-medium text-[#57544E] whitespace-nowrap transition hover:bg-[#F6F5F1] hover:text-[#161615] md:w-auto md:px-2.5"
            >
              <CircleHelp className="h-4 w-4 shrink-0" />
              <span className="hidden md:inline">Help</span>
            </button>

            {/* Mobile New Resume icon button */}
            <button
              type="button"
              id="mobile-new-resume-btn"
              onClick={handleNewResume}
              aria-label="New Resume"
              title="New Resume"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#1B4332]/25 bg-[#1B4332]/8 text-[#1B4332] transition hover:bg-[#1B4332]/14 lg:hidden"
            >
              <Plus className="h-4 w-4" />
            </button>

            <button
              type="button"
              id="base-resume-btn"
              onClick={() => setIsBaseModalOpen(true)}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2 text-xs font-medium whitespace-nowrap transition sm:px-2.5 ${
                baseResume
                  ? "border-[#E3E0D8] bg-white text-[#161615] hover:bg-[#F6F5F1]"
                  : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  baseResume ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span className="sm:hidden">Base</span>
              <span className="hidden sm:inline">
                {baseResume ? "Base Resume" : "Set Up Base"}
              </span>
            </button>

            <button
              type="button"
              id="api-key-status-btn"
              onClick={() => setIsApiKeyModalOpen(true)}
              aria-label="AI Model and API Settings"
              title={`Model: ${selectedModelMeta.label}${apiReady ? " (API Ready)" : " (No API key set)"}`}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1 rounded-lg border text-xs font-medium whitespace-nowrap transition md:w-auto md:px-2.5 ${
                apiReady
                  ? "border-[#E3E0D8] bg-white text-[#161615] hover:bg-[#F6F5F1]"
                  : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              }`}
            >
              {apiReady ? (
                <Cpu className="h-3.5 w-3.5 shrink-0 text-[#1B4332]" />
              ) : (
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-700" />
              )}
              <span className="hidden md:inline">{selectedModelMeta.shortLabel}</span>
            </button>

            {/* Desktop Letter / A4 Selector */}
            {activeVersion ? (
              <div
                className="hidden items-center rounded-lg border border-[#E3E0D8] bg-[#F7F6F2] p-0.5 text-[11px] font-medium lg:flex"
                role="group"
                aria-label="Page Size"
              >
                {(["LETTER", "A4"] as PageSize[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    id={`page-size-${size.toLowerCase()}-btn`}
                    onClick={() => updateActiveVersion((v) => ({ ...v, pageSize: size }))}
                    className={`rounded-md px-2 py-1 transition ${
                      activeVersion.pageSize === size
                        ? "bg-white text-[#161615] shadow-xs"
                        : "text-[#6B6860] hover:text-[#161615]"
                    }`}
                  >
                    {size === "LETTER" ? "Letter" : "A4"}
                  </button>
                ))}
              </div>
            ) : null}

            {/* One-Click Download PDF */}
            <button
              type="button"
              id="download-pdf-btn"
              onClick={handleDownloadPdf}
              disabled={!currentAutoFit?.blob}
              title={currentAutoFit?.blob ? `Download ${downloadFilename}` : "Add a resume to download PDF"}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#1B4332] px-2.5 text-xs font-semibold text-white whitespace-nowrap shadow-xs transition hover:bg-[#143326] disabled:cursor-not-allowed disabled:opacity-45 sm:px-3.5"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">PDF</span>
              <span className="hidden sm:inline">Download PDF</span>
            </button>
          </div>
        </div>

        {/* Mobile Sub-Header: Version Switcher + Dedicated [Edit | PDF] Switcher */}
        <div className="flex items-center justify-between gap-2 border-t border-[#ECEAE2] bg-[#F7F6F2] px-3 py-1.5 lg:hidden">
          <div ref={mobileVersionsRef} className="relative min-w-0 flex-1">
            <button
              type="button"
              id="mobile-versions-switcher-btn"
              onClick={() => setIsVersionsOpen((prev) => !prev)}
              className="flex w-full min-w-0 items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-white px-2.5 py-1.5 text-xs font-medium text-[#161615] transition hover:bg-[#FAFAF8]"
            >
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#6B6860]" />
              <span className="min-w-0 flex-1 truncate text-left">{versionLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6B6860]" />
            </button>

            {isVersionsOpen ? (
              <div className="fixed inset-x-3 top-[92px] z-50 sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-1.5 sm:w-72">
                {versionsDropdownList}
              </div>
            ) : null}
          </div>

          {/* Mobile Segmented Editor / Live PDF Toggle */}
          <div
            className="flex shrink-0 items-center rounded-lg border border-[#DFDCD4] bg-white p-0.5 text-xs font-medium"
            role="tablist"
            aria-label="Workspace View"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === "editor"}
              id="mobile-tab-editor"
              onClick={() => setMobileTab("editor")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 whitespace-nowrap transition ${
                mobileTab === "editor"
                  ? "bg-[#161615] text-white shadow-2xs"
                  : "text-[#57544E] hover:text-[#161615]"
              }`}
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === "preview"}
              id="mobile-tab-preview"
              onClick={() => setMobileTab("preview")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 whitespace-nowrap transition ${
                mobileTab === "preview"
                  ? "bg-[#161615] text-white shadow-2xs"
                  : "text-[#57544E] hover:text-[#161615]"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>PDF</span>
              {currentAutoFit ? (
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono-code text-[10px] font-semibold ${
                    currentAutoFit.overflow
                      ? "bg-amber-400 text-amber-950"
                      : mobileTab === "preview"
                        ? "bg-emerald-500/25 text-emerald-200"
                        : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {currentAutoFit.numPages}/1
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:grid-cols-[minmax(360px,44%)_1fr]">
        {/* Left Panel: Onboarding Empty State OR Job Description + Chat-Based Editor */}
        <aside
          className={`${
            mobileTab === "editor" ? "flex" : "hidden"
          } min-h-0 flex-1 flex-col overflow-hidden bg-[#FAFAF8] lg:flex lg:border-r lg:border-[#E3E0D8]`}
        >
          {!activeVersion ? (
            <div className="studio-scroll flex flex-1 flex-col items-center justify-center overflow-y-auto p-5">
              <div className="w-full max-w-md rounded-2xl border border-[#E3E0D8] bg-white p-5 shadow-xs sm:p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B4332]/10 text-[#1B4332]">
                  <FileUp className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-[#161615]">
                  Add your base resume to begin
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#57544E]">
                  Upload your existing resume (PDF, TXT, MD, or JSON) or paste plain text once.
                  Folio parses it into structured JSON saved in your browser so you can tailor
                  strict 1-page resumes to any job description.
                </p>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    id="empty-setup-base-btn"
                    onClick={() => setIsBaseModalOpen(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1B4332] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#143326]"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    Set Up Base Resume
                  </button>
                  <button
                    type="button"
                    id="empty-open-help-btn"
                    onClick={() => setIsHelpModalOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#FAFAF8] px-4 py-2.5 text-xs font-medium text-[#161615] transition hover:bg-[#F1EFEA]"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#1B4332]" />
                    How to Use
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile-only Overflow Strip */}
              {currentAutoFit?.overflow ? (
                <div className="flex items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 lg:hidden">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span className="truncate font-medium">
                      Overflow ({currentAutoFit.numPages} pages)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleTrimToOnePage()}
                    disabled={isTrimming}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                  >
                    {isTrimming ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Scissors className="h-3 w-3" />
                    )}
                    {isTrimming ? "Trimming…" : "Trim to 1 Page"}
                  </button>
                </div>
              ) : null}

              {/* Target Metadata Strip */}
              <div className="grid shrink-0 grid-cols-2 gap-2 border-b border-[#ECEAE2] bg-white px-3 py-2 sm:px-4 sm:py-2.5">
                <div className="min-w-0">
                  <label
                    htmlFor="target-company-input"
                    className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-[#7A766D]"
                  >
                    Company
                  </label>
                  <input
                    id="target-company-input"
                    type="text"
                    value={activeVersion.company}
                    onChange={(e) =>
                      updateActiveVersion((v) => ({ ...v, company: e.target.value }))
                    }
                    placeholder="Target company"
                    className="w-full rounded-md border border-[#E3E0D8] bg-[#FAFAF8] px-2.5 py-1.5 text-base font-medium text-[#161615] focus:border-[#1B4332] focus:bg-white focus:outline-none sm:py-1 sm:text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="target-role-input"
                    className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-[#7A766D]"
                  >
                    Target Role
                  </label>
                  <input
                    id="target-role-input"
                    type="text"
                    value={activeVersion.role}
                    onChange={(e) =>
                      updateActiveVersion((v) => ({ ...v, role: e.target.value }))
                    }
                    placeholder="Target role title"
                    className="w-full rounded-md border border-[#E3E0D8] bg-[#FAFAF8] px-2.5 py-1.5 text-base font-medium text-[#161615] focus:border-[#1B4332] focus:bg-white focus:outline-none sm:py-1 sm:text-xs"
                  />
                </div>
              </div>

              {/* Collapsible Job Description Panel */}
              <div className="shrink-0 border-b border-[#E3E0D8] bg-white">
                <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5">
                  <button
                    type="button"
                    id="toggle-jd-panel-btn"
                    onClick={() => setIsJdExpanded((prev) => !prev)}
                    className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#161615]"
                  >
                    <span className="whitespace-nowrap">Job Description</span>
                    {activeVersion.jobDescription.trim() ? (
                      <span className="rounded-full bg-[#F1EFEA] px-2 py-0.5 font-mono-code text-[10px] font-normal text-[#57544E] whitespace-nowrap">
                        {activeVersion.jobDescription.trim().length} chars
                      </span>
                    ) : null}
                    {isJdExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#6B6860]" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6B6860]" />
                    )}
                  </button>
                </div>

                {isJdExpanded ? (
                  <div className="space-y-2 px-3 pb-3 sm:space-y-2.5 sm:px-4 sm:pb-3.5">
                    <textarea
                      id="job-description-textarea"
                      value={activeVersion.jobDescription}
                      onChange={(e) =>
                        updateActiveVersion((v) => ({
                          ...v,
                          jobDescription: e.target.value,
                        }))
                      }
                      rows={4}
                      placeholder="Paste plain job description text from LinkedIn or the company careers page…"
                      className="studio-scroll w-full resize-none rounded-xl border border-[#DDDAD1] bg-[#FAFAF8] px-3 py-2 text-base leading-relaxed text-[#161615] placeholder:text-[#9A968C] focus:border-[#1B4332] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4332]/12 sm:py-2.5 sm:text-xs"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 flex-1 truncate text-[11px] text-[#6B6860]">
                        {baseResume ? `Base: ${baseResume.header.name}` : "No base resume saved"}
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          id="hybrid-tailor-btn"
                          onClick={() => setIsHybridModalOpen(true)}
                          disabled={activeVersion.jobDescription.trim().length < 30}
                          title="Copy prompt for Gemini App (Neon High) and paste JSON back"
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#1B4332]/30 bg-white px-2.5 py-2 text-xs font-semibold text-[#1B4332] whitespace-nowrap transition hover:bg-[#1B4332]/6 disabled:cursor-not-allowed disabled:opacity-45 sm:px-3"
                        >
                          <Copy className="h-3.5 w-3.5 shrink-0" />
                          <span>Gemini App</span>
                        </button>
                        <button
                          type="button"
                          id="generate-tailored-btn"
                          onClick={() => void handleGenerateTailored()}
                          disabled={isTailoring || activeVersion.jobDescription.trim().length < 30}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1B4332] px-3 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-xs transition hover:bg-[#143326] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3.5"
                        >
                          {isTailoring ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {isTailoring ? "Tailoring…" : "Generate"}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Error Banner */}
              {actionError ? (
                <div className="mx-3 mt-2.5 flex shrink-0 items-start justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 sm:mx-4 sm:mt-3 sm:py-2.5">
                  <div className="flex min-w-0 items-start gap-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                    <span className="break-words">{actionError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActionError(null)}
                    className="shrink-0 text-[11px] font-medium text-red-700 hover:underline"
                  >
                    Dismiss
                  </button>
                </div>
              ) : null}

              {/* Chat-Based Iteration Area */}
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-2.5 pb-1 sm:px-4 sm:pt-3 sm:pb-1.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6860] whitespace-nowrap">
                      Live Chat Editor
                    </span>
                    <button
                      type="button"
                      id="chat-model-badge-btn"
                      onClick={() => setIsApiKeyModalOpen(true)}
                      title="Change Gemini API model"
                      className="inline-flex items-center gap-1 rounded-full border border-[#DFDCD4] bg-white px-2 py-0.5 text-[10px] font-medium text-[#44423D] whitespace-nowrap transition hover:border-[#1B4332]/40 hover:text-[#1B4332]"
                    >
                      <Cpu className="h-2.5 w-2.5 text-[#1B4332]" />
                      <span>{selectedModelMeta.shortLabel}</span>
                    </button>
                  </div>
                  {canUndo ? (
                    <button
                      type="button"
                      id="undo-edit-btn"
                      onClick={handleUndo}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[#57544E] transition hover:bg-[#ECEAE2] hover:text-[#161615]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Undo
                    </button>
                  ) : null}
                </div>

                {/* Chat Message Thread */}
                <div className="studio-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-2 sm:px-4">
                  {activeVersion.chatHistory.length === 0 ? (
                    <div className="rounded-xl border border-[#E8E5DD] bg-white p-3 text-xs leading-relaxed text-[#57544E] sm:p-3.5">
                      Paste a job description above and tap <strong>Gemini App</strong> (copy prompt
                      for Neon High &amp; paste back) or <strong>Generate</strong> (API). Use this
                      chat anytime for fast selective edits or 1-page trimming.
                    </div>
                  ) : (
                    activeVersion.chatHistory.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                            msg.role === "user"
                              ? "bg-[#1B4332] text-white"
                              : "border border-[#E6E3DB] bg-white text-[#242320] shadow-2xs"
                          }`}
                        >
                          <p className="whitespace-pre-line">{msg.content}</p>
                          {msg.role === "assistant" ? (
                            <button
                              type="button"
                              onClick={() => setMobileTab("preview")}
                              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B4332] hover:underline lg:hidden"
                            >
                              <Eye className="h-3 w-3" />
                              View Live PDF
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))
                  )}

                  {isEditing ? (
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 rounded-xl border border-[#E6E3DB] bg-white px-3 py-2 text-xs text-[#57544E]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1B4332]" />
                        Applying edit &amp; re-rendering PDF…
                      </div>
                    </div>
                  ) : null}

                  <div ref={chatEndRef} />
                </div>

                {/* Chat Input Composer */}
                <div className="shrink-0 border-t border-[#E8E5DD] bg-white p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendChatEdit();
                    }}
                    className="flex items-end gap-2"
                  >
                    <textarea
                      id="chat-edit-input"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleSendChatEdit();
                        }
                      }}
                      rows={2}
                      placeholder="Ask for a targeted edit…"
                      className="studio-scroll min-w-0 flex-1 resize-none rounded-xl border border-[#DDDAD1] bg-[#FAFAF8] px-3 py-2 text-base leading-snug text-[#161615] placeholder:text-[#9A968C] focus:border-[#1B4332] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4332]/12 sm:text-xs sm:leading-relaxed"
                    />
                    <button
                      type="submit"
                      id="chat-send-btn"
                      disabled={!chatInput.trim() || isEditing || isTailoring || isTrimming}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#161615] text-white transition hover:bg-[#1B4332] disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9"
                      aria-label="Send edit instruction"
                    >
                      {isEditing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </form>

                  {/* Character Budget Telemetry Strip */}
                  {metrics ? (
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono-code text-[#6B6860] sm:mt-2">
                      <div className="flex items-center gap-3">
                        <span className={metrics.summaryOverBudget ? "font-medium text-amber-700" : ""}>
                          Summary {metrics.summaryChars}/{SUMMARY_MAX_CHARS}
                        </span>
                        <span className={metrics.overBudgetBullets > 0 ? "font-medium text-amber-700" : ""}>
                          Bullet {metrics.longestBulletChars}/{BULLET_MAX_CHARS}
                        </span>
                      </div>
                      <span>{metrics.totalBullets} bullets</span>
                    </div>
                  ) : null}
                </div>
              </div>
            </>
          )}
        </aside>

        {/* Right Panel: Live Same-Tab Embedded PDF Preview */}
        <Suspense
          fallback={
            <section
              aria-label="Live PDF Preview"
              className={`${
                mobileTab === "preview" ? "flex flex-1" : "hidden lg:flex"
              } h-full min-h-0 items-center justify-center bg-[#E7E4DD] text-sm text-[#6B6860]`}
            >
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1B4332]" />
              Loading PDF viewer…
            </section>
          }
        >
          <PdfPreviewPane
            className={mobileTab === "preview" ? "flex flex-1" : "hidden lg:flex"}
            hasResume={Boolean(activeVersion)}
            autoFit={currentAutoFit}
            isRendering={isRenderingPdf}
            isTrimming={isTrimming}
            pageSize={activeVersion?.pageSize ?? "LETTER"}
            filename={downloadFilename}
            onChangePageSize={(size) => updateActiveVersion((v) => ({ ...v, pageSize: size }))}
            onTrimToOnePage={() => void handleTrimToOnePage()}
            onOpenBaseSetup={() => setIsBaseModalOpen(true)}
          />
        </Suspense>
      </main>

      {/* Lazy-Loaded Modals */}
      <Suspense fallback={null}>
        {isBaseModalOpen ? (
          <BaseResumeModal
            key="base-open"
            open={isBaseModalOpen}
            baseResume={baseResume}
            sessionApiKey={sessionApiKey}
            selectedModel={selectedModel}
            onSave={handleSaveBaseResume}
            onClose={() => setIsBaseModalOpen(false)}
            onNeedApiKey={() => setIsApiKeyModalOpen(true)}
          />
        ) : null}

        {isApiKeyModalOpen ? (
          <ApiKeyModal
            key={`api-${selectedModel}-${sessionApiKey ? "set" : "empty"}`}
            open={isApiKeyModalOpen}
            serverConfigured={Boolean(health?.geminiConfigured)}
            sessionApiKey={sessionApiKey}
            selectedModel={selectedModel}
            onSelectModel={setSelectedModel}
            onSaveSessionKey={setSessionApiKey}
            onClose={() => setIsApiKeyModalOpen(false)}
          />
        ) : null}

        {isHybridModalOpen && activeVersion ? (
          <HybridImportModal
            key={`hybrid-${activeVersion.id}`}
            open={isHybridModalOpen}
            baseResume={baseResume ?? activeVersion.resume}
            jobDescription={activeVersion.jobDescription}
            pageSize={activeVersion.pageSize}
            onImport={handleImportHybridTailored}
            onClose={() => setIsHybridModalOpen(false)}
          />
        ) : null}

        {isHelpModalOpen ? (
          <HelpModal
            open={isHelpModalOpen}
            onClose={() => setIsHelpModalOpen(false)}
            onOpenBaseSetup={() => setIsBaseModalOpen(true)}
          />
        ) : null}
      </Suspense>
    </div>
  );
}
