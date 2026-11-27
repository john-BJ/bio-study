export interface QOption {
  key: string;
  text: string;
  note?: string;
}

export interface QImage {
  src: string;
  alt: string;
}

export interface QuestionLike {
  id: string;
  bank: string;
  book: string;
  chapter: string;
  section: string;
  knowledgePoints: string;
  type: string;
  stem: string;
  question: string;
  options: string;
  answer: string;
  explain: string;
  distractors: string;
  context: string;
  images: string;
  video: string | null;
  difficulty: number;
  source: string;
  status: string;
}

export interface QueueItem {
  qid: string;
  order: string[];
  isRepeat: boolean;
  repeatOf: string | null;
  answered: boolean;
}

export function parseJSON<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const v = JSON.parse(raw);
    return (v ?? fallback) as T;
  } catch {
    return fallback;
  }
}

export function opts(q: { options: string }): QOption[] {
  return parseJSON<QOption[]>(q.options, []);
}
export function ans(q: { answer: string }): string[] {
  return parseJSON<string[]>(q.answer, []);
}
export function kps(q: { knowledgePoints: string }): string[] {
  return parseJSON<string[]>(q.knowledgePoints, []);
}
export function imgs(q: { images: string }): QImage[] {
  return parseJSON<QImage[]>(q.images, []);
}
export function dists(q: { distractors: string }): Record<string, string> {
  return parseJSON<Record<string, string>>(q.distractors, {});
}

/* ---------------- 选项乱序 ---------------- */

const MUTUAL = /(以上|均正确|均错误|均不正确|都不|全部|均不|①②③|①|②|③|④|A\s*和\s*B|A、B)/;
const STEP_WORDS = /(首先|然后|最后|先后|顺序|步骤)/;

/** 命中「互指 / 组合 / 递进」等表述时保持原序 */
export function shouldShuffle(q: { type: string; options: string }): boolean {
  const list = opts(q);
  if (list.length < 3) return false;
  if (q.type === "judge") return false;
  if (q.type === "exp" && list.some((o) => STEP_WORDS.test(o.text))) return false;
  if (list.some((o) => MUTUAL.test(o.text))) return false;
  if (numericMonotonic(list)) return false;
  return true;
}

/** 四个选项为数值（或数值区间）且单调递进时，不打乱 */
function numericMonotonic(list: QOption[]) {
  const nums: number[] = [];
  for (const o of list) {
    const t = o.text.replace(/\s/g, "");
    if (t.length > 14) return false;
    const m = t.match(/^[<>≤≥]?(\d+(?:\.\d+)?)/);
    if (!m) return false;
    nums.push(Number(m[1]));
  }
  const asc = nums.every((n, i) => i === 0 || nums[i - 1] < n);
  const desc = nums.every((n, i) => i === 0 || nums[i - 1] > n);
  return asc || desc;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildOptionOrder(q: { type: string; options: string }): string[] {
  const keys = opts(q).map((o) => o.key);
  if (!shouldShuffle(q)) return keys;
  let out = shuffle(keys);
  // 避免极端情况下顺序与原序完全相同但概率极低，做一次兜底
  if (out.every((k, i) => k === keys[i]) && keys.length > 1) out = [...keys.slice(1), keys[0]];
  return out;
}

/** 按显示顺序返回选项，并用 A/B/C/D 连续重新编号 */
export function displayOptions(order: string[], list: QOption[]) {
  const map = new Map(list.map((o) => [o.key, o]));
  const letters = "ABCDE";
  const ordered = (order.length ? order : list.map((o) => o.key))
    .map((k) => map.get(k))
    .filter((x): x is QOption => !!x && !!(x.text ?? "").trim());
  return ordered.map((o, i) => ({ ...o, letter: letters[i] ?? "?", originalKey: o.key }));
}

/* ---------------- 判分 ---------------- */

export function sameSet(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

export function grade(selected: string[], answer: string[]) {
  return sameSet(selected, answer);
}

/* ---------------- 队列洗牌纠偏 ---------------- */

/** 同一知识点连续出现不超过 2 题 */
export function smoothByKnowledge<T extends { questionId: string; kps: string[] }>(items: T[]): T[] {
  const out = [...items];
  for (let i = 2; i < out.length; i++) {
    const a = out[i - 2].kps[0];
    const b = out[i - 1].kps[0];
    if (a && a === b && out[i].kps[0] === a) {
      const k = out.findIndex((x, idx) => idx > i && x.kps[0] !== a);
      if (k > -1) [out[i], out[k]] = [out[k], out[i]];
    }
  }
  return out;
}

/* ---------------- 快照 ---------------- */

export interface Snapshot {
  id: string;
  bank: string;
  book: string;
  chapter: string;
  section: string;
  knowledgePoints: string[];
  type: string;
  stem: string;
  question: string;
  options: QOption[];
  answer: string[];
  explain: string;
  distractors: Record<string, string>;
  context: string;
  images: QImage[];
  video: string | null;
  difficulty: number;
  source: string;
  optionOrder: string[];
  takenAt: string;
  questionMissing?: boolean;
}

export function makeSnapshot(q: QuestionLike, optionOrder: string[]): Snapshot {
  return {
    id: q.id,
    bank: q.bank,
    book: q.book,
    chapter: q.chapter,
    section: q.section,
    knowledgePoints: parseJSON<string[]>(q.knowledgePoints, []),
    type: q.type,
    stem: q.stem,
    question: q.question,
    options: opts(q),
    answer: ans(q),
    explain: q.explain,
    distractors: dists(q),
    context: q.context,
    images: imgs(q),
    video: q.video,
    difficulty: q.difficulty,
    source: q.source,
    optionOrder,
    takenAt: new Date().toISOString(),
  };
}

/* ---------------- 日期 ---------------- */

export function dayKey(d = new Date()) {
  const t = new Date(d.getTime() + 8 * 3600 * 1000);
  return t.toISOString().slice(0, 10);
}

export function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * 86400000);
}

export function fmt(iso: string | Date, withTime = false) {
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  if (!withTime) return `${mm}-${dd}`;
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${mm}-${dd} ${hh}:${mi}`;
}

/** 把题干轻量标记转成纯文本摘要，用于列表/预览 */
export function plainText(md: string, max = 0) {
  let t = String(md || "")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "［图］")
    .replace(/\*\*/g, "")
    .replace(/\r/g, "");
  t = t
    .split("\n")
    .filter((line) => !/^\s*\|[\s:|-]*\|?\s*$/.test(line))
    .map((line) => line.replace(/^\s*\|/, "").replace(/\|\s*$/, "").replace(/\s*\|\s*/g, " "))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (max > 0 && t.length > max) t = `${t.slice(0, max)}…`;
  return t;
}
