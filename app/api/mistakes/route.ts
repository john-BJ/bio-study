import { NextRequest } from "next/server";
import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Snapshot, parseJSON } from "@/lib/questions";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { user, error } = await apiUser();
  if (error) return error;

  const sp = req.nextUrl.searchParams;
  const bank = sp.get("bank") || "";
  const status = sp.get("status") || "default";
  const time = Number(sp.get("time") || 0);
  const sort = sp.get("sort") || "recent";
  const kp = sp.get("kp") || "";

  const where: Record<string, unknown> = { userId: user!.id };
  if (bank) where.bank = bank;
  if (status === "default") where.status = { in: ["active", "corrected"] };
  else if (status !== "all") where.status = status;
  else where.status = { not: "removed" };
  if (time > 0) where.lastWrongAt = { gte: new Date(Date.now() - time * 86400000) };

  const rows = await prisma.mistakeItem.findMany({
    where,
    orderBy: sort === "count" ? { wrongCount: "desc" } : { lastWrongAt: "desc" },
    take: 200,
  });

  const items = rows
    .map((r) => {
      const snap = parseJSON<Snapshot>(r.snapshot, {} as Snapshot);
      if (kp && !(snap.knowledgePoints ?? []).includes(kp)) return null;
      return {
        id: r.id,
        questionId: r.questionId,
        bank: r.bank,
        status: r.status,
        wrongCount: r.wrongCount,
        lastWrongAt: r.lastWrongAt,
        firstWrongAt: r.firstWrongAt,
        knowledgePoints: snap.knowledgePoints ?? [],
        book: snap.book ?? "",
        chapter: snap.chapter ?? "",
        type: snap.type ?? "single",
        stem: snap.stem ?? "",
        question: snap.question ?? "",
        images: snap.images ?? [],
        options: snap.options ?? [],
        answer: snap.answer ?? [],
        explain: snap.explain ?? "",
        distractors: snap.distractors ?? {},
        context: snap.context ?? "",
        source: snap.source ?? "",
        section: snap.section ?? "",
        optionOrder: snap.optionOrder ?? [],
      };
    })
    .filter(Boolean);

  const counts = await prisma.mistakeItem.groupBy({
    by: ["status"],
    where: { userId: user!.id },
    _count: { status: true },
  });
  const countMap = Object.fromEntries(counts.map((c) => [c.status, c._count.status]));

  return Response.json({ items, counts: countMap });
}

export async function POST(req: NextRequest) {
  const { user, error } = await apiUser();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const questionId = String(body.questionId || "");
  const action = String(body.action || "");
  if (!questionId) return Response.json({ error: "缺少题目" }, { status: 400 });

  const item = await prisma.mistakeItem.findUnique({
    where: { userId_questionId: { userId: user!.id, questionId } },
  });
  if (!item) return Response.json({ error: "错题不存在" }, { status: 404 });

  if (action === "remove") {
    await prisma.$transaction([
      prisma.mistakeItem.update({ where: { id: item.id }, data: { status: "removed" } }),
      // 移出错题本必须同时退出复习队列
      prisma.reviewItem.deleteMany({ where: { userId: user!.id, questionId } }),
    ]);
    return Response.json({ ok: true });
  }
  if (action === "restore") {
    await prisma.mistakeItem.update({ where: { id: item.id }, data: { status: "active" } });
    return Response.json({ ok: true });
  }
  return Response.json({ error: "未知操作" }, { status: 400 });
}
