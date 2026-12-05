import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";
import { BANK_KEYS } from "./banks";
import { chapterName, findTextbook } from "./textbook";

export const IMPORT_HEADERS = [
  "id",
  "bank",
  "book",
  "chapter",
  "section",
  "knowledge_points",
  "type",
  "question",
  "stem",
  "opt_a",
  "opt_a_note",
  "opt_b",
  "opt_b_note",
  "opt_c",
  "opt_c_note",
  "opt_d",
  "opt_d_note",
  "answer",
  "explain",
  "distractor_a",
  "distractor_b",
  "distractor_c",
  "distractor_d",
  "context",
  "image_urls",
  "difficulty",
  "source",
  "status",
];

const TYPES = ["single", "multiple", "judge", "exp", "chart"];
const LETTERS = ["a", "b", "c", "d"];

export interface NormalizedRow {
  id?: string;
  bank: string;
  book: string;
  chapter: string;
  section: string;
  knowledgePoints: string[];
  type: string;
  question: string;
  stem: string;
  options: { key: string; text: string; note?: string }[];
  answer: string[];
  explain: string;
  distractors: Record<string, string>;
  context: string;
  images: { src: string; alt: string }[];
  difficulty: number;
  source: string;
  status: string;
  rowNo: number;
}

export interface RowResult {
  rowNo: number;
  ok: boolean;
  errors: string[];
  warnings: string[];
  data?: NormalizedRow;
}

export function parseWorkbook(buffer: Buffer): Record<string, string>[] {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: false });
  return rows.map((r) => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(r)) {
      out[String(k).trim()] = typeof v === "string" ? v : String(v ?? "");
    }
    return out;
  });
}

function unescapeCell(v: string) {
  return (v ?? "").replace(/\r/g, "").replace(/↵/g, "\n").trim();
}

function splitMulti(v: string) {
  return unescapeCell(v)
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

function fileExists(rel: string) {
  const p = path.join(process.cwd(), "public", rel.replace(/^\//, ""));
  try {
    return fs.existsSync(p);
  } catch {
    return false;
  }
}

export function validateRow(raw: Record<string, string>, rowNo: number): RowResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const bank = (raw.bank ?? "").trim();
  if (!BANK_KEYS.includes(bank as never)) errors.push(`bank 枚举非法：${bank || "（空）"}`);

  const type = (raw.type ?? "single").trim() || "single";
  if (!TYPES.includes(type)) errors.push(`type 枚举非法：${type}`);

  const stem = unescapeCell(raw.stem ?? "");
  if (!stem) errors.push("stem 为空");

  const book = unescapeCell(raw.book ?? "");
  const chapter = unescapeCell(raw.chapter ?? "");
  const section = unescapeCell(raw.section ?? "");
  if (!book) errors.push("book 为空");
  if (!chapter) errors.push("chapter 为空");

  // 章节归类：册 / 章必须能落到教材目录，落不上给告警（不阻断导入）
  const textbook = findTextbook(book);
  const chapterCanon = chapterName(book, chapter);
  if (book && !textbook) {
    warnings.push(`册不在教材目录，按原文归类：${book}`);
  } else if (chapter && textbook && !textbook.chapters.some((c) => c.name === chapterCanon)) {
    warnings.push(`章不在教材目录，按原文归类：${chapter}`);
  }

  const options: { key: string; text: string; note?: string }[] = [];
  const distractors: Record<string, string> = {};
  for (const L of LETTERS) {
    const text = unescapeCell(raw[`opt_${L}`] ?? "");
    const note = unescapeCell(raw[`opt_${L}_note`] ?? "");
    if (text) options.push({ key: L.toUpperCase(), text, ...(note ? { note } : {}) });
    const d = unescapeCell(raw[`distractor_${L}`] ?? "");
    if (d) distractors[L.toUpperCase()] = d;
  }
  if (options.length < 2) errors.push("选项不足 2 项");

  const answer = splitMulti(raw.answer ?? "").map((s) => s.toUpperCase());
  if (!answer.length) errors.push("answer 为空");
  const keys = new Set(options.map((o) => o.key));
  for (const a of answer) {
    if (!keys.has(a)) errors.push(`answer 含不存在的选项：${a}`);
  }
  if (type === "single" && answer.length > 1) errors.push("单选只能有 1 个答案");
  if (type === "judge" && answer.length !== 1) errors.push("判断题只能有 1 个答案");

  const imageUrls = splitMulti(raw.image_urls ?? "");
  const images: { src: string; alt: string }[] = [];
  for (const src of imageUrls) {
    const rel = src.startsWith("http") ? src : src.startsWith("/") ? src : `/uploads/${src.replace(/^.*[\\/]/, "")}`;
    if (!src.startsWith("http") && !fileExists(rel)) {
      warnings.push(`图片不存在：${src}`);
    }
    images.push({ src: rel, alt: unescapeCell(raw.question ?? "") || "题图" });
  }

  const difficulty = Number(raw.difficulty || 1);
  if (![1, 2, 3].includes(difficulty)) errors.push(`difficulty 需为 1/2/3，当前：${raw.difficulty}`);

  const status = (raw.status ?? "published").trim() || "published";
  if (!["draft", "published"].includes(status)) errors.push(`status 非法：${status}`);

  const id = (raw.id ?? "").trim();
  if (id && !/^Q\d{6}$/.test(id)) errors.push(`id 格式应为 Q000001，当前：${id}`);

  if (errors.length) return { rowNo, ok: false, errors, warnings };

  return {
    rowNo,
    ok: true,
    errors,
    warnings,
    data: {
      id: id || undefined,
      bank,
      book: textbook?.book ?? book,
      chapter: chapterCanon,
      section,
      knowledgePoints: splitMulti(raw.knowledge_points ?? ""),
      type,
      question: unescapeCell(raw.question ?? ""),
      stem,
      options,
      answer,
      explain: unescapeCell(raw.explain ?? ""),
      distractors,
      context: unescapeCell(raw.context ?? ""),
      images,
      difficulty,
      source: unescapeCell(raw.source ?? "") || "导入",
      status,
      rowNo,
    },
  };
}

export function nextQuestionId(lastId: string | null) {
  const n = lastId ? Number(lastId.replace(/\D/g, "")) : 0;
  return `Q${String(n + 1).padStart(6, "0")}`;
}
