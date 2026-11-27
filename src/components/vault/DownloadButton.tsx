"use client";

import React from "react";
import { CheckCircle2, Clock, Download, Loader2, Trash2 } from "lucide-react";
import { useMyTube } from "@/context/MyTubeProvider";
import type { Lecture, TrackId } from "@/types/mytube";

interface DownloadButtonProps {
  lecture: Lecture;
  trackId: TrackId;
  compact?: boolean;
}

export function DownloadButton({
  lecture,
  trackId,
  compact = false,
}: DownloadButtonProps) {
  const { hydrated, vault, queueOfflineDownload, removeOfflineDownload } = useMyTube();
  const record = hydrated ? vault[lecture.id] : undefined;
  const status = record?.status ?? "idle";
  const progress = record?.progressPercent ?? 0;

  if (status === "downloaded") {
    return (
      <div className="inline-flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-[11px] font-medium text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {!compact && <span>Downloaded</span>}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void removeOfflineDownload(lecture.id);
          }}
          title="Remove Download"
          className="inline-flex items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-zinc-400 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  if (status === "downloading") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-2.5 py-1.5 text-xs font-medium text-[#00E5FF]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>{compact ? `${progress}%` : `Saving ${progress}%`}</span>
      </span>
    );
  }

  if (status === "queued") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#6366F1]/40 bg-[#6366F1]/15 px-2.5 py-1.5 text-xs font-medium text-[#a5b4fc]">
        <Clock className="h-3.5 w-3.5" />
        <span>Waiting</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void queueOfflineDownload(lecture, trackId);
      }}
      title={`Save ${lecture.title} (${lecture.estimatedSizeMb} MB) for offline watching`}
      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-all hover:border-[#00E5FF]/45 hover:bg-[#00E5FF]/10 hover:text-[#00E5FF]"
    >
      <Download className="h-3.5 w-3.5" />
      <span>{compact ? `${lecture.estimatedSizeMb} MB` : "Save for Offline"}</span>
    </button>
  );
}
