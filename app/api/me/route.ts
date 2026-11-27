import { NextRequest } from "next/server";
import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function PUT(req: NextRequest) {
  const { user, error } = await apiUser();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const nickname = String(body.nickname || "").trim();
  if (nickname.length < 1 || nickname.length > 12) {
    return Response.json({ error: "昵称需为 1–12 个字符" }, { status: 400 });
  }
  const dup = await prisma.user.findFirst({ where: { nickname, NOT: { id: user!.id } } });
  if (dup) return Response.json({ error: "该昵称已被占用" }, { status: 409 });
  await prisma.user.update({ where: { id: user!.id }, data: { nickname } });
  return Response.json({ ok: true, nickname });
}
