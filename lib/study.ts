import { prisma } from "./db";
import {
  BankKey,
  BANKS,
  BANK_KEYS,
  COUNT_DEFAULT,
  COUNT_MAX,
  COUNT_MIN,
  COUNT_STEP,
  GRADES,
} from "./banks";
import { QueueItem, buildOptionOrder, kps, parseJSON, shuffle, smoothByKnowledge } from "./questions";

export interface Scope {
  books: string[];
  chapters: string[];
  kps: string[];
}

export interface UserSettings {
  bank: string;
  grade: string;
  count: number;
  mode: string;
  scope: Scope;
}

export const DEFAULT_SETTINGS: UserSettings = {
  bank: "req_theory",
  grade: "高一",
  count: COUNT_DEFAULT,
  mode: "random",
  scope: { books: [], chapters: [], kps: [] },
};

export function normalizeSettings(raw: {
  bank: string;
  grade: string;
  count: number;
  mode: string;
  scope: string;
}): UserSettings {
  const bank = BANK_KEYS.includes(raw.bank as BankKey) ? raw.bank : DEFAULT_SETTINGS.bank;
  const grade = GRADES.includes(raw.grade as (typeof GRADES)[number]) ? raw.grade : DEFAULT_SETTINGS.grade;
  const count = Math.min(COUNT_MAX, Math.max(COUNT_MIN, Math.round(raw.count / COUNT_STEP) * COUNT_STEP));
  const mode = ["sequence", "random", "topic"].includes(raw.mode) ? raw.mode : "random";
  const scope = parseJSON<Scope>(raw.scope, { books: [], chapters: [], kps: [] });
  return { bank, grade, count, mode, scope };
}

export async function getSettings(userId: string): Promise<UserSettings> {
  let row = await prisma.settings.findUnique({ where: { userId } });
  if (!row) {
    row = await prisma.settings.create({
      data: {
        userId,
        bank: DEFAULT_SETTINGS.bank,
        grade: DEFAULT_SETTINGS.grade,
        count: DEFAULT_SETTINGS.count,
        mode: DEFAULT_SETTINGS.mode,
        scope: JSON.stringify(DEFAULT_SETTINGS.scope),
      },
    });
  }
  return normalizeSettings(row);
}

export async function saveSettings(userId: string, patch: Partial<UserSettings>) {
  const current = await getSettings(userId);
  const next = normalizeSettings({
    bank: patch.bank ?? current.bank,
    grade: patch.grade ?? current.grade,
    count: patch.count ?? current.count,
    mode: patch.mode ?? current.mode,
    scope: JSON.stringify(patch.scope ?? current.scope),
  });
  await prisma.settings.upsert({
    where: { userId },
    create: { userId, ...next, scope: JSON.stringify(next.scope) },
    update: { ...next, scope: JSON.stringify(next.scope) },
  });
  return next;
}

/* ---------------- 抽题 ---------------- */

function chapterNo(text: string) {
  const m = text.match(/(\d+)/);
  return m ? Number(m[1]) : 999;
}

export async function attemptedQuestionIds(userId: string) {
  const rows = await prisma.attempt.findMany({
    where: { userId, isRepeat: false },
    distinct: ["questionId"],
    select: { questionId: true },
  });
  return rows.map((r) => r.questionId);
}

export async function countLearnable(userId: string, bank: string) {
  const ids = await attemptedQuestionIds(userId);
  return prisma.question.count({
    where: { bank, status: "published", deletedAt: null, id: { notIn: ids } },
  });
}

export async function countDueReview(userId: string, bank?: string) {
  return prisma.reviewItem.count({
    where: {
      userId,
      mastered: false,
      nextReviewAt: { lte: new Date() },
      ...(bank ? { bank } : {}),
    },
  });
}

export async function buildLearnQueue(
  userId: string,
  settings: UserSettings
): Promise<{ items: QueueItem[]; remaining: number }> {
  const attempted = await attemptedQuestionIds(userId);
  const bankMeta = BANKS.find((b) => b.key === settings.bank);
  const rows = await prisma.question.findMany({
    where: { bank: settings.bank, status: "published", deletedAt: null, id: { notIn: attempted } },
    select: {
      id: true,
      book: true,
      chapter: true,
      section: true,
      knowledgePoints: true,
      type: true,
      options: true,
    },
  });

  let pool = rows;
  if (settings.mode === "topic") {
    const { books, chapters, kps: scopeKps } = settings.scope;
    if (!books.length && !chapters.length && !scopeKps.length) return { items: [], remaining: 0 };
    pool = rows.filter((q) => {
      const kpList = kps(q);
      const bookOk = !books.length || books.includes(q.book);
      const chapterOk = !chapters.length || chapters.includes(q.chapter);
      const kpOk = !scopeKps.length || kpList.some((k) => scopeKps.includes(k));
      return bookOk && chapterOk && kpOk;
    });
  }

  const remaining = pool.length;
  let picked;

  if (settings.mode === "sequence") {
    const bookOrder = bankMeta?.books ?? [];
    picked = [...pool].sort((a, b) => {
      const bi = bookOrder.indexOf(a.book) - bookOrder.indexOf(b.book);
      if (bi !== 0) return bi;
      const bc = chapterNo(a.chapter) - chapterNo(b.chapter);
      if (bc !== 0) return bc;
      const bs = chapterNo(a.section) - chapterNo(b.section);
      if (bs !== 0) return bs;
      return a.id.localeCompare(b.id);
    });
  } else {
    const mapped = pool.map((q) => ({ q, questionId: q.id, kps: kps(q) }));
    picked = smoothByKnowledge(shuffle(mapped)).map((x) => x.q);
  }

  const take = picked.slice(0, settings.count);
  const items: QueueItem[] = take.map((q) => ({
    qid: q.id,
    order: buildOptionOrder(q),
    isRepeat: false,
    repeatOf: null,
    answered: false,
  }));
  return { items, remaining };
}

export async function buildReviewQueue(userId: string, bank: string, limit: number) {
  const due = await prisma.reviewItem.findMany({
    where: { userId, bank, mastered: false, nextReviewAt: { lte: new Date() } },
    orderBy: { nextReviewAt: "asc" },
    take: limit * 2,
  });
  if (!due.length) return { items: [] as QueueItem[], available: 0 };

  const ids = due.map((d) => d.questionId);
  const qs = await prisma.question.findMany({
    where: { id: { in: ids }, status: "published", deletedAt: null },
    select: { id: true, type: true, options: true },
  });
  const map = new Map(qs.map((q) => [q.id, q]));
  const items: QueueItem[] = [];
  for (const d of due) {
    const q = map.get(d.questionId);
    if (!q) continue;
    items.push({
      qid: q.id,
      order: buildOptionOrder(q),
      isRepeat: false,
      repeatOf: null,
      answered: false,
    });
    if (items.length >= limit) break;
  }
  return { items, available: items.length };
}

/** 某学生当前进行中的一轮（同题库同模式） */
export async function findActiveSession(userId: string) {
  return prisma.studySession.findFirst({
    where: { userId, status: "active" },
    orderBy: { startedAt: "desc" },
  });
}

export const BANK_NAMES = BANKS.map((b) => b.name);
