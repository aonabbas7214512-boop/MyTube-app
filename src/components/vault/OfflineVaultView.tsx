"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Download,
  HardDrive,
  Loader2,
  Play,
  Trash2,
} from "lucide-react";
import {
  COURSES,
  TECH_TRACKS,
  formatBytes,
  formatDuration,
  getCourseWatchHref,
  getTrackById,
} from "@/data/curriculum";
import { useMyTube } from "@/context/MyTubeProvider";

export function OfflineVaultView() {
  const {
    hydrated,
    vault,
    watchProgress,
    totalOfflineBytes,
    storageQuota,
    platformStatus,
    findCourseById,
    queueOfflineDownload,
    removeOfflineDownload,
  } = useMyTube();

  const [filterStatus, setFilterStatus] = useState<"all" | "downloaded" | "active">("all");

  const vaultItems = useMemo(() => {
    if (!hydrated) return [];
    return Object.values(vault)
      .filter((item) => {
        if (filterStatus === "downloaded") return item.status === "downloaded";
        if (filterStatus === "active") {
          return item.status === "queued" || item.status === "downloading";
        }
        return item.status !== "idle";
      })
      .sort((a, b) => (b.downloadedAt ?? 0) - (a.downloadedAt ?? 0));
  }, [hydrated, vault, filterStatus]);

  const downloadedCount = hydrated
    ? Object.values(vault).filter((i) => i.status === "downloaded").length
    : 0;
  const activeCount = hydrated
    ? Object.values(vault).filter(
        (i) => i.status === "queued" || i.status === "downloading",
      ).length
    : 0;

  const quotaMb = Math.max(512, Math.round(storageQuota.quotaBytes / (1024 * 1024)));
  const vaultMb = totalOfflineBytes / (1024 * 1024);
  const usagePct = Math.min(100, Math.round((vaultMb / Math.min(4096, quotaMb)) * 100));

  const starterLectures = useMemo(() => {
    return COURSES.slice(0, 4).map((c) => ({ course: c, lecture: c.lectures[0] }));
  }, []);

  return (
    <div className="space-y-8">
      {/* Downloads Header */}
      <section className="glass-panel relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[#6366F1]/12 blur-3xl" />

        <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-center">
          <div className="space-y-2 lg:col-span-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#6366F1]/40 bg-[#6366F1]/15 px-3 py-1 text-xs font-medium text-[#c7d2fe]">
              <Download className="h-3.5 w-3.5" />
              <span>Downloads</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Saved for Offline Viewing
            </h1>
            <p className="max-w-2xl text-sm text-zinc-400">
              Watch your saved lessons anytime without an internet connection.
            </p>
          </div>

          <div className="glass-panel-strong rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <HardDrive className="h-4 w-4 text-[#00E5FF]" />
                <span>Storage Used</span>
              </span>
              <span className="text-sm font-bold text-[#00E5FF]">
                {formatBytes(totalOfflineBytes)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#6366F1] transition-all"
                style={{ width: `${Math.max(usagePct, downloadedCount > 0 ? 4 : 0)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>
                {downloadedCount} saved · {activeCount} saving
              </span>
              <span>
                {activeCount > 0
                  ? "Saving to Device..."
                  : platformStatus.isNative
                    ? "Saved on Phone"
                    : "Saved in Browser"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#111116] p-1">
          {[
            { id: "all", label: "All" },
            { id: "downloaded", label: `Downloaded (${downloadedCount})` },
            { id: "active", label: `In Progress (${activeCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id as typeof filterStatus)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filterStatus === tab.id
                  ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Downloads Grid */}
      {vaultItems.length === 0 ? (
        <section className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="mx-auto max-w-lg space-y-2 text-center">
            <Download className="mx-auto h-9 w-9 text-zinc-600" />
            <h2 className="text-base font-semibold text-white">No Downloads Yet</h2>
            <p className="text-xs leading-relaxed text-zinc-400">
              Tap &ldquo;Save for Offline&rdquo; on any course lesson, or save one of these
              popular lessons below to get started.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {starterLectures.map(({ course, lecture }) => {
              const track = getTrackById(course.trackId);
              return (
                <div
                  key={lecture.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0e0e13] p-4"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-[#00E5FF]">
                      {track?.title}
                    </span>
                    <p className="truncate text-sm font-medium text-white">
                      {lecture.title}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {formatDuration(lecture.durationSeconds)} · {lecture.estimatedSizeMb}{" "}
                      MB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void queueOfflineDownload(lecture, course.trackId)}
                    className="shrink-0 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-3 py-2 text-xs font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/20"
                  >
                    Save Offline
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {vaultItems.map((item) => {
            const course = findCourseById(item.courseId);
            const track = TECH_TRACKS.find((t) => t.id === item.trackId);
            const progress = watchProgress[item.lectureId];
            const resumeSec = progress?.positionSeconds ?? 0;

            return (
              <article
                key={item.lectureId}
                className="glass-panel flex flex-col justify-between rounded-2xl p-5 space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-md border px-2.5 py-0.5 text-[11px] font-medium"
                      style={{
                        borderColor: `${track?.accentHex ?? "#00E5FF"}44`,
                        backgroundColor: `${track?.accentHex ?? "#00E5FF"}15`,
                        color: track?.accentHex ?? "#00E5FF",
                      }}
                    >
                      {track?.shortTitle ?? item.trackId}
                    </span>

                    {item.status === "downloaded" ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Saved
                      </span>
                    ) : item.status === "downloading" ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2 py-0.5 text-[11px] font-medium text-[#00E5FF]">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Saving {item.progressPercent}%
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#6366F1]/35 bg-[#6366F1]/15 px-2 py-0.5 text-[11px] font-medium text-[#a5b4fc]">
                        <Clock className="h-3 w-3" />
                        Waiting
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-white">{item.title}</h3>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {course?.title ?? item.courseId}
                    </p>
                  </div>

                  {item.status === "downloading" && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-[#00E5FF] transition-all"
                        style={{ width: `${item.progressPercent}%` }}
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                    <span>{formatBytes(item.sizeBytes)}</span>
                    <span>·</span>
                    <span>{formatDuration(item.durationSeconds)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
                  <Link
                    href={getCourseWatchHref(
                      course ?? {
                        id: item.courseId,
                        isCustom: item.courseId.startsWith("custom-"),
                      },
                      item.lectureId,
                    )}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-3.5 py-2 text-xs font-semibold text-[#0a0a0c]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>
                      {resumeSec > 0
                        ? `Resume (${formatDuration(resumeSec)})`
                        : "Watch Now"}
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => void removeOfflineDownload(item.lectureId)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-400 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove Download</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
