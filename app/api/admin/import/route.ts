import { NextRequest } from "next/server";
import * as XLSX from "xlsx";
import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { IMPORT_HEADERS, NormalizedRow, nextQuestionId, parseWorkbook, validateRow } from "@/lib/importer";

export const dynamic = "force-dynamic";

/** 下载导入模板 */
export async function GET() {
  const { error } = await apiUser(true);
  if (error) return error;
  const sample = {
    id: "",
    bank: "req_theory",
    book: "必修1 分子与细胞",
    chapter: "第4章 细胞的物质输入和输出",
    section: "第2节 主动运输与胞吞胞吐",
    knowledge_points: "物质跨膜运输;载体蛋白",
    type: "single",
    question: "下列叙述正确的是",
    stem: "葡萄糖进入红细胞时，需要**载体蛋白**协助，但不消耗 ATP。",
    opt_a: "协助扩散",
    opt_a_note: "顺浓度、不耗能",
    opt_b: "主动运输",
    opt_b_note: "",
    opt_c: "胞吞",
    opt_c_note: "",
    opt_d: "以上均正确",
    opt_d_note: "",
    answer: "A",
    explain: "①需要载体、顺浓度、不耗能，属协助扩散。",
    distractor_a: "",
    distractor_b: "主动运输需耗能。",
    distractor_c: "胞吞用于大分子。",
    distractor_d: "B 错，故本项不成立。",
    context: "",
    image_urls: "",
    difficulty: 1,
    source: "导入模板示例",
    status: "published",
  };
  const ws = XLSX.utils.json_to_sheet([sample], { header: IMPORT_HEADERS });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "题目");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": 'attachment; filename="biology-questions-template.xlsx"',
    },
  });
}

interface BatchReport {
  created: string[];
  updated: { id: string; before: Record<string, unknown> }[];
  failures: { rowNo: number; errors: string[] }[];
  warnings: { rowNo: number; text: string }[];
}

function toDbData(d: NormalizedRow) {
  return {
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
  };
}

export async function POST(req: NextRequest) {
  const { user, error } = await apiUser(true);
  if (error) return error;

  const contentType = req.headers.get("content-type") || "";

  /* ---------- 预览：上传 xlsx ---------- */
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: "请上传 xlsx 文件" }, { status: 400 });
    if (file.size > 8 * 1024 * 1024) return Response.json({ error: "文件超过 8MB" }, { status: 400 });
    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      return Response.json({ error: "仅支持 .xlsx / .xls 文件" }, { status: 400 });
    }

    let rows: Record<string, string>[] = [];
    try {
      rows = parseWorkbook(Buffer.from(await file.arrayBuffer()));
    } catch {
      return Response.json({ error: "文件解析失败，请确认是有效的 Excel" }, { status: 400 });
    }
    if (!rows.length) return Response.json({ error: "表格没有数据行" }, { status: 400 });

    const results = rows.map((r, i) => validateRow(r, i + 2));
    const okRows = results.filter((r) => r.ok);
    const failed = results.filter((r) => !r.ok);

    // 判断哪些 id 已存在（更新而非新增）
    const ids = okRows.map((r) => r.data!.id).filter(Boolean) as string[];
    const existing = ids.length
      ? await prisma.question.findMany({ where: { id: { in: ids } }, select: { id: true } })
      : [];
    const existSet = new Set(existing.map((e) => e.id));

    const withAction = okRows.map((r) => ({
      ...r.data!,
      action: r.data!.id && existSet.has(r.data!.id) ? "update" : "create",
    }));

    return Response.json({
      filename: file.name,
      totalRows: rows.length,
      okCount: okRows.length,
      updateCount: withAction.filter((r) => r.action === "update").length,
      failCount: failed.length,
      failures: failed.map((f) => ({ rowNo: f.rowNo, errors: f.errors })),
      warnings: results.flatMap((r) => r.warnings.map((w) => ({ rowNo: r.rowNo, text: w }))),
      rows: withAction,
      preview: withAction.slice(0, 5),
    });
  }

  /* ---------- 提交 / 回滚 ---------- */
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");

  if (action === "commit") {
    const rows: (NormalizedRow & { action: "create" | "update" })[] = Array.isArray(body.rows) ? body.rows : [];
    const filename = String(body.filename || "import.xlsx");
    if (!rows.length) return Response.json({ error: "没有可导入的数据" }, { status: 400 });

    const batch = await prisma.importBatch.create({
      data: {
        adminId: user!.id,
        filename,
        totalRows: Number(body.totalRows || rows.length),
        okRows: 0,
        updateRows: 0,
        failRows: Number(body.failCount || 0),
      },
    });

    const report: BatchReport = { created: [], updated: [], failures: [], warnings: [] };
    let last = await prisma.question.findFirst({ orderBy: { id: "desc" }, select: { id: true } });
    let lastId = last?.id ?? null;

    for (const row of rows) {
      let id = row.id;
      if (id && (await prisma.question.findUnique({ where: { id }, select: { id: true } }))) {
        const before = await prisma.question.findUnique({ where: { id } });
        if (before) {
          const { createdAt, updatedAt, ...rest } = before;
          report.updated.push({ id, before: rest as Record<string, unknown> });
          await prisma.question.update({ where: { id }, data: toDbData(row) });
          continue;
        }
      }
      if (!id) {
        lastId = nextQuestionId(lastId);
        id = lastId;
      }
      await prisma.question.create({
        data: { id, ...toDbData(row), importBatchId: batch.id },
      });
      report.created.push(id);
    }

    await prisma.importBatch.update({
      where: { id: batch.id },
      data: {
        okRows: report.created.length + report.updated.length,
        updateRows: report.updated.length,
        report: JSON.stringify(report),
      },
    });
    await prisma.operationLog.create({
      data: {
        adminId: user!.id,
        action: "import",
        target: batch.id,
        detail: `新增 ${report.created.length} / 更新 ${report.updated.length}`,
      },
    });

    return Response.json({
      ok: true,
      batchId: batch.id,
      created: report.created.length,
      updated: report.updated.length,
      failed: body.failCount || 0,
    });
  }

  if (action === "rollback") {
    const batchId = String(body.batchId || "");
    const batch = await prisma.importBatch.findUnique({ where: { id: batchId } });
    if (!batch) return Response.json({ error: "批次不存在" }, { status: 404 });
    if (batch.rolledBack) return Response.json({ error: "该批次已回滚" }, { status: 409 });
    const report = JSON.parse(batch.report || "{}") as BatchReport;

    await prisma.$transaction(async (tx) => {
      if (report.created?.length) {
        await tx.question.deleteMany({ where: { id: { in: report.created }, importBatchId: batchId } });
      }
      for (const u of report.updated ?? []) {
        const { id, before } = u as { id: string; before: Record<string, unknown> };
        const data: Record<string, unknown> = {};
        for (const k of [
          "bank",
          "book",
          "chapter",
          "section",
          "knowledgePoints",
          "type",
          "stem",
          "question",
          "options",
          "answer",
          "explain",
          "distractors",
          "context",
          "images",
          "difficulty",
          "source",
          "status",
        ]) {
          if (before[k] !== undefined) data[k] = before[k];
        }
        await tx.question.update({ where: { id }, data: data as never });
      }
      await tx.importBatch.update({ where: { id: batchId }, data: { rolledBack: true } });
    });

    await prisma.operationLog.create({
      data: { adminId: user!.id, action: "rollback", target: batchId, detail: `新增 ${report.created?.length ?? 0} 已删除` },
    });

    return Response.json({ ok: true });
  }

  return Response.json({ error: "未知操作" }, { status: 400 });
}
