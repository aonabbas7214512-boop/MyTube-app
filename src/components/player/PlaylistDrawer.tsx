"use client";

import React from "react";
import {
  CheckCircle2,
  Circle,
  ListVideo,
  PlayCircle,
  X,
} from "lucide-react";
import { formatDuration } from "@/data/curriculum";
import { useMyTube } from "@/context/MyTubeProvider";
import { DownloadButton } from "@/components/vault/DownloadButton";
import type { Course } from "@/types/mytube";

interface CourseLessonsListProps {
  course: Course;
  activeLectureId: string;
  onSelectLecture: (lectureId: string) => void;
}

export function CourseLessonsList({
  course,
  activeLectureId,
  onSelectLecture,
}: CourseLessonsListProps) {
  const { hydrated, watchProgress, toggleLectureCompleted } = useMyTube();

  return (
    <div className="space-y-2.5">
      {course.lectures.map((lecture) => {
        const record = hydrated ? watchProgress[lecture.id] : undefined;
        const status = record?.status ?? "not_started";
        const isActive = lecture.id === activeLectureId;
        const pct =
          record && lecture.durationSeconds > 0
            ? Math.min(
                100,
                Math.round((record.positionSeconds / lecture.durationSeconds) * 100),
              )
            : 0;

        return (
          <div
            key={lecture.id}
            className={`rounded-xl border p-3.5 transition-all ${
              isActive
                ? "border-[#00E5FF]/50 bg-[#00E5FF]/[0.08]"
                : "border-white/[0.07] bg-[#111116] hover:border-white/15"
            }`}
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() =>
                  toggleLectureCompleted(
                    course.id,
                    lecture.id,
                    lecture.durationSeconds,
                  )
                }
                title={
                  status === "completed"
                    ? "Mark as incomplete"
                    : "Mark lecture completed"
                }
                className="flex h-11 w-11 -m-2 shrink-0 items-center justify-center rounded-lg"
              >
                {status === "completed" ? (
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />
                ) : status === "in_progress" ? (
                  <PlayCircle className="h-4.5 w-4.5 text-[#00E5FF]" />
                ) : (
                  <Circle className="h-4.5 w-4.5 text-zinc-600 hover:text-zinc-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onSelectLecture(lecture.id)}
                className="min-h-[44px] min-w-0 flex-1 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-400">
                    Lesson {lecture.index} ·{" "}
                    {status === "completed"
                      ? "Completed"
                      : status === "in_progress"
                        ? `In Progress (${pct}%)`
                        : "Up Next"}
                  </span>
                  <span className="text-xs text-zinc-400">
                    {formatDuration(lecture.durationSeconds)}
                  </span>
                </div>

                <p
                  className={`mt-1 text-xs font-semibold sm:text-sm ${
                    isActive ? "text-[#00E5FF]" : "text-zinc-100"
                  }`}
                >
                  {lecture.title}
                </p>
              </button>
            </div>

            {status === "in_progress" && pct > 0 && (
              <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-[#00E5FF]"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-white/[0.05] pt-2.5">
              <span className="text-xs text-zinc-500">
                {lecture.chapters.length} chapters
              </span>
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
  );
}

interface PlaylistDrawerProps {
  course: Course;
  activeLectureId: string;
  open: boolean;
  onClose: () => void;
  onSelectLecture: (lectureId: string) => void;
}

export function PlaylistDrawer({
  course,
  activeLectureId,
  open,
  onClose,
  onSelectLecture,
}: PlaylistDrawerProps) {
  const { hydrated, getCourseProgress } = useMyTube();

  if (!open) return null;

  const summary = hydrated
    ? getCourseProgress(course.id)
    : {
        completedCount: 0,
        inProgressCount: 0,
        totalCount: course.lectures.length,
        percent: 0,
        resumeLectureId: course.lectures[0]?.id ?? "",
      };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="glass-panel-strong flex h-full w-full max-w-md flex-col border-l border-white/[0.1]">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#00E5FF]">
              <ListVideo className="h-3.5 w-3.5" />
              <span>Course Lessons</span>
            </div>
            <h2 className="mt-1 text-base font-semibold text-white">{course.title}</h2>
            <p className="mt-1 text-xs text-zinc-400">
              {summary.completedCount} of {summary.totalCount} finished ({summary.percent}%)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/[0.08] p-2 text-zinc-400 hover:bg-white/[0.05] hover:text-white"
            aria-label="Close lessons drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Lecture List */}
        <div className="flex-1 overflow-y-auto p-4">
          <CourseLessonsList
            course={course}
            activeLectureId={activeLectureId}
            onSelectLecture={(lectureId) => {
              onSelectLecture(lectureId);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
