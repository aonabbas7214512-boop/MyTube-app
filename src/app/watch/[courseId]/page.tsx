import { Suspense } from "react";
import { COURSES } from "@/data/curriculum";
import { ZenStudyConsole } from "@/components/player/ZenStudyConsole";

export function generateStaticParams() {
  return COURSES.map((course) => ({
    courseId: course.id,
  }));
}

export default async function WatchCoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0a0a0c] text-sm font-medium text-zinc-400">
          Opening Study Room...
        </div>
      }
    >
      <ZenStudyConsole courseId={courseId} />
    </Suspense>
  );
}
