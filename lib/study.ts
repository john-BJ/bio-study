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
import { chapterKeySet, inChapterScope, questionChapterNo } from "./textbook";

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
  /** 复习是否也只在所选章节范围内抽题 */
  reviewScope: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  bank: "req_theory",
  grade: "高一",
  count: COUNT_DEFAULT,
  mode: "random",
  scope: { books: [], chapters: [], kps: [] },
  reviewScope: false,
};

export function normalizeSettings(raw: {
  bank: string;
  grade: string;
  count: number;
  mode: string;
  scope: string;
  reviewScope?: boolean | null;
}): UserSettings {
  const bank = BANK_KEYS.includes(raw.bank as BankKey) ? raw.bank : DEFAULT_SETTINGS.bank;
  const grade = GRADES.includes(raw.grade as (typeof GRADES)[number]) ? raw.grade : DEFAULT_SETTINGS.grade;
  const count = Math.min(COUNT_MAX, Math.max(COUNT_MIN, Math.round(raw.count / COUNT_STEP) * COUNT_STEP));
  const mode = ["sequence", "random", "topic"].includes(raw.mode) ? raw.mode : "random";
  const parsedScope = parseJSON<Scope>(raw.scope, { books: [], chapters: [], kps: [] });
  // 章节统一成「教材｜章」标准键，历史数据里的原始章名也在这里归一
  const scope: Scope = {
    books: Array.isArray(parsedScope.books) ? parsedScope.books.map(String) : [],
    chapters: Array.from(chapterKeySet(Array.isArray(parsedScope.chapters) ? parsedScope.chapters : [])),
    kps: Array.isArray(parsedScope.kps) ? parsedScope.kps.map(String) : [],
  };
  return { bank, grade, count, mode, scope, reviewScope: !!raw.reviewScope };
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
        reviewScope: DEFAULT_SETTINGS.reviewScope,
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
    reviewScope: patch.reviewScope ?? current.reviewScope,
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

/** 范围是否为空（空 = 全库） */
export function hasScope(scope: Scope | undefined | null) {
  if (!scope) return false;
  return !!(scope.books?.length || scope.chapters?.length || scope.kps?.length);
}

/** 章节范围归一（兼容旧设置里的原始章节名） */
export function scopeChapterKeys(scope: Scope | undefined | null) {
  return chapterKeySet(scope?.chapters ?? []);
}

type ScopedRow = { book: string; chapter: string; knowledgePoints: string };

/** 单题是否落在册 / 章 / 知识点范围内；范围为空视为全部 */
export function matchesScope(q: ScopedRow, scope: Scope | undefined | null) {
  if (!hasScope(scope)) return true;
  const books = scope!.books ?? [];
  const keys = scopeChapterKeys(scope);
  const scopeKps = scope!.kps ?? [];
  const bookOk = !books.length || books.includes(q.book);
  const chapterOk = inChapterScope(q, keys);
  const kpOk = !scopeKps.length || kps(q).some((k) => scopeKps.includes(k));
  return bookOk && chapterOk && kpOk;
}

/** 按设置里的册 / 章 / 知识点过滤题目 */
export function filterByScope<T extends ScopedRow>(rows: T[], scope: Scope | undefined | null): T[] {
  if (!hasScope(scope)) return rows;
  return rows.filter((q) => matchesScope(q, scope));
}

export async function attemptedQuestionIds(userId: string) {
  const rows = await prisma.attempt.findMany({
    where: { userId, isRepeat: false },
    distinct: ["questionId"],
    select: { questionId: true },
  });
  return rows.map((r) => r.questionId);
}

/** 当前题库在所选章节范围内的题目总数 */
export async function countBankQuestions(bank: string, scope?: Scope | null) {
  if (!hasScope(scope)) {
    return prisma.question.count({ where: { bank, status: "published", deletedAt: null } });
  }
  const rows = await prisma.question.findMany({
    where: { bank, status: "published", deletedAt: null },
    select: { book: true, chapter: true, knowledgePoints: true },
  });
  return filterByScope(rows, scope).length;
}

/** 当前题库在所选章节范围内、还没做过的题数 */
export async function countLearnable(userId: string, bank: string, scope?: Scope | null) {
  const attempted = new Set(await attemptedQuestionIds(userId));
  const rows = await prisma.question.findMany({
    where: { bank, status: "published", deletedAt: null },
    select: { id: true, book: true, chapter: true, knowledgePoints: true },
  });
  return filterByScope(rows, scope).filter((r) => !attempted.has(r.id)).length;
}

/** 到期复习题数；传 scope 时只统计落在范围内的题 */
export async function countDueReview(userId: string, bank?: string, scope?: Scope | null) {
  const where = {
    userId,
    mastered: false,
    nextReviewAt: { lte: new Date() },
    ...(bank ? { bank } : {}),
  };
  if (!hasScope(scope)) return prisma.reviewItem.count({ where });

  const due = await prisma.reviewItem.findMany({ where, select: { questionId: true } });
  if (!due.length) return 0;
  const qs = await prisma.question.findMany({
    where: { id: { in: due.map((d) => d.questionId) } },
    select: { book: true, chapter: true, knowledgePoints: true },
  });
  return qs.filter((q) => matchesScope(q, scope)).length;
}

/** 未到期复习题数；传 scope 时只统计范围内的题 */

export async function buildLearnQueue(
  userId: string,
  settings: UserSettings
): Promise<{ items: QueueItem[]; remaining: number; poolTotal: number; reason?: string }> {
  const attempted = new Set(await attemptedQuestionIds(userId));
  const bankMeta = BANKS.find((b) => b.key === settings.bank);

  // 专项学必须先选范围；其余模式不选范围即为全库
  if (settings.mode === "topic" && !hasScope(settings.scope)) {
    return { items: [], remaining: 0, poolTotal: 0, reason: "no-scope" };
  }

  const rows = await prisma.question.findMany({
    where: { bank: settings.bank, status: "published", deletedAt: null },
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

  // 章节范围对顺序学 / 随机学 / 专项学同时生效
  const scoped = filterByScope(rows, settings.scope);
  const pool = scoped.filter((q) => !attempted.has(q.id));

  const remaining = pool.length;
  const poolTotal = scoped.length;
  let picked;

  if (settings.mode === "sequence") {
    const bookOrder = bankMeta?.books ?? [];
    picked = [...pool].sort((a, b) => {
      const bi = bookOrder.indexOf(a.book) - bookOrder.indexOf(b.book);
      if (bi !== 0) return bi;
      const bc = questionChapterNo(a) - questionChapterNo(b);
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
  return { items, remaining, poolTotal };
}

export async function buildReviewQueue(
  userId: string,
  bank: string,
  limit: number,
  scope?: Scope | null
) {
  const scoped = hasScope(scope);
  const due = await prisma.reviewItem.findMany({
    where: { userId, bank, mastered: false, nextReviewAt: { lte: new Date() } },
    orderBy: { nextReviewAt: "asc" },
    // 按章节过滤时多取一些，避免前面全是范围外的题把队列取空
    take: limit * (scoped ? 6 : 2),
  });
  if (!due.length) return { items: [] as QueueItem[], available: 0 };

  const ids = due.map((d) => d.questionId);
  const qs = await prisma.question.findMany({
    where: { id: { in: ids }, status: "published", deletedAt: null },
    select: { id: true, type: true, options: true, book: true, chapter: true, knowledgePoints: true },
  });
  const map = new Map(qs.map((q) => [q.id, q]));
  const items: QueueItem[] = [];
  for (const d of due) {
    const q = map.get(d.questionId);
    if (!q) continue;
    if (!matchesScope(q, scope)) continue;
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
