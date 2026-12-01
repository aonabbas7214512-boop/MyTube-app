"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Binary,
  BookOpen,
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  Database,
  Download,
  Globe,
  Lock,
  Play,
  Plus,
  Search,
  Server,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  COURSES,
  TECH_TRACKS,
  formatDuration,
  getCourseWatchHref,
} from "@/data/curriculum";
import { useMyTube } from "@/context/MyTubeProvider";
import { DownloadButton } from "@/components/vault/DownloadButton";
import type { Course, TrackId } from "@/types/mytube";

const TRACK_ICONS: Record<TrackId, React.ComponentType<{ className?: string }>> = {
  "web-dev": Globe,
  "backend-systems": Server,
  "ai-llms": BrainCircuit,
  "dsa-cs": Binary,
  "mobile-eng": Smartphone,
  "cloud-devops": Cloud,
  "database-systems": Database,
  "robotics-ai": Bot,
};

interface CourseCardProps {
  course: Course;
  isExpanded: boolean;
  onToggleExpanded: (courseId: string) => void;
}

function CourseCard({
  course,
  isExpanded,
  onToggleExpanded,
}: CourseCardProps) {
  const {
    hydrated,
    watchProgress,
    getCourseProgress,
    queueCourseOffline,
    deleteCustomCourse,
  } = useMyTube();

  const track = TECH_TRACKS.find((t) => t.id === course.trackId) ?? TECH_TRACKS[0];
  const progress = hydrated
    ? getCourseProgress(course.id)
    : {
        completedCount: 0,
        inProgressCount: 0,
        totalCount: course.lectures.length,
        percent: 0,
        resumeLectureId: course.lectures[0]?.id ?? "",
      };

  return (
    <article
      className={`glass-panel flex min-w-0 flex-col justify-between rounded-2xl p-3 transition-colors hover:border-white/[0.14] sm:p-5 ${
        isExpanded ? "col-span-2 md:col-span-1" : ""
      }`}
    >
      <div className="space-y-2.5 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex flex-wrap items-center gap-1 sm:gap-2">
            <span
              className="rounded-md border px-1.5 py-0.5 text-[10px] font-medium sm:px-2 sm:text-[11px]"
              style={{
                borderColor: `${track.accentHex}44`,
                backgroundColor: `${track.accentHex}15`,
                color: track.accentHex,
              }}
            >
              {course.categoryLabel ?? track.shortTitle}
            </span>
            <span className="hidden rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-zinc-300 sm:inline-block">
              {course.level}
            </span>
            {course.isCustom && !course.isAdminManaged && (
              <span className="rounded-md border border-[#6366F1]/45 bg-[#6366F1]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#c7d2fe] sm:px-2 sm:text-[11px]">
                Yours
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 sm:text-xs">
              <Clock className="h-3 w-3 text-zinc-500 sm:h-3.5 sm:w-3.5" />
              <span>{course.totalHours}h</span>
              <span className="hidden sm:inline">· {course.lectures.length} lessons</span>
            </span>
            {course.isCustom && !course.isAdminManaged && (
              <button
                type="button"
                onClick={() => void deleteCustomCourse(course.id)}
                title="Delete playlist"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-white/[0.08] p-1 text-zinc-500 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div>
          <h3 className="line-clamp-2 text-xs font-semibold leading-snug tracking-tight text-white sm:text-lg">
            {course.title}
          </h3>
          <p className="mt-1.5 hidden line-clamp-2 text-sm leading-relaxed text-zinc-400 sm:block">
            {course.description}
          </p>
        </div>

        {/* Course Progress Bar */}
        <div className="space-y-1 sm:space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-medium sm:text-xs">
            <span className="text-zinc-400 sm:hidden">
              {progress.completedCount}/{progress.totalCount} lessons
            </span>
            <span className="hidden text-zinc-400 sm:inline">
              {progress.completedCount} of {progress.totalCount} lessons finished
            </span>
            <span className="text-[#00E5FF]">{progress.percent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#6366F1] transition-all duration-300"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Action Row */}
      <div className="mt-3 flex items-center gap-1.5 border-t border-white/[0.07] pt-3 sm:mt-5 sm:gap-2 sm:pt-4">
        <Link
          href={getCourseWatchHref(course, progress.resumeLectureId)}
          className="inline-flex min-h-[40px] min-w-0 flex-1 items-center justify-center gap-1.5 truncate rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-2.5 py-2 text-[11px] font-semibold text-[#0a0a0c] shadow-[0_0_20px_rgba(0,229,255,0.22)] transition-opacity hover:opacity-90 sm:min-h-0 sm:flex-initial sm:gap-2 sm:px-4 sm:text-xs"
        >
          <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
          <span className="truncate">
            {progress.completedCount > 0 || progress.inProgressCount > 0
              ? "Continue"
              : "Watch"}
          </span>
        </Link>

        <button
          type="button"
          onClick={() => void queueCourseOffline(course)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] text-xs font-medium text-zinc-300 transition-colors hover:border-[#6366F1]/50 hover:bg-[#6366F1]/15 hover:text-white sm:h-auto sm:w-auto sm:px-3 sm:py-2"
          title="Save all lessons in this course for offline viewing"
          aria-label="Download all lessons for offline viewing"
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-[#a5b4fc]" />
          <span className="hidden sm:inline">Download All</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleExpanded(course.id)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.02] text-xs font-medium text-zinc-400 hover:bg-white/[0.04] hover:text-white sm:ml-auto sm:h-auto sm:w-auto sm:border-transparent sm:bg-transparent sm:px-2.5 sm:py-1.5"
          title="View course lessons"
          aria-label="Toggle course lessons"
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Lessons</span>
          {isExpanded ? (
            <ChevronUp className="hidden h-3.5 w-3.5 sm:inline" />
          ) : (
            <ChevronDown className="hidden h-3.5 w-3.5 sm:inline" />
          )}
        </button>
      </div>

      {/* Expandable Lesson List */}
      {isExpanded && (
        <div className="mt-3.5 space-y-2 border-t border-white/[0.06] pt-3.5 sm:mt-4 sm:pt-4">
          {course.lectures.map((lecture) => {
            const lecStatus = hydrated
              ? watchProgress[lecture.id]?.status ?? "not_started"
              : "not_started";
            return (
              <div
                key={lecture.id}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/[0.06] bg-[#0d0d11] p-3 sm:flex-row sm:items-center"
              >
                <Link
                  href={getCourseWatchHref(course, lecture.id)}
                  className="group flex min-h-[44px] flex-1 items-start gap-3 sm:min-h-0"
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold ${
                      lecStatus === "completed"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : lecStatus === "in_progress"
                          ? "bg-[#00E5FF]/20 text-[#00E5FF]"
                          : "bg-white/[0.06] text-zinc-400"
                    }`}
                  >
                    {lecStatus === "completed" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      String(lecture.index)
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-100 group-hover:text-[#00E5FF] sm:text-sm">
                      {lecture.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <span>{formatDuration(lecture.durationSeconds)}</span>
                      <span>·</span>
                      <span>{lecture.chapters.length} chapters</span>
                    </div>
                  </div>
                </Link>

                <div className="flex shrink-0 items-center justify-end">
                  <DownloadButton
                    lecture={lecture}
                    trackId={course.trackId}
                    compact
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}

export function TechMatrixView() {
  const {
    hydrated,
    user,
    globalCourses,
    personalCourses,
    allCourses,
    preferences,
    updatePreferences,
    watchProgress,
    telemetry,
    vault,
    findCourseById,
    setImportModalOpen,
    signInWithGoogle,
  } = useMyTube();

  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});

  // Gate client-persisted lists/filters behind hydrated to keep SSR and initial client render identical.
  const baseCourses = hydrated ? allCourses : COURSES;
  const scopedGlobalCourses = hydrated ? globalCourses : COURSES;
  const scopedPersonalCourses = useMemo(
    () => (hydrated ? personalCourses : []),
    [hydrated, personalCourses],
  );
  const activeTrack = hydrated ? preferences.activeTrackFilter : "all";

  const matchesFilter = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (course: Course) => {
      if (activeTrack !== "all" && course.trackId !== activeTrack) return false;
      if (!q) return true;
      const matchCourse =
        course.title.toLowerCase().includes(q) ||
        course.description.toLowerCase().includes(q) ||
        course.instructor.toLowerCase().includes(q);
      const matchLecture = course.lectures.some(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.keyConcepts.some((k) => k.toLowerCase().includes(q)),
      );
      return matchCourse || matchLecture;
    };
  }, [activeTrack, searchQuery]);

  const filteredGlobalCourses = useMemo(
    () => scopedGlobalCourses.filter(matchesFilter),
    [scopedGlobalCourses, matchesFilter],
  );

  const filteredPersonalCourses = useMemo(
    () => scopedPersonalCourses.filter(matchesFilter),
    [scopedPersonalCourses, matchesFilter],
  );

  const resumeSession = useMemo(() => {
    if (!hydrated) return null;
    const records = Object.values(watchProgress).sort(
      (a, b) => b.lastWatchedAt - a.lastWatchedAt,
    );
    const latest = records[0];
    if (!latest) return null;
    const course = findCourseById(latest.courseId);
    const lecture = course?.lectures.find((l) => l.id === latest.lectureId);
    if (!course || !lecture) return null;
    return { course, lecture, record: latest };
  }, [hydrated, watchProgress, findCourseById]);

  const toggleExpanded = (courseId: string) => {
    setExpandedCourses((prev) => ({ ...prev, [courseId]: !prev[courseId] }));
  };

  const downloadedCount = hydrated
    ? Object.values(vault).filter((v) => v.status === "downloaded").length
    : 0;
  const totalHours = hydrated ? (telemetry.totalStudySeconds / 3600).toFixed(1) : "0.0";

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Clean Hero Banner */}
      <section className="glass-panel obsidian-grid relative overflow-hidden rounded-2xl p-4 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#00E5FF]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#6366F1]/12 blur-3xl" />

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-3 py-1 text-xs font-medium text-[#00E5FF]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Focus Mode · No Shorts · Zero Distractions</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-3xl">
              Learn Without Distractions
            </h1>
            <p className="text-xs leading-relaxed text-zinc-300 sm:text-base">
              Pick a topic below to watch complete, step-by-step video courses with personal
              notes and offline downloads.
            </p>
          </div>

          {/* Mobile compact 2x2 stats pills */}
          <div className="grid grid-cols-2 gap-2 md:hidden">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2">
              <p className="text-[11px] text-zinc-400">Courses</p>
              <p className="text-sm font-semibold text-white">{baseCourses.length} ready</p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2">
              <p className="text-[11px] text-zinc-400">Study Time</p>
              <p className="text-sm font-semibold text-[#00E5FF]">{totalHours}h watched</p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2">
              <p className="text-[11px] text-zinc-400">Offline</p>
              <p className="text-sm font-semibold text-white">{downloadedCount} saved</p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2">
              <p className="text-[11px] text-zinc-400">Topics</p>
              <p className="text-sm font-semibold text-[#c7d2fe]">{TECH_TRACKS.length} tracks</p>
            </div>
          </div>

          {resumeSession ? (
            <Link
              href={getCourseWatchHref(resumeSession.course, resumeSession.lecture.id)}
              className="glass-panel-strong group flex min-h-[44px] flex-col justify-between gap-2.5 rounded-xl border-[#00E5FF]/30 p-3.5 transition-all hover:border-[#00E5FF]/60 hover:shadow-[0_0_24px_rgba(0,229,255,0.16)] sm:min-w-[260px] sm:max-w-sm sm:gap-3 sm:p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#00E5FF]">
                  Continue Watching
                </span>
                <span className="text-xs text-zinc-400">
                  {formatDuration(resumeSession.record.positionSeconds)} /{" "}
                  {formatDuration(resumeSession.lecture.durationSeconds)}
                </span>
              </div>
              <div>
                <p className="line-clamp-1 text-sm font-semibold text-white">
                  {resumeSession.lecture.title}
                </p>
                <p className="mt-0.5 line-clamp-1 text-xs text-zinc-400">
                  {resumeSession.course.title}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs font-medium text-[#00E5FF]">
                <span>Open Study Room</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          ) : (
            <div className="glass-panel-strong hidden min-w-[260px] max-w-xs flex-col gap-2 rounded-xl p-4 md:flex">
              <div className="flex items-center gap-2 text-xs font-medium text-[#c7d2fe]">
                <BookOpen className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span>Ready to Start</span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-400">
                Choose any course below to watch in the Study Room, take timestamped notes,
                or save lessons for offline viewing.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Topic Selector */}
      <section className="space-y-3.5 sm:space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between sm:justify-start sm:gap-2.5">
            <h2 className="text-sm font-semibold text-zinc-200">Browse by Topic</h2>
            {activeTrack !== "all" && (
              <button
                type="button"
                onClick={() => updatePreferences({ activeTrackFilter: "all" })}
                className="min-h-[36px] rounded-lg border border-white/10 px-3 py-1 text-xs font-medium text-zinc-300 hover:border-[#00E5FF]/40 hover:text-[#00E5FF] sm:min-h-0"
              >
                Show All
              </button>
            )}
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses or topics..."
                className="min-h-[44px] w-full rounded-xl border border-white/[0.08] bg-[#111116] py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#00E5FF]/50 focus:outline-none sm:min-h-0"
              />
            </div>

            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/12 px-3.5 py-2 text-xs font-medium text-[#00E5FF] transition-all hover:bg-[#00E5FF]/20 sm:min-h-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Playlist from YouTube</span>
            </button>
          </div>
        </div>

        {/* Balanced 2-col mobile grid, 2-col tablet, 4-col desktop */}
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-2 md:gap-3 xl:grid-cols-4">
          {TECH_TRACKS.map((track) => {
            const Icon = TRACK_ICONS[track.id];
            const isSelected = activeTrack === track.id;
            const trackCourses = baseCourses.filter((c) => c.trackId === track.id);
            const totalLectures = trackCourses.reduce((acc, c) => acc + c.lectures.length, 0);

            return (
              <button
                key={track.id}
                type="button"
                onClick={() =>
                  updatePreferences({
                    activeTrackFilter: isSelected ? "all" : track.id,
                  })
                }
                className={`glass-panel group flex min-h-[44px] min-w-0 flex-col justify-between rounded-xl p-3 text-left transition-all sm:p-4 ${
                  isSelected
                    ? "border-[#00E5FF]/55 bg-[#00E5FF]/[0.07] shadow-[0_0_24px_rgba(0,229,255,0.12)]"
                    : "hover:border-white/20 hover:bg-white/[0.04]"
                }`}
              >
                <div className="space-y-2 sm:space-y-3">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] sm:h-9 sm:w-9"
                      style={{ color: track.accentHex }}
                    >
                      <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                    </span>
                    <span className="text-[11px] font-medium text-zinc-400 sm:text-xs">
                      {trackCourses.length}{" "}
                      {trackCourses.length === 1 ? "course" : "courses"}
                    </span>
                  </div>

                  <div>
                    <h3 className="line-clamp-2 text-xs font-semibold text-white group-hover:text-[#00E5FF] sm:text-sm">
                      {track.title}
                    </h3>
                    <p className="mt-1 hidden line-clamp-2 text-xs leading-relaxed text-zinc-400 sm:block">
                      {track.tagline}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:mt-4">
                  {track.topics.slice(0, 2).map((topic) => (
                    <span
                      key={topic}
                      className="hidden rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-zinc-400 sm:inline-block"
                    >
                      {topic}
                    </span>
                  ))}
                  <span className="text-[11px] font-medium text-zinc-500 sm:ml-auto">
                    {totalLectures} lessons
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Courses (Global Curriculum) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-200">
              Featured Courses ({filteredGlobalCourses.length})
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-2 py-0.5 text-[10px] font-medium text-[#00E5FF]">
              <Globe className="h-3 w-3" />
              <span>Global Curriculum</span>
            </span>
          </div>
        </div>

        {filteredGlobalCourses.length === 0 ? (
          <div className="glass-panel rounded-xl p-8 text-center">
            <p className="text-sm text-zinc-400">
              No featured courses match &ldquo;{searchQuery}&rdquo;. Try clearing your search filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 items-start gap-2.5 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
            {filteredGlobalCourses.map((course: Course) => (
              <CourseCard
                key={course.id}
                course={course}
                isExpanded={Boolean(expandedCourses[course.id])}
                onToggleExpanded={toggleExpanded}
              />
            ))}
          </div>
        )}
      </section>

      {/* My Custom Playlists (Strictly Private to Current User or Local Guest Storage) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-200">
              My Custom Playlists ({filteredPersonalCourses.length})
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#6366F1]/35 bg-[#6366F1]/15 px-2 py-0.5 text-[10px] font-medium text-[#c7d2fe]">
              <Lock className="h-3 w-3" />
              <span>Private to You</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:border-[#00E5FF]/40 hover:text-[#00E5FF]"
          >
            <Plus className="h-3 w-3" />
            <span>Add Playlist</span>
          </button>
        </div>

        {hydrated && !user && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-2.5 text-xs text-zinc-400">
            <span>
              Guest custom playlists are saved privately on this device only. Sign in to sync them across devices.
            </span>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="shrink-0 font-semibold text-[#00E5FF] hover:underline"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {filteredPersonalCourses.length === 0 ? (
          <div className="glass-panel rounded-xl border border-dashed border-white/[0.1] p-6 text-center">
            <p className="text-xs text-zinc-400 sm:text-sm">
              {scopedPersonalCourses.length === 0
                ? "You haven't added any private playlists yet. Click \"Add Playlist\" to import your own YouTube videos."
                : `No personal playlists match "${searchQuery}".`}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 items-start gap-2.5 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
            {filteredPersonalCourses.map((course: Course) => (
              <CourseCard
                key={course.id}
                course={course}
                isExpanded={Boolean(expandedCourses[course.id])}
                onToggleExpanded={toggleExpanded}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
