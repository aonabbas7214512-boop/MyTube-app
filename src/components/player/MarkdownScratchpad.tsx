"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Clock,
  Download,
  Edit3,
  Eye,
  Plus,
} from "lucide-react";
import { formatDuration } from "@/data/curriculum";

interface MarkdownScratchpadProps {
  lectureId: string;
  lectureTitle: string;
  initialMarkdown: string;
  updatedAt?: number;
  getCurrentTime: () => number;
  onSeekTo: (seconds: number) => void;
  onSaveMarkdown: (markdown: string) => void;
}

function parseTimestampToSeconds(label: string): number {
  const parts = label.split(":").map((n) => Number.parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

function renderInlineTokens(
  text: string,
  onSeekTo: (seconds: number) => void,
): React.ReactNode[] {
  const tokenRegex = /(\[\d{1,2}:\d{2}(?::\d{2})?\]|`[^`]+`|\*\*[^*]+\*\*)/g;
  const segments = text.split(tokenRegex);

  return segments.map((seg, idx) => {
    if (/^\[\d{1,2}:\d{2}(?::\d{2})?\]$/.test(seg)) {
      const inner = seg.slice(1, -1);
      const secs = parseTimestampToSeconds(inner);
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onSeekTo(secs)}
          className="mx-0.5 inline-flex items-center gap-1 rounded border border-[#00E5FF]/40 bg-[#00E5FF]/12 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#00E5FF] transition-colors hover:bg-[#00E5FF]/25"
          title={`Jump video to ${inner}`}
        >
          <Clock className="h-2.5 w-2.5" />
          {inner}
        </button>
      );
    }
    if (seg.startsWith("`") && seg.endsWith("`") && seg.length >= 2) {
      return (
        <code
          key={idx}
          className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[12px] text-[#a5b4fc]"
        >
          {seg.slice(1, -1)}
        </code>
      );
    }
    if (seg.startsWith("**") && seg.endsWith("**") && seg.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{seg}</React.Fragment>;
  });
}

function MarkdownPreview({
  markdown,
  onSeekTo,
}: {
  markdown: string;
  onSeekTo: (seconds: number) => void;
}) {
  if (!markdown.trim()) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-zinc-500">
        <Bookmark className="mb-2 h-6 w-6 text-zinc-600" />
        <p>You haven&apos;t written any notes for this lesson yet.</p>
        <p className="mt-1">
          Click &ldquo;Add Note at Current Time&rdquo; to bookmark a moment in the video.
        </p>
      </div>
    );
  }

  const lines = markdown.split("\n");
  const elements: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];

  lines.forEach((line, index) => {
    if (line.trim().startsWith("```")) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLines = [];
      } else {
        inCodeBlock = false;
        elements.push(
          <pre
            key={`code-${index}`}
            className="my-2 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#09090c] p-3 font-mono text-xs leading-relaxed text-cyan-200"
          >
            <code>{codeLines.join("\n")}</code>
          </pre>,
        );
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      return;
    }

    if (line.startsWith("### ")) {
      elements.push(
        <h4 key={index} className="mt-3 mb-1 text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
          {renderInlineTokens(line.slice(4), onSeekTo)}
        </h4>,
      );
    } else if (line.startsWith("## ")) {
      elements.push(
        <h3 key={index} className="mt-4 mb-1.5 text-sm font-bold text-white">
          {renderInlineTokens(line.slice(3), onSeekTo)}
        </h3>,
      );
    } else if (line.startsWith("# ")) {
      elements.push(
        <h2 key={index} className="mt-2 mb-2 text-base font-bold text-white">
          {renderInlineTokens(line.slice(2), onSeekTo)}
        </h2>,
      );
    } else if (line.trim().startsWith("- ") || line.trim().startsWith("* ")) {
      elements.push(
        <li key={index} className="ml-4 list-disc text-xs leading-relaxed text-zinc-300">
          {renderInlineTokens(line.trim().slice(2), onSeekTo)}
        </li>,
      );
    } else if (line.trim() === "") {
      elements.push(<div key={index} className="h-2" />);
    } else {
      elements.push(
        <p key={index} className="text-xs leading-relaxed text-zinc-300">
          {renderInlineTokens(line, onSeekTo)}
        </p>,
      );
    }
  });

  return <div className="space-y-1">{elements}</div>;
}

export function MarkdownScratchpad({
  lectureId,
  lectureTitle,
  initialMarkdown,
  updatedAt,
  getCurrentTime,
  onSeekTo,
  onSaveMarkdown,
}: MarkdownScratchpadProps) {
  const [draft, setDraft] = useState(initialMarkdown);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleSave = (nextValue: string) => {
    setSaveState("saving");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      onSaveMarkdown(nextValue);
      setSaveState("saved");
    }, 350);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const handleInsertTimestamp = () => {
    const secs = getCurrentTime();
    const stamp = `[${formatDuration(secs)}] `;
    const el = textareaRef.current;

    if (mode === "preview") {
      setMode("edit");
    }

    if (el) {
      const start = el.selectionStart ?? draft.length;
      const end = el.selectionEnd ?? draft.length;
      const prefix = start > 0 && draft[start - 1] !== "\n" ? "\n" : "";
      const next = `${draft.slice(0, start)}${prefix}${stamp}${draft.slice(end)}`;
      setDraft(next);
      scheduleSave(next);
      requestAnimationFrame(() => {
        el.focus();
        const cursor = start + prefix.length + stamp.length;
        el.setSelectionRange(cursor, cursor);
      });
    } else {
      const prefix = draft && !draft.endsWith("\n") ? "\n" : "";
      const next = `${draft}${prefix}${stamp}`;
      setDraft(next);
      scheduleSave(next);
    }
  };

  const handleExportMarkdown = () => {
    const content = `# ${lectureTitle}\n\n${draft}`;
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${lectureId}-notes.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  // Extract inline timestamps for quick jump chips even in Edit mode
  const extractedStamps = Array.from(
    new Set(draft.match(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g) ?? []),
  ).slice(0, 8);

  return (
    <aside className="glass-panel flex h-full min-h-[420px] flex-col rounded-2xl border border-white/[0.08]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
        <div className="flex items-center gap-2">
          <Bookmark className="h-4 w-4 text-[#00E5FF]" />
          <span className="text-sm font-semibold text-white">Your Notes</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400">
            <Check className="h-3 w-3 text-emerald-400" />
            {saveState === "saving"
              ? "Saving..."
              : updatedAt
                ? "Saved"
                : "Ready"}
          </span>

          <div className="ml-1 inline-flex rounded-lg border border-white/[0.08] bg-[#0d0d11] p-0.5">
            <button
              type="button"
              onClick={() => setMode("edit")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                mode === "edit"
                  ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Edit3 className="h-3 w-3" />
              <span>Write</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                mode === "preview"
                  ? "bg-[#6366F1]/25 text-[#c7d2fe]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Eye className="h-3 w-3" />
              <span>Read</span>
            </button>
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-white/[0.02] px-4 py-2">
        <button
          type="button"
          onClick={handleInsertTimestamp}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2.5 py-1 text-xs font-medium text-[#00E5FF] transition-colors hover:bg-[#00E5FF]/20"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Note at Current Time</span>
        </button>

        <button
          type="button"
          onClick={handleExportMarkdown}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-zinc-300 hover:border-white/20 hover:text-white"
          title="Download your notes as a file"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download Notes</span>
        </button>
      </div>

      {/* Editor or Preview Surface */}
      <div className="flex-1 overflow-y-auto p-4">
        {mode === "edit" ? (
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => {
              const val = e.target.value;
              setDraft(val);
              scheduleSave(val);
            }}
            placeholder={`# ${lectureTitle}\n\nWrite your key takeaways here...\nClick "Add Note at Current Time" to link a note to any video timestamp.`}
            className="h-full min-h-[280px] w-full resize-none bg-transparent text-sm leading-relaxed text-zinc-200 placeholder:text-zinc-600 focus:outline-none"
          />
        ) : (
          <MarkdownPreview markdown={draft} onSeekTo={onSeekTo} />
        )}
      </div>

      {/* Extracted Clickable Timestamp Jump Bar */}
      {extractedStamps.length > 0 && (
        <div className="border-t border-white/[0.06] px-4 py-2.5">
          <p className="mb-1.5 text-[11px] font-medium text-zinc-400">
            Jump to Bookmarked Times
          </p>
          <div className="flex flex-wrap gap-1.5">
            {extractedStamps.map((stamp) => {
              const inner = stamp.slice(1, -1);
              return (
                <button
                  key={stamp}
                  type="button"
                  onClick={() => onSeekTo(parseTimestampToSeconds(inner))}
                  className="inline-flex items-center gap-1 rounded-md border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-2 py-0.5 font-mono text-[10px] text-[#00E5FF] hover:bg-[#00E5FF]/20"
                >
                  <Clock className="h-2.5 w-2.5" />
                  <span>{inner}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
