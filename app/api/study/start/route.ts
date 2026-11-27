import { NextRequest } from "next/server";
import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildLearnQueue, buildReviewQueue, findActiveSession, getSettings } from "@/lib/study";
import { buildOptionOrder } from "@/lib/questions";

/** 开新一轮：mode=learn | review */
export async function POST(req: NextRequest) {
  const { user, error } = await apiUser();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const settings = await getSettings(user!.id);
  const mode = body.mode === "review" ? "review" : body.mode === "wrong" ? "practice" : "learn";
  const force = !!body.force;

  if (mode === "practice") {
    await prisma.studySession.updateMany({
      where: { userId: user!.id, status: "active" },
      data: { status: "finished", finishedAt: new Date() },
    });
  } else if (!force) {
    const active = await findActiveSession(user!.id);
    if (active && active.bank === settings.bank && (active.mode === "learn") === (mode === "learn")) {
      return Response.json({ resumed: true, sessionId: active.id });
    }
  } else {
    await prisma.studySession.updateMany({
      where: { userId: user!.id, status: "active" },
      data: { status: "finished", finishedAt: new Date() },
    });
  }

  let items;
  let available = 0;
  if (mode === "review") {
    const r = await buildReviewQueue(user!.id, settings.bank, settings.count);
    items = r.items;
    available = r.available;
  } else if (mode === "practice") {
    const ids: string[] = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 100) : [];
    if (!ids.length) return Response.json({ error: "未指定题目" }, { status: 400 });
    const rows = await prisma.question.findMany({
      where: { id: { in: ids }, status: "published", deletedAt: null },
      select: { id: true, type: true, options: true },
    });
    const map = new Map(rows.map((r) => [r.id, r]));
    items = ids
      .map((id) => map.get(id))
      .filter((q): q is { id: string; type: string; options: string } => !!q)
      .map((q) => ({
        qid: q.id,
        order: buildOptionOrder(q),
        isRepeat: false,
        repeatOf: null,
        answered: false,
      }));
    available = items.length;
  } else {
    const r = await buildLearnQueue(user!.id, settings);
    items = r.items;
    available = r.remaining;
  }

  if (!items.length) {
    return Response.json(
      { error: mode === "review" ? "暂无到期的复习题" : "该题库已全部练完", empty: true },
      { status: 409 }
    );
  }

  const session = await prisma.studySession.create({
    data: {
      userId: user!.id,
      bank: settings.bank,
      mode,
      plannedTotal: items.length,
      queue: JSON.stringify(items),
      draft: "{}",
    },
  });

  return Response.json({ sessionId: session.id, resumed: false, plannedTotal: items.length, available });
}
