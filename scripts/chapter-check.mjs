/**
 * V2 章节筛选验收脚本
 * 用法：BASE_URL=http://localhost:3000 node scripts/chapter-check.mjs
 * 覆盖：章节归类 → 范围保存 → 按范围出题 → 空范围提示 → 换库清空范围
 * 注意：会修改 stu05 的学习设置与作答记录（该账号用于验收）。
 */
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const prisma = new PrismaClient();
const USER = "stu05";
const PASS = "Bio@Stu2026";

let pass = 0;
const failures = [];

function ok(name, cond, extra = "") {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    failures.push(`${name} ${extra}`);
    console.log(`  ✗ ${name} ${extra}`);
  }
}

function jar() {
  return { cookie: "" };
}

async function req(j, path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (j.cookie) headers.cookie = j.cookie;
  if (opts.body && typeof opts.body === "object") {
    headers["content-type"] = "application/json";
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(BASE + path, { ...opts, headers, redirect: "manual" });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const kv = c.split(";")[0];
    if (kv.startsWith("bio_session=")) j.cookie = kv;
  }
  const ct = res.headers.get("content-type") || "";
  const data = ct.includes("application/json") ? await res.json() : await res.text();
  return { status: res.status, data };
}

async function sessionQuestions(sessionId) {
  const s = await prisma.studySession.findUnique({ where: { id: sessionId } });
  const queue = JSON.parse(s.queue);
  const qs = await prisma.question.findMany({
    where: { id: { in: queue.map((i) => i.qid) } },
    select: { id: true, book: true, chapter: true },
  });
  return qs;
}

async function main() {
  console.log("V2 章节归类与范围筛选验收");
  const j = jar();
  const login = await req(j, "/api/auth/login", { method: "POST", body: { username: USER, password: PASS } });
  ok("学生登录", login.status === 200, `status=${login.status}`);
  if (login.status !== 200) throw new Error("登录失败，先执行 npm run setup");

  // 0. 数据侧：每道题都能归到教材目录
  const all = await prisma.question.findMany({
    where: { deletedAt: null },
    select: { id: true, bank: true, book: true, chapter: true },
  });
  const books = new Set(all.map((q) => q.book));
  ok("题目均有教材与章节字段", all.every((q) => !!q.book && !!q.chapter));
  ok("教材取值在人教版 5 册目录内", all.every((q) => /^(必修[12]|选必[1-3]) /.test(q.book)), [...books].join(","));
  ok("章节均以「第N章」开头", all.every((q) => /^第\d+章 /.test(q.chapter)));

  // 1. 保存章节范围（模拟前端选择：必修1 第4章）
  const TARGET = "必修1 分子与细胞｜第4章 细胞的物质输入和输出";
  const saved = await req(j, "/api/settings", {
    method: "PUT",
    body: { bank: "req_theory", mode: "random", count: 15, scope: { books: [], chapters: [TARGET], kps: [] } },
  });
  ok("章节范围保存成功", saved.status === 200 && saved.data.scope.chapters.includes(TARGET), JSON.stringify(saved.data?.scope));

  // 2. 按范围开一轮，只出该章的题
  const start = await req(j, "/api/study/start", { method: "POST", body: { mode: "learn", force: true } });
  ok("按范围开轮成功", start.status === 200 && !!start.data.sessionId, JSON.stringify(start.data));
  if (start.data?.sessionId) {
    const qs = await sessionQuestions(start.data.sessionId);
    ok("本轮题目全部落在所选章节", qs.every((q) => `${q.book}｜${q.chapter}` === TARGET), qs.map((q) => q.chapter).join(" / "));
    const expected = await prisma.question.count({ where: { bank: "req_theory", chapter: "第4章 细胞的物质输入和输出", deletedAt: null, status: "published" } });
    ok("本轮题量等于该章题量", qs.length === expected, `${qs.length}/${expected}`);
  }

  // 3. 范围随开轮接口直接生效（前端「按此范围开始」）
  const OTHER = "必修1 分子与细胞｜第1章 走近细胞";
  const start2 = await req(j, "/api/study/start", {
    method: "POST",
    body: { mode: "learn", scope: { books: [], chapters: [OTHER], kps: [] } },
  });
  ok("开轮接口可直接带范围", start2.status === 200 && !!start2.data.sessionId, JSON.stringify(start2.data));
  if (start2.data?.sessionId) {
    const qs = await sessionQuestions(start2.data.sessionId);
    ok("带范围开轮后题目只来自该章", qs.every((q) => `${q.book}｜${q.chapter}` === OTHER), qs.map((q) => q.chapter).join(" / "));
  }
  const afterScope = await req(j, "/api/settings");
  ok("范围已持久化为设置", afterScope.data.scope.chapters.includes(OTHER));

  // 4. 空章节范围给出明确提示
  const EMPTY = "必修1 分子与细胞｜第2章 组成细胞的分子";
  const empty = await req(j, "/api/study/start", {
    method: "POST",
    body: { mode: "learn", scope: { books: [], chapters: [EMPTY], kps: [] } },
  });
  ok("空章节范围返回 409 与提示", empty.status === 409 && /章节范围/.test(empty.data?.error ?? ""), `${empty.status} ${empty.data?.error ?? ""}`);

  // 5. 顺序学同样受范围限制
  await req(j, "/api/settings", { method: "PUT", body: { mode: "sequence", scope: { books: [], chapters: [TARGET], kps: [] } } });
  const seq = await req(j, "/api/study/start", { method: "POST", body: { mode: "learn", force: true } });
  ok("顺序学按范围出题", seq.status === 200, JSON.stringify(seq.data));
  if (seq.data?.sessionId) {
    const qs = await sessionQuestions(seq.data.sessionId);
    ok("顺序学题目同样限定在该章", qs.every((q) => `${q.book}｜${q.chapter}` === TARGET));
  }

  // 6. 切换题库后旧章节范围应被清空
  const sw = await req(j, "/api/settings", { method: "PUT", body: { bank: "ele_theory" } });
  ok("切换题库清空章节范围", sw.status === 200 && sw.data.scope.chapters.length === 0, JSON.stringify(sw.data?.scope));

  // 7. 清空范围后回到全库出题
  const reset = await req(j, "/api/settings", {
    method: "PUT",
    body: { bank: "req_theory", mode: "random", scope: { books: [], chapters: [], kps: [] } },
  });
  ok("清空范围即全库", reset.status === 200 && reset.data.scope.chapters.length === 0);

  // 8. 复习开关：默认关闭 = 全库到期题
  const dbUser = await prisma.user.findUnique({ where: { username: USER } });
  const inRange = await prisma.question.findFirst({
    where: { bank: "req_theory", chapter: "第4章 细胞的物质输入和输出", status: "published", deletedAt: null },
  });
  const outRange = await prisma.question.findFirst({
    where: { bank: "req_theory", chapter: "第1章 走近细胞", status: "published", deletedAt: null },
  });
  const past = new Date(Date.now() - 86400000);
  const created = [];
  for (const q of [inRange, outRange]) {
    if (!q) continue;
    const existed = await prisma.reviewItem.findUnique({
      where: { userId_questionId: { userId: dbUser.id, questionId: q.id } },
    });
    if (!existed) created.push(q.id);
    await prisma.reviewItem.upsert({
      where: { userId_questionId: { userId: dbUser.id, questionId: q.id } },
      create: { userId: dbUser.id, questionId: q.id, bank: q.bank, nextReviewAt: past, stage: 0, mastered: false },
      update: { nextReviewAt: past, stage: 0, mastered: false },
    });
  }
  ok("已构造范围内外各 1 道到期复习题", !!inRange && !!outRange);

  const def = await req(j, "/api/settings");
  ok("复习范围开关默认关闭", def.data.reviewScope === false);

  const rvDefault = await req(j, "/api/study/start", { method: "POST", body: { mode: "review", force: true } });
  const rvDefaultQs = rvDefault.data?.sessionId ? await sessionQuestions(rvDefault.data.sessionId) : [];
  ok(
    "关闭时复习抽取全库到期题",
    rvDefault.status === 200 && rvDefaultQs.some((q) => q.id === outRange.id),
    JSON.stringify(rvDefaultQs.map((q) => q.chapter))
  );

  // 9. 打开开关后，复习只抽所选章节
  const on = await req(j, "/api/settings", {
    method: "PUT",
    body: { reviewScope: true, scope: { books: [], chapters: [TARGET], kps: [] } },
  });
  ok("复习范围开关可保存为开启", on.status === 200 && on.data.reviewScope === true);

  const rvScoped = await req(j, "/api/study/start", { method: "POST", body: { mode: "review", force: true } });
  const rvScopedQs = rvScoped.data?.sessionId ? await sessionQuestions(rvScoped.data.sessionId) : [];
  ok("开启后复习可开轮", rvScoped.status === 200 && rvScopedQs.length > 0, JSON.stringify(rvScoped.data));
  ok(
    "开启后复习题目全部落在所选章节",
    rvScopedQs.every((q) => `${q.book}｜${q.chapter}` === TARGET),
    JSON.stringify(rvScopedQs.map((q) => q.chapter))
  );
  ok("范围外的到期题不会被抽到", !rvScopedQs.some((q) => q.id === outRange.id));

  // 10. 关闭开关后回到全库复习，并清理测试数据
  const off = await req(j, "/api/settings", { method: "PUT", body: { reviewScope: false } });
  ok("复习范围开关可关闭", off.status === 200 && off.data.reviewScope === false);

  const rvBack = await req(j, "/api/study/start", { method: "POST", body: { mode: "review", force: true } });
  const rvBackQs = rvBack.data?.sessionId ? await sessionQuestions(rvBack.data.sessionId) : [];
  ok(
    "关闭后复习恢复全库抽取",
    rvBack.status === 200 && rvBackQs.some((q) => q.id === outRange.id),
    JSON.stringify(rvBackQs.map((q) => q.chapter))
  );

  if (created.length) {
    await prisma.reviewItem.deleteMany({ where: { userId: dbUser.id, questionId: { in: created } } });
  }
  await prisma.settings.update({ where: { userId: dbUser.id }, data: { reviewScope: false } });

  console.log("\n————————————");
  console.log(`通过 ${pass} 项，失败 ${failures.length} 项`);
  if (failures.length) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
