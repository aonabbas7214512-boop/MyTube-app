"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ZenStudyConsole } from "@/components/player/ZenStudyConsole";

function CustomCourseConsoleInner() {
  const searchParams = useSearchParams();
  const courseId = searchParams.get("course") ?? "";
  return <ZenStudyConsole courseId={courseId} />;
}

export default function WatchCustomCoursePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0a0a0c] text-sm font-medium text-zinc-400">
          Opening Study Room...
        </div>
      }
    >
      <CustomCourseConsoleInner />
    </Suspense>
  );
}
