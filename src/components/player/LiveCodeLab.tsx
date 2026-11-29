"use client";

import React, { useMemo, useRef, useState } from "react";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  Eraser,
  FilePlus2,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  Upload,
} from "lucide-react";
import { useMyTube } from "@/context/MyTubeProvider";
import { detectPlatform } from "@/lib/capacitor/nativeBridge";
import {
  SANITIZED_MESSAGES,
  getSanitizedErrorMessage,
} from "@/lib/utils/formatError";
import {
  LANGUAGE_CONFIGS,
  LANGUAGE_ORDER,
  executeCode,
  getDefaultLanguageForTrack,
  type CodeExecutionResult,
  type CodeLanguage,
} from "@/lib/codeRunner";
import {
  applyCompletion,
  getCompletionMatches,
  type CodeCompletionItem,
  type CompletionQueryResult,
} from "@/lib/editorCompletions";
import { MobileQuickKeys } from "@/components/player/MobileQuickKeys";
import type { TrackId } from "@/types/mytube";

interface LiveCodeLabProps {
  trackId?: TrackId;
}

const EXPORT_FILENAME_MAP: Record<CodeLanguage, string> = {
  web: "index.html",
  javascript: "main.js",
  typescript: "main.ts",
  python: "script.py",
  cpp: "main.cpp",
  php: "index.php",
};

function detectLanguageFromFilename(
  filename: string,
  fallback: CodeLanguage,
): CodeLanguage {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm") || lower.endsWith(".css")) {
    return "web";
  }
  if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".cjs")) {
    return "javascript";
  }
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) {
    return "typescript";
  }
  if (lower.endsWith(".py")) {
    return "python";
  }
  if (
    lower.endsWith(".cpp") ||
    lower.endsWith(".cc") ||
    lower.endsWith(".cxx") ||
    lower.endsWith(".c") ||
    lower.endsWith(".h")
  ) {
    return "cpp";
  }
  if (lower.endsWith(".php")) {
    return "php";
  }
  return fallback;
}

export function LiveCodeLab({ trackId }: LiveCodeLabProps) {
  const {
    hydrated,
    isPro,
    runsRemaining,
    dailyRunsLimit,
    consumeCodeRun,
    setProModalOpen,
  } = useMyTube();

  const initialLang = getDefaultLanguageForTrack(trackId);
  const [isOpen, setIsOpen] = useState(true);
  const [language, setLanguage] = useState<CodeLanguage>(initialLang);

  const [codeByLang, setCodeByLang] = useState<Record<CodeLanguage, string>>(() => ({
    web: LANGUAGE_CONFIGS.web.starterCode,
    javascript: LANGUAGE_CONFIGS.javascript.starterCode,
    typescript: LANGUAGE_CONFIGS.typescript.starterCode,
    python: LANGUAGE_CONFIGS.python.starterCode,
    cpp: LANGUAGE_CONFIGS.cpp.starterCode,
    php: LANGUAGE_CONFIGS.php.starterCode,
  }));

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CodeExecutionResult | null>(null);
  const [webPreviewDoc, setWebPreviewDoc] = useState<string>(
    LANGUAGE_CONFIGS.web.starterCode,
  );
  const [fileStatusMsg, setFileStatusMsg] = useState<string | null>(null);

  const [activeLine, setActiveLine] = useState(1);
  const [isEditorFocused, setIsEditorFocused] = useState(false);
  const [completionState, setCompletionState] = useState<CompletionQueryResult | null>(
    null,
  );
  const [selectedCompletionIdx, setSelectedCompletionIdx] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const undoStackRef = useRef<
    Record<CodeLanguage, Array<{ code: string; cursor: number }>>
  >({
    web: [],
    javascript: [],
    typescript: [],
    python: [],
    cpp: [],
    php: [],
  });

  const currentCode = codeByLang[language];
  const currentConfig = LANGUAGE_CONFIGS[language];

  const lineCount = useMemo(
    () => Math.max(1, currentCode.split("\n").length),
    [currentCode],
  );

  const syncActiveLine = (el: HTMLTextAreaElement, valueOverride?: string) => {
    const text = valueOverride ?? el.value;
    const pos = el.selectionStart ?? 0;
    const lineNum = text.slice(0, pos).split("\n").length;
    setActiveLine(lineNum);
  };

  const pushUndoSnapshot = (snapshotCode: string, cursorPos: number) => {
    const stack = undoStackRef.current[language];
    const last = stack[stack.length - 1];
    if (last && last.code === snapshotCode) return;
    stack.push({ code: snapshotCode, cursor: cursorPos });
    if (stack.length > 60) {
      stack.shift();
    }
  };

  const handleUndo = () => {
    const stack = undoStackRef.current[language];
    const previous = stack.pop();
    if (!previous) {
      try {
        document.execCommand("undo");
      } catch {
        // Ignore if native undo is unavailable
      }
      return;
    }

    setCodeByLang((prev) => ({
      ...prev,
      [language]: previous.code,
    }));
    setCompletionState(null);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.selectionStart = previous.cursor;
      el.selectionEnd = previous.cursor;
      syncActiveLine(el, previous.code);
    });
  };

  const handleCodeChange = (nextCode: string, cursorPos?: number) => {
    const currentCursor = textareaRef.current?.selectionStart ?? currentCode.length;
    pushUndoSnapshot(currentCode, currentCursor);

    setCodeByLang((prev) => ({
      ...prev,
      [language]: nextCode,
    }));

    if (typeof cursorPos === "number") {
      const match = getCompletionMatches(language, nextCode, cursorPos, false);
      if (match.items.length > 0) {
        setCompletionState(match);
        setSelectedCompletionIdx(0);
      } else {
        setCompletionState(null);
      }
    }
  };

  const handleQuickKeyInsert = (
    nextCode: string,
    nextCursorStart: number,
    nextCursorEnd = nextCursorStart,
  ) => {
    const currentCursor = textareaRef.current?.selectionStart ?? currentCode.length;
    pushUndoSnapshot(currentCode, currentCursor);
    setCodeByLang((prev) => ({
      ...prev,
      [language]: nextCode,
    }));
    setCompletionState(null);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.selectionStart = nextCursorStart;
      el.selectionEnd = nextCursorEnd;
      syncActiveLine(el, nextCode);
    });
  };

  const handleAcceptCompletion = (item: CodeCompletionItem) => {
    const el = textareaRef.current;
    const cursorPos = el?.selectionStart ?? currentCode.length;
    const replaceStart = completionState?.replaceStart ?? cursorPos;

    const { nextCode, nextCursor } = applyCompletion(
      currentCode,
      replaceStart,
      cursorPos,
      item,
    );

    setCodeByLang((prev) => ({
      ...prev,
      [language]: nextCode,
    }));
    setCompletionState(null);
    setSelectedCompletionIdx(0);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.selectionStart = nextCursor;
        textareaRef.current.selectionEnd = nextCursor;
        syncActiveLine(textareaRef.current, nextCode);
      }
    });
  };

  const handleToggleSnippets = () => {
    if (completionState && completionState.items.length > 0) {
      setCompletionState(null);
      return;
    }
    const el = textareaRef.current;
    const pos = el?.selectionStart ?? currentCode.length;
    const match = getCompletionMatches(language, currentCode, pos, true);
    setCompletionState(match.items.length > 0 ? match : null);
    setSelectedCompletionIdx(0);
    el?.focus();
  };

  const showFileStatus = (message: string) => {
    setFileStatusMsg(message);
    window.setTimeout(() => {
      setFileStatusMsg((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  const handleRunCode = async () => {
    if (running) return;
    const allowed = await consumeCodeRun();
    if (!allowed) {
      return;
    }
    setRunning(true);
    setCompletionState(null);
    try {
      const execResult = await executeCode(language, currentCode);
      if (language === "web" && execResult.htmlDoc !== undefined) {
        setWebPreviewDoc(execResult.htmlDoc);
      }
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
    const starter = LANGUAGE_CONFIGS[language].starterCode;
    setCodeByLang((prev) => ({
      ...prev,
      [language]: starter,
    }));
    if (language === "web") {
      setWebPreviewDoc(starter);
    }
    setResult(null);
    setCompletionState(null);
    setActiveLine(1);
  };

  const handleNewFile = () => {
    const starter = LANGUAGE_CONFIGS[language].starterCode;
    if (
      currentCode !== starter &&
      typeof window !== "undefined" &&
      !window.confirm("Create a new file? Unsaved edits in this tab will be reset.")
    ) {
      return;
    }
    handleResetCode();
    showFileStatus(`New ${EXPORT_FILENAME_MAP[language]} ready`);
  };

  const handleImportFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const content = await file.text();
      const targetLang = detectLanguageFromFilename(file.name, language);
      setLanguage(targetLang);
      setCodeByLang((prev) => ({
        ...prev,
        [targetLang]: content,
      }));
      if (targetLang === "web") {
        setWebPreviewDoc(content);
      }
      setResult(null);
      setCompletionState(null);
      setActiveLine(1);
      showFileStatus(`Imported ${file.name}`);
    } catch (err) {
      showFileStatus(getSanitizedErrorMessage(err, SANITIZED_MESSAGES.fileIo));
    }
  };

  const handleExportFile = async () => {
    const filename = EXPORT_FILENAME_MAP[language];
    const { isNative } = detectPlatform();

    if (isNative) {
      try {
        await Filesystem.writeFile({
          path: filename,
          data: currentCode,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
        });
        showFileStatus(`Saved ${filename} to Documents`);
        return;
      } catch {
        try {
          await Filesystem.writeFile({
            path: filename,
            data: currentCode,
            directory: Directory.Data,
            encoding: Encoding.UTF8,
          });
          showFileStatus(`Saved ${filename}`);
          return;
        } catch {
          // Fall through to browser download trigger
        }
      }
    }

    const blob = new Blob([currentCode], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showFileStatus(`Exported ${filename}`);
  };

  const handleClearOutput = () => {
    setResult(null);
    if (language === "web") {
      setWebPreviewDoc("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Ctrl+Space opens autocomplete / snippet suggestions
    if (e.ctrlKey && e.code === "Space") {
      e.preventDefault();
      const pos = e.currentTarget.selectionStart ?? currentCode.length;
      const match = getCompletionMatches(language, currentCode, pos, true);
      setCompletionState(match.items.length > 0 ? match : null);
      setSelectedCompletionIdx(0);
      return;
    }

    // Handle active completion popup navigation
    if (completionState && completionState.items.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedCompletionIdx(
          (prev) => (prev + 1) % completionState.items.length,
        );
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedCompletionIdx(
          (prev) =>
            (prev - 1 + completionState.items.length) %
            completionState.items.length,
        );
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        const chosen =
          completionState.items[selectedCompletionIdx] ?? completionState.items[0];
        if (chosen) {
          handleAcceptCompletion(chosen);
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setCompletionState(null);
        return;
      }
    }

    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${currentCode.slice(0, start)}  ${currentCode.slice(end)}`;
      handleCodeChange(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
          syncActiveLine(textareaRef.current, next);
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
    <section className="glass-panel rounded-2xl border border-white/[0.08] overflow-hidden">
      {/* Collapsible Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.02] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#00E5FF]">
            <Code2 className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-white">Live Code Lab</h2>
            <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
              {currentConfig.label}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-[#00E5FF]/40 hover:text-[#00E5FF]"
        >
          <span>{isOpen ? "Hide Code Lab" : "Show Code Lab"}</span>
          {isOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {isOpen && (
        <div className="space-y-4 p-4">
          {/* Language Switcher & Runner Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-[#0a0a0c] p-1"
              role="tablist"
              aria-label="Programming language"
            >
              {LANGUAGE_ORDER.map((langId) => {
                const cfg = LANGUAGE_CONFIGS[langId];
                const active = language === langId;
                return (
                  <button
                    key={langId}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setLanguage(langId);
                      setResult(null);
                      setCompletionState(null);
                      setActiveLine(1);
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <span className="hidden sm:inline">{cfg.label}</span>
                    <span className="sm:hidden">{cfg.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".html,.css,.js,.ts,.py,.cpp,.php,.json,.txt"
                onChange={(e) => void handleImportFileChange(e)}
                className="hidden"
                aria-hidden="true"
              />

              <button
                type="button"
                onClick={handleNewFile}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-white/20 hover:text-white"
                title="Create new file from starter template"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>+ New File</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-white/20 hover:text-white"
                title="Import local code file"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import File</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExportFile()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-white/20 hover:text-white"
                title={`Export as ${EXPORT_FILENAME_MAP[language]}`}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Save / Export</span>
              </button>

              <button
                type="button"
                onClick={handleResetCode}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-white/20 hover:text-white"
                title="Restore starter template"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={handleClearOutput}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-white/20 hover:text-white"
                title="Clear output"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>

              {hydrated && isPro ? (
                <button
                  type="button"
                  onClick={() => setProModalOpen(true)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#00E5FF] transition-colors hover:bg-[#00E5FF]/20"
                  title="MyTube Pro active"
                >
                  <span>⚡ Pro • Unlimited</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setProModalOpen(true)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                    hydrated && runsRemaining <= 0
                      ? "border-red-500/40 bg-red-500/15 text-red-200 hover:bg-red-500/25"
                      : hydrated && runsRemaining <= 3
                        ? "border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                        : "border-white/[0.1] bg-white/[0.04] text-zinc-300 hover:border-[#00E5FF]/40 hover:text-white"
                  }`}
                  title="Daily free code execution quota — click for Pro unlimited"
                >
                  <span>
                    ⚡ Runs: {hydrated ? runsRemaining : dailyRunsLimit}/{dailyRunsLimit} remaining
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={running}
                onClick={() => void handleRunCode()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-4 py-1.5 text-xs font-semibold text-[#0a0a0c] shadow-[0_0_16px_rgba(0,229,255,0.2)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {running ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Running...</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Run Code</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {fileStatusMsg && (
            <div className="flex items-center justify-between rounded-lg border border-[#00E5FF]/25 bg-[#00E5FF]/10 px-3 py-1.5 text-xs text-[#cffafe]">
              <span>{fileStatusMsg}</span>
            </div>
          )}

          {/* Responsive Editor + Output Split */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* VS Code-Style Editor */}
            <div className="relative flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#08080b]">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-zinc-400">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-zinc-300">Editor</span>
                  <span className="text-[11px] text-zinc-500">Ln {activeLine}</span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleSnippets}
                  className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#00E5FF] hover:border-[#00E5FF]/40"
                  title="Show code completions & snippets (Ctrl+Space)"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Snippets</span>
                </button>
              </div>

              <div className="relative flex h-72 min-h-[240px] flex-1 overflow-hidden">
                {/* Synchronized Line Numbers Gutter */}
                <div
                  ref={gutterRef}
                  aria-hidden="true"
                  className="select-none overflow-hidden border-r border-white/[0.06] bg-[#0b0b10] py-3 text-right font-mono text-xs leading-6 text-zinc-600"
                >
                  {Array.from({ length: lineCount }, (_, idx) => {
                    const lineNum = idx + 1;
                    const isCurrent = lineNum === activeLine;
                    return (
                      <div
                        key={lineNum}
                        className={`h-6 px-2.5 leading-6 ${
                          isCurrent
                            ? "bg-[#00E5FF]/12 font-semibold text-[#00E5FF]"
                            : ""
                        }`}
                      >
                        {lineNum}
                      </div>
                    );
                  })}
                </div>

                {/* Code Input Area */}
                <textarea
                  ref={textareaRef}
                  value={currentCode}
                  onChange={(e) => {
                    const val = e.target.value;
                    const pos = e.target.selectionStart ?? val.length;
                    handleCodeChange(val, pos);
                    syncActiveLine(e.target, val);
                  }}
                  onScroll={(e) => {
                    if (gutterRef.current) {
                      gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                    }
                  }}
                  onClick={(e) => syncActiveLine(e.currentTarget)}
                  onKeyUp={(e) => syncActiveLine(e.currentTarget)}
                  onSelect={(e) => syncActiveLine(e.currentTarget)}
                  onFocus={() => setIsEditorFocused(true)}
                  onBlur={() => setIsEditorFocused(false)}
                  onKeyDown={handleKeyDown}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  aria-label={`${currentConfig.label} code editor`}
                  className="h-full w-full flex-1 resize-none overflow-auto whitespace-pre bg-transparent p-3 font-mono text-xs leading-6 text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                />

                {/* Autocomplete & Snippet Popup */}
                {completionState && completionState.items.length > 0 && (
                  <div
                    className="glass-panel-strong absolute bottom-2 left-12 right-2 z-20 max-h-48 overflow-y-auto rounded-xl border border-[#00E5FF]/35 shadow-[0_16px_40px_rgba(0,0,0,0.85)]"
                    role="listbox"
                    aria-label="Code suggestions"
                  >
                    <div className="flex items-center justify-between border-b border-white/[0.06] px-2.5 py-1 text-[10px] font-medium text-zinc-400">
                      <span>Suggestions ({currentConfig.shortLabel})</span>
                      <span>Tab / Enter to insert · Esc</span>
                    </div>
                    {completionState.items.map((item, idx) => {
                      const isSelected = idx === selectedCompletionIdx;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleAcceptCompletion(item);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition-colors ${
                            isSelected
                              ? "bg-[#00E5FF]/15 text-white"
                              : "text-zinc-300 hover:bg-white/[0.05]"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`rounded px-1.5 py-0.2 font-mono text-[10px] ${
                                item.kind === "snippet"
                                  ? "bg-[#6366F1]/25 text-[#c7d2fe]"
                                  : item.kind === "tag"
                                    ? "bg-[#00E5FF]/20 text-[#00E5FF]"
                                    : "bg-white/[0.08] text-zinc-300"
                              }`}
                            >
                              {item.kind}
                            </span>
                            <span className="truncate font-mono font-medium">
                              {item.label}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] text-zinc-400">
                            {item.detail}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Mobile Quick-Key Accessory Strip (hidden on md+ desktop screens) */}
              <MobileQuickKeys
                textareaRef={textareaRef}
                code={currentCode}
                onInsertCode={handleQuickKeyInsert}
                onUndo={handleUndo}
                isEditorFocused={isEditorFocused}
              />
            </div>

            {/* Output Console / Live Web Preview */}
            <div className="flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#08080b]">
              <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-zinc-400">
                <div className="flex items-center gap-1.5 font-medium">
                  <Terminal className="h-3.5 w-3.5 text-[#00E5FF]" />
                  <span>{language === "web" ? "Live Preview" : "Output"}</span>
                </div>
                <span className="text-[11px] text-zinc-500">
                  {result
                    ? `${result.durationMs} ms`
                    : currentConfig.runsLocally
                      ? "Runs locally"
                      : "Runs online"}
                </span>
              </div>

              {language === "web" ? (
                <div className="h-72 min-h-[240px] flex-1 bg-[#0f111a]">
                  {webPreviewDoc ? (
                    <iframe
                      title="Live HTML CSS JS Preview"
                      srcDoc={webPreviewDoc}
                      sandbox="allow-scripts"
                      className="h-full w-full border-0"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-xs text-zinc-500">
                      Preview cleared. Click &ldquo;Run Code&rdquo; to render again.
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-72 min-h-[240px] flex-1 overflow-auto p-3 font-mono text-xs leading-relaxed">
                  {running ? (
                    <div className="flex items-center gap-2 text-zinc-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00E5FF]" />
                      <span>Executing {currentConfig.label}...</span>
                    </div>
                  ) : !result ? (
                    <p className="text-zinc-500">
                      Click &ldquo;Run Code&rdquo; to see the output here.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {result.stdout && (
                        <pre className="whitespace-pre-wrap break-words text-emerald-300">
                          {result.stdout}
                        </pre>
                      )}
                      {result.stderr && (
                        <pre className="whitespace-pre-wrap break-words rounded-lg border border-red-500/25 bg-red-500/10 p-2.5 text-red-300">
                          {result.stderr}
                        </pre>
                      )}
                      {!result.stdout && !result.stderr && (
                        <p className="text-zinc-500">
                          Program finished with no output.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
