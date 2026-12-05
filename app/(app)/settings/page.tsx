import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { BANKS } from "@/lib/banks";
import { getSettings } from "@/lib/study";
import { dayKey, parseJSON } from "@/lib/questions";
import { buildChapterTree } from "@/lib/textbook";
import SettingsClient from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const settings = await getSettings(user.id);
  const bankMeta = BANKS.find((b) => b.key === settings.bank);
  const qs = await prisma.question.findMany({
    where: { bank: settings.bank, status: "published", deletedAt: null },
    select: { book: true, chapter: true, knowledgePoints: true },
  });

  // 按「教材 → 章」归类，附题量，用于范围选择
  const chapterTree = buildChapterTree(qs, bankMeta?.books ?? []);
  const kpSet = new Set<string>();
  qs.forEach((q) => parseJSON<string[]>(q.knowledgePoints, []).forEach((k) => kpSet.add(k)));

  const checkins = await prisma.checkin.findMany({
    where: { userId: user.id },
    select: { date: true },
    orderBy: { date: "desc" },
    take: 90,
  });

  return (
    <SettingsClient
      initial={settings}
      banks={BANKS.map((b) => ({ key: b.key, name: b.name, short: b.short, books: b.books }))}
      chapterTree={chapterTree}
      kps={Array.from(kpSet)}
      checkinDays={checkins.map((c) => c.date)}
      today={dayKey()}
    />
  );
}
