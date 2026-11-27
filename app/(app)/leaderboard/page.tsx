import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/study";
import { GRADES } from "@/lib/banks";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const settings = await getSettings(user.id);

  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const rows = await prisma.attempt.groupBy({
    by: ["userId"],
    where: { createdAt: { gte: start }, isRepeat: false, isCorrect: true },
    _count: { userId: true },
    orderBy: { _count: { userId: "desc" } },
    take: 20,
  });

  const users = await prisma.user.findMany({
    where: { id: { in: rows.map((r) => r.userId) }, role: "student" },
    select: { id: true, nickname: true, username: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  const list = rows
    .filter((r) => userMap.has(r.userId))
    .map((r) => ({
      userId: r.userId,
      nickname: userMap.get(r.userId)!.nickname,
      score: r._count.userId,
    }));

  const myIndex = list.findIndex((l) => l.userId === user.id);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-serif text-[26px] font-bold">班级排行榜</h1>
        <p className="mt-1 text-[12px] text-muted">
          今日 · {GRADES.includes(settings.grade as (typeof GRADES)[number]) ? settings.grade : "高一"}组 · 只统计新题答对，重做不计分
        </p>
      </header>

      {list.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="text-[15px]">本轮暂无数据</p>
          <p className="mt-1 text-[12px] text-muted">今天还没有人答对题目，去拿第一名吧</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {list.map((row, i) => {
              const mine = row.userId === user.id;
              return (
                <li
                  key={row.userId}
                  className={`flex items-center gap-3 px-4 py-3.5 ${mine ? "bg-okbg/60" : ""}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-serif text-[14px] ${
                      i < 3 ? "bg-primary text-white" : "bg-inner text-muted"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14px]">
                    {row.nickname}
                    {mine && <span className="ml-1.5 text-[11px] text-primary">（我）</span>}
                  </span>
                  <span className="font-serif text-[18px] text-primary">{row.score}</span>
                  <span className="w-8 text-right text-[11px] text-muted">题</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="px-1 text-[12px] text-muted">
        {myIndex > -1 ? `你今日排第 ${myIndex + 1} 名` : "你今天还没有答对题目"} · 排行榜只显示昵称与分数
      </p>
    </div>
  );
}
