"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Crown,
  GripHorizontal,
  Link2,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  Settings,
  Terminal,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { ProUpgradeModal } from "@/components/pro/ProUpgradeModal";
import { useMyTube } from "@/context/MyTubeProvider";
import {
  executeWithPistonPrimary,
  type CodeExecutionResult,
  type WorkspaceExecutionLanguage,
} from "@/lib/codeRunner";
import { SANITIZED_MESSAGES, getSanitizedErrorMessage } from "@/lib/utils/formatError";
import {
  WORKSPACE_SNIPPET_CONFIG,
  type CodeSnippetChip,
} from "@/lib/workspaceSnippets";

type WorkspaceLang = WorkspaceExecutionLanguage;

const WORKSPACE_LANGS = WORKSPACE_SNIPPET_CONFIG;

const AUTO_CLOSE_PAIRS: Record<string, string> = {
  "(": ")",
  "{": "}",
  "[": "]",
  '"': '"',
  "'": "'",
};

const CLOSING_PAIR_CHARS = new Set(Object.values(AUTO_CLOSE_PAIRS));

const LANG_ORDER: WorkspaceLang[] = [
  "javascript",
  "typescript",
  "python",
  "php",
  "cpp",
  "java",
  "go",
  "rust",
];
const CODE_KEY_PREFIX = "mytube:ws_code:v1:";
const META_STORAGE_KEY = "mytube:ws_meta:v1";

function GoogleMark() {
  return (
    <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.05 1.15-3.11 0-5.75-2.1-6.69-4.92H1.3v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.31 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4.01-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.3 6.6l4.01 3.1C6.25 6.87 8.89 4.77 12 4.77z"
      />
    </svg>
  );
}

interface ParsedYouTubeTarget {
  type: "video" | "playlist";
  id: string;
  startSeconds: number;
}

function parseTimestampSeconds(rawValue: string | null): number {
  if (!rawValue) return 0;
  const trimmed = rawValue.trim().toLowerCase();
  if (/^\d+s?$/.test(trimmed)) {
    return Math.max(0, Number.parseInt(trimmed, 10) || 0);
  }
  const hms = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (!hms) return 0;
  const h = Number.parseInt(hms[1] ?? "0", 10) || 0;
  const m = Number.parseInt(hms[2] ?? "0", 10) || 0;
  const s = Number.parseInt(hms[3] ?? "0", 10) || 0;
  return h * 3600 + m * 60 + s;
}

function parseYouTubeUrlOrId(rawInput: string): ParsedYouTubeTarget | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return { type: "video", id: trimmed, startSeconds: 0 };
  }

  let startSeconds = 0;
  const timeMatch = trimmed.match(/[?&#](?:t|start)=([0-9hms]+)/i);
  if (timeMatch?.[1]) {
    startSeconds = parseTimestampSeconds(timeMatch[1]);
  }

  // Direct regex matching for all common YouTube URL formats
  const videoRegex =
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([a-zA-Z0-9_-]{11})/i;
  const videoMatch = trimmed.match(videoRegex);
  if (videoMatch?.[1]) {
    return { type: "video", id: videoMatch[1], startSeconds };
  }

  const listRegex = /[?&]list=([a-zA-Z0-9_-]{10,})/i;
  const listMatch = trimmed.match(listRegex);
  if (listMatch?.[1]) {
    return { type: "playlist", id: listMatch[1], startSeconds: 0 };
  }

  if (/^(PL|UU|FL|RD|OLAK5uy_)[a-zA-Z0-9_-]{8,}$/.test(trimmed)) {
    return { type: "playlist", id: trimmed, startSeconds: 0 };
  }

  return null;
}

function getInitialCodeMap(): Record<WorkspaceLang, string> {
  return {
    javascript: WORKSPACE_LANGS.javascript.starterCode,
    typescript: WORKSPACE_LANGS.typescript.starterCode,
    python: WORKSPACE_LANGS.python.starterCode,
    php: WORKSPACE_LANGS.php.starterCode,
    cpp: WORKSPACE_LANGS.cpp.starterCode,
    java: WORKSPACE_LANGS.java.starterCode,
    go: WORKSPACE_LANGS.go.starterCode,
    rust: WORKSPACE_LANGS.rust.starterCode,
  };
}

interface PersistedMetaState {
  language: WorkspaceLang;
  mediaType: "video" | "playlist";
  mediaId: string;
  startSeconds: number;
  urlInput: string;
  userLoaded?: boolean;
}

export function ZeroScrollWorkspace() {
  const {
    hydrated: providerHydrated,
    user,
    isPro,
    isAdmin,
    runsRemaining,
    dailyRunsLimit,
    isAuthLoading,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutUser,
    setProModalOpen,
    consumeCodeRun,
  } = useMyTube();

  const [mounted, setMounted] = useState(false);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const [language, setLanguage] = useState<WorkspaceLang>("javascript");
  const [codeByLang, setCodeByLang] =
    useState<Record<WorkspaceLang, string>>(getInitialCodeMap);

  const [mediaType, setMediaType] = useState<"video" | "playlist">("video");
  const [mediaId, setMediaId] = useState<string>("");
  const [startSeconds, setStartSeconds] = useState<number>(0);
  const [urlInput, setUrlInput] = useState<string>("");
  const [userLoadedMedia, setUserLoadedMedia] = useState(false);
  const [urlFeedback, setUrlFeedback] = useState<string | null>(null);

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CodeExecutionResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [terminalPct, setTerminalPct] = useState<number>(36);
  const [draggingTerminal, setDraggingTerminal] = useState(false);

  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Close Google account dropdown on outside click or Escape
  useEffect(() => {
    if (!accountMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  // Track visualViewport height so opening mobile keyboard keeps 100vh lock intact
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const syncViewport = () => {
      setViewportHeight(Math.round(vv.height));
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    };
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
  }, []);

  // Restore independent per-language code snippets & metadata cleanly on mount
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        const metaRaw = window.localStorage.getItem(META_STORAGE_KEY);
        if (metaRaw) {
          const parsed = JSON.parse(metaRaw) as Partial<PersistedMetaState>;
          if (parsed.language && parsed.language in WORKSPACE_LANGS) {
            setLanguage(parsed.language);
          }
          const savedId =
            typeof parsed.mediaId === "string" ? parsed.mediaId.trim() : "";
          const hasExplicitVideo =
            savedId.length > 0 &&
            (parsed.userLoaded === true || savedId !== "SqcY0GlETPk");
          if (hasExplicitVideo) {
            if (parsed.mediaType === "video" || parsed.mediaType === "playlist") {
              setMediaType(parsed.mediaType);
            }
            setMediaId(savedId);
            setUserLoadedMedia(true);
            if (
              typeof parsed.startSeconds === "number" &&
              parsed.startSeconds >= 0
            ) {
              setStartSeconds(parsed.startSeconds);
            }
            if (typeof parsed.urlInput === "string") {
              setUrlInput(parsed.urlInput);
            }
          }
        }

        const loadedCodes = getInitialCodeMap();
        for (const langKey of LANG_ORDER) {
          const savedCode = window.localStorage.getItem(
            `${CODE_KEY_PREFIX}${langKey}`,
          );
          if (typeof savedCode === "string" && savedCode.length > 0) {
            loadedCodes[langKey] = savedCode;
          }
        }
        setCodeByLang(loadedCodes);
      } catch {
        // Ignore storage read issues
      }
      setMounted(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Save metadata independently from per-language code storage
  useEffect(() => {
    if (!mounted) return;
    try {
      const meta: PersistedMetaState = {
        language,
        mediaType,
        mediaId,
        startSeconds,
        urlInput,
        userLoaded: userLoadedMedia,
      };
      window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
    } catch {
      // Ignore quota errors
    }
  }, [
    mounted,
    language,
    mediaType,
    mediaId,
    startSeconds,
    urlInput,
    userLoadedMedia,
  ]);

  // Save active language snippet to its dedicated localStorage key
  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(
        `${CODE_KEY_PREFIX}${language}`,
        codeByLang[language],
      );
    } catch {
      // Ignore quota errors
    }
  }, [mounted, language, codeByLang]);

  // Resizable Editor / Terminal split handler
  useEffect(() => {
    if (!draggingTerminal) return;
    const onMove = (e: PointerEvent) => {
      const pane = rightPaneRef.current;
      if (!pane) return;
      const rect = pane.getBoundingClientRect();
      if (rect.height <= 0) return;
      const pctFromBottom = ((rect.bottom - e.clientY) / rect.height) * 100;
      setTerminalPct(Math.min(65, Math.max(20, Math.round(pctFromBottom))));
    };
    const onUp = () => setDraggingTerminal(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [draggingTerminal]);

  const currentMeta = WORKSPACE_LANGS[language];
  const currentCode = codeByLang[language];

  const embedSrc = useMemo(() => {
    const trimmedId = mediaId.trim();
    if (!trimmedId) return null;
    const base =
      mediaType === "playlist"
        ? `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(trimmedId)}`
        : `https://www.youtube-nocookie.com/embed/${encodeURIComponent(trimmedId)}`;
    const sep = base.includes("?") ? "&" : "?";
    const startParam =
      mediaType === "video" && startSeconds > 0 ? `&start=${startSeconds}` : "";
    return `${base}${sep}rel=0&modestbranding=1&playsinline=1${startParam}`;
  }, [mediaType, mediaId, startSeconds]);

  const handleLoadUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYouTubeUrlOrId(urlInput);
    if (!parsed) {
      setUrlFeedback("Enter a valid YouTube link (watch?v=, youtu.be/, or playlist).");
      window.setTimeout(() => setUrlFeedback(null), 2600);
      return;
    }
    setUrlFeedback(null);
    setMediaType(parsed.type);
    setMediaId(parsed.id);
    setStartSeconds(parsed.startSeconds);
    setUserLoadedMedia(true);
  };

  const handleClearVideo = () => {
    setMediaType("video");
    setMediaId("");
    setStartSeconds(0);
    setUrlInput("");
    setUrlFeedback(null);
    setUserLoadedMedia(false);
  };

  const handleRunCode = async () => {
    if (running) return;
    setRunning(true);
    setResult(null);

    try {
      const allowed = await consumeCodeRun();
      if (!allowed) {
        setRunning(false);
        return;
      }
      const execResult = await executeWithPistonPrimary(language, currentCode);
      setResult(execResult);
    } catch (err) {
      setResult({
        stdout: "",
        stderr: getSanitizedErrorMessage(err, SANITIZED_MESSAGES.runner),
        durationMs: 0,
        isError: true,
      });
    } finally {
      setRunning(false);
    }
  };

  const handleResetCode = () => {
    setCodeByLang((prev) => ({
      ...prev,
      [language]: currentMeta.starterCode,
    }));
    setResult(null);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleInsertSnippet = (chip: CodeSnippetChip) => {
    const el = textareaRef.current;
    const rawStart = el ? el.selectionStart : currentCode.length;
    const rawEnd = el ? el.selectionEnd : currentCode.length;

    const lineStart = currentCode.lastIndexOf("\n", Math.max(0, rawStart - 1)) + 1;
    const currentLineBeforeCursor = currentCode.slice(lineStart, rawStart);
    const baseIndent = currentLineBeforeCursor.match(/^[ \t]*/)?.[0] ?? "";

    // Preserve current line's leading indentation for multi-line snippet blocks
    const snippetLines = chip.code.split("\n");
    const indentedSnippet = snippetLines
      .map((line, index) => (index === 0 ? line : `${baseIndent}${line}`))
      .join("\n");

    const needsLeadingNewline =
      currentLineBeforeCursor.trim().length > 0 &&
      chip.code.includes("\n");
    const prefix = needsLeadingNewline ? `\n${baseIndent}` : "";
    const insertion = `${prefix}${indentedSnippet}`;

    const next = `${currentCode.slice(0, rawStart)}${insertion}${currentCode.slice(rawEnd)}`;
    const nextCursor = Math.max(
      rawStart,
      rawStart + insertion.length - (chip.cursorBackOffset ?? 0)
    );

    setCodeByLang((prev) => ({ ...prev, [language]: next }));
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      target.selectionStart = nextCursor;
      target.selectionEnd = nextCursor;
    });
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (e.key === "Tab") {
      e.preventDefault();
      const next = `${currentCode.slice(0, start)}  ${currentCode.slice(end)}`;
      setCodeByLang((prev) => ({ ...prev, [language]: next }));
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
      return;
    }

    if (
      !e.nativeEvent.isComposing &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      if (e.key === "Backspace" && start === end && start > 0) {
        const prevChar = currentCode[start - 1];
        const nextChar = currentCode[start];
        if (prevChar && AUTO_CLOSE_PAIRS[prevChar] === nextChar) {
          e.preventDefault();
          const next = `${currentCode.slice(0, start - 1)}${currentCode.slice(start + 1)}`;
          setCodeByLang((prev) => ({ ...prev, [language]: next }));
          requestAnimationFrame(() => {
            if (textareaRef.current) {
              textareaRef.current.selectionStart = start - 1;
              textareaRef.current.selectionEnd = start - 1;
            }
          });
          return;
        }
      }

      if (
        CLOSING_PAIR_CHARS.has(e.key) &&
        start === end &&
        currentCode[start] === e.key
      ) {
        e.preventDefault();
        requestAnimationFrame(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = start + 1;
            textareaRef.current.selectionEnd = start + 1;
          }
        });
        return;
      }

      const closingChar = AUTO_CLOSE_PAIRS[e.key];
      if (closingChar) {
        e.preventDefault();
        const selected = currentCode.slice(start, end);
        const next = `${currentCode.slice(0, start)}${e.key}${selected}${closingChar}${currentCode.slice(end)}`;
        const nextStart = start + 1;
        const nextEnd = end + 1;
        setCodeByLang((prev) => ({ ...prev, [language]: next }));
        requestAnimationFrame(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = nextStart;
            textareaRef.current.selectionEnd = nextEnd;
          }
        });
        return;
      }
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const lineStart = currentCode.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const currentLineBeforeCursor = currentCode.slice(lineStart, start);
      const baseIndentMatch = currentLineBeforeCursor.match(/^[ \t]*/);
      const baseIndent = baseIndentMatch?.[0] ?? "";
      const trimmedBefore = currentLineBeforeCursor.trimEnd();
      const extraIndent =
        trimmedBefore.endsWith("{") || trimmedBefore.endsWith(":") ? "  " : "";
      const insertion = `\n${baseIndent}${extraIndent}`;
      const next = `${currentCode.slice(0, start)}${insertion}${currentCode.slice(end)}`;
      const nextCursor = start + insertion.length;

      setCodeByLang((prev) => ({ ...prev, [language]: next }));
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = nextCursor;
          textareaRef.current.selectionEnd = nextCursor;
        }
      });
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void handleRunCode();
    }
  };

  return (
    <div
      data-testid="zero-scroll-workspace"
      style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
      className="flex h-screen h-[100dvh] w-full flex-col overflow-hidden bg-[#0a0a0c] text-[#f4f4f6]"
    >
      {/* Fixed 48px Header Action Bar with >= 36px (h-9) Mobile Touch Targets */}
      <header className="relative z-30 flex h-12 shrink-0 items-center justify-between gap-1 border-b border-zinc-800 bg-[#0a0a0c]/95 px-1.5 sm:gap-2 sm:px-3 md:px-4">
        {/* Brand Logo */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.18)] sm:h-8 sm:w-8">
            <Play className="h-3.5 w-3.5 fill-current" />
          </div>
          <span className="hidden text-xs font-bold tracking-tight text-white md:inline md:text-sm">
            My<span className="text-[#00E5FF]">Tube</span>
          </span>
        </div>

        {/* YouTube URL Input */}
        <form
          onSubmit={handleLoadUrl}
          className="flex min-w-0 flex-1 items-center gap-1 sm:max-w-sm lg:max-w-md sm:gap-1.5"
        >
          <div className="relative min-w-0 flex-1">
            <Link2 className="pointer-events-none absolute left-2 top-1/2 hidden h-3.5 w-3.5 -translate-y-1/2 text-zinc-500 sm:block" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (urlFeedback) setUrlFeedback(null);
              }}
              placeholder="YouTube URL..."
              aria-label="YouTube URL"
              data-testid="header-url-input"
              className={`h-9 w-full min-w-0 rounded-lg border border-zinc-800 bg-[#111116] px-2 text-[11px] text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none sm:pl-7 sm:text-xs ${
                urlInput || mediaId ? "pr-6" : ""
              }`}
            />
            {(urlInput || mediaId) && (
              <button
                type="button"
                onClick={handleClearVideo}
                title="Clear video"
                aria-label="Clear video"
                data-testid="clear-video-btn"
                className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <button
            type="submit"
            data-testid="header-load-btn"
            className="h-9 shrink-0 rounded-lg border border-zinc-700 bg-[#16161d] px-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:border-[#00E5FF]/50 hover:text-[#00E5FF] sm:px-2.5 sm:text-xs"
          >
            Load
          </button>
        </form>

        {/* Language, Run, Google Auth & Pro CTA (>= 36px touch height) */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <select
            aria-label="Programming language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as WorkspaceLang)}
            className="h-9 max-w-[66px] rounded-lg border border-zinc-800 bg-[#111116] px-1 text-[11px] font-medium text-zinc-100 focus:border-[#00E5FF] focus:outline-none sm:max-w-none sm:px-2.5 sm:text-xs"
          >
            {LANG_ORDER.map((langKey) => (
              <option key={langKey} value={langKey}>
                {WORKSPACE_LANGS[langKey].label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunCode()}
            aria-label="Run code"
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#00E5FF] px-2 text-[11px] font-semibold text-[#0a0a0c] shadow-[0_0_16px_rgba(0,229,255,0.22)] transition-opacity hover:opacity-90 disabled:opacity-75 sm:gap-1.5 sm:px-3 sm:text-xs"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span className="sm:hidden">{running ? "..." : "Run"}</span>
            <span className="hidden sm:inline">
              {running ? "⚡ Compiling..." : "Run"}
            </span>
          </button>

          {/* Google Auth Control */}
          {providerHydrated && user ? (
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                aria-label="Account menu"
                data-testid="google-account-button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-700 bg-[#14141c] px-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:border-[#00E5FF]/50 hover:text-white md:px-2 sm:text-xs"
              >
                {user.avatar && failedAvatarUrl !== user.avatar ? (
                  <Image
                    src={user.avatar}
                    alt={user.name}
                    width={22}
                    height={22}
                    onError={() => setFailedAvatarUrl(user.avatar ?? null)}
                    className="h-5.5 w-5.5 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-[#6366F1]/30 text-[11px] font-semibold text-[#c7d2fe]">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden max-w-[90px] truncate lg:inline">
                  {user.name.split(" ")[0]}
                </span>
                <span
                  className={`hidden rounded-full px-1.5 py-0.5 text-[10px] font-semibold md:inline-block ${
                    isPro
                      ? "border border-[#00E5FF]/40 bg-[#00E5FF]/15 text-[#00E5FF]"
                      : "border border-white/[0.1] bg-white/[0.06] text-zinc-300"
                  }`}
                >
                  {isPro ? "Pro" : "Free"}
                </span>
                <ChevronDown className="h-3 w-3 text-zinc-400" />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  data-testid="account-menu"
                  className="absolute right-0 top-full z-50 mt-1.5 w-64 rounded-xl border border-zinc-800 bg-[#101016]/95 p-3 shadow-[0_18px_48px_rgba(0,0,0,0.85)] backdrop-blur-md"
                >
                  <div className="border-b border-white/[0.08] pb-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {user.name}
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isPro
                            ? "border border-[#00E5FF]/40 bg-[#00E5FF]/15 text-[#00E5FF]"
                            : "border border-white/[0.1] bg-white/[0.06] text-zinc-300"
                        }`}
                      >
                        {isPro ? "Pro" : "Free"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                      {user.email}
                    </p>
                    {!isPro && (
                      <p className="mt-1.5 text-[11px] text-zinc-400">
                        Code runs today:{" "}
                        <span className="font-medium text-zinc-200">
                          {runsRemaining}/{dailyRunsLimit} left
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="mt-2 space-y-1">
                    {!isPro && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setProModalOpen(true);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-2.5 py-2 text-left text-xs font-semibold text-[#00E5FF] transition-colors hover:bg-[#00E5FF]/20"
                      >
                        <span className="flex items-center gap-1.5">
                          <Crown className="h-3.5 w-3.5" />
                          <span>Upgrade to Pro</span>
                        </span>
                        <span className="text-[10px] text-zinc-200">599 PKR</span>
                      </button>
                    )}

                    {isAdmin && (
                      <Link
                        href="/admin"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.06] hover:text-[#00E5FF]"
                      >
                        <Settings className="h-3.5 w-3.5 text-[#00E5FF]" />
                        <span>Admin</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      disabled={isAuthLoading}
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void signOutUser();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
                    >
                      <LogOut className="h-3.5 w-3.5 text-zinc-400" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={isAuthLoading}
              onClick={() => void signInWithGoogle()}
              title="Sign in with Google to sync Pro status"
              aria-label="Sign in with Google"
              data-testid="google-signin-button"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-[#14141c] text-[11px] font-medium text-zinc-200 transition-colors hover:border-[#00E5FF]/50 hover:text-white disabled:opacity-50 md:w-auto md:px-2.5 md:text-xs"
            >
              {isAuthLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00E5FF]" />
              ) : (
                <GoogleMark />
              )}
              <span className="hidden md:inline">Sign in with Google</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setProModalOpen(true)}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-2 text-[11px] font-semibold text-[#0a0a0c] transition-opacity hover:opacity-90 sm:px-2.5 sm:text-xs"
          >
            <Crown className="h-3.5 w-3.5" />
            {providerHydrated && isPro ? (
              <span>Pro</span>
            ) : (
              <>
                <span className="sm:hidden">Pro</span>
                <span className="hidden sm:inline">Go Pro</span>
              </>
            )}
          </button>
        </div>
      </header>

      {urlFeedback && (
        <div className="shrink-0 border-b border-amber-500/30 bg-amber-500/10 px-3 py-1 text-center text-[11px] text-amber-200">
          {urlFeedback}
        </div>
      )}

      {providerHydrated && authError && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-red-500/30 bg-red-500/10 px-3 py-1 text-[11px] text-red-200">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-300" />
            <span>{authError}</span>
          </div>
          <button
            type="button"
            onClick={clearAuthError}
            aria-label="Dismiss auth error"
            className="rounded p-0.5 text-red-300 hover:bg-red-500/20 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Strict 50/50 Split Workspace (Vertical on <md, Horizontal on md+) */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        {/* Left / Top Pane: 50% Video Placeholder or Full-Bleed Distraction-Free YouTube Embed */}
        <section className="relative h-1/2 w-full shrink-0 overflow-hidden border-b border-zinc-800 bg-[#0a0a0c] md:h-full md:w-1/2 md:border-b-0 md:border-r">
          {embedSrc ? (
            <iframe
              key={`${mediaType}:${mediaId}:${startSeconds}`}
              src={embedSrc}
              title="MyTube Focus-Mode Tutorial Player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="h-full w-full border-0 bg-black"
            />
          ) : (
            <div
              data-testid="video-placeholder"
              className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_top,rgba(0,229,255,0.12),transparent_62%)] p-3.5 sm:p-6"
            >
              <div className="flex w-full max-w-md flex-col items-center rounded-2xl border border-zinc-800/90 bg-[#101016]/90 p-4 text-center shadow-[0_0_40px_rgba(0,229,255,0.06)] backdrop-blur sm:p-6">
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.2)] sm:mb-3 sm:h-12 sm:w-12">
                  <Video className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                <h2 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                  Paste a YouTube Video or Playlist URL to start
                </h2>
                <p className="mt-1 text-[11px] text-zinc-400 sm:text-xs">
                  Watch distraction-free tutorials alongside the code lab.
                </p>
                <form
                  onSubmit={handleLoadUrl}
                  className="mt-3.5 flex w-full items-center gap-2 sm:mt-4"
                >
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      if (urlFeedback) setUrlFeedback(null);
                    }}
                    placeholder="https://www.youtube.com/watch?v=... or playlist"
                    aria-label="Paste YouTube Video or Playlist URL"
                    data-testid="placeholder-url-input"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-zinc-800 bg-[#0a0a0c] px-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none sm:h-10"
                  />
                  <button
                    type="submit"
                    data-testid="placeholder-load-btn"
                    className="h-9 shrink-0 rounded-lg bg-[#00E5FF] px-3 text-xs font-semibold text-[#0a0a0c] shadow-[0_0_16px_rgba(0,229,255,0.22)] transition-opacity hover:opacity-90 sm:h-10 sm:px-4"
                  >
                    Load Video
                  </button>
                </form>
              </div>
            </div>
          )}
        </section>

        {/* Right / Bottom Pane: 50% Code Editor + Resizable Bottom Terminal */}
        <section
          ref={rightPaneRef}
          style={{ "--terminal-pct": `${terminalPct}%` } as React.CSSProperties}
          className="flex h-1/2 min-h-0 w-full flex-col overflow-hidden bg-[#0a0a0c] md:h-full md:w-1/2"
        >
          {/* Code Editor Toolbar */}
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-zinc-800 bg-[#111116] px-3 text-[11px] text-zinc-400">
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold text-zinc-200">
                {currentMeta.filename}
              </span>
              <span className="hidden text-zinc-500 sm:inline">
                · Tab = 2 spaces · Ctrl+Enter to run
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Link
                href="/editor"
                title="Open Luxury Multi-File Code IDE"
                className="inline-flex items-center gap-1 rounded border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2 py-0.5 text-[11px] font-medium text-[#00E5FF] hover:bg-[#00E5FF]/20"
              >
                <Code2 className="h-3 w-3" />
                <span>Full IDE</span>
              </Link>

              <button
                type="button"
                onClick={handleResetCode}
                title="Reset starter template"
                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#0a0a0c] px-2 py-0.5 text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyCode()}
                title="Copy code"
                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#0a0a0c] px-2 py-0.5 text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Compact <= 32px Horizontally Scrollable Quick-Chip Snippet Bar */}
          <div
            data-testid="snippet-chip-bar"
            role="toolbar"
            aria-label={`${currentMeta.label} quick code snippets`}
            className="scrollbar-none flex h-8 shrink-0 items-center gap-1.5 overflow-x-auto border-b border-zinc-800/80 bg-[#0d0d12] px-2.5"
          >
            {currentMeta.snippets.map((chip) => (
              <button
                key={chip.id}
                type="button"
                data-testid="snippet-chip"
                data-snippet-id={chip.id}
                onPointerDown={(e) => e.preventDefault()}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleInsertSnippet(chip)}
                className="shrink-0 rounded border border-zinc-800 bg-[#14141c] px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-300 transition active:scale-95 hover:border-[#00E5FF]/50 hover:bg-[#00E5FF]/10 hover:text-[#00E5FF]"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Code Textarea Container (localized scroll + bottom caret buffer) */}
          <div className="min-h-0 flex-1 overflow-hidden bg-[#0a0a0c]">
            <textarea
              ref={textareaRef}
              value={currentCode}
              onChange={(e) => {
                const val = e.target.value;
                setCodeByLang((prev) => ({ ...prev, [language]: val }));
              }}
              onKeyDown={handleEditorKeyDown}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={`${currentMeta.label} code editor`}
              style={{ scrollPaddingBottom: "140px" }}
              className="h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-3 pb-36 font-mono text-xs leading-6 text-zinc-100 placeholder:text-zinc-600 focus:outline-none sm:text-[13px]"
            />
          </div>

          {/* Resizable Divider between Editor & Terminal */}
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              setDraggingTerminal(true);
            }}
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize code editor and terminal output"
            className="flex h-2.5 shrink-0 touch-none cursor-row-resize items-center justify-center border-y border-zinc-800 bg-[#111116] transition-colors hover:bg-[#00E5FF]/20"
          >
            <GripHorizontal className="h-3.5 w-3.5 text-zinc-500" />
          </div>

          {/* Bottom Terminal Output Panel (localized scroll only) */}
          <div
            data-testid="terminal-output"
            className="flex h-[var(--terminal-pct)] min-h-0 shrink-0 flex-col overflow-hidden bg-black"
          >
            <div className="flex h-7 shrink-0 items-center justify-between border-b border-zinc-800/80 bg-[#0d0d11] px-3 text-[11px]">
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span className="font-semibold text-zinc-300">Terminal Output</span>
                {result && (
                  <span className="font-mono text-[10px] text-zinc-500">
                    {result.durationMs} ms
                  </span>
                )}
              </div>

              {result && (
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-auto p-3 font-mono text-xs leading-relaxed">
              {running ? (
                <div className="flex items-center gap-2 text-[#00E5FF]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>⚡ Compiling {currentMeta.label}...</span>
                </div>
              ) : !result ? (
                <p className="text-zinc-500">
                  Click &ldquo;Run&rdquo; to execute your {currentMeta.label} code here.
                </p>
              ) : (
                <div className="space-y-2">
                  {result.stdout && (
                    <pre className="whitespace-pre-wrap break-words text-emerald-300">
                      {result.stdout}
                    </pre>
                  )}
                  {result.stderr && (
                    <pre className="whitespace-pre-wrap break-words rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-300">
                      {result.stderr}
                    </pre>
                  )}
                  {!result.stdout && !result.stderr && (
                    <p className="text-zinc-500">Program finished with no output.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <ProUpgradeModal />
    </div>
  );
}
