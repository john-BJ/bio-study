import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { checkPassword, setSessionCookie } from "@/lib/auth";

const MAX_FAIL = 5;
const LOCK_MS = 10 * 60 * 1000;

export async function POST(req: NextRequest) {
  let body: { username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "请求格式错误" }, { status: 400 });
  }
  const username = (body.username || "").trim();
  const password = body.password || "";
  if (!username || !password) return Response.json({ error: "请输入用户名与密码" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { username } });
  const generic = { error: "账号或密码错误" };

  if (!user) return Response.json(generic, { status: 401 });
  if (user.disabled) return Response.json({ error: "该账号已停用，请联系管理员" }, { status: 403 });

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    const min = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    return Response.json({ error: `密码错误次数过多，请 ${min} 分钟后再试` }, { status: 423 });
  }

  const ok = await checkPassword(password, user.passwordHash);
  if (!ok) {
    const attempts = user.failedAttempts + 1;
    const lock = attempts >= MAX_FAIL;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedAttempts: lock ? 0 : attempts,
        lockedUntil: lock ? new Date(Date.now() + LOCK_MS) : null,
      },
    });
    return Response.json(
      { error: lock ? "密码错误次数过多，账号锁定 10 分钟" : generic.error },
      { status: lock ? 423 : 401 }
    );
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedAttempts: 0, lockedUntil: null },
  });
  setSessionCookie(user.id);

  return Response.json({
    role: user.role,
    mustChangePassword: user.mustChangePassword,
    redirect: user.mustChangePassword ? "/change-password" : user.role === "admin" ? "/admin" : "/",
  });
}
