"use client";

import React from "react";
import { CornerDownRight, Eraser, Undo2 } from "lucide-react";

export interface MobileQuickKeysProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  code: string;
  onInsertCode: (nextCode: string, nextCursorStart: number, nextCursorEnd?: number) => void;
  onUndo: () => void;
  isEditorFocused?: boolean;
}

interface QuickKeyDef {
  id: string;
  label: string;
  title: string;
  insert?: string;
  cursorOffset?: number;
  wrapPair?: [string, string];
  action?: "undo" | "indent" | "clear";
}

const QUICK_KEYS: QuickKeyDef[] = [
  { id: "tab", label: "Tab", title: "Insert 2-space Tab", insert: "  ", cursorOffset: 2 },
  { id: "braces", label: "{ }", title: "Insert curly braces {}", wrapPair: ["{", "}"] },
  { id: "parens", label: "( )", title: "Insert parentheses ()", wrapPair: ["(", ")"] },
  { id: "brackets", label: "[ ]", title: "Insert square brackets []", wrapPair: ["[", "]"] },
  { id: "dquotes", label: '" "', title: 'Insert double quotes ""', wrapPair: ['"', '"'] },
  { id: "squotes", label: "' '", title: "Insert single quotes ''", wrapPair: ["'", "'"] },
  { id: "semi", label: ";", title: "Insert semicolon ;", insert: ";", cursorOffset: 1 },
  { id: "eq", label: "=", title: "Insert equals =", insert: "=", cursorOffset: 1 },
  { id: "arrow", label: "=>", title: "Insert fat arrow => ", insert: "=> ", cursorOffset: 3 },
  { id: "angles", label: "< >", title: "Insert angle brackets <>", wrapPair: ["<", ">"] },
  { id: "slash", label: "/", title: "Insert slash /", insert: "/", cursorOffset: 1 },
  { id: "colon", label: ":", title: "Insert colon :", insert: ":", cursorOffset: 1 },
  { id: "bang", label: "!", title: "Insert exclamation mark !", insert: "!", cursorOffset: 1 },
  { id: "amp", label: "&", title: "Insert ampersand &", insert: "&", cursorOffset: 1 },
  { id: "pipe", label: "|", title: "Insert pipe |", insert: "|", cursorOffset: 1 },
  { id: "undo", label: "Undo", title: "Undo last edit", action: "undo" },
  { id: "indent", label: "Indent", title: "Indent current line", action: "indent" },
  { id: "clear", label: "Clear Line", title: "Clear selection or current line", action: "clear" },
];

export function MobileQuickKeys({
  textareaRef,
  code,
  onInsertCode,
  onUndo,
  isEditorFocused = false,
}: MobileQuickKeysProps) {
  const preserveEditorFocus = (nextStart: number, nextEnd = nextStart) => {
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      if (document.activeElement !== el) {
        el.focus({ preventScroll: true });
      }
      el.selectionStart = nextStart;
      el.selectionEnd = nextEnd;
    });
  };

  const handleKeyPress = (key: QuickKeyDef) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? code.length;
    const end = el?.selectionEnd ?? code.length;

    if (key.action === "undo") {
      onUndo();
      requestAnimationFrame(() => {
        const target = textareaRef.current;
        if (target && document.activeElement !== target) {
          target.focus({ preventScroll: true });
        }
      });
      return;
    }

    if (key.action === "indent") {
      const lineStart = code.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const nextCode = `${code.slice(0, lineStart)}  ${code.slice(lineStart)}`;
      const nextStart = start + 2;
      const nextEnd = end + 2;
      onInsertCode(nextCode, nextStart, nextEnd);
      preserveEditorFocus(nextStart, nextEnd);
      return;
    }

    if (key.action === "clear") {
      if (start !== end) {
        const nextCode = `${code.slice(0, start)}${code.slice(end)}`;
        onInsertCode(nextCode, start, start);
        preserveEditorFocus(start, start);
        return;
      }
      const lineStart = code.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const rawLineEnd = code.indexOf("\n", start);
      const lineEnd = rawLineEnd === -1 ? code.length : rawLineEnd;
      const removeEnd =
        rawLineEnd !== -1 && lineStart === lineEnd ? rawLineEnd + 1 : lineEnd;
      const nextCode = `${code.slice(0, lineStart)}${code.slice(removeEnd)}`;
      onInsertCode(nextCode, lineStart, lineStart);
      preserveEditorFocus(lineStart, lineStart);
      return;
    }

    if (key.wrapPair) {
      const [openChar, closeChar] = key.wrapPair;
      const selected = code.slice(start, end);
      const inserted = `${openChar}${selected}${closeChar}`;
      const nextCode = `${code.slice(0, start)}${inserted}${code.slice(end)}`;
      const cursorPos = selected.length > 0 ? start + inserted.length : start + openChar.length;
      onInsertCode(nextCode, cursorPos, cursorPos);
      preserveEditorFocus(cursorPos, cursorPos);
      return;
    }

    const insertion = key.insert ?? "";
    const offset = key.cursorOffset ?? insertion.length;
    const nextCode = `${code.slice(0, start)}${insertion}${code.slice(end)}`;
    const nextCursor = start + offset;
    onInsertCode(nextCode, nextCursor, nextCursor);
    preserveEditorFocus(nextCursor, nextCursor);
  };

  return (
    <div
      className={`sticky bottom-0 z-20 border-t bg-[#0a0a0c]/92 px-2 py-2 backdrop-blur-xl transition-colors md:hidden ${
        isEditorFocused ? "border-[#00E5FF]/40" : "border-white/[0.08]"
      }`}
      role="toolbar"
      aria-label="Mobile quick coding keys"
    >
      <div className="scrollbar-none flex touch-pan-x items-center gap-1.5 overflow-x-auto">
        {QUICK_KEYS.map((key) => {
          const isSpecial = Boolean(key.action);
          return (
            <button
              key={key.id}
              type="button"
              title={key.title}
              aria-label={key.title}
              onPointerDown={(e) => {
                // Keep mobile software keyboard focused inside textarea on tap
                e.preventDefault();
              }}
              onMouseDown={(e) => {
                e.preventDefault();
              }}
              onClick={() => handleKeyPress(key)}
              className={`inline-flex h-9 min-w-[38px] shrink-0 select-none items-center justify-center gap-1 rounded-lg border px-2.5 font-mono text-xs font-medium transition-all active:scale-95 ${
                isSpecial
                  ? "border-[#6366F1]/35 bg-[#6366F1]/15 text-[#c7d2fe] active:bg-[#6366F1]/30"
                  : "border-white/[0.12] bg-[#14141b] text-zinc-100 active:border-[#00E5FF]/60 active:bg-[#00E5FF]/20 active:text-[#00E5FF]"
              }`}
            >
              {key.action === "undo" && <Undo2 className="h-3.5 w-3.5" />}
              {key.action === "indent" && <CornerDownRight className="h-3.5 w-3.5" />}
              {key.action === "clear" && <Eraser className="h-3.5 w-3.5" />}
              <span>{key.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
