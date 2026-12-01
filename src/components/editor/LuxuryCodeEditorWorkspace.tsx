"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  Eraser,
  Eye,
  FileCode2,
  FilePlus2,
  FolderArchive,
  GripHorizontal,
  GripVertical,
  Loader2,
  Maximize2,
  Minimize2,
  Pencil,
  Play,
  Redo2,
  RotateCcw,
  Sparkles,
  Terminal,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { detectPlatform } from "@/lib/capacitor/nativeBridge";
import {
  LANGUAGE_CONFIGS,
  executeCode,
  type CodeLanguage,
} from "@/lib/codeRunner";
import { parseAnsiSegments, stripAnsiCodes } from "@/lib/utils/ansiParser";
import { SANITIZED_MESSAGES, getSanitizedErrorMessage } from "@/lib/utils/formatError";
import { detectHighlightKind, highlightCodeToHtml } from "@/lib/utils/syntaxHighlight";
import { createZipBlob } from "@/lib/utils/zipExport";

interface ProjectFile {
  id: string;
  name: string;
  content: string;
}

interface LogEntry {
  id: string;
  timestamp: string;
  level: "stdout" | "stderr" | "info" | "warn";
  text: string;
}

interface PersistedIdeState {
  activeLanguage: CodeLanguage;
  filesByLang: Record<CodeLanguage, ProjectFile[]>;
  activeFileIdByLang: Record<CodeLanguage, string>;
}

const IDE_STORAGE_KEY = "mytube:luxury_ide_state:v1";

const LANGUAGE_LABELS: Array<{ id: CodeLanguage; label: string; defaultExt: string }> = [
  { id: "web", label: "HTML / CSS / JS", defaultExt: ".html" },
  { id: "python", label: "Python", defaultExt: ".py" },
  { id: "cpp", label: "C++", defaultExt: ".cpp" },
  { id: "php", label: "PHP", defaultExt: ".php" },
  { id: "typescript", label: "TypeScript", defaultExt: ".ts" },
  { id: "javascript", label: "JavaScript", defaultExt: ".js" },
];

function createDefaultFilesByLang(): Record<CodeLanguage, ProjectFile[]> {
  return {
    web: [
      {
        id: "web-html",
        name: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MyTube Luxury Sandbox</title>
</head>
<body>
  <main class="card">
    <span class="badge">Live Workspace</span>
    <h1>MyTube Interactive Lab</h1>
    <p>Edit HTML, CSS, and JavaScript across tabs.</p>
    <button id="ping-btn">Trigger Console Log</button>
  </main>
</body>
</html>`,
      },
      {
        id: "web-css",
        name: "style.css",
        content: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at top, #0f172a, #090d16);
  color: #f8fafc;
  font-family: system-ui, -apple-system, sans-serif;
}

.card {
  padding: 24px 28px;
  border-radius: 16px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: rgba(15, 23, 42, 0.72);
  text-align: center;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
}

.badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.14);
}

button {
  margin-top: 12px;
  padding: 10px 18px;
  border: 0;
  border-radius: 10px;
  background: linear-gradient(135deg, #22d3ee, #6366f1);
  color: #090d16;
  font-weight: 700;
  cursor: pointer;
}`,
      },
      {
        id: "web-js",
        name: "script.js",
        content: `console.log("\\x1b[36mSandbox initialized!\\x1b[0m");

const btn = document.getElementById("ping-btn");
if (btn) {
  btn.addEventListener("click", () => {
    console.log("\\x1b[32mButton clicked at\\x1b[0m", new Date().toLocaleTimeString());
  });
}`,
      },
    ],
    python: [
      {
        id: "py-main",
        name: "main.py",
        content: LANGUAGE_CONFIGS.python.starterCode,
      },
    ],
    cpp: [
      {
        id: "cpp-main",
        name: "main.cpp",
        content: LANGUAGE_CONFIGS.cpp.starterCode,
      },
    ],
    php: [
      {
        id: "php-main",
        name: "index.php",
        content: LANGUAGE_CONFIGS.php.starterCode,
      },
    ],
    typescript: [
      {
        id: "ts-main",
        name: "main.ts",
        content: LANGUAGE_CONFIGS.typescript.starterCode,
      },
    ],
    javascript: [
      {
        id: "js-main",
        name: "main.js",
        content: LANGUAGE_CONFIGS.javascript.starterCode,
      },
    ],
  };
}

function createDefaultActiveIds(): Record<CodeLanguage, string> {
  return {
    web: "web-html",
    python: "py-main",
    cpp: "cpp-main",
    php: "php-main",
    typescript: "ts-main",
    javascript: "js-main",
  };
}

interface QuickCodingKey {
  id: string;
  label: string;
  insert?: string;
  action?: "undo" | "redo";
}

const LUXURY_QUICK_KEYS: QuickCodingKey[] = [
  { id: "lbrace", label: "{", insert: "{" },
  { id: "rbrace", label: "}", insert: "}" },
  { id: "lparen", label: "(", insert: "(" },
  { id: "rparen", label: ")", insert: ")" },
  { id: "lbrack", label: "[", insert: "[" },
  { id: "rbrack", label: "]", insert: "]" },
  { id: "semi", label: ";", insert: ";" },
  { id: "eq", label: "=", insert: "=" },
  { id: "lt", label: "<", insert: "<" },
  { id: "gt", label: ">", insert: ">" },
  { id: "arrow", label: "=>", insert: "=> " },
  { id: "dquote", label: '"', insert: '"' },
  { id: "squote", label: "'", insert: "'" },
  { id: "tab", label: "Tab", insert: "  " },
  { id: "undo", label: "Undo", action: "undo" },
  { id: "redo", label: "Redo", action: "redo" },
];

function nowTimestamp(): string {
  return new Date().toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function buildWebSandboxDocument(files: ProjectFile[]): string {
  const htmlFile =
    files.find((f) => f.name.toLowerCase().endsWith(".html")) ?? files[0];
  const cssContent = files
    .filter((f) => f.name.toLowerCase().endsWith(".css"))
    .map((f) => f.content)
    .join("\n\n");
  const jsContent = files
    .filter((f) => f.name.toLowerCase().endsWith(".js"))
    .map((f) => f.content)
    .join("\n\n");

  const rawHtml = htmlFile?.content || "<!DOCTYPE html><html><body></body></html>";

  const consoleBridgeScript = `<script>
(function(){
  var send = function(level, args) {
    try {
      var parts = Array.prototype.slice.call(args).map(function(v){
        if (typeof v === "string") return v;
        try { return JSON.stringify(v); } catch(e) { return String(v); }
      });
      window.parent.postMessage({ source: "mytube-luxury-sandbox", level: level, text: parts.join(" ") }, "*");
    } catch(e) {}
  };
  var origLog = console.log, origWarn = console.warn, origErr = console.error, origInfo = console.info;
  console.log = function(){ send("stdout", arguments); if (origLog) origLog.apply(console, arguments); };
  console.info = function(){ send("info", arguments); if (origInfo) origInfo.apply(console, arguments); };
  console.warn = function(){ send("warn", arguments); if (origWarn) origWarn.apply(console, arguments); };
  console.error = function(){ send("stderr", arguments); if (origErr) origErr.apply(console, arguments); };
  window.addEventListener("error", function(ev){
    send("stderr", [ev.message || "Uncaught runtime error"]);
  });
})();
</script>`;

  const styleTag = cssContent ? `<style>\n${cssContent}\n</style>` : "";
  const scriptTag = jsContent ? `<script>\n${jsContent}\n</script>` : "";

  let doc = rawHtml;
  if (/<\/head>/i.test(doc)) {
    doc = doc.replace(/<\/head>/i, `${consoleBridgeScript}\n${styleTag}\n</head>`);
  } else {
    doc = `${consoleBridgeScript}\n${styleTag}\n${doc}`;
  }

  if (/<\/body>/i.test(doc)) {
    doc = doc.replace(/<\/body>/i, `${scriptTag}\n</body>`);
  } else {
    doc = `${doc}\n${scriptTag}`;
  }

  return doc;
}

function detectLanguageFromExt(filename: string, fallback: CodeLanguage): CodeLanguage {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm") || lower.endsWith(".css")) {
    return "web";
  }
  if (lower.endsWith(".py")) return "python";
  if (lower.endsWith(".cpp") || lower.endsWith(".cc") || lower.endsWith(".c") || lower.endsWith(".h")) {
    return "cpp";
  }
  if (lower.endsWith(".php")) return "php";
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) return "typescript";
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "javascript";
  return fallback;
}

export function LuxuryCodeEditorWorkspace() {
  const [hydrated, setHydrated] = useState(false);
  const [visualViewportHeight, setVisualViewportHeight] = useState<number | null>(null);

  const [activeLanguage, setActiveLanguage] = useState<CodeLanguage>("web");
  const [filesByLang, setFilesByLang] = useState<Record<CodeLanguage, ProjectFile[]>>(
    createDefaultFilesByLang,
  );
  const [activeFileIdByLang, setActiveFileIdByLang] =
    useState<Record<CodeLanguage, string>>(createDefaultActiveIds);

  const [viewMode, setViewMode] = useState<"split" | "editor" | "console">("split");
  const [outputTab, setOutputTab] = useState<"console" | "preview">("preview");
  const [splitPct, setSplitPct] = useState<number>(40);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [outputFullscreen, setOutputFullscreen] = useState(false);

  const [activeLine, setActiveLine] = useState<number>(1);
  const [running, setRunning] = useState<boolean>(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [lastDurationMs, setLastDurationMs] = useState<number | null>(null);
  const [webPreviewDoc, setWebPreviewDoc] = useState<string>("");
  const [copiedLogs, setCopiedLogs] = useState<boolean>(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // Rename & New File UI State
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>("");
  const [newFilePromptOpen, setNewFilePromptOpen] = useState<boolean>(false);
  const [newFileNameDraft, setNewFileNameDraft] = useState<string>("");

  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const editorScrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const caretBeaconRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const undoMapRef = useRef<Record<string, Array<{ code: string; cursor: number }>>>({});
  const redoMapRef = useRef<Record<string, Array<{ code: string; cursor: number }>>>({});

  // Restore saved IDE workspace cleanly after mount
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(IDE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedIdeState>;
          if (parsed.activeLanguage && parsed.activeLanguage in LANGUAGE_CONFIGS) {
            setActiveLanguage(parsed.activeLanguage);
            if (parsed.activeLanguage !== "web") {
              setOutputTab("console");
            }
          }
          if (parsed.filesByLang) {
            setFilesByLang((prev) => ({
              ...prev,
              ...parsed.filesByLang,
            }));
          }
          if (parsed.activeFileIdByLang) {
            setActiveFileIdByLang((prev) => ({
              ...prev,
              ...parsed.activeFileIdByLang,
            }));
          }
        }
      } catch {
        // Ignore storage read errors
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-save every keystroke and tab mutation to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedIdeState = {
        activeLanguage,
        filesByLang,
        activeFileIdByLang,
      };
      window.localStorage.setItem(IDE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, activeLanguage, filesByLang, activeFileIdByLang]);

  // VisualViewport tracking so mobile software keyboard never covers active cursor or toolbar
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const syncViewport = () => {
      setVisualViewportHeight(Math.round(vv.height));
    };
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
  }, []);

  // Listen to real-time console logs from the sandboxed Web Preview iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const payload = event.data as {
        source?: string;
        level?: "stdout" | "stderr" | "info" | "warn";
        text?: string;
      } | null;
      if (!payload || payload.source !== "mytube-luxury-sandbox") return;
      setLogs((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: nowTimestamp(),
          level: payload.level ?? "stdout",
          text: String(payload.text ?? ""),
        },
      ]);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Resizable split drag listener
  useEffect(() => {
    if (!draggingSplit) return;
    const onMove = (e: PointerEvent) => {
      const container = workspaceRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const isDesktop = window.innerWidth >= 768;
      if (isDesktop) {
        if (rect.width <= 0) return;
        const rightPct = ((rect.right - e.clientX) / rect.width) * 100;
        setSplitPct(Math.min(70, Math.max(25, Math.round(rightPct))));
      } else {
        if (rect.height <= 0) return;
        const bottomPct = ((rect.bottom - e.clientY) / rect.height) * 100;
        setSplitPct(Math.min(68, Math.max(24, Math.round(bottomPct))));
      }
    };
    const onUp = () => setDraggingSplit(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [draggingSplit]);

  const currentFiles = filesByLang[activeLanguage] ?? [];
  const activeFileId = activeFileIdByLang[activeLanguage];
  const activeFile =
    currentFiles.find((f) => f.id === activeFileId) ?? currentFiles[0];
  const currentCode = activeFile?.content ?? "";
  const lineCount = useMemo(
    () => Math.max(1, currentCode.split("\n").length),
    [currentCode],
  );
  const highlightKind = useMemo(
    () => detectHighlightKind(activeFile?.name ?? "main.txt"),
    [activeFile?.name],
  );
  const highlightedHtml = useMemo(
    () =>
      highlightCodeToHtml(
        currentCode.endsWith("\n") ? `${currentCode} ` : currentCode || " ",
        highlightKind,
      ),
    [currentCode, highlightKind],
  );

  // Initialize web preview doc cleanly once hydrated
  useEffect(() => {
    if (!hydrated || activeLanguage !== "web") return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setWebPreviewDoc(buildWebSandboxDocument(filesByLang.web));
    });
    return () => {
      active = false;
    };
  }, [hydrated, activeLanguage, filesByLang.web]);

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  /**
   * Critical Cursor Visibility Fix:
   * Moves active caret beacon to the typed line and ensures smooth scrollIntoView
   * plus a minimum 150px bottom clearance above toolbars and mobile keyboards.
   */
  const ensureCaretVisible = useCallback((lineNumber: number) => {
    requestAnimationFrame(() => {
      const beacon = caretBeaconRef.current;
      const scrollEl = editorScrollRef.current;
      if (beacon) {
        beacon.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      if (scrollEl) {
        const lineTop = (lineNumber - 1) * 24 + 12;
        const lineBottom = lineTop + 24;
        const safeBottom = scrollEl.scrollTop + scrollEl.clientHeight - 150;
        if (lineBottom > safeBottom) {
          scrollEl.scrollTo({
            top: Math.max(0, lineBottom - scrollEl.clientHeight + 150),
            behavior: "smooth",
          });
        } else if (lineTop < scrollEl.scrollTop + 16) {
          scrollEl.scrollTo({
            top: Math.max(0, lineTop - 16),
            behavior: "smooth",
          });
        }
      }
    });
  }, []);

  const syncCaretLine = useCallback(
    (el: HTMLTextAreaElement, textOverride?: string) => {
      const text = textOverride ?? el.value;
      const pos = el.selectionStart ?? 0;
      const nextLine = text.slice(0, pos).split("\n").length;
      setActiveLine(nextLine);
      ensureCaretVisible(nextLine);
    },
    [ensureCaretVisible],
  );

  const pushUndoState = useCallback(
    (fileId: string, prevContent: string, cursorPos: number) => {
      const stack = undoMapRef.current[fileId] ?? [];
      const last = stack[stack.length - 1];
      if (last && last.code === prevContent) return;
      stack.push({ code: prevContent, cursor: cursorPos });
      if (stack.length > 80) stack.shift();
      undoMapRef.current[fileId] = stack;
      redoMapRef.current[fileId] = [];
    },
    [],
  );

  const updateActiveFileContent = useCallback(
    (nextContent: string, recordUndo = true) => {
      if (!activeFile) return;
      if (recordUndo) {
        const cursorPos =
          textareaRef.current?.selectionStart ?? activeFile.content.length;
        pushUndoState(activeFile.id, activeFile.content, cursorPos);
      }
      setFilesByLang((prev) => ({
        ...prev,
        [activeLanguage]: prev[activeLanguage].map((f) =>
          f.id === activeFile.id ? { ...f, content: nextContent } : f,
        ),
      }));
    },
    [activeFile, activeLanguage, pushUndoState],
  );

  const handleUndo = useCallback(() => {
    if (!activeFile) return;
    const undoStack = undoMapRef.current[activeFile.id] ?? [];
    const previous = undoStack.pop();
    if (!previous) return;
    const redoStack = redoMapRef.current[activeFile.id] ?? [];
    redoStack.push({
      code: activeFile.content,
      cursor: textareaRef.current?.selectionStart ?? activeFile.content.length,
    });
    redoMapRef.current[activeFile.id] = redoStack;

    updateActiveFileContent(previous.code, false);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.selectionStart = previous.cursor;
      el.selectionEnd = previous.cursor;
      syncCaretLine(el, previous.code);
    });
  }, [activeFile, syncCaretLine, updateActiveFileContent]);

  const handleRedo = useCallback(() => {
    if (!activeFile) return;
    const redoStack = redoMapRef.current[activeFile.id] ?? [];
    const nextSnap = redoStack.pop();
    if (!nextSnap) return;
    const undoStack = undoMapRef.current[activeFile.id] ?? [];
    undoStack.push({
      code: activeFile.content,
      cursor: textareaRef.current?.selectionStart ?? activeFile.content.length,
    });
    undoMapRef.current[activeFile.id] = undoStack;

    updateActiveFileContent(nextSnap.code, false);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.selectionStart = nextSnap.cursor;
      el.selectionEnd = nextSnap.cursor;
      syncCaretLine(el, nextSnap.code);
    });
  }, [activeFile, syncCaretLine, updateActiveFileContent]);

  const handleQuickKeyTap = (item: QuickCodingKey) => {
    if (item.action === "undo") {
      handleUndo();
      return;
    }
    if (item.action === "redo") {
      handleRedo();
      return;
    }
    const el = textareaRef.current;
    const start = el?.selectionStart ?? currentCode.length;
    const end = el?.selectionEnd ?? currentCode.length;
    const insertion = item.insert ?? "";
    const nextCode = `${currentCode.slice(0, start)}${insertion}${currentCode.slice(end)}`;
    const nextCursor = start + insertion.length;

    updateActiveFileContent(nextCode, true);
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      if (document.activeElement !== target) {
        target.focus({ preventScroll: true });
      }
      target.selectionStart = nextCursor;
      target.selectionEnd = nextCursor;
      syncCaretLine(target, nextCode);
    });
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (e.key === "Tab") {
      e.preventDefault();
      const next = `${currentCode.slice(0, start)}  ${currentCode.slice(end)}`;
      updateActiveFileContent(next, true);
      requestAnimationFrame(() => {
        if (!textareaRef.current) return;
        textareaRef.current.selectionStart = start + 2;
        textareaRef.current.selectionEnd = start + 2;
        syncCaretLine(textareaRef.current, next);
      });
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const lineStart = currentCode.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const beforeCursor = currentCode.slice(lineStart, start);
      const baseIndent = beforeCursor.match(/^[ \t]*/)?.[0] ?? "";
      const trimmed = beforeCursor.trimEnd();
      const extraIndent =
        trimmed.endsWith("{") || trimmed.endsWith(":") ? "  " : "";
      const insertion = `\n${baseIndent}${extraIndent}`;
      const next = `${currentCode.slice(0, start)}${insertion}${currentCode.slice(end)}`;
      const nextCursor = start + insertion.length;
      updateActiveFileContent(next, true);
      requestAnimationFrame(() => {
        if (!textareaRef.current) return;
        textareaRef.current.selectionStart = nextCursor;
        textareaRef.current.selectionEnd = nextCursor;
        syncCaretLine(textareaRef.current, next);
      });
    }
  };

  const handleLanguageChange = (nextLang: CodeLanguage) => {
    setActiveLanguage(nextLang);
    setActiveLine(1);
    setOutputTab(nextLang === "web" ? "preview" : "console");
  };

  const handleRunCode = async () => {
    if (running) return;
    setRunning(true);
    setLastDurationMs(null);
    const startedAt = performance.now();

    if (viewMode === "editor") {
      setViewMode("split");
    }

    try {
      if (activeLanguage === "web") {
        const doc = buildWebSandboxDocument(currentFiles);
        setWebPreviewDoc(doc);
        setOutputTab("preview");
        const elapsed = Math.max(1, Math.round(performance.now() - startedAt));
        setLastDurationMs(elapsed);
        setLogs((prev) => [
          ...prev,
          {
            id: `${Date.now()}-run`,
            timestamp: nowTimestamp(),
            level: "info",
            text: `\u001b[36mLive HTML/CSS/JS preview refreshed (${currentFiles.length} files)\u001b[0m`,
          },
        ]);
        return;
      }

      setOutputTab("console");
      const entryCode = activeFile?.content ?? "";
      const res = await executeCode(activeLanguage, entryCode);
      setLastDurationMs(res.durationMs);

      const newEntries: LogEntry[] = [];
      if (res.stdout) {
        newEntries.push({
          id: `${Date.now()}-out`,
          timestamp: nowTimestamp(),
          level: "stdout",
          text: res.stdout,
        });
      }
      if (res.stderr) {
        newEntries.push({
          id: `${Date.now()}-err`,
          timestamp: nowTimestamp(),
          level: "stderr",
          text: res.stderr,
        });
      }
      if (!res.stdout && !res.stderr) {
        newEntries.push({
          id: `${Date.now()}-empty`,
          timestamp: nowTimestamp(),
          level: "info",
          text: "Program finished with no output.",
        });
      }
      setLogs((prev) => [...prev, ...newEntries]);
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        {
          id: `${Date.now()}-fatal`,
          timestamp: nowTimestamp(),
          level: "stderr",
          text: getSanitizedErrorMessage(err, SANITIZED_MESSAGES.runner),
        },
      ]);
    } finally {
      setRunning(false);
    }
  };

  const handleCreateNewFile = (e: React.FormEvent) => {
    e.preventDefault();
    const rawName = newFileNameDraft.trim();
    if (!rawName) return;
    const defaultExt =
      LANGUAGE_LABELS.find((l) => l.id === activeLanguage)?.defaultExt ?? ".txt";
    const finalName = rawName.includes(".") ? rawName : `${rawName}${defaultExt}`;
    const newId = `file-${Date.now().toString(36)}`;
    const newFile: ProjectFile = {
      id: newId,
      name: finalName,
      content: "",
    };
    setFilesByLang((prev) => ({
      ...prev,
      [activeLanguage]: [...prev[activeLanguage], newFile],
    }));
    setActiveFileIdByLang((prev) => ({
      ...prev,
      [activeLanguage]: newId,
    }));
    setNewFileNameDraft("");
    setNewFilePromptOpen(false);
    showToast(`Created ${finalName}`);
  };

  const handleCommitRename = (fileId: string) => {
    const cleaned = renameDraft.trim();
    setRenamingFileId(null);
    if (!cleaned) return;
    setFilesByLang((prev) => ({
      ...prev,
      [activeLanguage]: prev[activeLanguage].map((f) =>
        f.id === fileId ? { ...f, name: cleaned } : f,
      ),
    }));
  };

  const handleDeleteFile = (fileId: string) => {
    if (currentFiles.length <= 1) {
      showToast("At least one file must remain in the project.");
      return;
    }
    const remaining = currentFiles.filter((f) => f.id !== fileId);
    setFilesByLang((prev) => ({
      ...prev,
      [activeLanguage]: remaining,
    }));
    if (activeFileId === fileId && remaining[0]) {
      setActiveFileIdByLang((prev) => ({
        ...prev,
        [activeLanguage]: remaining[0].id,
      }));
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const content = await file.text();
      const targetLang = detectLanguageFromExt(file.name, activeLanguage);
      const newId = `imp-${Date.now().toString(36)}`;
      const imported: ProjectFile = { id: newId, name: file.name, content };

      setActiveLanguage(targetLang);
      setFilesByLang((prev) => ({
        ...prev,
        [targetLang]: [...prev[targetLang], imported],
      }));
      setActiveFileIdByLang((prev) => ({
        ...prev,
        [targetLang]: newId,
      }));
      setOutputTab(targetLang === "web" ? "preview" : "console");
      showToast(`Imported ${file.name}`);
    } catch (err) {
      showToast(getSanitizedErrorMessage(err, SANITIZED_MESSAGES.fileIo));
    }
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleExportSingleFile = async () => {
    if (!activeFile) return;
    const { isNative } = detectPlatform();
    if (isNative) {
      try {
        await Filesystem.writeFile({
          path: activeFile.name,
          data: activeFile.content,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
        });
        showToast(`Saved ${activeFile.name} to Documents`);
        return;
      } catch {
        // Fallback to browser Blob download
      }
    }
    triggerBlobDownload(
      new Blob([activeFile.content], { type: "text/plain;charset=utf-8" }),
      activeFile.name,
    );
    showToast(`Exported ${activeFile.name}`);
  };

  const handleExportProjectZip = () => {
    const zipBlob = createZipBlob(
      currentFiles.map((f) => ({ name: f.name, content: f.content })),
    );
    triggerBlobDownload(zipBlob, `mytube-${activeLanguage}-project.zip`);
    showToast(`Exported mytube-${activeLanguage}-project.zip`);
  };

  const handleResetBoilerplate = () => {
    const defaults = createDefaultFilesByLang()[activeLanguage];
    const defaultActive = createDefaultActiveIds()[activeLanguage];
    setFilesByLang((prev) => ({
      ...prev,
      [activeLanguage]: defaults,
    }));
    setActiveFileIdByLang((prev) => ({
      ...prev,
      [activeLanguage]: defaultActive,
    }));
    setLogs([]);
    setLastDurationMs(null);
    showToast("Reset project templates");
  };

  const handleCopyLogs = async () => {
    const plain = logs
      .map((l) => `[${l.timestamp}] ${stripAnsiCodes(l.text)}`)
      .join("\n");
    if (!plain) return;
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedLogs(true);
      window.setTimeout(() => setCopiedLogs(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const rootStyle: React.CSSProperties = {
    ...(visualViewportHeight ? { height: `${visualViewportHeight}px` } : {}),
    "--ide-split-pct": `${splitPct}%`,
  } as React.CSSProperties;

  return (
    <div
      style={rootStyle}
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#090d16] text-slate-100"
    >
      {/* Top Luxury Glass Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1e293b] bg-[#0b1120]/90 px-3 py-2 backdrop-blur-xl sm:px-4">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#1e293b] bg-[#0f172a] px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-400/50 hover:text-cyan-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Workspace</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/10 text-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.2)]">
              <Code2 className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-xs font-bold tracking-tight text-white sm:text-sm">
                MyTube <span className="text-cyan-400">Code IDE</span>
              </h1>
            </div>
          </div>
        </div>

        {/* Language Switcher, View Mode & Run Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <select
            aria-label="Language"
            value={activeLanguage}
            onChange={(e) => handleLanguageChange(e.target.value as CodeLanguage)}
            className="h-8 rounded-lg border border-[#1e293b] bg-[#0f172a] px-2.5 text-xs font-medium text-slate-100 focus:border-cyan-400 focus:outline-none"
          >
            {LANGUAGE_LABELS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-[#1e293b] bg-[#0f172a] p-0.5 text-[11px]">
            {(["editor", "split", "console"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setViewMode(mode);
                  setOutputFullscreen(false);
                }}
                className={`rounded-md px-2 py-1 font-medium capitalize transition-colors ${
                  viewMode === mode
                    ? "bg-cyan-500/20 text-cyan-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunCode()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-500 px-3.5 text-xs font-bold text-[#090d16] shadow-[0_0_20px_rgba(34,211,238,0.25)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>{running ? "Running..." : "Run"}</span>
          </button>
        </div>
      </header>

      {/* File System Strip (Tabs + New / Rename / Import / Single & ZIP Export) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1e293b] bg-[#0b1120]/70 px-3 py-1.5">
        <div className="scrollbar-none flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          {currentFiles.map((file) => {
            const isActive = file.id === activeFile?.id;
            const isRenaming = renamingFileId === file.id;
            return (
              <div
                key={file.id}
                className={`group flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                  isActive
                    ? "border-cyan-400/50 bg-cyan-500/12 text-cyan-200"
                    : "border-[#1e293b] bg-[#0f172a]/70 text-slate-400 hover:text-slate-200"
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                {isRenaming ? (
                  <input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => handleCommitRename(file.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCommitRename(file.id);
                      if (e.key === "Escape") setRenamingFileId(null);
                    }}
                    className="w-24 rounded bg-[#090d16] px-1 text-xs text-white focus:outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveFileIdByLang((prev) => ({
                        ...prev,
                        [activeLanguage]: file.id,
                      }))
                    }
                    className="font-mono font-medium"
                  >
                    {file.name}
                  </button>
                )}

                {isActive && !isRenaming && (
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingFileId(file.id);
                      setRenameDraft(file.name);
                    }}
                    title="Rename file"
                    aria-label={`Rename ${file.name}`}
                    className="rounded p-0.5 text-slate-400 hover:text-cyan-300"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                )}

                {currentFiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteFile(file.id)}
                    title="Delete file"
                    aria-label={`Delete ${file.name}`}
                    className="rounded p-0.5 text-slate-500 hover:text-rose-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}

          {newFilePromptOpen ? (
            <form
              onSubmit={handleCreateNewFile}
              className="flex shrink-0 items-center gap-1"
            >
              <input
                type="text"
                autoFocus
                value={newFileNameDraft}
                onChange={(e) => setNewFileNameDraft(e.target.value)}
                placeholder="filename..."
                className="h-7 w-28 rounded-lg border border-cyan-400/50 bg-[#090d16] px-2 text-xs text-white focus:outline-none"
              />
              <button
                type="submit"
                className="h-7 rounded-lg bg-cyan-500/20 px-2 text-[11px] font-semibold text-cyan-200"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => setNewFilePromptOpen(false)}
                className="h-7 rounded-lg px-1.5 text-[11px] text-slate-400"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setNewFilePromptOpen(true)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-dashed border-[#1e293b] px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-cyan-400/50 hover:text-cyan-300"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>New</span>
            </button>
          )}
        </div>

        {/* File Import / Export / Reset Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".js,.ts,.html,.css,.cpp,.py,.php,.json,.txt"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import file from device"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#1e293b] bg-[#0f172a] px-2 text-[11px] text-slate-300 hover:border-cyan-400/40 hover:text-white"
          >
            <Upload className="h-3 w-3" />
            <span className="hidden sm:inline">Import</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportSingleFile()}
            title="Download active file"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#1e293b] bg-[#0f172a] px-2 text-[11px] text-slate-300 hover:border-cyan-400/40 hover:text-white"
          >
            <Download className="h-3 w-3" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={handleExportProjectZip}
            title="Export project workspace as .zip"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#1e293b] bg-[#0f172a] px-2 text-[11px] text-cyan-300 hover:border-cyan-400/50"
          >
            <FolderArchive className="h-3 w-3" />
            <span className="hidden sm:inline">.ZIP</span>
          </button>

          <button
            type="button"
            onClick={handleResetBoilerplate}
            title="Reset template files"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#1e293b] bg-[#0f172a] px-2 text-[11px] text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {statusToast && (
        <div className="flex shrink-0 items-center justify-between border-b border-cyan-500/25 bg-cyan-500/10 px-3 py-1 text-[11px] text-cyan-200">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3 w-3 text-cyan-300" />
            <span>{statusToast}</span>
          </span>
        </div>
      )}

      {/* Main Split Workspace (Responsive Vertical on Mobile, Horizontal on Tablet/Desktop) */}
      <main
        ref={workspaceRef}
        className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row"
      >
        {/* EDITOR CANVAS */}
        {!outputFullscreen && viewMode !== "console" && (
          <section className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#090d16]">
            {/* Sub-bar showing active line */}
            <div className="flex h-7 shrink-0 items-center justify-between border-b border-[#1e293b] bg-[#0b1120] px-3 text-[11px] text-slate-400">
              <span className="font-mono">
                {activeFile?.name} · Ln {activeLine} / {lineCount}
              </span>
              <span className="text-[10px] text-slate-500">Auto-saved locally</span>
            </div>

            {/* Unified Single-Scroll Editor Viewport with 160px scroll-padding-bottom */}
            <div
              ref={editorScrollRef}
              style={{ scrollPaddingBottom: "160px" }}
              className="relative flex min-h-0 flex-1 overflow-auto scroll-pb-[160px] bg-[#090d16]"
            >
              {/* Sticky Line Numbers Gutter + Active Line Indicator */}
              <div
                aria-hidden="true"
                className="sticky left-0 z-10 shrink-0 select-none border-r border-[#1e293b] bg-[#0b1120] py-3 pb-[160px] text-right font-mono text-[13px] leading-6 text-slate-600"
              >
                {Array.from({ length: lineCount }, (_, idx) => {
                  const ln = idx + 1;
                  const isActive = ln === activeLine;
                  return (
                    <div
                      key={ln}
                      className={`h-6 px-2.5 leading-6 ${
                        isActive
                          ? "border-r-2 border-cyan-400 bg-cyan-500/12 font-semibold text-cyan-300"
                          : ""
                      }`}
                    >
                      {ln}
                    </div>
                  );
                })}
              </div>

              {/* Syntax Backdrop + Transparent Caret Textarea + Caret Auto-Scroll Sentinel */}
              <div className="relative min-h-full min-w-0 flex-1">
                {/* Active line background highlight strip */}
                <div
                  aria-hidden="true"
                  style={{ top: `${(activeLine - 1) * 24 + 12}px` }}
                  className="pointer-events-none absolute inset-x-0 h-6 bg-cyan-500/[0.06]"
                />

                {/* Caret auto-scroll beacon with scroll-margin-bottom */}
                <div
                  ref={caretBeaconRef}
                  aria-hidden="true"
                  style={{
                    top: `${(activeLine - 1) * 24 + 12}px`,
                    scrollMarginBottom: "160px",
                    scrollMarginTop: "32px",
                  }}
                  className="pointer-events-none absolute left-0 h-6 w-px"
                />

                {/* Syntax-highlighted monospace backdrop driving exact content dimensions */}
                <pre
                  aria-hidden="true"
                  className="pointer-events-none m-0 min-h-full whitespace-pre p-3 pb-[160px] font-mono text-[13px] leading-6 text-slate-200 tab-size-2"
                  dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                />

                {/* Transparent-text editable textarea aligned 1:1 over backdrop */}
                <textarea
                  ref={textareaRef}
                  value={currentCode}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateActiveFileContent(val, true);
                    syncCaretLine(e.target, val);
                  }}
                  onClick={(e) => syncCaretLine(e.currentTarget)}
                  onKeyUp={(e) => syncCaretLine(e.currentTarget)}
                  onSelect={(e) => syncCaretLine(e.currentTarget)}
                  onKeyDown={handleEditorKeyDown}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  aria-label="Code editor canvas"
                  className="absolute inset-0 h-full w-full resize-none overflow-hidden whitespace-pre bg-transparent p-3 pb-[160px] font-mono text-[13px] leading-6 text-transparent caret-cyan-300 selection:bg-cyan-500/25 focus:outline-none tab-size-2"
                />
              </div>
            </div>
          </section>
        )}

        {/* DRAGGABLE SPLITTER DIVIDER (Split mode only) */}
        {!outputFullscreen && viewMode === "split" && (
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              setDraggingSplit(true);
            }}
            role="separator"
            aria-label="Resize editor and output console"
            className="flex h-2.5 shrink-0 touch-none cursor-row-resize items-center justify-center border-y border-[#1e293b] bg-[#0f172a] transition-colors hover:bg-cyan-500/25 md:h-auto md:w-2.5 md:cursor-col-resize md:border-x md:border-y-0"
          >
            <GripHorizontal className="h-3.5 w-3.5 text-slate-500 md:hidden" />
            <GripVertical className="hidden h-3.5 w-3.5 text-slate-500 md:block" />
          </div>
        )}

        {/* OUTPUT & RUNNER CONSOLE */}
        {(outputFullscreen || viewMode !== "editor") && (
          <section
            className={`flex min-h-0 flex-col overflow-hidden bg-[#060911] ${
              outputFullscreen || viewMode === "console"
                ? "flex-1"
                : "h-[var(--ide-split-pct)] shrink-0 md:h-full md:w-[var(--ide-split-pct)]"
            }`}
          >
            <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#1e293b] bg-[#0b1120] px-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOutputTab("console")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    outputTab === "console"
                      ? "bg-cyan-500/15 text-cyan-300"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>Console</span>
                  {logs.length > 0 && (
                    <span className="rounded-full bg-[#1e293b] px-1.5 text-[10px] text-cyan-300">
                      {logs.length}
                    </span>
                  )}
                </button>

                {activeLanguage === "web" && (
                  <button
                    type="button"
                    onClick={() => setOutputTab("preview")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      outputTab === "preview"
                        ? "bg-violet-500/20 text-violet-300"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Live Preview</span>
                  </button>
                )}

                {lastDurationMs !== null && (
                  <span className="hidden font-mono text-[10px] text-emerald-300 sm:inline">
                    [Execution finished in {lastDurationMs}ms]
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyLogs()}
                  title="Copy logs"
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[#1e293b] bg-[#0f172a] px-2 text-[11px] text-slate-300 hover:text-white"
                >
                  {copiedLogs ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span className="hidden sm:inline">Copy Logs</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLogs([]);
                    setLastDurationMs(null);
                  }}
                  title="Clear output"
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[#1e293b] bg-[#0f172a] px-2 text-[11px] text-slate-300 hover:text-white"
                >
                  <Eraser className="h-3 w-3" />
                  <span className="hidden sm:inline">Clear</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOutputFullscreen((prev) => !prev)}
                  title={outputFullscreen ? "Exit fullscreen" : "Expand output"}
                  aria-label="Toggle fullscreen output"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#1e293b] bg-[#0f172a] text-slate-300 hover:text-cyan-300"
                >
                  {outputFullscreen ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Output Body */}
            <div className="min-h-0 flex-1 overflow-auto">
              {outputTab === "preview" && activeLanguage === "web" ? (
                <div className="relative h-full w-full bg-[#090d16]">
                  <iframe
                    title="MyTube Web Sandbox"
                    srcDoc={webPreviewDoc}
                    sandbox="allow-scripts"
                    className="h-full w-full border-0"
                  />
                  {draggingSplit && (
                    <div className="absolute inset-0 z-10 bg-transparent" />
                  )}
                </div>
              ) : (
                <div className="space-y-2 p-3 font-mono text-xs leading-relaxed">
                  {lastDurationMs !== null && (
                    <div className="text-[11px] text-emerald-400 sm:hidden">
                      [Execution finished in {lastDurationMs}ms]
                    </div>
                  )}

                  {logs.length === 0 ? (
                    <p className="text-slate-500">
                      Click &ldquo;Run&rdquo; to execute code and stream live logs here.
                    </p>
                  ) : (
                    logs.map((entry) => {
                      const defaultColor =
                        entry.level === "stderr"
                          ? "text-rose-300"
                          : entry.level === "warn"
                            ? "text-amber-300"
                            : entry.level === "info"
                              ? "text-cyan-300"
                              : "text-emerald-300";
                      const spans = parseAnsiSegments(entry.text, defaultColor);
                      return (
                        <div
                          key={entry.id}
                          className={`rounded-lg border px-2.5 py-1.5 ${
                            entry.level === "stderr"
                              ? "border-rose-500/30 bg-rose-500/10"
                              : "border-[#1e293b]/70 bg-[#0b1120]/70"
                          }`}
                        >
                          <span className="mr-2 text-[10px] text-slate-500">
                            [{entry.timestamp}]
                          </span>
                          <pre className="inline whitespace-pre-wrap break-words font-mono">
                            {spans.map((sp, i) => (
                              <span key={i} className={sp.className}>
                                {sp.text}
                              </span>
                            ))}
                          </pre>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Mobile Quick-Access Coding Bar pinned directly above the virtual keyboard */}
      {!outputFullscreen && viewMode !== "console" && (
        <div
          role="toolbar"
          aria-label="Mobile quick coding keys"
          className="shrink-0 border-t border-[#1e293b] bg-[#0b1120]/95 px-2 py-2 backdrop-blur-xl md:hidden"
        >
          <div className="scrollbar-none flex touch-pan-x items-center gap-1.5 overflow-x-auto">
            {LUXURY_QUICK_KEYS.map((keyItem) => {
              const isAction = Boolean(keyItem.action);
              return (
                <button
                  key={keyItem.id}
                  type="button"
                  onPointerDown={(e) => e.preventDefault()}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleQuickKeyTap(keyItem)}
                  className={`inline-flex h-9 min-w-[38px] shrink-0 select-none items-center justify-center gap-1 rounded-lg border px-2.5 font-mono text-xs font-semibold transition-transform active:scale-95 ${
                    isAction
                      ? "border-violet-500/40 bg-violet-500/15 text-violet-200 active:bg-violet-500/30"
                      : "border-[#1e293b] bg-[#0f172a] text-slate-100 active:border-cyan-400 active:bg-cyan-500/20 active:text-cyan-300"
                  }`}
                >
                  {keyItem.action === "undo" && <Undo2 className="h-3.5 w-3.5" />}
                  {keyItem.action === "redo" && <Redo2 className="h-3.5 w-3.5" />}
                  <span>{keyItem.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
