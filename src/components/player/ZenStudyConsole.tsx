"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Code2,
  FileText,
  ListVideo,
  Maximize2,
  Minimize2,
  Timer,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  YouTubePlayerWrapper,
  type YouTubePlayerHandle,
} from "@/components/player/YouTubePlayerWrapper";
import { MarkdownScratchpad } from "@/components/player/MarkdownScratchpad";
import { LiveCodeLab } from "@/components/player/LiveCodeLab";
import {
  CourseLessonsList,
  PlaylistDrawer,
} from "@/components/player/PlaylistDrawer";
import { DownloadButton } from "@/components/vault/DownloadButton";
import {
  formatDuration,
  getCourseWatchHref,
  getTrackById,
} from "@/data/curriculum";
import { useMyTube } from "@/context/MyTubeProvider";

interface ZenStudyConsoleProps {
  courseId: string;
}

export function ZenStudyConsole({ courseId }: ZenStudyConsoleProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedLectureId = searchParams.get("lecture");

  const {
    hydrated,
    preferences,
    watchProgress,
    notes,
    vault,
    platformStatus,
    updatePreferences,
    updateWatchProgress,
    toggleLectureCompleted,
    saveLectureNote,
    recordStudySeconds,
    getCourseProgress,
    findCourseById,
  } = useMyTube();

  const course = findCourseById(courseId);
  const playerRef = useRef<YouTubePlayerHandle | null>(null);
  const consoleContainerRef = useRef<HTMLDivElement | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [deepWorkMode, setDeepWorkMode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [deepWorkElapsed, setDeepWorkElapsed] = useState(0);
  const [mobileTab, setMobileTab] = useState<"code" | "notes" | "lessons">("code");

  const activeLecture = useMemo(() => {
    if (!course) return undefined;
    if (requestedLectureId) {
      const found = course.lectures.find((l) => l.id === requestedLectureId);
      if (found) return found;
    }
    if (hydrated) {
      const summary = getCourseProgress(course.id);
      const resumed = course.lectures.find((l) => l.id === summary.resumeLectureId);
      if (resumed) return resumed;
    }
    return course.lectures[0];
  }, [course, requestedLectureId, hydrated, getCourseProgress]);

  const activeIndex = useMemo(() => {
    if (!course || !activeLecture) return -1;
    return course.lectures.findIndex((l) => l.id === activeLecture.id);
  }, [course, activeLecture]);

  const nextLecture =
    course && activeIndex >= 0 && activeIndex < course.lectures.length - 1
      ? course.lectures[activeIndex + 1]
      : undefined;

  const track = course ? getTrackById(course.trackId) : undefined;

  // Record deep learning seconds while actively playing or in Deep Work Mode
  useEffect(() => {
    if (!course || (!isPlaying && !deepWorkMode)) return;
    const interval = setInterval(() => {
      recordStudySeconds(course.trackId, 5);
      if (deepWorkMode) {
        setDeepWorkElapsed((prev) => prev + 5);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [course, isPlaying, deepWorkMode, recordStudySeconds]);

  // Sync browser fullscreen changes gracefully
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && deepWorkMode) {
        // Keep deep work state active if user exited native fullscreen via browser,
        // or allow manual exit via Deep Work toggle button.
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [deepWorkMode]);

  const toggleDeepWorkMode = async () => {
    const next = !deepWorkMode;
    setDeepWorkMode(next);
    if (next) {
      setDeepWorkElapsed(0);
      try {
        if (consoleContainerRef.current?.requestFullscreen) {
          await consoleContainerRef.current.requestFullscreen();
        }
      } catch {
        // Fullscreen may be blocked in non-gesture/sandboxed contexts; CSS focus mode still activates
      }
    } else {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // ignore
      }
    }
  };

  const handleSelectLecture = useCallback(
    (lectureId: string) => {
      if (course) {
        router.replace(getCourseWatchHref(course, lectureId));
        return;
      }
      router.replace(`/watch/${courseId}?lecture=${lectureId}`);
    },
    [course, courseId, router],
  );

  const handleLectureEnded = useCallback(() => {
    if (!course || !activeLecture) return;
    updateWatchProgress(
      course.id,
      activeLecture.id,
      activeLecture.durationSeconds,
      activeLecture.durationSeconds,
      "completed",
    );
    if (preferences.autoNext && nextLecture) {
      handleSelectLecture(nextLecture.id);
    }
  }, [
    course,
    activeLecture,
    updateWatchProgress,
    preferences.autoNext,
    nextLecture,
    handleSelectLecture,
  ]);

  if (!course || !activeLecture) {
    if (!hydrated) {
      return (
        <AppShell>
          <div className="glass-panel mx-auto max-w-xl rounded-2xl p-8 text-center text-sm text-zinc-400">
            Loading your playlist...
          </div>
        </AppShell>
      );
    }

    return (
      <AppShell>
        <div className="glass-panel mx-auto max-w-xl rounded-2xl p-8 text-center">
          <h1 className="text-lg font-semibold text-white">Course Not Found</h1>
          <p className="mt-2 text-sm text-zinc-400">
            We couldn&apos;t find this course in your library.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00E5FF] px-4 py-2 text-xs font-semibold text-[#0a0a0c]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Courses</span>
          </Link>
        </div>
      </AppShell>
    );
  }

  const lectureProgress = hydrated ? watchProgress[activeLecture.id] : undefined;
  const isCompleted = lectureProgress?.status === "completed";
  const initialTime = lectureProgress?.positionSeconds ?? 0;
  const noteRecord = hydrated ? notes[activeLecture.id] : undefined;
  const isOfflineCached = hydrated
    ? vault[activeLecture.id]?.status === "downloaded"
    : false;

  return (
    <AppShell hideChrome={deepWorkMode}>
      <div
        ref={consoleContainerRef}
        className={`transition-all duration-300 ${
          deepWorkMode
            ? "min-h-screen bg-[#050507] px-4 py-4 sm:px-8 sm:py-6"
            : "space-y-5"
        }`}
      >
        {/* Top Study Console Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 ${
            deepWorkMode
              ? "mb-4 rounded-2xl border border-white/[0.06] bg-[#0a0a0c]/80 px-4 py-3"
              : ""
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {!deepWorkMode && (
              <Link
                href="/"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-[#00E5FF]/40 hover:text-[#00E5FF] sm:h-9 sm:w-9"
                title="Back to Courses"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                <span className="text-[#00E5FF]">Study Room</span>
                <span className="text-zinc-600">·</span>
                <span className="hidden text-zinc-400 sm:inline">{track?.title}</span>
                <span className="hidden text-zinc-600 sm:inline">·</span>
                <span className="text-zinc-400">
                  Lesson {activeLecture.index} of {course.lectures.length}
                </span>
              </div>
              <h1 className="truncate text-base font-semibold text-white sm:text-lg">
                {activeLecture.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {deepWorkMode && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/15 px-3 py-1.5 text-xs font-medium text-[#c7d2fe]">
                <Timer className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span>Focus Timer {formatDuration(deepWorkElapsed)}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                toggleLectureCompleted(
                  course.id,
                  activeLecture.id,
                  activeLecture.durationSeconds,
                )
              }
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-0 ${
                isCompleted
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-white/[0.1] bg-white/[0.04] text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-300"
              }`}
            >
              {isCompleted ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Circle className="h-3.5 w-3.5" />
              )}
              <span>{isCompleted ? "Completed" : "Mark Complete"}</span>
            </button>

            {!deepWorkMode && (
              <DownloadButton
                lecture={activeLecture}
                trackId={course.trackId}
                compact
              />
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="hidden items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#00E5FF]/40 hover:text-[#00E5FF] lg:inline-flex"
            >
              <ListVideo className="h-3.5 w-3.5" />
              <span>Lessons</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleDeepWorkMode()}
              title="Hide distractions and focus on your video"
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all sm:min-h-0 ${
                deepWorkMode
                  ? "border-[#00E5FF]/60 bg-[#00E5FF] text-[#0a0a0c]"
                  : "border-[#6366F1]/45 bg-[#6366F1]/15 text-[#c7d2fe] hover:bg-[#6366F1]/25"
              }`}
            >
              {deepWorkMode ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>Exit Focus</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Focus Mode</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Main 2-Column Study Layout on lg+, Compact Tabbed Layout on < lg */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <div className="space-y-4 lg:col-span-8">
            <YouTubePlayerWrapper
              key={`${activeLecture.id}:${hydrated ? "hydrated" : "ssr"}`}
              ref={playerRef}
              lecture={activeLecture}
              initialTimeSeconds={initialTime}
              playbackSpeed={preferences.playbackSpeed}
              autoNext={preferences.autoNext}
              minimalMode={preferences.minimalPlayerMode}
              isOfflineCached={isOfflineCached}
              isOnline={platformStatus.connected}
              hasNextLecture={Boolean(nextLecture)}
              onSpeedChange={(spd) => updatePreferences({ playbackSpeed: spd })}
              onAutoNextToggle={() =>
                updatePreferences({ autoNext: !preferences.autoNext })
              }
              onMinimalModeToggle={() =>
                updatePreferences({
                  minimalPlayerMode: !preferences.minimalPlayerMode,
                })
              }
              onTimeUpdate={(seconds, dur) => {
                updateWatchProgress(course.id, activeLecture.id, seconds, dur);
              }}
              onPlayStateChange={setIsPlaying}
              onLectureEnded={handleLectureEnded}
            />

            {/* Mobile-Only Segmented Tab Switcher */}
            <div
              className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-[#111116] p-1 lg:hidden"
              role="tablist"
              aria-label="Study Room tools"
            >
              {[
                { id: "code" as const, label: "Code Lab", icon: Code2 },
                { id: "notes" as const, label: "Notes", icon: FileText },
                {
                  id: "lessons" as const,
                  label: `Lessons (${course.lectures.length})`,
                  icon: ListVideo,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = mobileTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMobileTab(tab.id)}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#00E5FF]/15 text-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.12)]"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className={mobileTab === "code" ? "block" : "hidden lg:block"}>
              <LiveCodeLab key={course.id} trackId={course.trackId} />
            </div>

            {mobileTab === "lessons" && (
              <div className="glass-panel rounded-2xl p-4 lg:hidden">
                <CourseLessonsList
                  course={course}
                  activeLectureId={activeLecture.id}
                  onSelectLecture={handleSelectLecture}
                />
              </div>
            )}

            {!deepWorkMode && (
              <div className="glass-panel hidden rounded-2xl p-4 sm:p-5 lg:block">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-300">
                    About This Lesson · {course.title}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeLecture.keyConcepts.map((concept) => (
                      <span
                        key={concept}
                        className="rounded-md border border-[#6366F1]/30 bg-[#6366F1]/10 px-2 py-0.5 text-[11px] font-medium text-[#c7d2fe]"
                      >
                        {concept}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  {activeLecture.summary}
                </p>
              </div>
            )}
          </div>

          <div
            className={
              mobileTab === "notes"
                ? "block lg:col-span-4"
                : "hidden lg:col-span-4 lg:block"
            }
          >
            <MarkdownScratchpad
              key={`${activeLecture.id}:${hydrated ? "hydrated" : "ssr"}`}
              lectureId={activeLecture.id}
              lectureTitle={activeLecture.title}
              initialMarkdown={noteRecord?.markdown ?? ""}
              updatedAt={noteRecord?.updatedAt}
              getCurrentTime={() => playerRef.current?.getCurrentTime() ?? initialTime}
              onSeekTo={(seconds) => playerRef.current?.seekTo(seconds)}
              onSaveMarkdown={(md) => saveLectureNote(course.id, activeLecture.id, md)}
            />
          </div>
        </div>
      </div>

      {/* Course Syllabus Drawer */}
      <PlaylistDrawer
        course={course}
        activeLectureId={activeLecture.id}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSelectLecture={handleSelectLecture}
      />
    </AppShell>
  );
}
