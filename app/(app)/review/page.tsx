import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings, hasScope, matchesScope } from "@/lib/study";
import { BANK_MAP } from "@/lib/banks";
import { fmt, kps, plainText } from "@/lib/questions";
import StartReview from "@/components/study/StartReview";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const settings = await getSettings(user.id);

  // 开启「复习也按此范围」后，只保留落在所选章节内的到期题
  const scope = settings.reviewScope ? settings.scope : null;

  const items = await prisma.reviewItem.findMany({
    where: { userId: user.id, mastered: false },
    orderBy: { nextReviewAt: "asc" },
  });

  const ids = items.map((d) => d.questionId);
  const qs = ids.length
    ? await prisma.question.findMany({
        where: { id: { in: ids } },
        select: { id: true, stem: true, book: true, chapter: true, bank: true, knowledgePoints: true },
      })
    : [];
  const qMap = new Map(qs.map((q) => [q.id, q]));

  const now = Date.now();
  const decorated = items
    .map((d) => ({ ...d, q: qMap.get(d.questionId) }))
    .filter((x) => x.q && (!hasScope(scope) || matchesScope(x.q, scope)));

  const due = decorated.filter((d) => d.nextReviewAt.getTime() <= now);
  const upcoming = decorated.length - due.length;
  const list = due.slice(0, 60);

  const bankDue = list.filter((x) => x.bank === settings.bank).length;
  const scoped = !!scope && hasScope(scope);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-serif text-[26px] font-bold">复习</h1>
        <p className="mt-1 text-[12px] text-muted">
          到期 {list.length} 题{upcoming > 0 ? ` · ${upcoming} 题将在之后到期` : ""} · 只抽做过的题
          {scoped ? " · 限所选章节" : ""}
        </p>
      </header>

      <section className="card p-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="label-meta">当前题库</p>
            <p className="mt-1 text-[15px] font-medium">{BANK_MAP[settings.bank]?.name ?? settings.bank}</p>
            <p className="mt-1 text-[12px] text-muted">
              本库到期 {bankDue} 题 · 单次 {settings.count} 题
              {settings.reviewScope ? " · 复习范围跟随所选章节" : " · 复习范围：全库"}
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
            <p className="mt-1 text-[12px] text-muted">
              {scoped
                ? "所选章节暂无到期题；可在学习设置里关闭「复习也按此范围」查看全库到期题"
                : "答错或学过的题会按 +1 / +3 天的节奏回到这里"}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {list.slice(0, 20).map((r) => (
              <li key={r.id} className="py-2.5 first:pt-0">
                <p className="line-clamp-2 text-[13px] leading-relaxed text-[#4A463C]">
                  {plainText(r.q!.stem)}
                </p>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                  <span className="shrink-0">{r.q!.book}</span>
                  <span className="text-[#D8D2C2]">·</span>
                  <span className="truncate">{r.q!.chapter}</span>
                  <span className="text-[#D8D2C2]">·</span>
                  <span className="truncate">{kps(r.q!)[0] ?? ""}</span>
                  <span className="ml-auto shrink-0">到期 {fmt(r.nextReviewAt)}</span>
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
