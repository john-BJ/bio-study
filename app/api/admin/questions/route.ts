import { NextRequest } from "next/server";
import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { validateQuestionInput } from "@/lib/admin";
import { nextQuestionId } from "@/lib/importer";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { user, error } = await apiUser(true);
  if (error) return error;
  const sp = req.nextUrl.searchParams;
  const singleId = sp.get("id");
  if (singleId) {
    const row = await prisma.question.findUnique({ where: { id: singleId } });
    if (!row) return Response.json({ error: "题目不存在" }, { status: 404 });
    return Response.json({ row });
  }
  const bank = sp.get("bank") || "";
  const status = sp.get("status") || "";
  const q = sp.get("q") || "";
  const page = Math.max(1, Number(sp.get("page") || 1));
  const size = 20;

  const where: Record<string, unknown> = { deletedAt: null };
  if (bank) where.bank = bank;
  if (status) where.status = status;
  if (q) where.OR = [{ id: { contains: q } }, { stem: { contains: q } }, { knowledgePoints: { contains: q } }];

  const [total, rows] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * size,
      take: size,
      select: {
        id: true,
        bank: true,
        book: true,
        chapter: true,
        section: true,
        type: true,
        stem: true,
        difficulty: true,
        status: true,
        updatedAt: true,
      },
    }),
  ]);

  return Response.json({ total, page, size, rows });
}

export async function POST(req: NextRequest) {
  const { user, error } = await apiUser(true);
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const v = validateQuestionInput(body);
  if (!v.ok) return Response.json({ error: "校验未通过", fields: v.errors }, { status: 400 });
  const d = v.data!;

  const last = await prisma.question.findFirst({ orderBy: { id: "desc" }, select: { id: true } });
  const id = nextQuestionId(last?.id ?? null);

  const row = await prisma.question.create({
    data: {
      id,
      bank: d.bank,
      book: d.book,
      chapter: d.chapter,
      section: d.section,
      knowledgePoints: JSON.stringify(d.knowledgePoints),
      type: d.type,
      stem: d.stem,
      question: d.question,
      options: JSON.stringify(d.options),
      answer: JSON.stringify(d.answer),
      explain: d.explain,
      distractors: JSON.stringify(d.distractors),
      context: d.context,
      images: JSON.stringify(d.images),
      difficulty: d.difficulty,
      source: d.source,
      status: d.status,
    },
  });

  await prisma.operationLog.create({
    data: { adminId: user!.id, action: "create_question", target: id, detail: d.stem.slice(0, 40) },
  });

  return Response.json({ ok: true, id: row.id });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await apiUser(true);
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  const action = String(body.action || "update");
  if (!id) return Response.json({ error: "缺少题目 id" }, { status: 400 });

  const exists = await prisma.question.findUnique({ where: { id } });
  if (!exists) return Response.json({ error: "题目不存在" }, { status: 404 });

  if (action === "toggle") {
    const status = exists.status === "published" ? "draft" : "published";
    await prisma.question.update({ where: { id }, data: { status } });
    await prisma.operationLog.create({
      data: { adminId: user!.id, action: "toggle_question", target: id, detail: status },
    });
    return Response.json({ ok: true, status });
  }

  if (action === "copy") {
    const last = await prisma.question.findFirst({ orderBy: { id: "desc" }, select: { id: true } });
    const newId = nextQuestionId(last?.id ?? null);
    const { id: _omit, createdAt, updatedAt, ...rest } = exists;
    await prisma.question.create({ data: { ...rest, id: newId, status: "draft" } });
    await prisma.operationLog.create({
      data: { adminId: user!.id, action: "copy_question", target: newId, detail: `来自 ${id}` },
    });
    return Response.json({ ok: true, id: newId });
  }

  if (action === "delete") {
    await prisma.question.update({ where: { id }, data: { deletedAt: new Date(), status: "draft" } });
    await prisma.operationLog.create({
      data: { adminId: user!.id, action: "delete_question", target: id, detail: "软删除" },
    });
    return Response.json({ ok: true });
  }

  const v = validateQuestionInput(body);
  if (!v.ok) return Response.json({ error: "校验未通过", fields: v.errors }, { status: 400 });
  const d = v.data!;
  await prisma.question.update({
    where: { id },
    data: {
      bank: d.bank,
      book: d.book,
      chapter: d.chapter,
      section: d.section,
      knowledgePoints: JSON.stringify(d.knowledgePoints),
      type: d.type,
      stem: d.stem,
      question: d.question,
      options: JSON.stringify(d.options),
      answer: JSON.stringify(d.answer),
      explain: d.explain,
      distractors: JSON.stringify(d.distractors),
      context: d.context,
      images: JSON.stringify(d.images),
      difficulty: d.difficulty,
      source: d.source,
      status: d.status,
    },
  });
  await prisma.operationLog.create({
    data: { adminId: user!.id, action: "update_question", target: id, detail: d.stem.slice(0, 40) },
  });
  return Response.json({ ok: true });
}
