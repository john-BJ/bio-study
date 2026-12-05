import { NextRequest } from "next/server";
import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings, saveSettings, UserSettings } from "@/lib/study";
import { BANKS, COUNT_MAX, COUNT_MIN, COUNT_STEP, GRADES } from "@/lib/banks";
import { chapterKeySet } from "@/lib/textbook";

export async function GET() {
  const { user, error } = await apiUser();
  if (error) return error;
  return Response.json(await getSettings(user!.id));
}

export async function PUT(req: NextRequest) {
  const { user, error } = await apiUser();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const patch: Partial<UserSettings> = {};

  if (typeof body.bank === "string") {
    const bank = BANKS.find((b) => b.key === body.bank);
    if (!bank) return Response.json({ error: "题库不存在" }, { status: 400 });
    patch.bank = bank.key;
    // 切换题库时按册自动预选年级
    patch.grade = bank.grade;
    // 册 / 章节都属于具体题库，换库时清空旧范围，避免选中别的册的章节
    if (!body.scope) patch.scope = { books: [], chapters: [], kps: [] };
  }
  if (typeof body.grade === "string") {
    if (!GRADES.includes(body.grade)) return Response.json({ error: "年级不合法" }, { status: 400 });
    patch.grade = body.grade;
  }
  if (body.count !== undefined) {
    const n = Number(body.count);
    if (!Number.isFinite(n) || n < COUNT_MIN || n > COUNT_MAX) {
      return Response.json({ error: `题量需在 ${COUNT_MIN}–${COUNT_MAX} 之间` }, { status: 400 });
    }
    patch.count = Math.round(n / COUNT_STEP) * COUNT_STEP;
  }
  if (typeof body.mode === "string") {
    if (!["sequence", "random", "topic"].includes(body.mode)) {
      return Response.json({ error: "学习模式不合法" }, { status: 400 });
    }
    patch.mode = body.mode;
  }
  if (typeof body.reviewScope === "boolean") {
    patch.reviewScope = body.reviewScope;
  }
  if (body.scope && typeof body.scope === "object") {
    const s = body.scope as { books?: unknown; chapters?: unknown; kps?: unknown };
    patch.scope = {
      books: Array.isArray(s.books) ? s.books.map(String).filter(Boolean) : [],
      // 章节统一归档成「教材｜章」标准键，兼容旧数据里的原始章名
      chapters: Array.from(chapterKeySet(Array.isArray(s.chapters) ? s.chapters.map(String) : [])),
      kps: Array.isArray(s.kps) ? s.kps.map(String).filter(Boolean) : [],
    };
  }

  const next = await saveSettings(user!.id, patch);

  // 专项学：至少选择 1 项，否则回退为随机
  if (next.mode === "topic" && !next.scope.books.length && !next.scope.chapters.length && !next.scope.kps.length) {
    return Response.json({ ...next, warning: "专项学需至少选择 1 个范围，已暂存设置" });
  }
  return Response.json(next);
}

export async function POST(req: NextRequest) {
  // 恢复默认
  const { user, error } = await apiUser();
  if (error) return error;
  await prisma.settings.updateMany({
    where: { userId: user!.id },
    data: {
      bank: "req_theory",
      grade: "高一",
      count: 15,
      mode: "random",
      scope: '{"books":[],"chapters":[],"kps":[]}',
      reviewScope: false,
    },
  });
  return Response.json(await getSettings(user!.id));
}
