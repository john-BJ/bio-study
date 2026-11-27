import { NextRequest } from "next/server";
import { apiUser, clearSessionCookie, hashPassword, validatePassword, checkPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";

/** 会话改密：校验旧密码，成功后强制重新登录 */
export async function POST(req: NextRequest) {
  const { user, error } = await apiUser();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const oldPassword = String(body.oldPassword || "");
  const newPassword = String(body.newPassword || "");

  const dbUser = await prisma.user.findUnique({ where: { id: user!.id } });
  if (!dbUser) return Response.json({ error: "账号不存在" }, { status: 404 });
  if (!(await checkPassword(oldPassword, dbUser.passwordHash))) {
    return Response.json({ error: "原密码不正确" }, { status: 400 });
  }
  const rule = validatePassword(newPassword);
  if (rule) return Response.json({ error: rule }, { status: 400 });
  if (oldPassword === newPassword) return Response.json({ error: "新密码不能与原密码相同" }, { status: 400 });

  await prisma.user.update({
    where: { id: dbUser.id },
    data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
  });
  clearSessionCookie();
  return Response.json({ ok: true, redirect: "/login" });
}
