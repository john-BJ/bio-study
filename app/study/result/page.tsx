import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { BANK_MAP } from "@/lib/banks";
import { plainText } from "@/lib/questions";
import ResultActions from "@/components/study/ResultActions";

export const dynamic = "force-dynamic";

export default async function ResultPage({ searchParams }: { searchParams: { s?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const id = searchParams.s;
  if (!id) redirect("/");

  const session = await prisma.studySession.findUnique({ where: { id } });
  if (!session || session.userId !== user.id) redirect("/");

  const attempts = await prisma.attempt.findMany({
    where: { sessionId: session.id },
    orderBy: { createdAt: "asc" },
  });

  const newAttempts = attempts.filter((a) => !a.isRepeat);
  const repeatAttempts = attempts.filter((a) => a.isRepeat);
  const correctNew = newAttempts.filter((a) => a.isCorrect).length;
  const fixedRepeat = repeatAttempts.filter((a) => a.isCorrect).length;
  const rate = newAttempts.length ? Math.round((correctNew / newAttempts.length) * 100) : 0;

  const wrongIds = Array.from(new Set(attempts.filter((a) => !a.isCorrect).map((a) => a.questionId)));
  const stillWrong = new Set(
    repeatAttempts.filter((a) => !a.isCorrect).map((a) => a.questionId)
  );
  const wrongQuestions = wrongIds.length
    ? await prisma.question.findMany({ where: { id: { in: wrongIds } }, select: { id: true, stem: true } })
    : [];
  const wrongMap = new Map(wrongQuestions.map((q) => [q.id, q.stem]));

  const end = session.finishedAt ?? new Date();
  const seconds = Math.max(1, Math.round((end.getTime() - session.startedAt.getTime()) / 1000));
  const timeText = `${Math.floor(seconds / 60)} 分 ${String(seconds % 60).padStart(2, "0")} 秒`;
  const bankName = BANK_MAP[session.bank]?.name ?? session.bank;

  return (
    <div className="shell max-w-shell py-6">
      <div className="card p-6 md:p-8">
        <p className="label-meta">{session.mode === "review" ? "复习结算" : session.mode === "practice" ? "错题练习" : "本轮结算"}</p>
        <h1 className="mt-2 font-serif text-[28px] font-bold">
          {rate >= 80 ? "这一轮很稳。" : rate >= 60 ? "基础有了，再补细节。" : "别急，把错的重做一遍。"}
        </h1>

        <div className="mt-6 flex items-end gap-10">
          <div>
            <p className="font-serif text-[44px] leading-none text-primary">
              {rate}
              <span className="ml-0.5 text-[18px]">%</span>
            </p>
            <p className="mt-1.5 text-[12px] text-muted">新题正确率</p>
          </div>
          <div>
            <p className="font-serif text-[24px] leading-none">{timeText}</p>
            <p className="mt-1.5 text-[12px] text-muted">本轮用时</p>
          </div>
          <div>
            <p className="font-serif text-[24px] leading-none">
              {correctNew}/{newAttempts.length}
            </p>
            <p className="mt-1.5 text-[12px] text-muted">新题正确</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-[13px]">
          <div>
            <p className="text-muted">重做纠正</p>
            <p className="mt-0.5 font-medium">
              {fixedRepeat} / {repeatAttempts.length}
            </p>
          </div>
          <div>
            <p className="text-muted">本轮错题</p>
            <p className="mt-0.5 font-medium">{wrongIds.length} 题</p>
          </div>
          <div>
            <p className="text-muted">题库</p>
            <p className="mt-0.5 truncate font-medium">{bankName}</p>
          </div>
        </div>
      </div>

      {wrongIds.length > 0 ? (
        <section className="mt-4 card p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-serif text-[18px] font-bold">本轮错题</h2>
            <Link href="/mistakes" className="btn-text">
              去错题本
            </Link>
          </div>
          <ul className="divide-y divide-line">
            {wrongIds.map((qid) => (
              <li key={qid} className="py-3 first:pt-0 last:pb-0">
                <p className="line-clamp-2 text-[14px] leading-relaxed text-ink">
                  {plainText(wrongMap.get(qid) ?? "（原题已下架）")}
                </p>
                <div className="mt-1 flex items-center gap-2 text-[12px] text-muted">
                  <span>{qid}</span>
                  {stillWrong.has(qid) && <span className="rounded-full bg-badbg px-2 py-0.5 text-badicon">重做仍错</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="mt-4 card p-6 text-center">
          <p className="text-[15px]">本轮没有错题</p>
          <p className="mt-1 text-[12px] text-muted">错题本里还没有新增条目</p>
        </section>
      )}

      <ResultActions wrongIds={wrongIds} />
    </div>
  );
}
