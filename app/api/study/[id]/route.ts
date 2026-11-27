import { NextRequest } from "next/server";
import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  QueueItem,
  buildOptionOrder,
  displayOptions,
  kps,
  opts,
  parseJSON,
  imgs,
} from "@/lib/questions";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const { user, error } = await apiUser();
  if (error) return error;

  const s = await prisma.studySession.findUnique({ where: { id: params.id } });
  if (!s || s.userId !== user!.id) return Response.json({ error: "会话不存在" }, { status: 404 });

  const queue = parseJSON<QueueItem[]>(s.queue, []);
  const item = queue[s.cursor];

  if (s.status === "finished" || !item) {
    return Response.json({
      finished: true,
      sessionId: s.id,
      plannedTotal: s.plannedTotal,
      answered: s.answered,
      correct: s.correct,
    });
  }

  const q = await prisma.question.findUnique({ where: { id: item.qid } });
  if (!q || q.deletedAt) {
    // 题目被删除：跳过该题
    const nextQueue = [...queue];
    nextQueue[s.cursor] = { ...item, answered: true };
    await prisma.studySession.update({
      where: { id: s.id },
      data: {
        queue: JSON.stringify(nextQueue),
        cursor: s.cursor + 1,
        status: s.cursor + 1 >= nextQueue.length ? "finished" : "active",
        finishedAt: s.cursor + 1 >= nextQueue.length ? new Date() : null,
      },
    });
    return Response.json({ skipped: true, sessionId: s.id, cursor: s.cursor + 1 });
  }

  const draft = parseJSON<{ selected?: string[]; index?: number }>(s.draft, {});

  return Response.json({
    finished: false,
    sessionId: s.id,
    bank: s.bank,
    mode: s.mode,
    plannedTotal: s.plannedTotal,
    answered: s.answered,
    correct: s.correct,
    cursor: s.cursor,
    repeatTotal: s.repeatTotal,
    draftSelected: draft.index === s.cursor ? draft.selected ?? [] : [],
    isRepeat: item.isRepeat,
    question: {
      id: q.id,
      bank: q.bank,
      book: q.book,
      chapter: q.chapter,
      section: q.section,
      knowledgePoints: kps(q),
      type: q.type,
      stem: q.stem,
      question: q.question,
      images: imgs(q),
      context: q.context,
      difficulty: q.difficulty,
      source: q.source,
      video: q.video,
      difficultyLabel: q.difficulty,
      options: displayOptions(item.order.length ? item.order : opts(q).map((o) => o.key), opts(q)).map((o) => ({
        key: o.key,
        letter: o.letter,
        text: o.text,
        note: o.note || "",
      })),
      optionOrder: item.order,
    },
  });
}

/** 保存草稿选中态（刷新恢复用） */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const { user, error } = await apiUser();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const s = await prisma.studySession.findUnique({ where: { id: params.id } });
  if (!s || s.userId !== user!.id) return Response.json({ error: "会话不存在" }, { status: 404 });
  await prisma.studySession.update({
    where: { id: s.id },
    data: { draft: JSON.stringify({ index: s.cursor, selected: Array.isArray(body.selected) ? body.selected : [] }) },
  });
  return Response.json({ ok: true });
}

/** 中途退出：保留进度，仅记录日志字段 */
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const { user, error } = await apiUser();
  if (error) return error;
  const s = await prisma.studySession.findUnique({ where: { id: params.id } });
  if (!s || s.userId !== user!.id) return Response.json({ error: "会话不存在" }, { status: 404 });
  const queue = parseJSON<QueueItem[]>(s.queue, []);
  return Response.json({ ok: true, cursor: s.cursor, total: queue.length });
}

export const dynamic = "force-dynamic";
