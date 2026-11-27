import { NextRequest } from "next/server";
import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  QueueItem,
  ans,
  dists,
  grade,
  imgs,
  kps,
  makeSnapshot,
  parseJSON,
  opts,
} from "@/lib/questions";

const DAY = 86400000;

interface GradeResult {
  correct: boolean;
  answer: string[];
  explain: string;
  distractors: Record<string, string>;
  context: string;
  images: { src: string; alt: string }[];
  source: string;
  book: string;
  chapter: string;
  section: string;
  knowledgePoints: string[];
  isRepeat: boolean;
  repeatAdded: boolean;
  finished: boolean;
  answered: number;
  plannedTotal: number;
  repeatTotal: number;
  duplicate?: boolean;
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { user, error } = await apiUser();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const selected: string[] = Array.isArray(body.selected) ? body.selected.map(String) : [];
  const guess = !!body.guess;
  const attemptKey = typeof body.attemptKey === "string" && body.attemptKey ? body.attemptKey : null;
  const durationMs = Math.max(0, Math.min(3600000, Number(body.durationMs) || 0));

  const session = await prisma.studySession.findUnique({ where: { id: params.id } });
  if (!session || session.userId !== user!.id) return Response.json({ error: "会话不存在" }, { status: 404 });

  // 幂等：同一 attemptKey 重复提交返回首次结果
  if (attemptKey) {
    const prevAttempt = await prisma.attempt.findUnique({ where: { attemptKey } });
    if (prevAttempt) {
      const pq = await prisma.question.findUnique({ where: { id: prevAttempt.questionId } });
      if (pq) {
        return Response.json({
          correct: prevAttempt.isCorrect,
          answer: ans(pq),
          explain: pq.explain,
          distractors: dists(pq),
          context: pq.context,
          images: imgs(pq),
          source: pq.source,
          book: pq.book,
          chapter: pq.chapter,
          section: pq.section,
          knowledgePoints: kps(pq),
          isRepeat: prevAttempt.isRepeat,
          repeatAdded: false,
          finished: false,
          answered: session.answered,
          plannedTotal: session.plannedTotal,
          repeatTotal: session.repeatTotal,
          duplicate: true,
        });
      }
    }
  }

  const queue = parseJSON<QueueItem[]>(session.queue, []);
  const idx = session.cursor;
  const item = queue[idx];

  if (session.status === "finished" || !item) {
    return Response.json({ finished: true, sessionId: session.id });
  }

  const q = await prisma.question.findUnique({ where: { id: item.qid } });
  if (!q || q.deletedAt) {
    return Response.json({ error: "该题已下架", skipped: true }, { status: 409 });
  }

  const answer = ans(q);

  // 已判定过（重复提交 / 幂等）：返回首次结果
  if (item.answered) {
    const prev = await prisma.attempt.findFirst({
      where: { sessionId: session.id, questionId: item.qid, isRepeat: item.isRepeat },
      orderBy: { createdAt: "desc" },
    });
    const result: GradeResult = {
      correct: prev?.isCorrect ?? false,
      answer,
      explain: q.explain,
      distractors: dists(q),
      context: q.context,
      images: imgs(q),
      source: q.source,
      book: q.book,
      chapter: q.chapter,
      section: q.section,
      knowledgePoints: kps(q),
      isRepeat: item.isRepeat,
      repeatAdded: false,
      finished: false,
      answered: session.answered,
      plannedTotal: session.plannedTotal,
      repeatTotal: session.repeatTotal,
      duplicate: true,
    };
    return Response.json(result);
  }

  const isCorrect = grade(selected, answer);
  const now = new Date();

  let out: GradeResult;
  try {
    out = await prisma.$transaction(async (tx) => {
      // 抢占游标：并发提交只有一个能推进
      const claim = await tx.studySession.updateMany({
        where: { id: session.id, cursor: idx },
        data: { cursor: idx + 1, draft: "{}" },
      });
      if (claim.count === 0) throw new Error("CONFLICT");

      const attempt = await tx.attempt.create({
        data: {
          userId: user!.id,
          bank: session.bank,
          questionId: q.id,
          selected: JSON.stringify(selected),
          attemptKey: attemptKey ?? undefined,
          optionOrder: JSON.stringify(item.order),
          isRepeat: item.isRepeat,
          repeatOf: item.repeatOf,
          isCorrect,
          guess,
          durationMs,
          sessionId: session.id,
        },
      });

      // 错题本：判错即入 / 累加
      if (!isCorrect) {
        await tx.mistakeItem.upsert({
          where: { userId_questionId: { userId: user!.id, questionId: q.id } },
          create: {
            userId: user!.id,
            questionId: q.id,
            bank: session.bank,
            wrongCount: 1,
            lastSelected: JSON.stringify(selected),
            source: session.mode === "review" ? "review" : "learn",
            status: "active",
            snapshot: JSON.stringify(makeSnapshot(q, item.order)),
          },
          update: {
            wrongCount: { increment: 1 },
            lastWrongAt: now,
            lastSelected: JSON.stringify(selected),
            status: "active",
            source: session.mode === "review" ? "review" : "learn",
          },
        });
      } else if (item.isRepeat) {
        // 回插答对：标「已订正」，仍留在错题本
        await tx.mistakeItem.updateMany({
          where: { userId: user!.id, questionId: q.id, status: "active" },
          data: { status: "corrected" },
        });
      }

      // 复习调度（简化 SM-2）
      const existing = await tx.reviewItem.findUnique({
        where: { userId_questionId: { userId: user!.id, questionId: q.id } },
      });

      if (session.mode === "review") {
        if (isCorrect) {
          const stage = (existing?.stage ?? 0) + (guess ? 0 : 1);
          const mastered = stage >= 2;
          await tx.reviewItem.upsert({
            where: { userId_questionId: { userId: user!.id, questionId: q.id } },
            create: {
              userId: user!.id,
              questionId: q.id,
              bank: session.bank,
              stage,
              mastered,
              wrongCount: 0,
              nextReviewAt: mastered ? now : new Date(now.getTime() + 3 * DAY),
            },
            update: {
              stage,
              mastered,
              nextReviewAt: mastered ? now : new Date(now.getTime() + 3 * DAY),
            },
          });
          if (mastered) {
            await tx.mistakeItem.updateMany({
              where: { userId: user!.id, questionId: q.id },
              data: { status: "mastered" },
            });
          }
        } else {
          await tx.reviewItem.upsert({
            where: { userId_questionId: { userId: user!.id, questionId: q.id } },
            create: {
              userId: user!.id,
              questionId: q.id,
              bank: session.bank,
              stage: 0,
              wrongCount: 1,
              nextReviewAt: new Date(now.getTime() + DAY),
            },
            update: {
              stage: 0,
              mastered: false,
              wrongCount: { increment: 1 },
              nextReviewAt: new Date(now.getTime() + DAY),
            },
          });
        }
      } else {
        if (isCorrect) {
          // 学习模式答对：3 天后进复习队列；连对计数只在复习模式累计
          await tx.reviewItem.upsert({
            where: { userId_questionId: { userId: user!.id, questionId: q.id } },
            create: {
              userId: user!.id,
              questionId: q.id,
              bank: session.bank,
              stage: 0,
              wrongCount: 0,
              nextReviewAt: new Date(now.getTime() + 3 * DAY),
            },
            update: { nextReviewAt: new Date(now.getTime() + 3 * DAY), mastered: false },
          });
        } else {
          await tx.reviewItem.upsert({
            where: { userId_questionId: { userId: user!.id, questionId: q.id } },
            create: {
              userId: user!.id,
              questionId: q.id,
              bank: session.bank,
              stage: 0,
              wrongCount: 1,
              nextReviewAt: new Date(now.getTime() + DAY),
            },
            update: {
              stage: 0,
              mastered: false,
              wrongCount: { increment: 1 },
              nextReviewAt: new Date(now.getTime() + DAY),
            },
          });
        }
      }

      // 错题当轮回插：第 3~5 题之后重现，同题一轮最多 1 次
      const nextQueue = queue.map((it, i) => (i === idx ? { ...it, answered: true } : it));
      let repeatAdded = false;
      let repeatTotal = session.repeatTotal;
      const alreadyRepeated = queue.some((it) => it.isRepeat && it.qid === q.id);
      if (!isCorrect && !item.isRepeat && !alreadyRepeated) {
        const offset = 3 + Math.floor(Math.random() * 3);
        let insertAt = idx + offset;
        if (nextQueue.length - 1 - idx < 3) insertAt = Math.max(idx + 1, nextQueue.length - 1);
        insertAt = Math.min(insertAt, nextQueue.length);
        nextQueue.splice(insertAt, 0, {
          qid: q.id,
          order: item.order,
          isRepeat: true,
          repeatOf: attempt.id,
          answered: false,
        });
        repeatAdded = true;
        repeatTotal += 1;
      }

      const answered = session.answered + (item.isRepeat ? 0 : 1);
      const correct = session.correct + (isCorrect && !item.isRepeat ? 1 : 0);
      const repeatFixed = session.repeatFixed + (isCorrect && item.isRepeat ? 1 : 0);
      const finished = idx + 1 >= nextQueue.length;

      await tx.studySession.update({
        where: { id: session.id },
        data: {
          queue: JSON.stringify(nextQueue),
          answered,
          correct,
          repeatTotal,
          repeatFixed,
          status: finished ? "finished" : "active",
          finishedAt: finished ? now : null,
        },
      });

      const result: GradeResult = {
        correct: isCorrect,
        answer,
        explain: q.explain,
        distractors: dists(q),
        context: q.context,
        images: imgs(q),
        source: q.source,
        book: q.book,
        chapter: q.chapter,
        section: q.section,
        knowledgePoints: kps(q),
        isRepeat: item.isRepeat,
        repeatAdded,
        finished,
        answered,
        plannedTotal: session.plannedTotal,
        repeatTotal,
      };
      return result;
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "CONFLICT") {
      const fresh = await prisma.studySession.findUnique({ where: { id: session.id } });
      const freshQueue = parseJSON<QueueItem[]>(fresh?.queue ?? "[]", []);
      const prev = await prisma.attempt.findFirst({
        where: { sessionId: session.id, questionId: item.qid, isRepeat: item.isRepeat },
        orderBy: { createdAt: "desc" },
      });
      return Response.json({
        correct: prev?.isCorrect ?? false,
        answer,
        explain: q.explain,
        distractors: dists(q),
        context: q.context,
        images: imgs(q),
        source: q.source,
        book: q.book,
        chapter: q.chapter,
        section: q.section,
        knowledgePoints: kps(q),
        isRepeat: item.isRepeat,
        repeatAdded: false,
        finished: fresh?.status === "finished",
        answered: fresh?.answered ?? session.answered,
        plannedTotal: session.plannedTotal,
        repeatTotal: fresh?.repeatTotal ?? session.repeatTotal,
        duplicate: true,
        _queueLength: freshQueue.length,
      });
    }
    throw e;
  }

  return Response.json(out);
}
