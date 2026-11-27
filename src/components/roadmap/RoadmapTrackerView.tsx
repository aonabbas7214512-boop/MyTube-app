"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Lock,
  Radar,
  TrendingUp,
} from "lucide-react";
import { COURSES, TECH_TRACKS, getCourseWatchHref } from "@/data/curriculum";
import { useMyTube } from "@/context/MyTubeProvider";
import {
  SkillRadarChart,
  type RadarAxisPoint,
} from "@/components/roadmap/SkillRadarChart";
import type { TrackId } from "@/types/mytube";

export function RoadmapTrackerView() {
  const {
    hydrated,
    allCourses,
    telemetry,
    watchProgress,
    badgeSummaries,
    completedCoursesCount,
    getCourseProgress,
  } = useMyTube();

  const activeCourses = hydrated ? allCourses : COURSES;

  const totalLectures = useMemo(
    () => activeCourses.reduce((acc, c) => acc + c.lectures.length, 0),
    [activeCourses],
  );

  const completedLecturesCount = useMemo(() => {
    if (!hydrated) return 0;
    return Object.values(watchProgress).filter((w) => w.status === "completed").length;
  }, [hydrated, watchProgress]);

  const totalHours = hydrated
    ? (telemetry.totalStudySeconds / 3600).toFixed(2)
    : "0.00";

  const trackCompletionPct = (trackId: TrackId): number => {
    if (!hydrated) return 0;
    const trackCourses = activeCourses.filter((c) => c.trackId === trackId);
    const trackLectures = trackCourses.flatMap((c) => c.lectures);
    if (trackLectures.length === 0) return 0;
    const done = trackLectures.filter(
      (l) => watchProgress[l.id]?.status === "completed",
    ).length;
    const inProg = trackLectures.filter(
      (l) => watchProgress[l.id]?.status === "in_progress",
    ).length;
    return Math.round(((done + inProg * 0.35) / trackLectures.length) * 100);
  };

  const radarAxes: RadarAxisPoint[] = useMemo(() => {
    const webPct = trackCompletionPct("fullstack-web");
    const aiPct = trackCompletionPct("artificial-intelligence");
    const embPct = trackCompletionPct("embodied-ai");
    const sysPct = trackCompletionPct("systems-dsa");

    const agentScore =
      hydrated && watchProgress["ai-202"]?.status === "completed" ? 100 : aiPct;
    const dsaScore =
      hydrated && watchProgress["sys-202"]?.status === "completed" ? 100 : sysPct;

    return [
      { label: "Web Dev", value: webPct },
      { label: "AI Basics", value: aiPct },
      { label: "AI Agents", value: agentScore },
      { label: "Robotics AI", value: embPct },
      { label: "C++ & Memory", value: sysPct },
      { label: "Algorithms", value: dsaScore },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, watchProgress]);

  return (
    <div className="space-y-8">
      {/* Progress Overview */}
      <section className="glass-panel relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-[#00E5FF]/10 blur-3xl" />

        <div className="relative space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-3 py-1 text-xs font-medium text-[#00E5FF]">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>My Progress</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Your Learning Progress
            </h1>
            <p className="max-w-2xl text-sm text-zinc-400">
              Track how many hours you&apos;ve studied, courses you&apos;ve finished, and
              badges you&apos;ve earned — saved privately on your device.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="glass-panel-strong rounded-xl p-4">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-xs font-medium">Hours Watched</span>
                <Clock className="h-4 w-4 text-[#00E5FF]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">{totalHours}h</p>
              <p className="mt-0.5 text-xs text-zinc-500">Focused study time</p>
            </div>

            <div className="glass-panel-strong rounded-xl p-4">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-xs font-medium">Courses Finished</span>
                <GraduationCap className="h-4 w-4 text-[#6366F1]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {hydrated ? completedCoursesCount : 0}{" "}
                <span className="text-sm font-normal text-zinc-500">
                  / {activeCourses.length}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">Complete playlists</p>
            </div>

            <div className="glass-panel-strong rounded-xl p-4">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-xs font-medium">Lessons Completed</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {completedLecturesCount}{" "}
                <span className="text-sm font-normal text-zinc-500">
                  / {totalLectures}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">Finished videos</p>
            </div>

            <div className="glass-panel-strong rounded-xl p-4">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-xs font-medium">Daily Streak</span>
                <Flame className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {hydrated ? telemetry.streakDays : 1}{" "}
                {hydrated && telemetry.streakDays === 1 ? "day" : "days"}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">Keep it going</p>
            </div>
          </div>
        </div>
      </section>

      {/* Skill Chart + Milestone Badges */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#00E5FF]">
              <Radar className="h-3.5 w-3.5" />
              <span>Skill Balance</span>
            </div>
            <h2 className="mt-1 text-base font-semibold text-white">
              Your Learning Overview
            </h2>
          </div>

          <div className="mt-4">
            <SkillRadarChart axes={radarAxes} />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-4">
            {radarAxes.map((ax) => (
              <div
                key={ax.label}
                className="flex items-center justify-between rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-xs"
              >
                <span className="text-zinc-400">{ax.label}</span>
                <span className="font-semibold text-[#00E5FF]">{ax.value}%</span>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-6 lg:col-span-7 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#c7d2fe]">
              <Award className="h-3.5 w-3.5" />
              <span>Achievements</span>
            </div>
            <h2 className="mt-1 text-base font-semibold text-white">
              Milestone Badges
            </h2>
          </div>

          <div className="space-y-3.5">
            {badgeSummaries.map((item) => {
              const { badge, unlocked, completedLectures, hoursLogged, progressPercent } =
                item;
              return (
                <div
                  key={badge.id}
                  className={`rounded-xl border p-4 transition-all ${
                    unlocked
                      ? "border-[#00E5FF]/50 bg-[#00E5FF]/[0.07] shadow-[0_0_24px_rgba(0,229,255,0.1)]"
                      : "border-white/[0.07] bg-[#0e0e13]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                        style={{
                          borderColor: unlocked
                            ? `${badge.accentHex}88`
                            : "rgba(255,255,255,0.1)",
                          backgroundColor: unlocked
                            ? `${badge.accentHex}22`
                            : "rgba(255,255,255,0.03)",
                          color: unlocked ? badge.accentHex : "#71717a",
                        }}
                      >
                        {unlocked ? (
                          <Award className="h-5 w-5" />
                        ) : (
                          <Lock className="h-4.5 w-4.5" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-white">{badge.title}</h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              unlocked
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-white/[0.06] text-zinc-400"
                            }`}
                          >
                            {unlocked ? "Earned" : `${progressPercent}%`}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">{badge.subtitle}</p>
                        <p className="mt-1.5 text-xs text-zinc-500">
                          {completedLectures} of {badge.requiredLectures} lessons ·{" "}
                          {hoursLogged} of {badge.requiredHours} hours watched
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${progressPercent}%`,
                        backgroundColor: badge.accentHex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Topic Progress Breakdown */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-200">Progress by Topic</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {TECH_TRACKS.map((track) => {
            const trackCourses = activeCourses.filter((c) => c.trackId === track.id);
            const trackHours = hydrated
              ? ((telemetry.trackSeconds[track.id] ?? 0) / 3600).toFixed(2)
              : "0.00";

            return (
              <div
                key={track.id}
                className="rounded-xl border border-white/[0.07] bg-[#0e0e13] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span
                      className="text-xs font-medium"
                      style={{ color: track.accentHex }}
                    >
                      {track.shortTitle}
                    </span>
                    <h3 className="text-sm font-semibold text-white">{track.title}</h3>
                  </div>
                  <span className="text-xs text-zinc-400">{trackHours}h watched</span>
                </div>

                <div className="space-y-2">
                  {trackCourses.map((course) => {
                    const summary = hydrated
                      ? getCourseProgress(course.id)
                      : {
                          completedCount: 0,
                          totalCount: course.lectures.length,
                          percent: 0,
                          resumeLectureId: course.lectures[0]?.id ?? "",
                        };
                    return (
                      <Link
                        key={course.id}
                        href={getCourseWatchHref(course, summary.resumeLectureId)}
                        className="block rounded-lg border border-white/[0.05] bg-white/[0.02] p-2.5 transition-colors hover:border-[#00E5FF]/40"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-zinc-200">
                            {course.title}
                          </span>
                          <span className="shrink-0 font-medium text-[#00E5FF]">
                            {summary.completedCount}/{summary.totalCount}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#6366F1]"
                            style={{ width: `${summary.percent}%` }}
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
