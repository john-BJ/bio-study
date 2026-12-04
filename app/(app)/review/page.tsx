import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/study";
import { BANK_MAP } from "@/lib/banks";
import { fmt, kps, plainText } from "@/lib/questions";
import StartReview from "@/components/study/StartReview";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const settings = await getSettings(user.id);

  const [due, upcoming] = await Promise.all([
    prisma.reviewItem.findMany({
      where: { userId: user.id, mastered: false, nextReviewAt: { lte: new Date() } },
      orderBy: { nextReviewAt: "asc" },
      take: 60,
    }),
    prisma.reviewItem.count({
      where: { userId: user.id, mastered: false, nextReviewAt: { gt: new Date() } },
    }),
  ]);

  const ids = due.map((d) => d.questionId);
  const qs = ids.length
    ? await prisma.question.findMany({
        where: { id: { in: ids } },
        select: { id: true, stem: true, book: true, bank: true, knowledgePoints: true },
      })
    : [];
  const qMap = new Map(qs.map((q) => [q.id, q]));
  const list = due.map((d) => ({ ...d, q: qMap.get(d.questionId) })).filter((x) => x.q);

  const bankDue = list.filter((x) => x.bank === settings.bank).length;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-serif text-[26px] font-bold">复习</h1>
        <p className="mt-1 text-[12px] text-muted">
          到期 {list.length} 题{upcoming > 0 ? ` · ${upcoming} 题将在之后到期` : ""} · 只抽做过的题
        </p>
      </header>

      <section className="card p-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="label-meta">当前题库</p>
            <p className="mt-1 text-[15px] font-medium">{BANK_MAP[settings.bank]?.name ?? settings.bank}</p>
            <p className="mt-1 text-[12px] text-muted">
              本库到期 {bankDue} 题 · 单次 {settings.count} 题
            </p>
          </div>
          <StartReview count={bankDue} />
        </div>
      </section>

      <section className="card p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-serif text-[18px] font-bold">待复习队列</h2>
          <span className="text-[12px] text-muted">按到期时间排序</span>
        </div>
        {list.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-[14px]">暂无到期题目</p>
            <p className="mt-1 text-[12px] text-muted">答错或学过的题会按 +1 / +3 天的节奏回到这里</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {list.slice(0, 20).map((r) => (
              <li key={r.id} className="py-2.5 first:pt-0">
                <p className="line-clamp-2 text-[13px] leading-relaxed text-[#4A463C]">
                  {plainText(r.q!.stem)}
                </p>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                  <span>{r.q!.book}</span>
                  <span className="text-[#D8D2C2]">·</span>
                  <span>{kps(r.q!)[0] ?? ""}</span>
                  <span className="ml-auto">到期 {fmt(r.nextReviewAt)}</span>
                  {r.stage > 0 && <span className="rounded-full bg-okbg px-1.5 text-okicon">连对 {r.stage}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
