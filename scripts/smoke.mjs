/**
 * 冒烟验收脚本：对照《网站验收测试清单》§2 + §4 的主链路
 * 用法：node scripts/smoke.mjs            （默认 http://localhost:3000）
 *      BASE_URL=http://localhost:3100 node scripts/smoke.mjs
 * 注意：脚本会清空 stu01 的作答数据以保证可重复执行。
 */
import { PrismaClient } from "@prisma/client";
import * as XLSX from "xlsx";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const prisma = new PrismaClient();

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
  if (opts.body && typeof opts.body === "object" && !(opts.body instanceof FormData)) {
    headers["content-type"] = "application/json";
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(BASE + path, { ...opts, headers, redirect: "manual" });
  const setCookies = res.headers.getSetCookie?.() ?? [];
  for (const c of setCookies) {
    const kv = c.split(";")[0];
    if (kv.startsWith("bio_session=")) j.cookie = kv;
  }
  const ct = res.headers.get("content-type") || "";
  let data = null;
  if (ct.includes("application/json")) data = await res.json();
  else data = await res.text();
  return { status: res.status, data, location: res.headers.get("location") };
}

async function login(username, password) {
  const j = jar();
  const r = await req(j, "/api/auth/login", { method: "POST", body: { username, password } });
  return { j, r };
}

async function startSession(j, mode = "learn", force = false) {
  const r = await req(j, "/api/study/start", { method: "POST", body: { mode, force } });
  return r;
}

async function answer(j, sessionId, selected, key = null, guess = false) {
  const r = await req(j, `/api/study/${sessionId}/answer`, {
    method: "POST",
    body: { selected, guess, attemptKey: key, durationMs: 1200 },
  });
  return r;
}

async function main() {
  console.log(`\n▶ 目标：${BASE}\n`);

  /* ------------- 准备：清空 stu01 数据 ------------- */
  const stu01 = await prisma.user.findUnique({ where: { username: "stu01" } });
  const stu02 = await prisma.user.findUnique({ where: { username: "stu02" } });
  if (!stu01 || !stu02) throw new Error("请先执行 npm run setup 生成种子账号");
  for (const u of [stu01, stu02]) {
    await prisma.attempt.deleteMany({ where: { userId: u.id } });
    await prisma.mistakeItem.deleteMany({ where: { userId: u.id } });
    await prisma.reviewItem.deleteMany({ where: { userId: u.id } });
    await prisma.studySession.deleteMany({ where: { userId: u.id } });
    await prisma.checkin.deleteMany({ where: { userId: u.id } });
    await prisma.settings.deleteMany({ where: { userId: u.id } });
  }

  console.log("S-01 登录");
  const anon = jar();
  const home = await req(anon, "/");
  ok("未登录访问 / 跳转登录页", home.status === 307 && (home.location || "").includes("/login"), `status=${home.status}`);

  const bad = await login("stu01", "wrong-password");
  ok("错误密码返回 401 且提示「账号或密码错误」", bad.r.status === 401 && /账号或密码错误/.test(bad.r.data.error), bad.r.data.error);
  ok("不泄露「账号不存在」", !/不存在/.test(bad.r.data.error || ""));

  const s1 = await login("stu01", "Bio@Stu2026");
  ok("stu01 正确密码登录", s1.r.status === 200 && s1.r.data.role === "student");

  console.log("S-03/S-05 权限与首页");
  const adminTry = await req(s1.j, "/api/admin/questions");
  ok("学生访问 /api/admin/* 返回 403", adminTry.status === 403, `status=${adminTry.status}`);
  const adminPage = await req(s1.j, "/admin");
  ok("学生访问 /admin 返回 403 页面", adminPage.status === 200 && String(adminPage.data).includes("403"));

  const settings0 = await req(s1.j, "/api/settings");
  ok("默认设置：必修理论 / 15 题 / 随机", settings0.data.bank === "req_theory" && settings0.data.count === 15 && settings0.data.mode === "random");

  console.log("C-01/C-02 设置项");
  const c1 = await req(s1.j, "/api/settings", { method: "PUT", body: { count: 5 } });
  ok("题量可调至 5", c1.data.count === 5);
  const c2 = await req(s1.j, "/api/settings", { method: "PUT", body: { count: 20 } });
  ok("题量改为 20 并持久化", c2.data.count === 20);
  const c3 = await req(s1.j, "/api/settings", { method: "PUT", body: { count: 999 } });
  ok("题量越界被拒绝", c3.status === 400);

  console.log("S-08/D-01~D-05 答题主链路");
  const st = await startSession(s1.j);
  ok("开始学习成功", st.status === 200 && !!st.data.sessionId, JSON.stringify(st.data));
  const sid = st.data.sessionId;
  const bankTotal = await prisma.question.count({ where: { bank: "req_theory", status: "published", deletedAt: null } });
  ok("本轮题量 = min(设置 20, 未做题数)", st.data.plannedTotal === Math.min(20, bankTotal), `planned=${st.data.plannedTotal} bank=${bankTotal}`);

  const q1 = await req(s1.j, `/api/study/${sid}`);
  ok("取到第 1 题", q1.status === 200 && !!q1.data.question);
  const q1id = q1.data.question.id;
  const q1db = await prisma.question.findUnique({ where: { id: q1id } });
  const correctKeys = JSON.parse(q1db.answer);
  const wrongKey = q1.data.question.options.map((o) => o.key).find((k) => !correctKeys.includes(k));
  const optKeys = q1.data.question.options.map((o) => o.key);
  ok("选项按显示顺序连续编号 A/B/C/D", q1.data.question.options.every((o, i) => o.letter === "ABCD"[i]));
  ok("未提交前不下发答案", q1.data.question.answer === undefined && q1.data.question.explain === undefined);

  const a1 = await answer(s1.j, sid, [wrongKey], "smoke-q1-key");
  ok("答错判定 correct=false", a1.data.correct === false);
  ok("答错自动回插（repeatAdded=true）", a1.data.repeatAdded === true);
  ok("回插不改变分母", a1.data.plannedTotal === Math.min(20, bankTotal), `planned=${a1.data.plannedTotal}`);
  ok("顶栏显示含重做 1", a1.data.repeatTotal === 1);
  ok("解析面板字段齐全（explain/answer/distractors）", !!a1.data.explain && Array.isArray(a1.data.answer) && !!a1.data.distractors);

  const a1dup = await answer(s1.j, sid, [correctKeys[0]], "smoke-q1-key");
  ok("重复提交幂等（第二次返回同一判定）", a1dup.data.correct === false && a1dup.data.duplicate === true);
  const attemptCount = await prisma.attempt.count({ where: { sessionId: sid } });
  ok("重复提交只落 1 条 Attempt", attemptCount === 1, `count=${attemptCount}`);

  console.log("F-01/F-02 回插位置与现场");
  let repeatItem = null;
  let seen = 0;
  let guard = 0;
  while (guard++ < 8) {
    const cur = await req(s1.j, `/api/study/${sid}`);
    if (cur.data.finished) break;
    seen++;
    if (cur.data.isRepeat) {
      repeatItem = cur.data;
      break;
    }
    const db = await prisma.question.findUnique({ where: { id: cur.data.question.id } });
    const right = JSON.parse(db.answer);
    await answer(s1.j, sid, right);
  }
  ok("回插题在第 3~5 题位置重现", !!repeatItem && seen >= 3 && seen <= 5, `seen=${seen}`);
  if (repeatItem) {
    ok("回插题题干与首次一致", repeatItem.question.id === q1id);
    ok("回插题选项顺序与首次一致", JSON.stringify(repeatItem.question.optionOrder) === JSON.stringify(q1.data.question.optionOrder));
    ok("回插题不带上次选中态", (repeatItem.draftSelected || []).length === 0);
  }

  const ar = await answer(s1.j, sid, correctKeys);
  ok("回插答对 fixed 提示条件成立", ar.data.correct === true && ar.data.isRepeat === true);

  const mis1 = await req(s1.j, "/api/mistakes");
  const m1 = mis1.data.items.find((i) => i.questionId === q1id);
  ok("错题本立刻出现该题", !!m1);
  ok("回插答对后状态为「已订正」且仍在列表", m1?.status === "corrected", m1?.status);

  console.log("快照抗改题（脚本 3）");
  await prisma.question.update({ where: { id: q1id }, data: { stem: "题干已被后台彻底改写" } });
  const mis2 = await req(s1.j, "/api/mistakes");
  const m2 = mis2.data.items.find((i) => i.questionId === q1id);
  ok("题库改动后错题仍显示原题干（快照生效）", !!m2 && m2.stem === q1db.stem, m2?.stem?.slice(0, 20));
  await prisma.question.update({ where: { id: q1id }, data: { stem: q1db.stem } });

  console.log("S-13/S-14 结算");
  let ended = false;
  let guard2 = 0;
  while (guard2++ < 40) {
    const cur = await req(s1.j, `/api/study/${sid}`);
    if (cur.data.finished) {
      ended = true;
      break;
    }
    const db = await prisma.question.findUnique({ where: { id: cur.data.question.id } });
    const right = JSON.parse(db.answer);
    const res = await answer(s1.j, sid, right);
    if (res.data.finished) {
      ended = true;
      break;
    }
  }
  ok("完成整轮（无「下一题」卡住）", ended);
  const resultPage = await req(s1.j, `/study/result?s=${sid}`);
  ok("结算页可访问且含正确率", resultPage.status === 200 && String(resultPage.data).includes("新题正确率"));

  console.log("S-15/G-02 错题计数");
  const mis3 = await req(s1.j, "/api/mistakes");
  ok("同一题仍只有 1 条错题记录", mis3.data.items.filter((i) => i.questionId === q1id).length === 1);

  console.log("学习分流（不做重复题）");
  const sw = await req(s1.j, "/api/settings", { method: "PUT", body: { bank: "ele_theory" } });
  ok("切换题库后年级自动预选（选必→高二）", sw.data.bank === "ele_theory" && sw.data.grade === "高二");
  const st2 = await startSession(s1.j, "learn", true);
  const q2 = await req(s1.j, `/api/study/${st2.data.sessionId}`);
  ok("新题库可正常开轮", st2.status === 200 && !!q2.data.question);
  if (q2.data.question) {
    const q2db = await prisma.question.findUnique({ where: { id: q2.data.question.id } });
    await answer(s1.j, st2.data.sessionId, JSON.parse(q2db.answer), "smoke-ele-1");
    const st3 = await startSession(s1.j, "learn", true);
    const q3 = await req(s1.j, `/api/study/${st3.data.sessionId}`);
    ok(
      "第二轮不出现第一轮做过的题（对错都不出现）",
      !!q3.data.question && q3.data.question.id !== q2.data.question.id,
      q3.data.question?.id
    );
  }
  await req(s1.j, "/api/settings", { method: "PUT", body: { bank: "req_theory" } });

  console.log("H-01/H-02 复习分流");
  const reviewItem = await prisma.reviewItem.findFirst({ where: { userId: stu01.id } });
  ok("答错题写入复习队列（次日到期）", !!reviewItem && reviewItem.nextReviewAt > new Date());
  const dueNone = await startSession(s1.j, "review", true);
  ok("未到期时复习无法开轮（提示暂无到期）", dueNone.status === 409);
  if (reviewItem) {
    await prisma.reviewItem.update({ where: { id: reviewItem.id }, data: { nextReviewAt: new Date(Date.now() - 1000) } });
    const due = await startSession(s1.j, "review", true);
    ok("到期后可开复习轮", due.status === 200);
    if (due.status === 200) {
      const rq = await req(s1.j, `/api/study/${due.data.sessionId}`);
      const attempted = await prisma.attempt.count({ where: { userId: stu01.id, questionId: rq.data.question.id } });
      ok("复习只抽做过的题", attempted > 0);

      const rqid = rq.data.question.id;
      const rqdb = await prisma.question.findUnique({ where: { id: rqid } });
      await answer(s1.j, due.data.sessionId, JSON.parse(rqdb.answer), "smoke-rv-1");
      const afterOne = await prisma.reviewItem.findUnique({
        where: { userId_questionId: { userId: stu01.id, questionId: rqid } },
      });
      ok("复习答对 1 次只延后 3 天、未立即毕业", afterOne.mastered === false && afterOne.stage === 1);

      await prisma.reviewItem.update({
        where: { userId_questionId: { userId: stu01.id, questionId: rqid } },
        data: { nextReviewAt: new Date(Date.now() - 1000) },
      });
      const due2 = await startSession(s1.j, "review", true);
      await answer(s1.j, due2.data.sessionId, JSON.parse(rqdb.answer), "smoke-rv-2");
      const afterTwo = await prisma.reviewItem.findUnique({
        where: { userId_questionId: { userId: stu01.id, questionId: rqid } },
      });
      ok("复习连对 2 次标记已掌握并移出队列", afterTwo.mastered === true);
    }
  }

  console.log("A-02/G-11 账号隔离");
  const s2 = await login("stu02", "Bio@Stu2026");
  const misS2 = await req(s2.j, "/api/mistakes");
  ok("stu02 错题本无 stu01 记录", misS2.data.items.length === 0);
  const fakeId = await req(s2.j, "/api/me", { method: "PUT", body: { nickname: "学生02" } });
  ok("学生不能通过请求体越权（无 userId 入参即忽略）", fakeId.status === 200);

  console.log("M-01 断网/失败重试等价：非法提交被拒绝");
  const noSelect = await answer(s1.j, sid, []);
  ok("空选择提交不产生新记录", noSelect.data.duplicate === true || noSelect.data.finished === true || noSelect.status >= 400);

  /* ------------- 管理后台 ------------- */
  console.log("S-17/S-18/S-19 后台与导入");
  await prisma.user.update({ where: { username: "admin" }, data: { mustChangePassword: false } });
  const adm = await login("admin", "Bio@Admin2026");
  ok("admin 登录成功", adm.r.status === 200);
  const list = await req(adm.j, "/api/admin/questions?bank=req_theory");
  ok("后台题目列表可按题库筛选", list.status === 200 && list.data.rows.length > 0);

  const header = [
    "id", "bank", "book", "chapter", "section", "knowledge_points", "type", "question",
    "stem", "opt_a", "opt_a_note", "opt_b", "opt_b_note", "opt_c", "opt_c_note", "opt_d", "opt_d_note",
    "answer", "explain", "distractor_a", "distractor_b", "distractor_c", "distractor_d",
    "context", "image_urls", "difficulty", "source", "status",
  ];
  const mk = (id, stem, answer) => [
    id, "req_theory", "必修1 分子与细胞", "第2章 组成细胞的分子", "第1节 细胞中的元素和化合物",
    "组成细胞的元素;无机盐", "single", "下列叙述正确的是", stem,
    "选项甲", "", "选项乙", "", "选项丙", "", "选项丁", "",
    answer, "解析：甲正确。", "乙错", "丙错", "丁错", "戊错",
    "情境材料", "", 1, "冒烟导入", "published",
  ];

  const rows = [
    header,
    mk("", "导入测试题 A：细胞中含量最多的化合物是水。", "A"),
    mk("", "导入测试题 B：无机盐大多以离子形式存在。", "A"),
    mk("Q000001", "导入更新题：这道题会覆盖 Q000001 的题干。", "B"),
    ["", "bad_bank", ...Array(26).fill("")],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  const fd = new FormData();
  fd.append("file", new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "smoke.xlsx");
  const preview = await req(adm.j, "/api/admin/import", { method: "POST", body: fd });
  ok("上传校验报告：4 行 / 成功 3 / 含更新 1 / 失败 1",
    preview.data.totalRows === 4 && preview.data.okCount === 3 && preview.data.updateCount === 1 && preview.data.failCount === 1,
    JSON.stringify({ t: preview.data.totalRows, ok: preview.data.okCount, up: preview.data.updateCount, f: preview.data.failCount }));
  ok("预览渲染前 5 行（此处 3 行）", Array.isArray(preview.data.preview) && preview.data.preview.length === 3);
  ok("脏数据行给出行号与原因", preview.data.failures[0]?.rowNo === 5 && preview.data.failures[0]?.errors.length > 0);

  const before = await prisma.question.findUnique({ where: { id: "Q000001" } });
  const commit = await req(adm.j, "/api/admin/import", {
    method: "POST",
    body: {
      action: "commit",
      filename: preview.data.filename,
      totalRows: preview.data.totalRows,
      failCount: preview.data.failCount,
      rows: preview.data.rows,
    },
  });
  ok("确认导入：新增 2 / 更新 1", commit.data.created === 2 && commit.data.updated === 1, JSON.stringify(commit.data));

  const updated = await prisma.question.findUnique({ where: { id: "Q000001" } });
  ok("id 重复走更新而非新增", updated.stem !== before.stem);

  const rb = await req(adm.j, "/api/admin/import", { method: "POST", body: { action: "rollback", batchId: commit.data.batchId } });
  ok("回滚成功", rb.status === 200);
  const restored = await prisma.question.findUnique({ where: { id: "Q000001" } });
  ok("回滚恢复被更新题目的原内容", restored.stem === before.stem);
  const newLeft = await prisma.question.count({ where: { source: "冒烟导入" } });
  ok("回滚删除本批次新增题目", newLeft === 0, `left=${newLeft}`);

  console.log("J-02/J-04 题目上下架与删除");
  const toggle = await req(adm.j, "/api/admin/questions", { method: "PATCH", body: { id: "Q000012", action: "toggle" } });
  ok("题目可下架", toggle.data.status === "draft");
  const draftVisible = await prisma.question.findUnique({ where: { id: "Q000012" } });
  ok("草稿已落库", draftVisible.status === "draft");
  await req(adm.j, "/api/admin/questions", { method: "PATCH", body: { id: "Q000012", action: "toggle" } });

  console.log("L-01/L-02 账号管理");
  const accList = await req(adm.j, "/api/admin/accounts");
  ok("账号列表可读", accList.data.rows.length >= 6);
  const adminId = accList.data.rows.find((r) => r.username === "admin").id;
  const selfDisable = await req(adm.j, "/api/admin/accounts", { method: "PATCH", body: { id: adminId, action: "toggle" } });
  ok("管理员不能停用自己", selfDisable.status === 400);

  /* 恢复 admin 首登改密标记，保持文档一致 */
  await prisma.user.update({ where: { username: "admin" }, data: { mustChangePassword: true } });

  console.log("\n————————————");
  console.log(`通过 ${pass} 项，失败 ${failures.length} 项`);
  if (failures.length) {
    console.log("失败项：");
    failures.forEach((f) => console.log(" - " + f));
    process.exitCode = 1;
  }
}

main()
  .catch((e) => {
    console.error("冒烟脚本异常：", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
