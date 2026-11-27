import { NextRequest } from "next/server";
import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Snapshot, grade, parseJSON } from "@/lib/questions";

const DAY = 86400000;

/** 错题本单题重做：不占题量、不计轮次、不写 Session，但写 Attempt 并参与错误计数 */
export async function POST(req: NextRequest) {
  const { user, error } = await apiUser();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const questionId = String(body.questionId || "");
  const selected: string[] = Array.isArray(body.selected) ? body.selected.map(String) : [];
  const guess = !!body.guess;

  const item = await prisma.mistakeItem.findUnique({
    where: { userId_questionId: { userId: user!.id, questionId } },
  });
  if (!item) return Response.json({ error: "错题不存在" }, { status: 404 });

  const snap = parseJSON<Snapshot>(item.snapshot, {} as Snapshot);
  const answer = snap.answer ?? [];
  const isCorrect = grade(selected, answer);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.attempt.create({
      data: {
        userId: user!.id,
        bank: item.bank,
        questionId,
        selected: JSON.stringify(selected),
        optionOrder: JSON.stringify(snap.optionOrder ?? []),
        isRepeat: true,
        repeatOf: null,
        isCorrect,
        guess,
        durationMs: 0,
        sessionId: null,
      },
    });

    if (isCorrect) {
      await tx.mistakeItem.update({ where: { id: item.id }, data: { status: "corrected" } });
    } else {
      await tx.mistakeItem.update({
        where: { id: item.id },
        data: {
          wrongCount: { increment: 1 },
          lastWrongAt: now,
          lastSelected: JSON.stringify(selected),
          status: "active",
        },
      });
      const exists = await tx.reviewItem.findUnique({
        where: { userId_questionId: { userId: user!.id, questionId } },
      });
      if (exists) {
        await tx.reviewItem.update({
          where: { id: exists.id },
          data: { stage: 0, mastered: false, nextReviewAt: new Date(now.getTime() + DAY) },
        });
      } else {
        await tx.reviewItem.create({
          data: {
            userId: user!.id,
            questionId,
            bank: item.bank,
            stage: 0,
            wrongCount: 1,
            nextReviewAt: new Date(now.getTime() + DAY),
          },
        });
      }
    }
  });

  return Response.json({
    correct: isCorrect,
    answer,
    explain: snap.explain,
    distractors: snap.distractors ?? {},
    context: snap.context ?? "",
    optionOrder: snap.optionOrder ?? [],
  });
}
