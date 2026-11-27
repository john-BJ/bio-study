import { prisma } from "@/lib/db";
import { BANKS, bankName } from "@/lib/banks";
import { plainText } from "@/lib/questions";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const weekAgo = new Date(todayStart.getTime() - 6 * 86400000);

  const [totalAttempts, correctAttempts, todayAttempts, todayActive, byBank, correctByBank, mistakeTop, weekRows, totalQuestions, totalStudents] =
    await Promise.all([
      prisma.attempt.count(),
      prisma.attempt.count({ where: { isCorrect: true } }),
      prisma.attempt.count({ where: { createdAt: { gte: todayStart } } }),
      prisma.attempt.groupBy({ by: ["userId"], where: { createdAt: { gte: todayStart } } }),
      prisma.attempt.groupBy({ by: ["bank"], where: { isRepeat: false }, _count: { bank: true } }),
      prisma.attempt.groupBy({ by: ["bank"], where: { isRepeat: false, isCorrect: true }, _count: { bank: true } }),
      prisma.mistakeItem.groupBy({ by: ["questionId"], _sum: { wrongCount: true }, orderBy: { _sum: { wrongCount: "desc" } }, take: 10 }),
      prisma.attempt.findMany({ where: { createdAt: { gte: weekAgo } }, select: { createdAt: true, isCorrect: true } }),
      prisma.question.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { role: "student" } }),
    ]);

  const accuracy = totalAttempts ? Math.round((correctAttempts / totalAttempts) * 100) : 0;
  const bankTotal = new Map(byBank.map((b) => [b.bank, b._count.bank]));
  const bankCorrect = new Map(correctByBank.map((b) => [b.bank, b._count.bank]));

  const topQuestions = mistakeTop.length
    ? await prisma.question.findMany({
        where: { id: { in: mistakeTop.map((m) => m.questionId) } },
        select: { id: true, stem: true, bank: true },
      })
    : [];
  const qMap = new Map(topQuestions.map((q) => [q.id, q]));

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(todayStart.getTime() - (6 - i) * 86400000);
    return {
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      total: 0,
      correct: 0,
    };
  });
  for (const r of weekRows) {
    const diff = Math.floor((new Date(r.createdAt).setHours(0, 0, 0, 0) - weekAgo.getTime()) / 86400000);
    const idx = Math.max(0, Math.min(6, diff));
    days[idx].total += 1;
    if (r.isCorrect) days[idx].correct += 1;
  }

  const maxTotal = Math.max(1, ...days.map((d) => d.total));
  const points = days
    .map((d, i) => {
      const x = (i / 6) * 300;
      const y = 90 - (d.total / maxTotal) * 70;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-serif text-[24px] font-bold">数据看板</h1>
        <p className="mt-1 text-[12px] text-muted">统计口径：Attempt 只增不改不删，回插重做不计入正确率</p>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["今日活跃", `${todayActive.length} 人`],
          ["今日答题", `${todayAttempts} 题`],
          ["累计答题", `${totalAttempts} 题`],
          ["整体正确率", `${accuracy}%`],
        ].map(([k, v]) => (
          <div key={k} className="card p-4">
            <p className="font-serif text-[24px] leading-none">{v}</p>
            <p className="mt-2 text-[12px] text-muted">{k}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-serif text-[17px] font-bold">各题库正确率</h2>
          <ul className="mt-3 space-y-3">
            {BANKS.map((b) => {
              const total = bankTotal.get(b.key) ?? 0;
              const correct = bankCorrect.get(b.key) ?? 0;
              const rate = total ? Math.round((correct / total) * 100) : 0;
              return (
                <li key={b.key}>
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span>{b.short}</span>
                    <span className="text-muted">
                      {correct}/{total} · {rate}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${rate}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 border-t border-line pt-3 text-[12px] text-muted">
            题库共 {totalQuestions} 题 · 学生 {totalStudents} 人
          </p>
        </section>

        <section className="card p-5">
          <h2 className="font-serif text-[17px] font-bold">最近 7 日趋势</h2>
          <svg viewBox="0 0 300 100" className="mt-3 h-[110px] w-full" preserveAspectRatio="none">
            <line x1="0" y1="90" x2="300" y2="90" stroke="#E7E2D4" strokeWidth="1" />
            <polyline points={points} fill="none" stroke="#1E4A3D" strokeWidth="2" strokeLinejoin="round" />
            {days.map((d, i) => {
              const x = (i / 6) * 300;
              const y = 90 - (d.total / maxTotal) * 70;
              return <circle key={i} cx={x} cy={y} r="2.6" fill="#1E4A3D" />;
            })}
          </svg>
          <div className="flex justify-between text-[11px] text-muted">
            {days.map((d) => (
              <span key={d.label}>{d.label}</span>
            ))}
          </div>
        </section>
      </div>

      <section className="card p-5">
        <h2 className="font-serif text-[17px] font-bold">错题 TOP10</h2>
        {mistakeTop.length === 0 ? (
          <p className="mt-3 text-[13px] text-muted">暂无数据</p>
        ) : (
          <table className="mt-2 w-full text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-muted">
                <th className="py-2 font-normal">题号</th>
                <th className="py-2 font-normal">题干</th>
                <th className="py-2 text-right font-normal">题库</th>
                <th className="py-2 text-right font-normal">错误次数</th>
              </tr>
            </thead>
            <tbody>
              {mistakeTop.map((m) => (
                <tr key={m.questionId} className="border-t border-line">
                  <td className="py-2 font-mono text-[12px] text-muted">{m.questionId}</td>
                  <td className="max-w-[380px] truncate py-2">
                    {plainText(qMap.get(m.questionId)?.stem ?? "（原题已下架）", 40)}
                  </td>
                  <td className="py-2 text-right text-[12px] text-muted">
                    {bankName(qMap.get(m.questionId)?.bank ?? "").replace("高中", "")}
                  </td>
                  <td className="py-2 text-right">{m._sum.wrongCount ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
