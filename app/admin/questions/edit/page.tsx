import { Suspense } from "react";
import QuestionEditor from "@/components/admin/QuestionEditor";

export const dynamic = "force-dynamic";

export default function EditQuestionPage() {
  return (
    <Suspense fallback={<div className="card h-[400px] animate-pulse" />}>
      <QuestionEditor />
    </Suspense>
  );
}
