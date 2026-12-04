import { Suspense } from "react";
import StudyRunner from "@/components/study/StudyRunner";

export const dynamic = "force-dynamic";

export default function StudyPage() {
  return (
    <Suspense fallback={<StudySkeleton />}>
      <StudyRunner />
    </Suspense>
  );
}

function StudySkeleton() {
  return (
    <div className="shell max-w-shell py-4">
      <div className="mb-4 flex items-center justify-between">
        <div className="skeleton h-5 w-16" />
        <div className="skeleton h-2 w-40" />
        <div className="skeleton h-5 w-5" />
      </div>
      <div className="card space-y-4 p-5">
        <div className="skeleton h-3 w-32" />
        <div className="skeleton h-6 w-full" />
        <div className="skeleton h-6 w-3/4" />
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-16 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
