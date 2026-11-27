import { NextRequest } from "next/server";
import { apiUser, hashPassword, validatePassword } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await apiUser(true);
  if (error) return error;
  const rows = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { username: "asc" }],
    select: {
      id: true,
      username: true,
      nickname: true,
      role: true,
      disabled: true,
      mustChangePassword: true,
      createdAt: true,
      lockedUntil: true,
    },
  });
  return Response.json({ rows, me: user!.id });
}

export async function POST(req: NextRequest) {
  const { user, error } = await apiUser(true);
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const username = String(body.username || "").trim();
  const nickname = String(body.nickname || "").trim();
  const password = String(body.password || "");

  if (!/^[a-zA-Z0-9_]{3,16}$/.test(username)) {
    return Response.json({ error: "用户名需为 3–16 位字母、数字或下划线" }, { status: 400 });
  }
  if (!nickname) return Response.json({ error: "请填写昵称" }, { status: 400 });
  const rule = validatePassword(password);
  if (rule) return Response.json({ error: rule }, { status: 400 });

  const dup = await prisma.user.findFirst({ where: { OR: [{ username }, { nickname }] } });
  if (dup) return Response.json({ error: dup.username === username ? "用户名已存在" : "昵称已被占用" }, { status: 409 });

  const created = await prisma.user.create({
    data: {
      username,
      nickname,
      passwordHash: await hashPassword(password),
      role: "student",
      mustChangePassword: true,
    },
  });
  await prisma.operationLog.create({
    data: { adminId: user!.id, action: "create_account", target: created.username, detail: nickname },
  });
  return Response.json({ ok: true, id: created.id });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await apiUser(true);
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "");
  const action = String(body.action || "");
  if (!id) return Response.json({ error: "缺少账号 id" }, { status: 400 });

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return Response.json({ error: "账号不存在" }, { status: 404 });

  if (action === "reset") {
    const password = String(body.password || "");
    const rule = validatePassword(password);
    if (rule) return Response.json({ error: rule }, { status: 400 });
    await prisma.user.update({
      where: { id },
      data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedAttempts: 0, lockedUntil: null },
    });
    await prisma.operationLog.create({
      data: { adminId: user!.id, action: "reset_password", target: target.username, detail: "" },
    });
    return Response.json({ ok: true });
  }

  if (action === "toggle") {
    if (target.id === user!.id) return Response.json({ error: "不能停用自己的账号" }, { status: 400 });
    if (target.role === "admin" && !target.disabled) {
      const admins = await prisma.user.count({ where: { role: "admin", disabled: false } });
      if (admins <= 1) return Response.json({ error: "不能停用最后一名管理员" }, { status: 400 });
    }
    const disabled = !target.disabled;
    await prisma.user.update({ where: { id }, data: { disabled } });
    await prisma.operationLog.create({
      data: { adminId: user!.id, action: disabled ? "disable_account" : "enable_account", target: target.username, detail: "" },
    });
    return Response.json({ ok: true, disabled });
  }

  if (action === "nickname") {
    const nickname = String(body.nickname || "").trim();
    if (!nickname) return Response.json({ error: "昵称不能为空" }, { status: 400 });
    const dup = await prisma.user.findFirst({ where: { nickname, NOT: { id } } });
    if (dup) return Response.json({ error: "昵称已被占用" }, { status: 409 });
    await prisma.user.update({ where: { id }, data: { nickname } });
    return Response.json({ ok: true });
  }

  return Response.json({ error: "未知操作" }, { status: 400 });
}
