export type BankKey = "req_theory" | "req_exp" | "ele_theory" | "ele_exp";

export interface BankMeta {
  key: BankKey;
  name: string;
  short: string;
  books: string[];
  grade: "高一" | "高二";
  desc: string;
}

export const BANKS: BankMeta[] = [
  {
    key: "req_theory",
    name: "高中必修 · 理论知识",
    short: "必修理论",
    books: ["必修1 分子与细胞", "必修2 遗传与进化"],
    grade: "高一",
    desc: "必修1、必修2 概念与原理",
  },
  {
    key: "req_exp",
    name: "高中必修 · 实验知识",
    short: "必修实验",
    books: ["必修1 分子与细胞", "必修2 遗传与进化"],
    grade: "高一",
    desc: "必修1、必修2 学生实验与探究",
  },
  {
    key: "ele_theory",
    name: "高中选择性必修 · 理论知识",
    short: "选必理论",
    books: ["选必1 稳态与调节", "选必2 生物与环境", "选必3 生物技术与工程"],
    grade: "高二",
    desc: "选必1~3 概念与原理",
  },
  {
    key: "ele_exp",
    name: "高中选择性必修 · 实验知识",
    short: "选必实验",
    books: ["选必1 稳态与调节", "选必2 生物与环境", "选必3 生物技术与工程"],
    grade: "高二",
    desc: "选必1~3 实验、实习与调查",
  },
];

export const BANK_KEYS = BANKS.map((b) => b.key);

export const BANK_MAP: Record<string, BankMeta> = BANKS.reduce(
  (acc, b) => ({ ...acc, [b.key]: b }),
  {} as Record<string, BankMeta>
);

export function bankName(key: string) {
  return BANK_MAP[key]?.name ?? key;
}

export const GRADES = ["高一", "高二", "高三"] as const;

export const MODES: { key: string; label: string; hint: string }[] = [
  { key: "sequence", label: "顺序学", hint: "按 册 → 章 → 节 → 题号 推进" },
  { key: "random", label: "混合随机学", hint: "全库洗牌，同一知识点最多连出 2 题" },
  { key: "topic", label: "专项学", hint: "只在所选册 / 章 / 知识点内抽题" },
];

export const DIFFICULTY: Record<number, string> = { 1: "基础", 2: "中档", 3: "拔高" };

export const TYPE_LABEL: Record<string, string> = {
  single: "单选",
  multiple: "不定项",
  judge: "判断",
  exp: "实验分析",
  chart: "图表分析",
};

export const COUNT_MIN = 5;
export const COUNT_MAX = 100;
export const COUNT_STEP = 5;
export const COUNT_DEFAULT = 15;
