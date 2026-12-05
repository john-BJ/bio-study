/**
 * 教材章节目录（人教版 2019）
 * 作用：把题库里的 book / chapter 统一归到「教材 → 章」的固定坐标上，
 * 供章节筛选、章节统计、题目标注共用，避免各页面自己拼字符串。
 */

export interface TextbookChapter {
  no: number;
  name: string;
  sections: string[];
}

export interface Textbook {
  book: string;
  short: string;
  title: string;
  grade: "高一" | "高二" | "高三";
  chapters: TextbookChapter[];
}

export const TEXTBOOKS: Textbook[] = [
  {
    book: "必修1 分子与细胞",
    short: "必修1",
    title: "分子与细胞",
    grade: "高一",
    chapters: [
      {
        no: 1,
        name: "第1章 走近细胞",
        sections: ["第1节 细胞是生命活动的基本单位", "第2节 细胞的多样性和统一性"],
      },
      {
        no: 2,
        name: "第2章 组成细胞的分子",
        sections: [
          "第1节 细胞中的元素和化合物",
          "第2节 细胞中的无机物",
          "第3节 细胞中的糖类和脂质",
          "第4节 蛋白质是生命活动的主要承担者",
          "第5节 核酸是遗传信息的携带者",
        ],
      },
      {
        no: 3,
        name: "第3章 细胞的基本结构",
        sections: ["第1节 细胞膜的结构和功能", "第2节 细胞器之间的分工合作", "第3节 细胞核的结构和功能"],
      },
      {
        no: 4,
        name: "第4章 细胞的物质输入和输出",
        sections: ["第1节 被动运输", "第2节 主动运输与胞吞胞吐"],
      },
      {
        no: 5,
        name: "第5章 细胞的能量供应和利用",
        sections: [
          "第1节 降低化学反应活化能的酶",
          "第2节 细胞的能量“货币”ATP",
          "第3节 细胞呼吸的原理和应用",
          "第4节 光合作用与能量转化",
        ],
      },
      {
        no: 6,
        name: "第6章 细胞的生命历程",
        sections: ["第1节 细胞的增殖", "第2节 细胞的分化", "第3节 细胞的衰老和死亡"],
      },
    ],
  },
  {
    book: "必修2 遗传与进化",
    short: "必修2",
    title: "遗传与进化",
    grade: "高一",
    chapters: [
      {
        no: 1,
        name: "第1章 遗传因子的发现",
        sections: ["第1节 孟德尔的豌豆杂交实验（一）", "第2节 孟德尔的豌豆杂交实验（二）"],
      },
      {
        no: 2,
        name: "第2章 基因和染色体的关系",
        sections: ["第1节 减数分裂和受精作用", "第2节 基因在染色体上", "第3节 伴性遗传"],
      },
      {
        no: 3,
        name: "第3章 基因的本质",
        sections: [
          "第1节 DNA是主要的遗传物质",
          "第2节 DNA的结构",
          "第3节 DNA的复制",
          "第4节 基因通常是有遗传效应的DNA片段",
        ],
      },
      {
        no: 4,
        name: "第4章 基因的表达",
        sections: ["第1节 基因指导蛋白质的合成", "第2节 基因表达与性状的关系"],
      },
      {
        no: 5,
        name: "第5章 基因突变及其他变异",
        sections: ["第1节 基因突变和基因重组", "第2节 染色体变异", "第3节 人类遗传病"],
      },
      {
        no: 6,
        name: "第6章 生物的进化",
        sections: [
          "第1节 生物有共同祖先的证据",
          "第2节 自然选择与适应的形成",
          "第3节 种群基因组成的变化与物种的形成",
          "第4节 协同进化与生物多样性的形成",
        ],
      },
    ],
  },
  {
    book: "选必1 稳态与调节",
    short: "选必1",
    title: "稳态与调节",
    grade: "高二",
    chapters: [
      {
        no: 1,
        name: "第1章 人体的内环境与稳态",
        sections: ["第1节 细胞生活的环境", "第2节 内环境的稳态"],
      },
      {
        no: 2,
        name: "第2章 神经调节",
        sections: [
          "第1节 神经调节的结构基础",
          "第2节 神经调节的基本方式",
          "第3节 神经冲动的产生和传导",
          "第4节 神经系统的分级调节",
          "第5节 人脑的高级功能",
        ],
      },
      {
        no: 3,
        name: "第3章 体液调节",
        sections: ["第1节 激素与内分泌系统", "第2节 激素调节的过程", "第3节 体液调节与神经调节的关系"],
      },
      {
        no: 4,
        name: "第4章 免疫调节",
        sections: ["第1节 免疫系统的组成和功能", "第2节 特异性免疫", "第3节 免疫失调", "第4节 免疫学的应用"],
      },
      {
        no: 5,
        name: "第5章 植物生命活动的调节",
        sections: [
          "第1节 植物生长素",
          "第2节 其他植物激素",
          "第3节 植物生长调节剂的应用",
          "第4节 环境因素参与调节植物的生命活动",
        ],
      },
    ],
  },
  {
    book: "选必2 生物与环境",
    short: "选必2",
    title: "生物与环境",
    grade: "高二",
    chapters: [
      {
        no: 1,
        name: "第1章 种群及其动态",
        sections: ["第1节 种群的数量特征", "第2节 种群数量的变化", "第3节 影响种群数量变化的因素"],
      },
      {
        no: 2,
        name: "第2章 群落及其演替",
        sections: ["第1节 群落的结构", "第2节 群落的主要类型", "第3节 群落的演替"],
      },
      {
        no: 3,
        name: "第3章 生态系统及其稳定性",
        sections: [
          "第1节 生态系统的结构",
          "第2节 生态系统的能量流动",
          "第3节 生态系统的物质循环",
          "第4节 生态系统的信息传递",
          "第5节 生态系统的稳定性",
        ],
      },
      {
        no: 4,
        name: "第4章 人与环境",
        sections: ["第1节 人类活动对生态环境的影响", "第2节 生物多样性及其保护", "第3节 生态工程"],
      },
    ],
  },
  {
    book: "选必3 生物技术与工程",
    short: "选必3",
    title: "生物技术与工程",
    grade: "高二",
    chapters: [
      {
        no: 1,
        name: "第1章 发酵工程",
        sections: ["第1节 微生物的培养与应用", "第2节 发酵工程及其应用"],
      },
      {
        no: 2,
        name: "第2章 细胞工程",
        sections: ["第1节 植物细胞工程", "第2节 动物细胞工程"],
      },
      {
        no: 3,
        name: "第3章 基因工程",
        sections: [
          "第1节 重组DNA技术的基本工具",
          "第2节 基因工程的基本操作程序",
          "第3节 基因工程的应用",
          "第4节 蛋白质工程的原理和应用",
        ],
      },
      {
        no: 4,
        name: "第4章 生物技术的安全性与伦理问题",
        sections: ["第1节 转基因产品的安全性", "第2节 关注生殖性克隆人", "第3节 禁止生物武器"],
      },
    ],
  },
];

export const TEXTBOOK_MAP: Record<string, Textbook> = TEXTBOOKS.reduce(
  (acc, t) => ({ ...acc, [t.book]: t }),
  {} as Record<string, Textbook>
);

export const TEXTBOOK_SHORTS = TEXTBOOKS.map((t) => t.short);

/** 未归类章节的占位名 */
export const UNCLASSIFIED = "未归类章节";

const CN_NUM: Record<string, number> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
};

/** 解析「第4章」「第 4 章」「第四章」中的章号，取不到返回 0 */
export function parseChapterNo(text: string): number {
  const m = String(text ?? "").match(/第\s*([0-9]+|[一二三四五六七八九十]+)\s*章/);
  if (!m) return 0;
  const raw = m[1];
  if (/^\d+$/.test(raw)) return Number(raw);
  if (raw.length === 1) return CN_NUM[raw] ?? 0;
  if (raw === "十") return 10;
  if (raw.startsWith("十")) return 10 + (CN_NUM[raw.slice(1)] ?? 0);
  if (raw.endsWith("十")) return (CN_NUM[raw[0]] ?? 0) * 10;
  if (raw.includes("十")) {
    const [a, b] = raw.split("十");
    return (CN_NUM[a] ?? 0) * 10 + (CN_NUM[b] ?? 0);
  }
  return 0;
}

/** 章名去掉「第N章」前缀后的主题词，用于宽松匹配 */
function chapterTopic(name: string) {
  return String(name ?? "")
    .replace(/^第\s*[0-9一二三四五六七八九十]+\s*章\s*/, "")
    .replace(/[\s　]/g, "")
    .trim();
}

/** 按册名（含简称）定位教材，找不到返回 undefined */
export function findTextbook(book: string): Textbook | undefined {
  const raw = String(book ?? "").replace(/\s/g, "");
  if (!raw) return undefined;
  if (TEXTBOOK_MAP[book]) return TEXTBOOK_MAP[book];
  return TEXTBOOKS.find((t) => raw.includes(t.short) || t.book.replace(/\s/g, "") === raw);
}

/** 教材简称：必修1 / 选必2 …（无法识别时原样返回） */
export function bookShort(book: string): string {
  return findTextbook(book)?.short ?? book;
}

/** 章名归一：匹配到教材目录里的标准章名，匹配不到返回原值 */
export function chapterName(book: string, chapter: string): string {
  const tb = findTextbook(book);
  const raw = String(chapter ?? "").trim();
  if (!tb) return raw;
  const exact = tb.chapters.find((c) => c.name === raw);
  if (exact) return exact.name;
  const no = parseChapterNo(raw);
  if (no) {
    const byNo = tb.chapters.find((c) => c.no === no);
    if (byNo) return byNo.name;
  }
  const topic = chapterTopic(raw);
  if (topic) {
    const byName = tb.chapters.find((c) => {
      const t = chapterTopic(c.name);
      return t === topic || t.includes(topic) || topic.includes(t);
    });
    if (byName) return byName.name;
  }
  return raw || UNCLASSIFIED;
}

/** 章节范围键：`必修1 分子与细胞｜第4章 细胞的物质输入和输出` */
export function chapterKey(book: string, chapter: string): string {
  const tb = findTextbook(book);
  const b = tb?.book ?? String(book ?? "").trim();
  return `${b}｜${chapterName(book, chapter)}`;
}

/** 兼容旧数据：把任意写法的范围值归一成标准章节键 */
export function normalizeChapterKey(value: string): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const idx = raw.indexOf("｜");
  if (idx < 0) return raw;
  return chapterKey(raw.slice(0, idx), raw.slice(idx + 1));
}

export interface ChapterRef {
  book: string;
  chapter: string;
}

export function questionChapterKey(q: ChapterRef): string {
  return chapterKey(q.book, q.chapter);
}

/** 题目所属章在教材目录中的序号（用于排序），未归类返回 999 */
export function questionChapterNo(q: ChapterRef): number {
  const tb = findTextbook(q.book);
  const name = chapterName(q.book, q.chapter);
  if (!tb) return 999;
  return tb.chapters.find((c) => c.name === name)?.no ?? 999;
}

/* ---------------- 章节范围树 ---------------- */

export interface ScopeChapterNode {
  key: string;
  book: string;
  bookShort: string;
  chapter: string;
  chapterNo: number;
  count: number;
}

export interface ScopeBookNode {
  book: string;
  short: string;
  title: string;
  grade: string;
  count: number;
  chapters: ScopeChapterNode[];
}

/**
 * 把题目按「教材 → 章」归类成树，用于筛选面板与统计。
 * order 传 BANKS 里该题库的册顺序；未在目录中的册排在最后。
 */
export function buildChapterTree(
  rows: ChapterRef[],
  order: string[] = []
): ScopeBookNode[] {
  const map = new Map<string, ScopeBookNode>();

  for (const row of rows) {
    const tb = findTextbook(row.book);
    const book = tb?.book ?? String(row.book ?? "").trim();
    if (!book) continue;
    const chapter = chapterName(book, row.chapter);
    const key = `${book}｜${chapter}`;

    let bookNode = map.get(book);
    if (!bookNode) {
      bookNode = {
        book,
        short: tb?.short ?? book,
        title: tb?.title ?? "",
        grade: tb?.grade ?? "",
        count: 0,
        chapters: [],
      };
      map.set(book, bookNode);
    }
    let chapterNode = bookNode.chapters.find((c) => c.key === key);
    if (!chapterNode) {
      chapterNode = {
        key,
        book,
        bookShort: bookNode.short,
        chapter,
        chapterNo: parseChapterNo(chapter) || 999,
        count: 0,
      };
      bookNode.chapters.push(chapterNode);
    }
    chapterNode.count += 1;
    bookNode.count += 1;
  }

  const nodes = Array.from(map.values());
  nodes.forEach((n) => n.chapters.sort((a, b) => a.chapterNo - b.chapterNo || a.key.localeCompare(b.key)));
  nodes.sort((a, b) => {
    const ia = order.indexOf(a.book);
    const ib = order.indexOf(b.book);
    const sa = ia < 0 ? 900 + TEXTBOOKS.findIndex((t) => t.book === a.book) : ia;
    const sb = ib < 0 ? 900 + TEXTBOOKS.findIndex((t) => t.book === b.book) : ib;
    return sa - sb;
  });
  return nodes;
}

export function treeChapterCount(tree: ScopeBookNode[]) {
  return tree.reduce((n, b) => n + b.chapters.length, 0);
}

export function treeQuestionCount(tree: ScopeBookNode[]) {
  return tree.reduce((n, b) => n + b.count, 0);
}

/** 已选章节集合（归一化、去重） */
export function chapterKeySet(values: string[] | null | undefined): Set<string> {
  const set = new Set<string>();
  for (const v of values ?? []) {
    const k = normalizeChapterKey(v);
    if (k) set.add(k);
  }
  return set;
}

/** 题目是否落在所选章节范围内；未选任何章节视为全选 */
export function inChapterScope(q: ChapterRef, keys: Set<string>) {
  if (!keys.size) return true;
  return keys.has(questionChapterKey(q));
}

/** 范围的中文摘要，用于首页与答题页的标签 */
export function scopeLabel(tree: ScopeBookNode[], keys: Set<string>): string {
  if (!keys.size) return "全部章节";
  const picked: ScopeChapterNode[] = [];
  tree.forEach((b) => b.chapters.forEach((c) => keys.has(c.key) && picked.push(c)));
  if (!picked.length) return "全部章节";
  const books = Array.from(new Set(picked.map((c) => c.bookShort)));
  if (picked.length === 1) return `${picked[0].bookShort} · ${picked[0].chapter}`;
  if (books.length === 1) {
    const first = picked[0].chapter.replace(/^第\s*\d+\s*章\s*/, "");
    return `${books[0]} · ${first} 等 ${picked.length} 章`;
  }
  return `${books.join(" / ")} 共 ${picked.length} 章`;
}
