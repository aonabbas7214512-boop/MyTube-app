"use client";

import React, { useRef, useState } from "react";
import {
  Download,
  FileCode2,
  FolderArchive,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { WorkspaceExecutionLanguage } from "@/lib/codeRunner";

export interface WorkspaceCustomFile {
  id: string;
  name: string;
  language: WorkspaceExecutionLanguage;
  content: string;
  updatedAt: number;
}

interface QuickFileManagerModalProps {
  open: boolean;
  onClose: () => void;
  activeLanguage: WorkspaceExecutionLanguage;
  activeFilename: string;
  activeCode: string;
  customFiles: WorkspaceCustomFile[];
  activeCustomFileId: string | null;
  languageLabels: Record<WorkspaceExecutionLanguage, string>;
  onSelectCustomFile: (fileId: string) => void;
  onCreateCustomFile: (name: string, language: WorkspaceExecutionLanguage) => void;
  onDeleteCustomFile: (fileId: string) => void;
  onImportFileContent: (
    filename: string,
    content: string,
    detectedLang: WorkspaceExecutionLanguage,
  ) => void;
  onExportCurrentFile: () => void;
  onExportProjectZip: () => void;
}

export function detectLanguageFromFilename(
  filename: string,
  fallback: WorkspaceExecutionLanguage,
): WorkspaceExecutionLanguage {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm") || lower.endsWith(".css")) {
    return "web";
  }
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) return "typescript";
  if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".jsx")) {
    return "javascript";
  }
  if (lower.endsWith(".py")) return "python";
  if (lower.endsWith(".php")) return "php";
  if (lower.endsWith(".cpp") || lower.endsWith(".cc") || lower.endsWith(".h")) {
    return "cpp";
  }
  if (lower.endsWith(".java")) return "java";
  if (lower.endsWith(".go")) return "go";
  if (lower.endsWith(".rs")) return "rust";
  return fallback;
}

export function QuickFileManagerModal({
  open,
  onClose,
  activeLanguage,
  activeFilename,
  customFiles,
  activeCustomFileId,
  languageLabels,
  onSelectCustomFile,
  onCreateCustomFile,
  onDeleteCustomFile,
  onImportFileContent,
  onExportCurrentFile,
  onExportProjectZip,
}: QuickFileManagerModalProps) {
  const [newName, setNewName] = useState("");
  const [newLang, setNewLang] = useState<WorkspaceExecutionLanguage>(activeLanguage);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setStatusMsg("Enter a filename such as app.js or index.html.");
      return;
    }
    onCreateCustomFile(trimmed, newLang);
    setNewName("");
    setStatusMsg(`Created ${trimmed}`);
  };

  const handleDeviceImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const content = await file.text();
      const detected = detectLanguageFromFilename(file.name, activeLanguage);
      onImportFileContent(file.name, content, detected);
      setStatusMsg(`Imported ${file.name}`);
      onClose();
    } catch {
      setStatusMsg("Could not read selected file.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-file-manager-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0e0e14] p-4 text-zinc-100 shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#00E5FF]">
              <FolderOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 id="quick-file-manager-title" className="text-sm font-bold text-white">
                Quick File Manager
              </h2>
              <p className="text-[11px] text-zinc-400">
                Active: <span className="font-mono text-[#00E5FF]">{activeFilename}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close file manager"
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Import / Export Actions */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm,.css,.js,.mjs,.jsx,.ts,.tsx,.py,.php,.cpp,.cc,.h,.java,.go,.rs,.txt"
            onChange={(e) => void handleDeviceImport(e)}
            className="hidden"
            aria-label="Import code file from device"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-[#14141c] px-2 py-2.5 text-[11px] font-medium text-zinc-200 transition hover:border-[#00E5FF]/50 hover:text-[#00E5FF]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import File</span>
          </button>

          <button
            type="button"
            onClick={onExportCurrentFile}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-[#14141c] px-2 py-2.5 text-[11px] font-medium text-zinc-200 transition hover:border-[#00E5FF]/50 hover:text-[#00E5FF]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export File</span>
          </button>

          <button
            type="button"
            onClick={onExportProjectZip}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2 py-2.5 text-[11px] font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/20"
          >
            <FolderArchive className="h-3.5 w-3.5" />
            <span>Export .zip</span>
          </button>
        </div>

        {/* Create New File */}
        <form onSubmit={handleCreate} className="mt-4 space-y-2">
          <label
            htmlFor="quick-new-filename"
            className="block text-[11px] font-medium text-zinc-400"
          >
            New Custom File
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="quick-new-filename"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. practice.py"
              className="h-9 min-w-0 flex-1 rounded-lg border border-zinc-800 bg-[#09090d] px-2.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
            />
            <select
              aria-label="New file language"
              value={newLang}
              onChange={(e) => setNewLang(e.target.value as WorkspaceExecutionLanguage)}
              className="h-9 rounded-lg border border-zinc-800 bg-[#09090d] px-2 text-xs text-zinc-200 focus:border-[#00E5FF] focus:outline-none"
            >
              {Object.entries(languageLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#00E5FF] px-3 text-xs font-semibold text-[#0a0a0c] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </form>

        {/* Custom Files List */}
        <div className="mt-4">
          <p className="mb-2 text-[11px] font-medium text-zinc-400">
            Saved Custom Files ({customFiles.length})
          </p>
          {customFiles.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 bg-[#09090d] px-3 py-3 text-center text-[11px] text-zinc-500">
              No custom files yet. Create a file or import one from your device.
            </p>
          ) : (
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {customFiles.map((file) => {
                const isActive = file.id === activeCustomFileId;
                return (
                  <div
                    key={file.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs ${
                      isActive
                        ? "border-[#00E5FF]/50 bg-[#00E5FF]/10 text-white"
                        : "border-zinc-800 bg-[#14141c] text-zinc-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCustomFile(file.id);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#00E5FF]" />
                      <span className="truncate font-mono">{file.name}</span>
                      <span className="shrink-0 rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-zinc-400">
                        {languageLabels[file.language]}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomFile(file.id)}
                      aria-label={`Delete ${file.name}`}
                      className="rounded p-1 text-zinc-400 hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {statusMsg && (
          <p className="mt-3 rounded-lg border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-2.5 py-1.5 text-[11px] text-[#00E5FF]">
            {statusMsg}
          </p>
        )}
      </div>
    </div>
  );
}
