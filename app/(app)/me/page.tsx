import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dayKey } from "@/lib/questions";
import ProfilePanel from "@/components/ProfilePanel";

export const dynamic = "force-dynamic";

export default async function MePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [attempts, correct, mistakes, reviews, checkins] = await Promise.all([
    prisma.attempt.count({ where: { userId: user.id, isRepeat: false } }),
    prisma.attempt.count({ where: { userId: user.id, isRepeat: false, isCorrect: true } }),
    prisma.mistakeItem.count({ where: { userId: user.id, status: "active" } }),
    prisma.reviewItem.count({ where: { userId: user.id, mastered: false, nextReviewAt: { lte: new Date() } } }),
    prisma.checkin.count({ where: { userId: user.id } }),
  ]);

  const rate = attempts ? Math.round((correct / attempts) * 100) : 0;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-serif text-[26px] font-bold">我的</h1>
        <p className="mt-1 text-[12px] text-muted">
          账号 {user.username} · {user.role === "admin" ? "管理员" : "学生"}
        </p>
      </header>

      <section className="card p-5">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            ["累计答题", `${attempts} 题`],
            ["正确率", `${rate}%`],
            ["未订正错题", `${mistakes} 题`],
            ["累计签到", `${checkins} 天`],
          ].map(([k, v]) => (
            <div key={k}>
              <p className="font-serif text-[22px] leading-none">{v}</p>
              <p className="mt-1.5 text-[12px] text-muted">{k}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 border-t border-line pt-3 text-[12px] text-muted">
          今日已签到：{await prisma.checkin.count({ where: { userId: user.id, date: dayKey() } }) ? "是" : "否"} · 待复习 {reviews} 题
        </p>
      </section>

      <ProfilePanel initialNickname={user.nickname} isAdmin={user.role === "admin"} />
    </div>
  );
}
