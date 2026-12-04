"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Clock,
  Code2,
  Copy,
  Crown,
  Eraser,
  FolderOpen,
  GripHorizontal,
  Link2,
  Loader2,
  LogOut,
  Play,
  Redo2,
  RotateCcw,
  Settings,
  Terminal,
  Trash2,
  Undo2,
  Video,
  X,
} from "lucide-react";
import { ProUpgradeModal } from "@/components/pro/ProUpgradeModal";
import {
  QuickFileManagerModal,
  type WorkspaceCustomFile,
} from "@/components/workspace/QuickFileManagerModal";
import { useMyTube } from "@/context/MyTubeProvider";
import {
  buildSandboxedHtmlDoc,
  executeWithPistonPrimary,
  type CodeExecutionResult,
  type WorkspaceExecutionLanguage,
} from "@/lib/codeRunner";
import { SANITIZED_MESSAGES, getSanitizedErrorMessage } from "@/lib/utils/formatError";
import {
  WORKSPACE_SNIPPET_CONFIG,
  type CodeSnippetChip,
} from "@/lib/workspaceSnippets";
import { downloadProjectZip, downloadSingleFile } from "@/lib/zipExport";

type WorkspaceLang = WorkspaceExecutionLanguage;
type MobileWorkspaceTab = "video" | "editor" | "output";
type OutputSubTab = "console" | "preview";

interface SandboxConsoleLine {
  id: string;
  level: "log" | "warn" | "error";
  text: string;
}

interface MobileAccessoryKeyDef {
  id: string;
  label: string;
  title: string;
  insert?: string;
  wrapPair?: [string, string];
  action?: "tab" | "undo" | "redo" | "run";
}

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
  "web",
  "javascript",
  "typescript",
  "python",
  "php",
  "cpp",
  "java",
  "go",
  "rust",
];

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

const MOBILE_ACCESSORY_KEYS: MobileAccessoryKeyDef[] = [
  { id: "brace-open", label: "{", title: "Insert {", insert: "{" },
  { id: "brace-close", label: "}", title: "Insert }", insert: "}" },
  { id: "paren-open", label: "(", title: "Insert (", insert: "(" },
  { id: "paren-close", label: ")", title: "Insert )", insert: ")" },
  { id: "bracket-open", label: "[", title: "Insert [", insert: "[" },
  { id: "bracket-close", label: "]", title: "Insert ]", insert: "]" },
  { id: "semi", label: ";", title: "Insert ;", insert: ";" },
  { id: "eq", label: "=", title: "Insert =", insert: "=" },
  { id: "lt", label: "<", title: "Insert <", insert: "<" },
  { id: "gt", label: ">", title: "Insert >", insert: ">" },
  { id: "arrow", label: "=>", title: "Insert =>", insert: "=> " },
  { id: "dquote", label: '"', title: 'Insert "', insert: '"' },
  { id: "squote", label: "'", title: "Insert '", insert: "'" },
  { id: "tab", label: "Tab", title: "Insert 2 spaces", action: "tab" },
  { id: "undo", label: "Undo", title: "Undo", action: "undo" },
  { id: "redo", label: "Redo", title: "Redo", action: "redo" },
  { id: "run", label: "Run Code", title: "Run Code", action: "run" },
];

const CODE_KEY_PREFIX = "mytube:ws_code:v1:";
const META_STORAGE_KEY = "mytube:ws_meta:v1";
const CUSTOM_FILES_STORAGE_KEY = "mytube:ws_files:v1";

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

function formatClockTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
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

function getMonotonicMs(): number {
  return Date.now();
}

function nextSandboxChannelId(seq: number): string {
  return `sbx-${seq}`;
}

function getInitialCodeMap(): Record<WorkspaceLang, string> {
  return {
    web: WORKSPACE_LANGS.web.starterCode,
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

function scrollCaretIntoView(el: HTMLTextAreaElement): void {
  const caretOffset = Math.max(0, el.selectionStart);
  const lineIndex = el.value.slice(0, caretOffset).split("\n").length - 1;
  const lineHeight = 24;
  const caretTop = lineIndex * lineHeight + 12;
  const caretBottom = caretTop + lineHeight;
  const bottomReserve = 150;
  const visibleWindow = Math.max(lineHeight, el.clientHeight - bottomReserve);

  if (caretBottom > el.scrollTop + visibleWindow) {
    el.scrollTo({
      top: Math.max(0, caretBottom - visibleWindow),
      behavior: "smooth",
    });
  } else if (caretTop < el.scrollTop + 12) {
    el.scrollTo({
      top: Math.max(0, caretTop - 12),
      behavior: "smooth",
    });
  }

  el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

interface PersistedMetaState {
  language: WorkspaceLang;
  mediaType: "video" | "playlist";
  mediaId: string;
  startSeconds: number;
  urlInput: string;
  userLoaded?: boolean;
  activeMobileTab?: MobileWorkspaceTab;
  activeCustomFileId?: string | null;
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
  const [activeMobileTab, setActiveMobileTab] = useState<MobileWorkspaceTab>("editor");
  const [outputUnreadState, setOutputUnreadState] = useState<"none" | "ok" | "err">(
    "none",
  );
  const [outputSubTab, setOutputSubTab] = useState<OutputSubTab>("console");

  const [language, setLanguage] = useState<WorkspaceLang>("javascript");
  const [codeByLang, setCodeByLang] =
    useState<Record<WorkspaceLang, string>>(getInitialCodeMap);
  const [customFiles, setCustomFiles] = useState<WorkspaceCustomFile[]>([]);
  const [activeCustomFileId, setActiveCustomFileId] = useState<string | null>(null);
  const [fileManagerOpen, setFileManagerOpen] = useState(false);

  const [mediaType, setMediaType] = useState<"video" | "playlist">("video");
  const [mediaId, setMediaId] = useState<string>("");
  const [startSeconds, setStartSeconds] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [timestampInput, setTimestampInput] = useState<string>("");
  const [urlInput, setUrlInput] = useState<string>("");
  const [userLoadedMedia, setUserLoadedMedia] = useState(false);
  const [urlFeedback, setUrlFeedback] = useState<string | null>(null);

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CodeExecutionResult | null>(null);
  const [sandboxChannelId, setSandboxChannelId] = useState<string>("init");
  const [sandboxLogs, setSandboxLogs] = useState<SandboxConsoleLine[]>([]);
  const [copied, setCopied] = useState(false);
  const [terminalPct, setTerminalPct] = useState<number>(36);
  const [draggingTerminal, setDraggingTerminal] = useState(false);

  const [undoCount, setUndoCount] = useState<number>(0);
  const [redoCount, setRedoCount] = useState<number>(0);

  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const videoIframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastRunTriggerAtRef = useRef<number>(0);
  const sandboxSeqRef = useRef<number>(1);

  const undoStacksRef = useRef<Record<string, string[]>>({});
  const redoStacksRef = useRef<Record<string, string[]>>({});

  const activeCustomFile = useMemo(
    () =>
      activeCustomFileId
        ? customFiles.find((item) => item.id === activeCustomFileId) ?? null
        : null,
    [activeCustomFileId, customFiles],
  );

  const effectiveLanguage: WorkspaceLang = activeCustomFile
    ? activeCustomFile.language
    : language;
  const currentMeta = WORKSPACE_LANGS[effectiveLanguage];
  const currentFilename = activeCustomFile
    ? activeCustomFile.name
    : currentMeta.filename;
  const currentCode = activeCustomFile
    ? activeCustomFile.content
    : codeByLang[language];
  const activeHistoryKey = activeCustomFile
    ? `file:${activeCustomFile.id}`
    : `lang:${language}`;

  const syncHistoryCounts = useCallback((historyKey: string) => {
    setUndoCount(undoStacksRef.current[historyKey]?.length ?? 0);
    setRedoCount(redoStacksRef.current[historyKey]?.length ?? 0);
  }, []);

  const updateActiveCode = useCallback(
    (nextCode: string, recordUndo = true) => {
      const key = activeHistoryKey;
      const previousCode = currentCode;
      if (recordUndo && nextCode !== previousCode) {
        const stack = undoStacksRef.current[key] ?? [];
        stack.push(previousCode);
        if (stack.length > 80) stack.shift();
        undoStacksRef.current[key] = stack;
        redoStacksRef.current[key] = [];
        syncHistoryCounts(key);
      }

      if (activeCustomFile) {
        const targetId = activeCustomFile.id;
        setCustomFiles((prev) =>
          prev.map((item) =>
            item.id === targetId
              ? { ...item, content: nextCode, updatedAt: Date.now() }
              : item,
          ),
        );
      } else {
        setCodeByLang((prev) => ({ ...prev, [language]: nextCode }));
      }
    },
    [activeCustomFile, activeHistoryKey, currentCode, language, syncHistoryCounts],
  );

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

  // Track visualViewport height so opening mobile keyboard keeps 100dvh lock intact
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const syncViewport = () => {
      setViewportHeight(Math.round(vv.height));
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
      if (textareaRef.current && document.activeElement === textareaRef.current) {
        scrollCaretIntoView(textareaRef.current);
      }
    };
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
  }, []);

  // Listen for sandboxed iframe DOM console.log / error messages
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const payload = event.data as
        | {
            source?: string;
            channelId?: string;
            level?: string;
            text?: string;
          }
        | undefined;
      if (
        !payload ||
        payload.source !== "mytube-sandbox" ||
        payload.channelId !== sandboxChannelId ||
        typeof payload.text !== "string"
      ) {
        return;
      }
      const level: "log" | "warn" | "error" =
        payload.level === "error"
          ? "error"
          : payload.level === "warn"
            ? "warn"
            : "log";

      setSandboxLogs((prev) => [
        ...prev.slice(-99),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          level,
          text: payload.text ?? "",
        },
      ]);
      if (level === "error") {
        setOutputUnreadState((prev) => (activeMobileTab !== "output" ? "err" : prev));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [activeMobileTab, sandboxChannelId]);

  // Restore independent per-language snippets, custom files, & metadata on mount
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
          if (
            parsed.activeMobileTab === "video" ||
            parsed.activeMobileTab === "editor" ||
            parsed.activeMobileTab === "output"
          ) {
            setActiveMobileTab(parsed.activeMobileTab);
          }
          if (
            typeof parsed.activeCustomFileId === "string" ||
            parsed.activeCustomFileId === null
          ) {
            setActiveCustomFileId(parsed.activeCustomFileId ?? null);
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

        const filesRaw = window.localStorage.getItem(CUSTOM_FILES_STORAGE_KEY);
        if (filesRaw) {
          const parsedFiles = JSON.parse(filesRaw) as WorkspaceCustomFile[];
          if (Array.isArray(parsedFiles)) {
            setCustomFiles(
              parsedFiles.filter(
                (f) =>
                  f &&
                  typeof f.id === "string" &&
                  typeof f.name === "string" &&
                  typeof f.content === "string" &&
                  f.language in WORKSPACE_LANGS,
              ),
            );
          }
        }
      } catch {
        // Ignore storage read issues
      }
      setMounted(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Save metadata independently from code & files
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
        activeMobileTab,
        activeCustomFileId,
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
    activeMobileTab,
    activeCustomFileId,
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

  // Save custom files list to localStorage
  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(
        CUSTOM_FILES_STORAGE_KEY,
        JSON.stringify(customFiles),
      );
    } catch {
      // Ignore quota errors
    }
  }, [mounted, customFiles]);

  // Resizable Editor / Terminal split handler (Desktop)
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
    return `${base}${sep}rel=0&modestbranding=1&playsinline=1&enablejsapi=1${startParam}`;
  }, [mediaType, mediaId, startSeconds]);

  const sandboxedHtmlDoc = useMemo(() => {
    if (effectiveLanguage !== "web" || !result?.htmlDoc) return null;
    return buildSandboxedHtmlDoc(result.htmlDoc, sandboxChannelId);
  }, [effectiveLanguage, result, sandboxChannelId]);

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
    setPlaybackRate(1);
    setTimestampInput("");
    setUrlInput("");
    setUrlFeedback(null);
    setUserLoadedMedia(false);
  };

  const handlePlaybackRateChange = (rate: number) => {
    setPlaybackRate(rate);
    try {
      videoIframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({
          event: "command",
          func: "setPlaybackRate",
          args: [rate],
        }),
        "*",
      );
    } catch {
      // Ignore postMessage restriction if embed is not ready yet
    }
  };

  const handleSeekOffset = (deltaSeconds: number) => {
    const nextStart = Math.max(0, startSeconds + deltaSeconds);
    setStartSeconds(nextStart);
  };

  const handleJumpTimestamp = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = timestampInput.trim();
    if (!raw) return;
    let parsedSeconds = 0;
    if (raw.includes(":")) {
      const parts = raw.split(":").map((part) => Number.parseInt(part, 10) || 0);
      if (parts.length === 2) {
        parsedSeconds = parts[0] * 60 + parts[1];
      } else if (parts.length === 3) {
        parsedSeconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
      }
    } else {
      parsedSeconds = parseTimestampSeconds(raw);
    }
    setStartSeconds(Math.max(0, parsedSeconds));
    setTimestampInput("");
  };

  const handleSwitchMobileTab = (tab: MobileWorkspaceTab) => {
    setActiveMobileTab(tab);
    if (tab === "output") {
      setOutputUnreadState("none");
    }
    if (tab === "editor") {
      requestAnimationFrame(() => {
        textareaRef.current?.focus({ preventScroll: true });
      });
    }
  };

  const handleRunCode = async () => {
    const now = getMonotonicMs();
    // 600ms guard prevents accidental double-tap flooding on mobile touchscreens
    if (running || now - lastRunTriggerAtRef.current < 600) return;
    lastRunTriggerAtRef.current = now;

    setRunning(true);
    setResult(null);
    setSandboxLogs([]);
    sandboxSeqRef.current += 1;
    const nextChannel = nextSandboxChannelId(sandboxSeqRef.current);
    setSandboxChannelId(nextChannel);

    try {
      const allowed = await consumeCodeRun();
      if (!allowed) {
        setRunning(false);
        return;
      }
      const execResult = await executeWithPistonPrimary(
        effectiveLanguage,
        currentCode,
      );
      setResult(execResult);

      if (effectiveLanguage === "web" && execResult.htmlDoc !== undefined) {
        setOutputSubTab("preview");
      } else {
        setOutputSubTab("console");
      }

      if (activeMobileTab !== "output") {
        setOutputUnreadState(execResult.isError ? "err" : "ok");
      } else {
        setOutputUnreadState("none");
      }
    } catch (err) {
      setResult({
        stdout: "",
        stderr: getSanitizedErrorMessage(err, SANITIZED_MESSAGES.runner),
        durationMs: 0,
        isError: true,
      });
      if (activeMobileTab !== "output") {
        setOutputUnreadState("err");
      }
    } finally {
      setRunning(false);
    }
  };

  const handleClearCode = () => {
    updateActiveCode("");
    setResult(null);
    setSandboxLogs([]);
    requestAnimationFrame(() => {
      textareaRef.current?.focus({ preventScroll: true });
    });
  };

  const handleResetCode = () => {
    updateActiveCode(currentMeta.starterCode);
    setResult(null);
    setSandboxLogs([]);
    requestAnimationFrame(() => {
      textareaRef.current?.focus({ preventScroll: true });
    });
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

  const handleUndo = () => {
    const stack = undoStacksRef.current[activeHistoryKey];
    if (!stack || stack.length === 0) return;
    const prevSnapshot = stack.pop();
    if (prevSnapshot === undefined) return;
    const redoStack = redoStacksRef.current[activeHistoryKey] ?? [];
    redoStack.push(currentCode);
    if (redoStack.length > 80) redoStack.shift();
    redoStacksRef.current[activeHistoryKey] = redoStack;
    syncHistoryCounts(activeHistoryKey);
    updateActiveCode(prevSnapshot, false);
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      scrollCaretIntoView(target);
    });
  };

  const handleRedo = () => {
    const redoStack = redoStacksRef.current[activeHistoryKey];
    if (!redoStack || redoStack.length === 0) return;
    const nextSnapshot = redoStack.pop();
    if (nextSnapshot === undefined) return;
    const undoStack = undoStacksRef.current[activeHistoryKey] ?? [];
    undoStack.push(currentCode);
    if (undoStack.length > 80) undoStack.shift();
    undoStacksRef.current[activeHistoryKey] = undoStack;
    syncHistoryCounts(activeHistoryKey);
    updateActiveCode(nextSnapshot, false);
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      scrollCaretIntoView(target);
    });
  };

  const insertAtCursor = (
    text: string,
    cursorStartOffset = text.length,
    cursorEndOffset = cursorStartOffset,
  ) => {
    const el = textareaRef.current;
    const rawStart = el ? el.selectionStart : currentCode.length;
    const rawEnd = el ? el.selectionEnd : currentCode.length;
    const next = `${currentCode.slice(0, rawStart)}${text}${currentCode.slice(rawEnd)}`;
    const nextStart = rawStart + cursorStartOffset;
    const nextEnd = rawStart + cursorEndOffset;

    updateActiveCode(next);
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      target.selectionStart = nextStart;
      target.selectionEnd = nextEnd;
      scrollCaretIntoView(target);
    });
  };

  const handleAccessoryTap = (key: MobileAccessoryKeyDef) => {
    if (key.action === "undo") {
      handleUndo();
      return;
    }
    if (key.action === "redo") {
      handleRedo();
      return;
    }
    if (key.action === "run") {
      void handleRunCode();
      return;
    }
    if (key.action === "tab") {
      insertAtCursor("  ", 2, 2);
      return;
    }
    if (key.wrapPair) {
      const el = textareaRef.current;
      const start = el ? el.selectionStart : currentCode.length;
      const end = el ? el.selectionEnd : currentCode.length;
      const selected = currentCode.slice(start, end);
      const [openCh, closeCh] = key.wrapPair;
      insertAtCursor(
        `${openCh}${selected}${closeCh}`,
        openCh.length,
        openCh.length + selected.length,
      );
      return;
    }
    if (key.insert) {
      insertAtCursor(key.insert);
    }
  };

  const handleInsertSnippet = (chip: CodeSnippetChip) => {
    const el = textareaRef.current;
    const rawStart = el ? el.selectionStart : currentCode.length;
    const rawEnd = el ? el.selectionEnd : currentCode.length;

    const lineStart = currentCode.lastIndexOf("\n", Math.max(0, rawStart - 1)) + 1;
    const currentLineBeforeCursor = currentCode.slice(lineStart, rawStart);
    const baseIndent = currentLineBeforeCursor.match(/^[ \t]*/)?.[0] ?? "";

    const snippetLines = chip.code.split("\n");
    const indentedSnippet = snippetLines
      .map((line, index) => (index === 0 ? line : `${baseIndent}${line}`))
      .join("\n");

    const needsLeadingNewline =
      currentLineBeforeCursor.trim().length > 0 && chip.code.includes("\n");
    const prefix = needsLeadingNewline ? `\n${baseIndent}` : "";
    const insertion = `${prefix}${indentedSnippet}`;

    const next = `${currentCode.slice(0, rawStart)}${insertion}${currentCode.slice(rawEnd)}`;
    const nextCursor = Math.max(
      rawStart,
      rawStart + insertion.length - (chip.cursorBackOffset ?? 0),
    );

    updateActiveCode(next);
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      target.selectionStart = nextCursor;
      target.selectionEnd = nextCursor;
      scrollCaretIntoView(target);
    });
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) {
        handleRedo();
      } else {
        handleUndo();
      }
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      insertAtCursor("  ", 2, 2);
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
          updateActiveCode(next);
          requestAnimationFrame(() => {
            if (textareaRef.current) {
              textareaRef.current.selectionStart = start - 1;
              textareaRef.current.selectionEnd = start - 1;
              scrollCaretIntoView(textareaRef.current);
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
            scrollCaretIntoView(textareaRef.current);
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
        updateActiveCode(next);
        requestAnimationFrame(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = nextStart;
            textareaRef.current.selectionEnd = nextEnd;
            scrollCaretIntoView(textareaRef.current);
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

      updateActiveCode(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = nextCursor;
          textareaRef.current.selectionEnd = nextCursor;
          scrollCaretIntoView(textareaRef.current);
        }
      });
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void handleRunCode();
    }
  };

  const handleLanguageSelect = (nextLang: WorkspaceLang) => {
    setActiveCustomFileId(null);
    setLanguage(nextLang);
    syncHistoryCounts(`lang:${nextLang}`);
  };

  const handleCreateCustomFile = (name: string, fileLang: WorkspaceLang) => {
    const id = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newFile: WorkspaceCustomFile = {
      id,
      name,
      language: fileLang,
      content: WORKSPACE_LANGS[fileLang].starterCode,
      updatedAt: Date.now(),
    };
    setCustomFiles((prev) => [newFile, ...prev]);
    setActiveCustomFileId(id);
    setLanguage(fileLang);
    syncHistoryCounts(`file:${id}`);
  };

  const handleSelectCustomFile = (fileId: string) => {
    const found = customFiles.find((item) => item.id === fileId);
    if (!found) return;
    setActiveCustomFileId(found.id);
    setLanguage(found.language);
    syncHistoryCounts(`file:${found.id}`);
  };

  const handleDeleteCustomFile = (fileId: string) => {
    setCustomFiles((prev) => prev.filter((item) => item.id !== fileId));
    if (activeCustomFileId === fileId) {
      setActiveCustomFileId(null);
      syncHistoryCounts(`lang:${language}`);
    }
  };

  const handleImportFileContent = (
    filename: string,
    content: string,
    detectedLang: WorkspaceLang,
  ) => {
    const id = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const imported: WorkspaceCustomFile = {
      id,
      name: filename,
      language: detectedLang,
      content,
      updatedAt: Date.now(),
    };
    setCustomFiles((prev) => [imported, ...prev]);
    setActiveCustomFileId(id);
    setLanguage(detectedLang);
    syncHistoryCounts(`file:${id}`);
  };

  const handleExportProjectZip = () => {
    const entries = LANG_ORDER.map((langKey) => ({
      name: WORKSPACE_LANGS[langKey].filename,
      content: codeByLang[langKey],
    }));
    for (const custom of customFiles) {
      entries.push({
        name: `custom/${custom.name}`,
        content: custom.content,
      });
    }
    downloadProjectZip("mytube-workspace.zip", entries);
  };

  const languageLabels = useMemo(() => {
    return Object.fromEntries(
      LANG_ORDER.map((k) => [k, WORKSPACE_LANGS[k].label]),
    ) as Record<WorkspaceLang, string>;
  }, []);

  return (
    <div
      data-testid="zero-scroll-workspace"
      style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
      className="flex h-screen h-[100dvh] w-full flex-col overflow-hidden bg-[#0a0a0c] text-[#f4f4f6]"
    >
      {/* Fixed 48px Header Action Bar */}
      <header className="relative z-30 flex h-12 shrink-0 items-center justify-between gap-1 border-b border-zinc-800 bg-[#0a0a0c]/95 px-1.5 sm:gap-2 sm:px-3 md:px-4">
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.18)]">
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

        {/* Language, Run, Google Auth & Pro CTA */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <select
            aria-label="Programming language"
            value={effectiveLanguage}
            onChange={(e) => handleLanguageSelect(e.target.value as WorkspaceLang)}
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
            data-testid="header-run-btn"
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#00E5FF] px-2 text-[11px] font-semibold text-[#0a0a0c] shadow-[0_0_16px_rgba(0,229,255,0.22)] transition-opacity hover:opacity-90 disabled:opacity-75 sm:gap-1.5 sm:px-3 sm:text-xs"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span className="sm:hidden">{running ? "..." : "Run"}</span>
            <span className="hidden sm:inline">
              {running ? "⚡ Running..." : "Run"}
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

      {/* Mobile & Tablet (<768px) 3-Tab Segmented Navigation Bar */}
      <nav
        data-testid="mobile-tab-bar"
        aria-label="Mobile workspace tabs"
        className="grid h-10 shrink-0 grid-cols-3 border-b border-zinc-800 bg-[#0d0d12] p-1 md:hidden"
      >
        <button
          type="button"
          data-testid="mobile-tab-video"
          aria-pressed={activeMobileTab === "video"}
          onClick={() => handleSwitchMobileTab("video")}
          className={`flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
            activeMobileTab === "video"
              ? "bg-[#00E5FF]/15 text-[#00E5FF] ring-1 ring-[#00E5FF]/40"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Video className="h-3.5 w-3.5" />
          <span>Video</span>
        </button>

        <button
          type="button"
          data-testid="mobile-tab-editor"
          aria-pressed={activeMobileTab === "editor"}
          onClick={() => handleSwitchMobileTab("editor")}
          className={`flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
            activeMobileTab === "editor"
              ? "bg-[#00E5FF]/15 text-[#00E5FF] ring-1 ring-[#00E5FF]/40"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Code2 className="h-3.5 w-3.5" />
          <span>Code Editor</span>
        </button>

        <button
          type="button"
          data-testid="mobile-tab-output"
          aria-pressed={activeMobileTab === "output"}
          onClick={() => handleSwitchMobileTab("output")}
          className={`relative flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
            activeMobileTab === "output"
              ? "bg-[#00E5FF]/15 text-[#00E5FF] ring-1 ring-[#00E5FF]/40"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Terminal className="h-3.5 w-3.5" />
          <span>Output</span>
          {outputUnreadState !== "none" && (
            <span
              data-testid="output-tab-badge"
              aria-label={
                outputUnreadState === "err" ? "New error output" : "New output ready"
              }
              className={`h-2 w-2 rounded-full animate-pulse ${
                outputUnreadState === "err"
                  ? "bg-red-400 shadow-[0_0_8px_#f87171]"
                  : "bg-emerald-400 shadow-[0_0_8px_#34d399]"
              }`}
            />
          )}
        </button>
      </nav>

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

      {/* Workspace Body: 3 Full-Screen Tabs on <768px | Side-by-Side Split on md+ */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        {/* TAB 1 (Mobile) / LEFT PANE (Desktop): Video Player & Playback Controls */}
        <section
          data-testid="pane-video"
          className={`${
            activeMobileTab === "video" ? "flex flex-1" : "hidden"
          } min-h-0 w-full flex-col overflow-hidden border-zinc-800 bg-[#0a0a0c] md:flex md:h-full md:w-1/2 md:shrink-0 md:border-r`}
        >
          <div className="relative min-h-0 flex-1 overflow-hidden">
            {embedSrc ? (
              <iframe
                ref={videoIframeRef}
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
          </div>

          {/* Video Meta, Playback Rate & Timestamp Controls when Video Loaded */}
          {embedSrc && (
            <div
              data-testid="video-controls-bar"
              className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-[#101016] px-3 py-2 text-[11px] text-zinc-300"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate font-semibold text-white">
                  {mediaType === "playlist" ? "Playlist" : "Tutorial"}:{" "}
                  <span className="font-mono text-[#00E5FF]">{mediaId}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                  <Clock className="h-3 w-3 text-[#00E5FF]" />
                  {formatClockTime(startSeconds)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {/* Playback Speed */}
                <label className="sr-only" htmlFor="ws-playback-rate">
                  Playback speed
                </label>
                <select
                  id="ws-playback-rate"
                  aria-label="Playback speed"
                  value={playbackRate}
                  onChange={(e) =>
                    handlePlaybackRateChange(Number(e.target.value) || 1)
                  }
                  className="h-7 rounded border border-zinc-800 bg-[#0a0a0c] px-1.5 font-mono text-[11px] text-zinc-200 focus:border-[#00E5FF] focus:outline-none"
                >
                  {PLAYBACK_RATES.map((rate) => (
                    <option key={rate} value={rate}>
                      {rate}x
                    </option>
                  ))}
                </select>

                {/* Quick Seek Timestamps */}
                <button
                  type="button"
                  onClick={() => handleSeekOffset(-10)}
                  className="h-7 rounded border border-zinc-800 bg-[#0a0a0c] px-2 font-mono text-[11px] text-zinc-300 hover:border-[#00E5FF]/50 hover:text-[#00E5FF]"
                >
                  -10s
                </button>
                <button
                  type="button"
                  onClick={() => handleSeekOffset(30)}
                  className="h-7 rounded border border-zinc-800 bg-[#0a0a0c] px-2 font-mono text-[11px] text-zinc-300 hover:border-[#00E5FF]/50 hover:text-[#00E5FF]"
                >
                  +30s
                </button>

                <form
                  onSubmit={handleJumpTimestamp}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={timestampInput}
                    onChange={(e) => setTimestampInput(e.target.value)}
                    placeholder="mm:ss"
                    aria-label="Jump to timestamp"
                    className="h-7 w-14 rounded border border-zinc-800 bg-[#0a0a0c] px-1.5 font-mono text-[11px] text-white placeholder:text-zinc-600 focus:border-[#00E5FF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-7 rounded border border-zinc-700 bg-[#16161d] px-2 text-[11px] font-medium text-zinc-200 hover:border-[#00E5FF]/50 hover:text-[#00E5FF]"
                  >
                    Go
                  </button>
                </form>
              </div>
            </div>
          )}
        </section>

        {/* TAB 2 & TAB 3 (Mobile) / RIGHT PANE (Desktop) */}
        <section
          ref={rightPaneRef}
          style={{ "--terminal-pct": `${terminalPct}%` } as React.CSSProperties}
          className={`${
            activeMobileTab === "video" ? "hidden md:flex" : "flex flex-1"
          } min-h-0 w-full flex-col overflow-hidden bg-[#0a0a0c] md:h-full md:w-1/2`}
        >
          {/* CODE EDITOR SURFACE (Visible on Desktop OR Mobile Tab 2) */}
          <div
            data-testid="pane-editor"
            className={`${
              activeMobileTab === "editor" ? "flex flex-1" : "hidden md:flex md:flex-1"
            } min-h-0 flex-col overflow-hidden`}
          >
            {/* Editor Toolbar: Filename, File Manager, Clear, Reset, Copy */}
            <div className="flex h-8 shrink-0 items-center justify-between border-b border-zinc-800 bg-[#111116] px-2.5 text-[11px] text-zinc-400">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate font-mono font-semibold text-zinc-200">
                  {currentFilename}
                </span>
                <span className="hidden text-zinc-500 lg:inline">
                  · Tab = 2 spaces · Ctrl+Enter to run
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setFileManagerOpen(true)}
                  title="Quick File Manager (New, Import, Export .zip)"
                  data-testid="open-file-manager-btn"
                  className="inline-flex items-center gap-1 rounded border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2 py-0.5 text-[11px] font-medium text-[#00E5FF] hover:bg-[#00E5FF]/20"
                >
                  <FolderOpen className="h-3 w-3" />
                  <span>Files</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearCode}
                  title="Clear code"
                  data-testid="clear-code-btn"
                  className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#0a0a0c] px-2 py-0.5 text-[11px] text-zinc-300 hover:border-zinc-700 hover:text-white"
                >
                  <Eraser className="h-3 w-3" />
                  <span className="hidden sm:inline">Clear</span>
                </button>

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
                      <span className="hidden text-emerald-300 sm:inline">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span className="hidden sm:inline">Copy</span>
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

            {/* Full-Height Code Editor Container with scroll-padding-bottom: 150px */}
            <div
              style={{ scrollPaddingBottom: "150px" }}
              className="min-h-0 flex-1 overflow-hidden bg-[#0a0a0c]"
            >
              <textarea
                ref={textareaRef}
                value={currentCode}
                onChange={(e) => {
                  const target = e.currentTarget;
                  updateActiveCode(target.value);
                  requestAnimationFrame(() => scrollCaretIntoView(target));
                }}
                onKeyDown={handleEditorKeyDown}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label={`${currentMeta.label} code editor`}
                style={{ scrollPaddingBottom: "150px" }}
                className="h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-3 pb-40 font-mono text-xs leading-6 text-zinc-100 placeholder:text-zinc-600 focus:outline-none sm:text-[13px]"
              />
            </div>

            {/* Mobile Sticky Single-Tap Programming Accessory Bar Above Virtual Keyboard */}
            <div
              data-testid="mobile-accessory-bar"
              role="toolbar"
              aria-label="Mobile programming keys"
              className="scrollbar-none flex h-11 shrink-0 touch-pan-x items-center gap-1.5 overflow-x-auto border-t border-zinc-800 bg-[#0d0d13]/95 px-2 backdrop-blur-md md:hidden"
            >
              {MOBILE_ACCESSORY_KEYS.map((key) => {
                const isRun = key.action === "run";
                const isUndo = key.action === "undo";
                const isRedo = key.action === "redo";
                const disabled =
                  (isUndo && undoCount === 0) ||
                  (isRedo && redoCount === 0) ||
                  (isRun && running);

                return (
                  <button
                    key={key.id}
                    type="button"
                    disabled={disabled}
                    title={key.title}
                    aria-label={key.title}
                    data-testid={`accessory-key-${key.id}`}
                    onPointerDown={(e) => e.preventDefault()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleAccessoryTap(key)}
                    className={`inline-flex h-8 shrink-0 select-none items-center justify-center gap-1 rounded-lg border px-2.5 font-mono text-xs font-semibold transition active:scale-95 disabled:opacity-40 ${
                      isRun
                        ? "border-[#00E5FF] bg-[#00E5FF] text-[#0a0a0c] shadow-[0_0_12px_rgba(0,229,255,0.25)]"
                        : isUndo || isRedo || key.action === "tab"
                          ? "border-[#6366F1]/40 bg-[#6366F1]/15 text-[#c7d2fe]"
                          : "border-zinc-700/80 bg-[#15151e] text-zinc-100 hover:border-[#00E5FF]/50 hover:text-[#00E5FF]"
                    }`}
                  >
                    {isUndo && <Undo2 className="h-3 w-3" />}
                    {isRedo && <Redo2 className="h-3 w-3" />}
                    {isRun && <Play className="h-3 w-3 fill-current" />}
                    <span>{key.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop Resizable Divider between Editor & Output */}
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              setDraggingTerminal(true);
            }}
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize code editor and terminal output"
            className="hidden h-2.5 shrink-0 touch-none cursor-row-resize items-center justify-center border-y border-zinc-800 bg-[#111116] transition-colors hover:bg-[#00E5FF]/20 md:flex"
          >
            <GripHorizontal className="h-3.5 w-3.5 text-zinc-500" />
          </div>

          {/* OUTPUT / TERMINAL PANE (Full-Screen Tab 3 on Mobile | Bottom Pane on Desktop) */}
          <div
            data-testid="terminal-output"
            className={`${
              activeMobileTab === "output"
                ? "flex flex-1"
                : "hidden md:flex md:h-[var(--terminal-pct)] md:shrink-0"
            } min-h-0 flex-col overflow-hidden bg-black`}
          >
            <div className="flex min-h-9 shrink-0 items-center justify-between gap-1.5 border-b border-zinc-800/80 bg-[#0d0d11] px-2.5 py-1 text-[11px]">
              <div className="flex min-w-0 items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />
                <span className="shrink-0 font-semibold text-zinc-300">Output</span>
                {result && (
                  <span
                    data-testid="execution-stats-badge"
                    className="whitespace-nowrap rounded border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#00E5FF]"
                  >
                    <span className="sm:hidden">⚡ {result.durationMs}ms</span>
                    <span className="hidden sm:inline">
                      ⚡ Executed in {result.durationMs}ms
                    </span>
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {effectiveLanguage === "web" && (
                  <div className="inline-flex shrink-0 rounded border border-zinc-800 bg-[#09090d] p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setOutputSubTab("console")}
                      className={`whitespace-nowrap rounded px-2 py-0.5 font-medium ${
                        outputSubTab === "console"
                          ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Console
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutputSubTab("preview")}
                      className={`whitespace-nowrap rounded px-2 py-0.5 font-medium ${
                        outputSubTab === "preview"
                          ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <span className="sm:hidden">Preview</span>
                      <span className="hidden sm:inline">DOM Preview</span>
                    </button>
                  </div>
                )}

                {(result || sandboxLogs.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setResult(null);
                      setSandboxLogs([]);
                      setOutputUnreadState("none");
                    }}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] text-zinc-400 hover:text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Output Body */}
            {effectiveLanguage === "web" && outputSubTab === "preview" ? (
              <div className="min-h-0 flex-1 bg-white">
                {sandboxedHtmlDoc ? (
                  <iframe
                    key={sandboxChannelId}
                    title="MyTube Sandboxed DOM Preview"
                    sandbox="allow-scripts"
                    srcDoc={sandboxedHtmlDoc}
                    className="h-full w-full border-0"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[#09090d] p-4 text-xs text-zinc-500">
                    Tap &ldquo;Run Code&rdquo; to render your sandboxed HTML/CSS/JS preview.
                  </div>
                )}
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-auto p-3 font-mono text-xs leading-relaxed">
                {running ? (
                  <div className="flex items-center gap-2 text-[#00E5FF]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>⚡ Compiling {currentMeta.label}...</span>
                  </div>
                ) : !result && sandboxLogs.length === 0 ? (
                  <p className="text-zinc-500">
                    Click &ldquo;Run&rdquo; to execute your {currentMeta.label} code here.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {result?.stdout && (
                      <pre className="whitespace-pre-wrap break-words text-emerald-300">
                        {result.stdout}
                      </pre>
                    )}
                    {sandboxLogs.map((entry) => (
                      <pre
                        key={entry.id}
                        className={`whitespace-pre-wrap break-words ${
                          entry.level === "error"
                            ? "text-red-300"
                            : entry.level === "warn"
                              ? "text-amber-300"
                              : "text-emerald-300"
                        }`}
                      >
                        [{entry.level}] {entry.text}
                      </pre>
                    ))}
                    {result?.stderr && (
                      <pre className="whitespace-pre-wrap break-words rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-300">
                        {result.stderr}
                      </pre>
                    )}
                    {!result?.stdout &&
                      !result?.stderr &&
                      sandboxLogs.length === 0 && (
                        <p className="text-zinc-500">Program finished with no output.</p>
                      )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      <QuickFileManagerModal
        open={fileManagerOpen}
        onClose={() => setFileManagerOpen(false)}
        activeLanguage={effectiveLanguage}
        activeFilename={currentFilename}
        activeCode={currentCode}
        customFiles={customFiles}
        activeCustomFileId={activeCustomFileId}
        languageLabels={languageLabels}
        onSelectCustomFile={handleSelectCustomFile}
        onCreateCustomFile={handleCreateCustomFile}
        onDeleteCustomFile={handleDeleteCustomFile}
        onImportFileContent={handleImportFileContent}
        onExportCurrentFile={() => downloadSingleFile(currentFilename, currentCode)}
        onExportProjectZip={handleExportProjectZip}
      />

      <ProUpgradeModal />
    </div>
  );
}
