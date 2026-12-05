import { BANK_KEYS } from "./banks";
import { chapterName, findTextbook } from "./textbook";

const TYPES = ["single", "multiple", "judge", "exp", "chart"];

export interface QuestionInput {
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
}

export function validateQuestionInput(raw: Record<string, unknown>): {
  ok: boolean;
  errors: { field: string; message: string }[];
  data?: QuestionInput;
} {
  const errors: { field: string; message: string }[] = [];
  const str = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string).trim() : "");

  const bank = str("bank");
  if (!BANK_KEYS.includes(bank as never)) errors.push({ field: "bank", message: "请选择题库" });

  const type = str("type") || "single";
  if (!TYPES.includes(type)) errors.push({ field: "type", message: "题型不合法" });

  const book = str("book");
  const tb = findTextbook(book);
  if (!book) errors.push({ field: "book", message: "请填写册" });
  else if (!tb) errors.push({ field: "book", message: "册不在教材目录：必修1 / 必修2 / 选必1 / 选必2 / 选必3" });
  const chapter = str("chapter");
  if (!chapter) errors.push({ field: "chapter", message: "请填写章" });
  else if (tb && !tb.chapters.some((c) => c.name === chapterName(book, chapter))) {
    errors.push({ field: "chapter", message: "章不在教材目录，请从「第N章」中选择" });
  }

  const stem = str("stem");
  if (!stem) errors.push({ field: "stem", message: "题干不能为空" });

  const rawOptions = Array.isArray(raw.options) ? (raw.options as unknown[]) : [];
  const options = rawOptions
    .map((o) => {
      const obj = (o ?? {}) as Record<string, unknown>;
      return {
        key: String(obj.key ?? "").toUpperCase(),
        text: String(obj.text ?? "").trim(),
        ...(obj.note ? { note: String(obj.note) } : {}),
      };
    })
    .filter((o) => o.key && o.text);

  if (options.length < 2) errors.push({ field: "options", message: "至少需要 2 个有内容的选项" });
  const dupKeys = new Set<string>();
  for (const o of options) {
    if (dupKeys.has(o.key)) errors.push({ field: "options", message: `选项 key 重复：${o.key}` });
    dupKeys.add(o.key);
  }

  const answer = (Array.isArray(raw.answer) ? (raw.answer as unknown[]) : []).map((a) =>
    String(a).toUpperCase()
  );
  if (!answer.length) errors.push({ field: "answer", message: "请设置正确答案" });
  const keys = new Set(options.map((o) => o.key));
  for (const a of answer) {
    if (!keys.has(a)) errors.push({ field: "answer", message: `答案 ${a} 不在选项中` });
  }
  if (type === "single" && answer.length !== 1) errors.push({ field: "answer", message: "单选题只能有 1 个答案" });
  if (type === "judge" && options.length !== 2) errors.push({ field: "options", message: "判断题应为 2 个选项" });

  const difficulty = Number(raw.difficulty ?? 1);
  if (![1, 2, 3].includes(difficulty)) errors.push({ field: "difficulty", message: "难度需为 1/2/3" });

  const status = str("status") || "published";
  if (!["draft", "published"].includes(status)) errors.push({ field: "status", message: "状态不合法" });

  const knowledgePoints = Array.isArray(raw.knowledgePoints)
    ? (raw.knowledgePoints as unknown[]).map(String).filter(Boolean)
    : [];
  if (!knowledgePoints.length) errors.push({ field: "knowledgePoints", message: "至少 1 个知识点" });

  if (errors.length) return { ok: false, errors };

  return {
    ok: true,
    errors: [],
    data: {
      bank,
      book: tb?.book ?? book,
      chapter: chapterName(book, chapter),
      section: str("section"),
      knowledgePoints,
      type,
      question: str("question"),
      stem,
      options,
      answer,
      explain: str("explain"),
      distractors: (raw.distractors as Record<string, string>) ?? {},
      context: str("context"),
      images: Array.isArray(raw.images) ? (raw.images as { src: string; alt: string }[]) : [],
      difficulty,
      source: str("source") || "自编",
      status,
    },
  };
}
