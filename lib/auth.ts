import { cookies } from "next/headers";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./db";

const COOKIE = "bio_session";
const MAX_AGE = 60 * 60 * 24 * 7;

function secret() {
  return process.env.SESSION_SECRET || "bio-study-dev-secret-change-me-in-production-2026";
}

function sign(payload: string) {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createToken(userId: string) {
  const exp = Date.now() + MAX_AGE * 1000;
  const payload = `${userId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function readToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, exp, sig] = parts;
  if (sign(`${userId}.${exp}`) !== sig) return null;
  if (Number(exp) < Date.now()) return null;
  return userId;
}

export function setSessionCookie(userId: string) {
  cookies().set(COOKIE, createToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearSessionCookie() {
  cookies().set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export interface CurrentUser {
  id: string;
  username: string;
  nickname: string;
  role: string;
  mustChangePassword: boolean;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const uid = readToken(cookies().get(COOKIE)?.value);
  if (!uid) return null;
  const user = await prisma.user.findUnique({ where: { id: uid } });
  if (!user || user.disabled) return null;
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}

/** 接口用：返回 401/403 响应或用户 */
export async function apiUser(adminOnly = false) {
  const user = await getCurrentUser();
  if (!user) return { error: Response.json({ error: "未登录" }, { status: 401 }) };
  if (adminOnly && user.role !== "admin") return { error: Response.json({ error: "无权访问" }, { status: 403 }) };
  if (user.mustChangePassword) return { error: Response.json({ error: "请先修改初始密码" }, { status: 403 }) };
  return { user };
}

export async function hashPassword(pwd: string) {
  return bcrypt.hash(pwd, 10);
}

export function checkPassword(pwd: string, hash: string) {
  return bcrypt.compare(pwd, hash);
}

/** 密码规则：≥8 位，且同时含字母与数字 */
export function validatePassword(pwd: string) {
  if (pwd.length < 8) return "密码至少 8 位";
  if (!/[a-zA-Z]/.test(pwd)) return "密码需包含字母";
  if (!/\d/.test(pwd)) return "密码需包含数字";
  return null;
}
