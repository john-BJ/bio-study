import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Repeat2, Trophy, NotebookPen } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { BANKS, DIFFICULTY, MODES, bankName } from "@/lib/banks";
import { countBankQuestions, countDueReview, countLearnable, getSettings, scopeChapterKeys } from "@/lib/study";
import { dayKey } from "@/lib/questions";
import { buildChapterTree, scopeLabel } from "@/lib/textbook";
import HomeHero from "@/components/HomeHero";
import CheckinButton from "@/components/CheckinButton";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "admin") redirect("/admin");

  const settings = await getSettings(user.id);
  const bank = BANKS.find((b) => b.key === settings.bank) ?? BANKS[0];

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [total, remaining, todayLearned, dueReview, mistakeCount, checked, rankRow, qRows] = await Promise.all([
    countBankQuestions(settings.bank, settings.scope),
    countLearnable(user.id, settings.bank, settings.scope),
    prisma.attempt.count({ where: { userId: user.id, createdAt: { gte: todayStart } } }),
    countDueReview(user.id, settings.bank, settings.reviewScope ? settings.scope : null),
    prisma.mistakeItem.count({ where: { userId: user.id, bank: settings.bank, status: "active" } }),
    prisma.checkin.findUnique({ where: { userId_date: { userId: user.id, date: dayKey() } } }),
    prisma.attempt.groupBy({
      by: ["userId"],
      where: { createdAt: { gte: todayStart } },
      _count: { userId: true },
      orderBy: { _count: { userId: "desc" } },
    }),
    prisma.question.findMany({
      where: { bank: settings.bank, status: "published", deletedAt: null },
      select: { book: true, chapter: true },
    }),
  ]);

  const chapterTree = buildChapterTree(qRows, bank.books);
  const chapterKeys = Array.from(scopeChapterKeys(settings.scope));
  const rangeText = scopeLabel(chapterTree, new Set(chapterKeys));
  const reviewScoped = settings.reviewScope && chapterKeys.length > 0;

  const myRank = rankRow.findIndex((r) => r.userId === user.id) + 1;
  const modeLabel = MODES.find((m) => m.key === settings.mode)?.label ?? "混合随机学";
  const doneToday = checked ? true : false;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between md:justify-end">
        <div className="flex items-center gap-2.5 md:hidden">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-primary font-serif text-[17px] text-white">
            生
          </span>
          <div>
            <p className="font-serif text-[19px] font-bold leading-tight tracking-wide">知微生物</p>
            <p className="text-[11px] tracking-[0.08em] text-muted">高中生物 · 概念与实验</p>
          </div>
        </div>
        <CheckinButton checked={doneToday} />
      </div>

      <HomeHero
        bank={settings.bank}
        bankName={bank.name}
        bookLabel={bank.books[0].replace(/^必修|^选必/, "")}
        modeLabel={modeLabel}
        mode={settings.mode}
        count={settings.count}
        todayLearned={todayLearned}
        remaining={remaining}
        total={total}
        difficulty={DIFFICULTY[settings.grade === "高三" ? 3 : 1]}
        banks={BANKS.map((b) => ({ key: b.key, name: b.name, short: b.short, books: b.books }))}
        chapterTree={chapterTree}
        chapterKeys={chapterKeys}
        rangeText={rangeText}
      />

      <section className="space-y-2.5">
        <FeatureRow
          href={dueReview > 0 ? "/review" : "/review"}
          disabled={dueReview === 0}
          icon={<Repeat2 size={18} strokeWidth={1.5} />}
          title="复习"
          hint={
            dueReview > 0
              ? `${dueReview} 题到期${reviewScoped ? "（限所选章节）" : ""}`
              : reviewScoped
                ? "所选章节暂无到期题目"
                : "暂无到期题目"
          }
          value={dueReview}
        />
        <FeatureRow
          href="/mistakes"
          icon={<NotebookPen size={18} strokeWidth={1.5} />}
          title="错题本"
          hint={mistakeCount > 0 ? "最近错误与解析都在这里" : "还没有错题，去练几题吧"}
          value={mistakeCount}
        />
        <FeatureRow
          href="/leaderboard"
          icon={<Trophy size={18} strokeWidth={1.5} />}
          title="班级排行榜"
          hint={myRank > 0 ? `今日你排第 ${myRank} 名` : "今日暂无排名，答几题试试"}
          value={myRank > 0 ? `#${myRank}` : "—"}
        />
      </section>

      <p className="pt-2 text-center text-[12px] text-[#B6B1A2]">
        当前题库：{bankName(settings.bank)} · {bank.desc}
      </p>
    </div>
  );
}

function FeatureRow({
  href,
  icon,
  title,
  hint,
  value,
  disabled,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  hint: string;
  value: number | string;
  disabled?: boolean;
}) {
  const body = (
    <div
      className={`card flex items-center gap-3 px-4 py-3.5 transition-colors ${
        disabled ? "opacity-60" : "hover:border-[#D8D2C2]"
      }`}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-okbg text-primary">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">{title}</p>
        <p className="truncate text-[12px] text-muted">{hint}</p>
      </div>
      <span className="font-serif text-[20px] text-primary">{value}</span>
      <ChevronRight size={16} className="text-[#B6B1A2]" strokeWidth={1.6} />
    </div>
  );
  if (disabled) return <div className="cursor-default">{body}</div>;
  return <Link href={href}>{body}</Link>;
}
