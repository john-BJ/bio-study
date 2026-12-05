import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { cards } from "./data/cards";
import { BANKS } from "../lib/banks";
import { TEXTBOOK_MAP, chapterName, findTextbook } from "../lib/textbook";

const prisma = new PrismaClient();

type Q = {
  id: string;
  bank: string;
  book: string;
  chapter: string;
  section: string;
  kps: string[];
  type: string;
  stem: string;
  question: string;
  options: { key: string; text: string; note?: string }[];
  answer: string[];
  explain: string;
  distractors?: Record<string, string>;
  context?: string;
  images?: { src: string; alt: string }[];
  difficulty: number;
  source?: string;
  status?: string;
};

const B1 = "必修1 分子与细胞";
const B2 = "必修2 遗传与进化";
const E1 = "选必1 稳态与调节";
const E2 = "选必2 生物与环境";
const E3 = "选必3 生物技术与工程";

const bankLabel = (key: string) => BANKS.find((b) => b.key === key)?.short ?? key;

const OPT = (a: string, b: string, c?: string, d?: string, notes: (string | undefined)[] = []) => {
  const texts = [a, b, c, d].filter((v): v is string => typeof v === "string");
  return texts.map((t, i) => ({
    key: "ABCD"[i],
    text: t,
    ...(notes[i] ? { note: notes[i] } : {}),
  }));
};

const questions: Q[] = [
  /* ---------------- 必修 · 理论 ---------------- */
  {
    id: "Q000001",
    bank: "req_theory",
    book: B1,
    chapter: "第4章 细胞的物质输入和输出",
    section: "第2节 主动运输与胞吞胞吐",
    kps: ["物质跨膜运输", "载体蛋白"],
    type: "single",
    stem: "葡萄糖进入红细胞时，需要**载体蛋白**协助，但不消耗 ATP；而小肠上皮细胞吸收葡萄糖时，既需要载体蛋白又消耗 ATP。",
    question: "下列叙述正确的是",
    options: OPT(
      "前者属于协助扩散，后者属于主动运输",
      "两者都属于协助扩散",
      "前者属于主动运输，后者属于协助扩散",
      "两者都需要消耗 ATP"
    ),
    answer: ["A"],
    explain:
      "①协助扩散：顺浓度梯度、需载体、不耗能，葡萄糖进红细胞即属此类。\n②主动运输：可逆浓度梯度、需载体、耗 ATP，小肠上皮细胞吸收葡萄糖属此类。\n③判断关键是「是否耗能」与「是否逆浓度梯度」，两者都要有载体蛋白，不能只看载体。",
    distractors: {
      A: "",
      B: "把「需要载体」等同于「协助扩散」，忽略了耗能这一关键差异。",
      C: "方向判断反了：红细胞膜上 GLUT1 顺浓度运输，小肠上皮的 SGLT1 逆浓度运输。",
      D: "红细胞吸收葡萄糖不耗 ATP，这是协助扩散的典型证据。",
    },
    context: "红细胞膜上葡萄糖转运蛋白 GLUT1 顺浓度梯度转运葡萄糖；小肠上皮细胞借助 Na⁺ 梯度逆浓度吸收葡萄糖。",
    difficulty: 1,
    source: "教材",
  },
  {
    id: "Q000002",
    bank: "req_theory",
    book: B1,
    chapter: "第1章 走近细胞",
    section: "第2节 细胞的多样性和统一性",
    kps: ["显微镜使用", "细胞结构"],
    type: "chart",
    stem: "下图为显微镜下观察到的某细胞结构示意图（局部），图中①为细胞核，②为叶绿体。",
    question: "下列关于该细胞的叙述，正确的是",
    options: OPT(
      "该细胞为高等植物细胞，含有细胞壁与液泡",
      "该细胞为原核细胞，没有核膜包被的细胞核",
      "该细胞为动物细胞，因为含有中心体",
      "该细胞不能进行光合作用"
    ),
    answer: ["A"],
    explain:
      "①图中可见核膜包被的细胞核，可排除原核细胞；\n②同时具有叶绿体与细胞壁，是高等植物细胞的典型特征；\n③动物细胞无细胞壁与叶绿体，故不选 C；\n④含叶绿体即可进行光合作用。",
    distractors: {
      A: "",
      B: "有核膜包被的细胞核，说明是真核细胞。",
      C: "细胞壁与叶绿体的存在说明是植物细胞。",
      D: "叶绿体是光合作用的场所。",
    },
    images: [{ src: "/uploads/sample/cell.svg", alt: "植物细胞结构示意图：细胞壁、细胞核、叶绿体、液泡" }],
    difficulty: 1,
    source: "自编",
  },
  {
    id: "Q000003",
    bank: "req_theory",
    book: B1,
    chapter: "第5章 细胞的能量供应和利用",
    section: "第1节 降低化学反应活化能的酶",
    kps: ["酶", "实验设计"],
    type: "exp",
    stem: "为探究温度对唾液淀粉酶活性的影响，某同学设计了如下实验步骤。",
    question: "下列步骤的先后顺序，正确的是",
    options: OPT(
      "①取试管编号并加淀粉液 ②各温度下保温 ③加酶液并混匀 ④保温反应 ⑤加碘液检测",
      "①取试管编号并加淀粉液 ②加酶液并混匀 ③各温度下保温 ④加碘液检测 ⑤保温反应",
      "①加酶液 ②加碘液 ③保温 ④加淀粉液 ⑤观察颜色",
      "①加碘液 ②加淀粉液 ③加酶液 ④保温 ⑤观察颜色"
    ),
    answer: ["A"],
    explain:
      "①实验目的是探究温度影响，必须先让酶液与底物分别达到设定温度，再混合，否则混合瞬间的温度变化会干扰结果；\n②混合后保温一段时间使反应充分，最后加碘液显色；\n③先加碘液再保温会导致颜色判读错误。",
    distractors: {
      A: "",
      B: "先加酶后保温，混合瞬间未达设定温度，结果不可靠。",
      C: "顺序颠倒，且未控制温度变量。",
      D: "先加碘液会使淀粉提前显色，无法反映酶促反应结果。",
    },
    context: "唾液淀粉酶的最适温度约 37 ℃，遇碘变蓝可判断淀粉是否被水解。",
    difficulty: 2,
    source: "自编",
  },
  {
    id: "Q000004",
    bank: "req_theory",
    book: B1,
    chapter: "第5章 细胞的能量供应和利用",
    section: "第4节 光合作用与能量转化",
    kps: ["光合作用", "光反应"],
    type: "single",
    stem: "叶肉细胞中，光反应发生的场所是",
    question: "下列叙述正确的是",
    options: OPT("叶绿体类囊体薄膜", "叶绿体基质", "线粒体内膜", "细胞质基质"),
    answer: ["A"],
    explain:
      "①光反应在类囊体薄膜上进行，色素与光反应有关的酶分布于此；\n②暗反应（C₃ 还原）在叶绿体基质中进行；\n③线粒体内膜是有氧呼吸第三阶段场所。",
    distractors: {
      A: "",
      B: "基质是暗反应的场所，进行 CO₂ 固定与 C₃ 还原。",
      C: "线粒体内膜进行 [H] 与 O₂ 结合生成水。",
      D: "细胞质基质是有氧呼吸第一阶段与无氧呼吸的场所。",
    },
    difficulty: 1,
    source: "教材",
  },
  {
    id: "Q000005",
    bank: "req_theory",
    book: B2,
    chapter: "第1章 遗传因子的发现",
    section: "第1节 孟德尔的豌豆杂交实验（一）",
    kps: ["分离定律", "基因型推导"],
    type: "single",
    stem: "基因型为 Aa 的个体自交，后代基因型及其比例为\nAa × Aa → 1AA : 2Aa : 1aa",
    question: "下列叙述正确的是",
    options: OPT(
      "后代中显性性状个体占 3/4",
      "后代中纯合子占 1/4",
      "后代中 a 的基因频率为 1/4",
      "以上均正确"
    ),
    answer: ["A"],
    explain:
      "①Aa × Aa → 1AA : 2Aa : 1aa，AA 与 Aa 都表现显性，占 1/4 + 2/4 = 3/4；\n②纯合子为 AA + aa = 1/4 + 1/4 = 1/2，不是 1/4；\n③A 与 a 的基因频率都是 1/2，不是 1/4；\n④因 B、C 错误，D 不成立。",
    distractors: {
      A: "",
      B: "纯合子占 1/2（AA 1/4 + aa 1/4）。",
      C: "a 的基因频率为 1/2。",
      D: "B、C 错误，因此不成立。",
    },
    difficulty: 2,
    source: "自编",
  },
  {
    id: "Q000006",
    bank: "req_theory",
    book: B2,
    chapter: "第2章 基因和染色体的关系",
    section: "第1节 减数分裂和受精作用",
    kps: ["减数分裂", "染色体行为"],
    type: "multiple",
    stem: "下列关于减数分裂的叙述，正确的有",
    question: "下列说法正确的有（多选）",
    options: OPT(
      "同源染色体联会发生在减数第一次分裂前期",
      "减数第一次分裂后期同源染色体分离",
      "减数第二次分裂后期着丝粒分裂",
      "一个精原细胞经减数分裂形成 4 个精子"
    ),
    answer: ["A", "B", "C", "D"],
    explain:
      "①联会（四分体）出现在减Ⅰ前期；\n②减Ⅰ后期同源染色体分离，非同源染色体自由组合；\n③减Ⅱ后期着丝粒分裂，姐妹染色单体分开；\n④一个精原细胞减数分裂形成 4 个精细胞，变形后为 4 个精子。",
    distractors: { A: "", B: "", C: "", D: "" },
    difficulty: 2,
    source: "自编",
  },
  {
    id: "Q000007",
    bank: "req_theory",
    book: B1,
    chapter: "第5章 细胞的能量供应和利用",
    section: "第3节 细胞呼吸的原理和应用",
    kps: ["细胞呼吸", "无氧呼吸"],
    type: "single",
    stem: "人体骨骼肌细胞在剧烈运动时进行无氧呼吸，其产物是",
    question: "下列叙述正确的是",
    options: OPT("乳酸", "酒精和 CO₂", "乳酸和 CO₂", "酒精"),
    answer: ["A"],
    explain:
      "①人体细胞无氧呼吸的产物只有乳酸，不产生 CO₂；\n②产生酒精和 CO₂ 的是酵母菌等；\n③无氧呼吸第一阶段产生的 [H] 在第二阶段还原丙酮酸生成乳酸。",
    distractors: {
      A: "",
      B: "这是酵母菌无氧呼吸的产物。",
      C: "人体无氧呼吸不产生 CO₂，CO₂ 只来自有氧呼吸第二阶段。",
      D: "人体细胞不能把丙酮酸还原为酒精。",
    },
    difficulty: 1,
    source: "教材",
  },
  {
    id: "Q000008",
    bank: "req_theory",
    book: B1,
    chapter: "第4章 细胞的物质输入和输出",
    section: "本章整合",
    kps: ["物质跨膜运输", "表格分析"],
    type: "chart",
    stem: "| 方式 | 是否需载体 | 是否耗能 | 运输方向 |\n| 自由扩散 | 否 | 否 | 顺浓度 |\n| 协助扩散 | 是 | 否 | 顺浓度 |\n| 主动运输 | 是 | 是 | 逆浓度 |",
    question: "据表分析，下列叙述正确的是",
    options: OPT(
      "O₂ 进入细胞的方式为自由扩散",
      "协助扩散与主动运输都需要载体，因此二者没有本质区别",
      "主动运输只能逆浓度梯度进行",
      "温度对自由扩散没有影响"
    ),
    answer: ["A"],
    explain:
      "①O₂、CO₂ 等小分子脂溶性物质以自由扩散跨膜；\n②协助扩散与主动运输的本质区别在于是否耗能、能否逆浓度；\n③主动运输也能顺浓度进行（如小肠吸收葡萄糖），只是「可逆」浓度梯度；\n④温度影响膜流动性，对自由扩散同样有影响。",
    distractors: {
      A: "",
      B: "是否耗能是二者的本质区别。",
      C: "主动运输可顺浓度也可逆浓度，关键是耗能。",
      D: "温度改变膜脂流动性，会影响扩散速率。",
    },
    difficulty: 2,
    source: "自编",
  },
  {
    id: "Q000009",
    bank: "req_theory",
    book: B2,
    chapter: "第3章 基因的本质",
    section: "第3节 DNA 的复制",
    kps: ["DNA复制", "半保留复制"],
    type: "single",
    stem: "1958 年，梅塞尔森和斯塔尔用同位素标记技术研究 DNA 的复制方式。他们先将大肠杆菌在含 ¹⁵N 的培养基中培养若干代，使 DNA 双链都被 ¹⁵N 标记；随后转入含 ¹⁴N 的普通培养基中继续培养，并在不同时间取样，提取 DNA 进行密度梯度离心。实验发现：转入 ¹⁴N 培养基后第一次分裂得到的 DNA 离心后只出现一条中带（¹⁵N/¹⁴N 杂合），第二次分裂后出现一条中带和一条轻带（¹⁴N/¹⁴N），且两条带的比例随分裂次数增加而改变。这一结果排除了「全保留复制」与「弥散复制」的可能，为半保留复制提供了直接证据。",
    question: "下列叙述正确的是",
    options: OPT(
      "该实验证明 DNA 复制是半保留复制",
      "第一次分裂后出现轻带与重带各一条",
      "第二次分裂后中带与重带的比例为 1 : 1",
      "该实验证明 DNA 复制是边解旋边复制"
    ),
    answer: ["A"],
    explain:
      "①第一次分裂后所有 DNA 均为 ¹⁵N/¹⁴N 杂合，离心只出现一条中带，说明每个子代 DNA 都保留了一条母链，即半保留复制；\n②第二次分裂后一半为杂合（中带）、一半为 ¹⁴N/¹⁴N（轻带），不出现重带；\n③「边解旋边复制」需借助电镜观察复制叉，本实验无法证明。",
    distractors: {
      A: "",
      B: "第一次分裂后只有一条中带，没有轻带与重带。",
      C: "第二次分裂后中带与轻带的比例为 1 : 1，且无重带。",
      D: "本实验只能说明链的保留方式，不能证明复制叉的形态。",
    },
    difficulty: 3,
    source: "2019人教版必修2 教材",
    context: "密度梯度离心可区分 ¹⁵N/¹⁵N（重带）、¹⁵N/¹⁴N（中带）、¹⁴N/¹⁴N（轻带）。",
  },
  {
    id: "Q000010",
    bank: "req_theory",
    book: B1,
    chapter: "第3章 细胞的基本结构",
    section: "第1节 细胞膜的结构和功能",
    kps: ["细胞膜", "流动镶嵌模型"],
    type: "single",
    stem: "关于细胞膜的结构与功能，下列说法中：①磷脂双分子层构成基本支架 ②蛋白质分子镶在、嵌入或贯穿磷脂双分子层 ③细胞膜具有流动性 ④细胞膜具有选择透过性。",
    question: "下列判断正确的是",
    options: OPT("①②③④均正确", "只有①②正确", "只有③④正确", "只有①③正确"),
    answer: ["A"],
    explain:
      "①磷脂双分子层是膜的基本支架；\n②蛋白质以镶在、嵌入、贯穿三种方式分布；\n③构成膜的分子可以运动，膜具有流动性；\n④选择透过性是膜的功能特性，由载体蛋白决定。四项均正确。",
    distractors: {
      A: "",
      B: "③④同样正确，流动性是结构特点，选择透过性是功能特性。",
      C: "①②同样正确，是流动镶嵌模型的基本内容。",
      D: "②④同样正确。",
    },
    difficulty: 1,
    source: "教材",
  },
  {
    id: "Q000011",
    bank: "req_theory",
    book: B1,
    chapter: "第4章 细胞的物质输入和输出",
    section: "第2节 主动运输与胞吞胞吐",
    kps: ["物质跨膜运输", "主动运输"],
    type: "judge",
    stem: "主动运输需要载体蛋白协助，并消耗细胞呼吸释放的能量。",
    question: "判断下列说法是否正确",
    options: OPT("正确", "错误"),
    answer: ["A"],
    explain:
      "主动运输的两个必要条件：载体蛋白 + 能量（ATP）。缺一不可，因此该说法正确。\n易错点：不要把「需要载体」当成协助扩散的专属特征。",
    distractors: {
      A: "",
      B: "主动运输确实同时需要载体与能量，故本项错误。",
    },
    difficulty: 1,
    source: "教材",
  },
  {
    id: "Q000012",
    bank: "req_theory",
    book: B2,
    chapter: "第5章 基因突变及其他变异",
    section: "第1节 基因突变和基因重组",
    kps: ["基因突变", "基因重组"],
    type: "single",
    stem: "下列变异中，属于基因重组的是",
    question: "下列叙述正确的是",
    options: OPT(
      "同源染色体非姐妹染色单体交叉互换",
      "DNA 分子中碱基对的增添、缺失或替换",
      "染色体片段缺失",
      "染色体数目增加"
    ),
    answer: ["A"],
    explain:
      "①交叉互换导致等位基因重新组合，属基因重组；\n②碱基对的增添、缺失、替换属基因突变；\n③④属染色体变异。",
    distractors: {
      A: "",
      B: "这是基因突变的定义。",
      C: "染色体结构变异（缺失）。",
      D: "染色体数目变异。",
    },
    difficulty: 1,
    source: "教材",
  },

  /* ---------------- 必修 · 实验 ---------------- */
  {
    id: "Q000013",
    bank: "req_exp",
    book: B1,
    chapter: "第4章 细胞的物质输入和输出",
    section: "探究·植物细胞的质壁分离",
    kps: ["质壁分离", "实验步骤"],
    type: "exp",
    stem: "观察植物细胞的质壁分离与复原实验中，使用紫色洋葱鳞片叶外表皮作材料。",
    question: "下列操作正确的是",
    options: OPT(
      "先低倍镜观察正常细胞，再滴加 0.3 g/mL 蔗糖溶液观察质壁分离",
      "先滴加蔗糖溶液，再用低倍镜找细胞",
      "用清水替代蔗糖溶液即可观察到质壁分离",
      "应撕取洋葱鳞片叶内表皮，因其液泡呈紫色"
    ),
    answer: ["A"],
    explain:
      "①先观察正常状态作对照，再处理，才能说明变化由蔗糖溶液引起；\n②液泡呈紫色的是外表皮，内表皮近乎无色不利观察；\n③清水使细胞吸水，不会发生质壁分离；\n④操作顺序不可颠倒。",
    distractors: {
      A: "",
      B: "未先观察对照，无法判断变化。",
      C: "清水浓度低于细胞液，细胞吸水。",
      D: "内表皮液泡无色，不便观察。",
    },
    difficulty: 1,
    source: "教材",
  },
  {
    id: "Q000014",
    bank: "req_exp",
    book: B1,
    chapter: "第5章 细胞的能量供应和利用",
    section: "探究·环境因素对光合作用的影响",
    kps: ["色素的提取与分离", "纸层析"],
    type: "single",
    stem: "提取绿叶中的色素并用纸层析法分离，滤纸条上出现的四条色素带自上而下依次是",
    question: "下列叙述正确的是",
    options: OPT(
      "胡萝卜素、叶黄素、叶绿素 a、叶绿素 b",
      "叶绿素 b、叶绿素 a、叶黄素、胡萝卜素",
      "叶黄素、胡萝卜素、叶绿素 a、叶绿素 b",
      "叶绿素 a、叶绿素 b、胡萝卜素、叶黄素"
    ),
    answer: ["A"],
    explain:
      "①色素在层析液中溶解度越大，随滤纸扩散越快，位置越靠上；\n②溶解度顺序：胡萝卜素 > 叶黄素 > 叶绿素 a > 叶绿素 b；\n③因此自上而下依次为胡萝卜素、叶黄素、叶绿素 a、叶绿素 b。",
    distractors: {
      A: "",
      B: "顺序完全颠倒，最下方才是叶绿素 b。",
      C: "叶黄素与胡萝卜素位置颠倒。",
      D: "叶绿素位于下方，不在上方。",
    },
    difficulty: 2,
    source: "教材",
  },
  {
    id: "Q000015",
    bank: "req_exp",
    book: B1,
    chapter: "第5章 细胞的能量供应和利用",
    section: "探究·酵母菌细胞呼吸的方式",
    kps: ["酵母菌", "细胞呼吸", "实验设计"],
    type: "exp",
    stem: "探究酵母菌细胞呼吸的方式时，甲组通入空气，乙组密封，均加入等量葡萄糖培养液。",
    question: "下列分析正确的是",
    options: OPT(
      "甲组使澄清石灰水变浑浊的速度更快，说明有氧呼吸产生 CO₂ 更多",
      "乙组不产生 CO₂",
      "乙组培养液中检测不到酒精",
      "两组都应加入等量重铬酸钾溶液检测 CO₂"
    ),
    answer: ["A"],
    explain:
      "①有氧呼吸彻底分解葡萄糖，产生的 CO₂ 明显多于无氧呼吸；\n②乙组虽密封，但无氧呼吸（酒精发酵）同样产生 CO₂；\n③乙组进行酒精发酵，培养液中能检测到酒精；\n④重铬酸钾用于检测酒精，检测 CO₂ 用澄清石灰水或溴麝香草酚蓝水溶液。",
    distractors: {
      A: "",
      B: "无氧呼吸（酒精发酵）同样产生 CO₂。",
      C: "乙组密封培养，进行酒精发酵，能检测到酒精。",
      D: "重铬酸钾检测酒精，不检测 CO₂。",
    },
    difficulty: 3,
    source: "自编",
  },
  {
    id: "Q000016",
    bank: "req_exp",
    book: B1,
    chapter: "第1章 走近细胞",
    section: "探究·使用高倍显微镜观察几种细胞",
    kps: ["显微镜使用"],
    type: "exp",
    stem: "使用高倍显微镜观察细胞时，若在低倍镜下已找到目标，需转换为高倍镜观察。",
    question: "下列操作正确的是",
    options: OPT(
      "先移动装片把目标移到视野中央，再转高倍镜，最后调细准焦螺旋",
      "直接转高倍镜，再移动装片找目标",
      "转高倍镜后使用粗准焦螺旋调焦",
      "换高倍镜后视野变亮，应调大光圈"
    ),
    answer: ["A"],
    explain:
      "①高倍镜视野小，必须先在低倍镜下把目标移到中央，否则易丢失目标；\n②换高倍镜后只能调细准焦螺旋，防止压碎装片；\n③放大倍数增大，视野变暗，应调大光圈或使用凹面镜。",
    distractors: {
      A: "",
      B: "高倍镜视野小，先转镜容易丢失目标。",
      C: "高倍镜下禁用粗准焦螺旋。",
      D: "高倍镜视野变暗，不是变亮。",
    },
    difficulty: 1,
    source: "教材",
  },
  {
    id: "Q000017",
    bank: "req_exp",
    book: B1,
    chapter: "第6章 细胞的生命历程",
    section: "探究·观察根尖分生组织细胞的有丝分裂",
    kps: ["有丝分裂", "装片制作"],
    type: "single",
    stem: "观察根尖分生组织细胞有丝分裂的装片制作流程为：解离 → 漂洗 → 染色 → 制片。",
    question: "下列叙述正确的是",
    options: OPT(
      "解离的目的是使组织中的细胞相互分离开来",
      "染色后用清水漂洗以去除多余染液",
      "应选取根尖成熟区细胞观察",
      "解离时间越长，细胞结构保存越完好"
    ),
    answer: ["A"],
    explain:
      "①解离液（盐酸 + 酒精）使细胞间质溶解，细胞分离；\n②漂洗在解离之后、染色之前，用于洗去盐酸，便于染色；\n③分生区细胞分裂旺盛，是观察对象；\n④解离过长会破坏细胞结构。",
    distractors: {
      A: "",
      B: "漂洗在染色之前，顺序颠倒。",
      C: "成熟区细胞不再分裂，看不到分裂期。",
      D: "解离过度会破坏细胞结构。",
    },
    difficulty: 2,
    source: "教材",
  },
  {
    id: "Q000018",
    bank: "req_exp",
    book: B2,
    chapter: "第6章 生物的进化",
    section: "探究·自然选择与适应",
    kps: ["种群密度", "样方法"],
    type: "single",
    stem: "调查某草地双子叶植物种群密度时采用样方法。",
    question: "下列做法正确的是",
    options: OPT(
      "随机选取若干个样方，取所有样方密度的平均值",
      "只在植物密集处取样",
      "样方面积越大越好",
      "计数时只统计样方内部的个体，压在边线上的个体全部计入"
    ),
    answer: ["A"],
    explain:
      "①样方法的关键是随机取样，取平均值以减小误差；\n②主观选密集处会使结果偏大；\n③样方面积依植物大小而定，并非越大越好；\n④边线上的个体按「计上不计下、计左不计右」的统一规则计数。",
    distractors: {
      A: "",
      B: "违背随机取样原则。",
      C: "样方面积应与植物大小相适应。",
      D: "边线个体需按统一规则计数，而非全部计入。",
    },
    difficulty: 1,
    source: "教材",
  },

  /* ---------------- 选必 · 理论 ---------------- */
  {
    id: "Q000019",
    bank: "ele_theory",
    book: E1,
    chapter: "第1章 人体的内环境与稳态",
    section: "第1节 细胞生活的环境",
    kps: ["内环境", "稳态"],
    type: "single",
    stem: "下列关于人体内环境的叙述，正确的是",
    question: "下列叙述正确的是",
    options: OPT(
      "血浆、组织液和淋巴液共同构成内环境",
      "血红蛋白存在于血浆中，属于内环境成分",
      "内环境的理化性质恒定不变",
      "消化液属于内环境的组成部分"
    ),
    answer: ["A"],
    explain:
      "①内环境由血浆、组织液、淋巴液构成；\n②血红蛋白位于红细胞内，不属于内环境；\n③稳态是动态平衡，不是恒定不变；\n④消化液分泌到消化道，与外界相通，不属于内环境。",
    distractors: {
      A: "",
      B: "血红蛋白在红细胞内，不是内环境成分。",
      C: "稳态是相对稳定、动态平衡。",
      D: "消化道属于外界环境。",
    },
    difficulty: 1,
    source: "教材",
  },
  {
    id: "Q000020",
    bank: "ele_theory",
    book: E1,
    chapter: "第2章 神经调节",
    section: "第2节 神经调节的基本方式",
    kps: ["静息电位", "动作电位"],
    type: "single",
    stem: "神经纤维处于静息状态时，膜内外电位表现为外正内负，此时 K⁺ 通道开放，K⁺ 外流。",
    question: "下列叙述正确的是",
    options: OPT(
      "静息电位主要由 K⁺ 外流形成",
      "静息电位由 Na⁺ 内流形成",
      "动作电位形成时 K⁺ 大量内流",
      "静息时膜对 Na⁺ 通透性最大"
    ),
    answer: ["A"],
    explain:
      "①静息时膜主要对 K⁺ 有通透性，K⁺ 外流使膜外正内负；\n②动作电位由 Na⁺ 内流形成；\n③恢复静息时 K⁺ 外流；\n④静息时膜对 Na⁺ 通透性很低。",
    distractors: {
      A: "",
      B: "Na⁺ 内流形成动作电位。",
      C: "动作电位是 Na⁺ 内流，K⁺ 外流是复极化。",
      D: "静息时以 K⁺ 通透性为主。",
    },
    difficulty: 2,
    source: "教材",
  },
  {
    id: "Q000021",
    bank: "ele_theory",
    book: E1,
    chapter: "第4章 免疫调节",
    section: "第2节 特异性免疫",
    kps: ["体液免疫", "免疫细胞"],
    type: "multiple",
    stem: "关于体液免疫的叙述，正确的有",
    question: "下列说法正确的有（多选）",
    options: OPT(
      "B 细胞活化需要抗原的直接刺激和辅助性 T 细胞的信号",
      "浆细胞能识别抗原并分泌抗体",
      "抗体与抗原特异性结合后可被吞噬细胞清除",
      "二次免疫应答产生抗体的速度更快、数量更多"
    ),
    answer: ["A", "C", "D"],
    explain:
      "①B 细胞活化通常需要两个信号：抗原刺激 + 辅助性 T 细胞表面的信号分子与细胞因子；\n②浆细胞（效应 B 细胞）不能识别抗原，其功能是分泌抗体；\n③抗原—抗体复合物可被吞噬细胞吞噬清除；\n④记忆细胞使二次应答更快更强。",
    distractors: {
      A: "",
      B: "浆细胞没有抗原识别功能，这是常考易错点。",
      C: "",
      D: "",
    },
    difficulty: 2,
    source: "教材",
  },
  {
    id: "Q000022",
    bank: "ele_theory",
    book: E2,
    chapter: "第1章 种群及其动态",
    section: "第2节 种群数量的变化",
    kps: ["种群增长", "K值"],
    type: "single",
    stem: "在食物和空间充裕、没有天敌的理想条件下，种群呈「J」形增长；在资源有限时呈「S」形增长。",
    question: "下列叙述正确的是",
    options: OPT(
      "「S」形增长中，种群数量为 K/2 时增长速率最大",
      "「J」形增长的种群数量最终会稳定在 K 值",
      "「S」形增长的 K 值是固定不变的",
      "种群数量达到 K 值后出生率为零"
    ),
    answer: ["A"],
    explain:
      "①「S」形曲线在 K/2 时斜率最大，增长速率最快；\n②「J」形增长发生在理想条件下，种群数量持续上升，不会稳定在 K 值；\n③K 值随环境资源改变而改变；\n④达到 K 值时出生率≈死亡率，并非出生率为零。",
    distractors: {
      A: "",
      B: "「J」形增长无环境阻力，不会出现 K 值平台。",
      C: "K 值随环境资源变化。",
      D: "K 值时出生率与死亡率大致相等。",
    },
    difficulty: 2,
    source: "教材",
  },
  {
    id: "Q000023",
    bank: "ele_theory",
    book: E2,
    chapter: "第3章 生态系统及其稳定性",
    section: "第2节 生态系统的能量流动",
    kps: ["能量流动", "营养级"],
    type: "single",
    stem: "某食物链为：草 → 兔 → 狐。若草固定的能量为 10000 kJ，按 10%～20% 的传递效率计算，狐最多可获得能量",
    question: "下列叙述正确的是",
    options: OPT("400 kJ", "200 kJ", "1000 kJ", "40 kJ"),
    answer: ["A"],
    explain:
      "①「最多」对应最高传递效率 20%；\n②10000 × 20% = 2000 kJ（兔）；\n③2000 × 20% = 400 kJ（狐）；\n④若问「最少」则取 10%：10000 × 10% × 10% = 100 kJ。",
    distractors: {
      A: "",
      B: "这是按 10% 计算的中间结果（2000×10%=200）被误当作答案前一步。",
      C: "只计算了一次传递（10000×10%）。",
      D: "两次按 20% 后又多乘了一次 10%。",
    },
    difficulty: 2,
    source: "自编",
  },
  {
    id: "Q000024",
    bank: "ele_theory",
    book: E3,
    chapter: "第3章 基因工程",
    section: "第2节 基因工程的基本操作程序",
    kps: ["PCR", "基因工程"],
    type: "single",
    stem: "PCR 扩增目的基因时，需要模板、引物、四种脱氧核苷酸、缓冲液和耐高温的 DNA 聚合酶。",
    question: "下列叙述正确的是",
    options: OPT(
      "PCR 过程中引物的作用是使 DNA 聚合酶从引物 3′ 端开始延伸",
      "PCR 的变性阶段温度约为 50 ℃",
      "PCR 只能扩增已知序列的两端，不能扩增全长",
      "PCR 使用的 DNA 聚合酶在 95 ℃ 会永久失活"
    ),
    answer: ["A"],
    explain:
      "①DNA 聚合酶只能把核苷酸加到已有链的 3′ 端，因此需要引物提供起点；\n②变性温度约 90～95 ℃，50 ℃ 左右是复性（退火）；\n③引物决定扩增片段的两端，产物即两端之间的序列；\n④Taq 酶耐高温，95 ℃ 不会永久失活，这是 PCR 能循环的前提。",
    distractors: {
      A: "",
      B: "50 ℃ 是复性温度，变性需 90 ℃ 以上。",
      C: "PCR 扩增的正是两引物之间的片段。",
      D: "Taq 酶耐高温，正因如此才无需每轮补加。",
    },
    difficulty: 2,
    source: "教材",
  },

  /* ---------------- 选必 · 实验 ---------------- */
  {
    id: "Q000025",
    bank: "ele_exp",
    book: E1,
    chapter: "第1章 人体的内环境与稳态",
    section: "探究·血浆 pH 的维持",
    kps: ["内环境", "实验分析"],
    type: "exp",
    stem: "取等量血浆与蒸馏水，分别滴加等量 0.1 mol/L 盐酸，测定 pH 变化。",
    question: "下列分析正确的是",
    options: OPT(
      "血浆 pH 变化幅度小于蒸馏水，说明血浆具有缓冲作用",
      "血浆 pH 不会发生变化",
      "该实验的自变量是盐酸浓度",
      "蒸馏水组为实验组"
    ),
    answer: ["A"],
    explain:
      "①血浆含 HCO₃⁻/H₂CO₃ 等缓冲对，加酸后 pH 变化更小；\n②血浆 pH 会小幅下降，只是变化幅度小；\n③自变量是液体种类，盐酸为无关变量需等量；\n④蒸馏水组是对照组。",
    distractors: {
      A: "",
      B: "pH 会有小幅波动。",
      C: "自变量是溶液种类，盐酸浓度是控制变量。",
      D: "蒸馏水组起对照作用。",
    },
    difficulty: 2,
    source: "自编",
  },
  {
    id: "Q000026",
    bank: "ele_exp",
    book: E1,
    chapter: "第3章 体液调节",
    section: "探究·血糖调节模型",
    kps: ["血糖调节", "实验设计"],
    type: "exp",
    stem: "给禁食 12 h 的小鼠注射一定量葡萄糖溶液，定时测定血糖浓度与胰岛素含量。",
    question: "下列叙述正确的是",
    options: OPT(
      "血糖升高后胰岛素分泌增加，促进组织细胞摄取、利用和储存葡萄糖",
      "血糖升高后胰高血糖素分泌增加",
      "胰岛素由胰岛 A 细胞分泌",
      "该实验无需设置对照组"
    ),
    answer: ["A"],
    explain:
      "①血糖升高刺激胰岛 B 细胞分泌胰岛素，促进组织细胞摄取、利用、储存葡萄糖，使血糖降低；\n②胰高血糖素在血糖降低时分泌增加；\n③胰岛素由胰岛 B 细胞分泌，胰高血糖素由胰岛 A 细胞分泌；\n④需设置注射等量生理盐水的对照组。",
    distractors: {
      A: "",
      B: "血糖升高时胰高血糖素分泌减少。",
      C: "胰岛素由胰岛 B 细胞分泌。",
      D: "需对照以排除注射操作本身的影响。",
    },
    difficulty: 2,
    source: "教材",
  },
  {
    id: "Q000027",
    bank: "ele_exp",
    book: E2,
    chapter: "第1章 种群及其动态",
    section: "探究·培养液中酵母菌种群数量的变化",
    kps: ["种群数量", "血细胞计数板"],
    type: "exp",
    stem: "用血细胞计数板计数培养液中酵母菌数量时，需先将培养液摇匀再取样。",
    question: "下列操作正确的是",
    options: OPT(
      "取样前摇匀，计数时取多次计数的平均值",
      "从试管底部吸取沉淀计数更准确",
      "计数时只统计计数室四角的方格",
      "样液滴加后立即计数，无需盖盖玻片"
    ),
    answer: ["A"],
    explain:
      "①酵母菌会沉降，摇匀后取样才具代表性，多次计数取平均以减小误差；\n②只吸底部沉淀会使结果偏大；\n③应统计计数室中央和四角共 5 个中方格（或按说明书区域）；\n④必须先盖盖玻片再在边缘滴加，靠毛细作用渗入。",
    distractors: {
      A: "",
      B: "底层沉淀浓度偏高，结果偏大。",
      C: "取样区域需按计数板规则，不能只取四角。",
      D: "先盖片后滴液，避免样液溢出影响体积。",
    },
    difficulty: 3,
    source: "教材",
  },
  {
    id: "Q000028",
    bank: "ele_exp",
    book: E3,
    chapter: "第2章 细胞工程",
    section: "探究·植物组织培养",
    kps: ["植物组织培养", "无菌操作"],
    type: "single",
    stem: "植物组织培养中，外植体需经消毒后接种到培养基上，培养基中需添加植物激素。",
    question: "下列叙述正确的是",
    options: OPT(
      "生长素与细胞分裂素的比例影响愈伤组织的分化方向",
      "外植体接种前无需消毒",
      "组织培养全过程不需要光照",
      "培养基中只需添加生长素"
    ),
    answer: ["A"],
    explain:
      "①生长素/细胞分裂素比值高利于生根，比值低利于生芽，适中则维持愈伤组织；\n②外植体需用酒精、次氯酸钠等消毒，否则污染；\n③再分化阶段需要光照诱导叶绿素形成；\n④两类激素均需，且比例关键。",
    distractors: {
      A: "",
      B: "不消毒会导致微生物污染。",
      C: "再分化与生根阶段需要光照。",
      D: "缺少细胞分裂素无法诱导芽的分化。",
    },
    difficulty: 2,
    source: "教材",
  },
  {
    id: "Q000029",
    bank: "ele_exp",
    book: E3,
    chapter: "第1章 发酵工程",
    section: "探究·微生物的实验室培养",
    kps: ["无菌技术", "微生物培养"],
    type: "exp",
    stem: "实验室培养大肠杆菌时，需进行培养基灭菌、接种与培养等操作。",
    question: "下列操作正确的是",
    options: OPT(
      "培养基采用高压蒸汽灭菌，接种环采用灼烧灭菌",
      "培养基用酒精擦拭即可灭菌",
      "接种时在酒精灯火焰旁快速操作，接种环无需灭菌",
      "培养皿打开盖子置于桌面以便观察"
    ),
    answer: ["A"],
    explain:
      "①培养基常用高压蒸汽灭菌；接种环、接种针用灼烧灭菌；\n②酒精只能消毒，不能灭菌；\n③接种必须在火焰旁进行，接种环每次使用前后都要灼烧；\n④培养皿打开会引入杂菌污染。",
    distractors: {
      A: "",
      B: "酒精是消毒剂，达不到灭菌要求。",
      C: "接种环必须灼烧灭菌。",
      D: "敞口会造成污染。",
    },
    difficulty: 2,
    source: "教材",
  },
  {
    id: "Q000030",
    bank: "ele_exp",
    book: E2,
    chapter: "第4章 人与环境",
    section: "探究·设计并制作生态缸",
    kps: ["生态系统稳定性", "生态缸"],
    type: "exp",
    stem: "制作生态缸观察其稳定性时，需密封缸口并置于散射光下。",
    question: "下列做法正确的是",
    options: OPT(
      "缸内需保持适宜的生物种类与数量比例，并置于有散射光处",
      "应置于阳光直射处以增强光合作用",
      "密封后无需观察记录",
      "缸内生物数量越多，稳定性越高"
    ),
    answer: ["A"],
    explain:
      "①生态缸需保证生产者、消费者、分解者的合理比例，才能维持物质循环与能量流动；\n②直射光会使水温骤升，生物死亡；\n③需定期观察记录，判断稳定性；\n④生物过多会加速 O₂ 消耗与水质恶化，反而降低稳定性。",
    distractors: {
      A: "",
      B: "直射光导致温度过高，不利于稳定。",
      C: "需持续观察记录。",
      D: "超过环境承载力会破坏稳定性。",
    },
    difficulty: 2,
    source: "教材",
  },
];

async function main() {
  const accounts = [
    { username: "admin", password: "Bio@Admin2026", nickname: "管理员", role: "admin", mustChangePassword: true },
    { username: "stu01", password: "Bio@Stu2026", nickname: "学生01", role: "student", mustChangePassword: false },
    { username: "stu02", password: "Bio@Stu2026", nickname: "学生02", role: "student", mustChangePassword: false },
    { username: "stu03", password: "Bio@Stu2026", nickname: "学生03", role: "student", mustChangePassword: true },
    { username: "stu04", password: "Bio@Stu2026", nickname: "学生04", role: "student", mustChangePassword: false },
    { username: "stu05", password: "Bio@Stu2026", nickname: "学生05", role: "student", mustChangePassword: false },
  ];

  for (const a of accounts) {
    await prisma.user.upsert({
      where: { username: a.username },
      create: {
        username: a.username,
        passwordHash: await bcrypt.hash(a.password, 10),
        nickname: a.nickname,
        role: a.role,
        mustChangePassword: a.mustChangePassword,
      },
      update: { role: a.role, nickname: a.nickname },
    });
  }

  // 章节归类校验：每道题都必须能落到「教材 → 章」目录上，且册与题库匹配
  const problems: string[] = [];
  const summary = new Map<string, number>();
  for (const q of questions) {
    const tb = findTextbook(q.book);
    const bankBooks = BANKS.find((b) => b.key === q.bank)?.books ?? [];
    if (!tb) problems.push(`${q.id} 教材无法识别：${q.book}`);
    else if (!bankBooks.includes(tb.book)) problems.push(`${q.id} 册不属于该题库：${q.bank} / ${tb.book}`);
    const chap = chapterName(q.book, q.chapter);
    const inCatalog = !!tb && tb.chapters.some((c) => c.name === chap);
    if (!inCatalog) problems.push(`${q.id} 章节不在教材目录：${q.book} / ${q.chapter}`);
    const label = `${bankLabel(q.bank)} ｜ ${tb?.short ?? q.book} ｜ ${chap}`;
    summary.set(label, (summary.get(label) ?? 0) + 1);
  }
  if (problems.length) {
    console.error("章节归类校验未通过：", problems);
    throw new Error(`有 ${problems.length} 道题的章节归属无法识别`);
  }

  for (const q of questions) {
    const data = {
      bank: q.bank,
      book: findTextbook(q.book)?.book ?? q.book,
      chapter: chapterName(q.book, q.chapter),
      section: q.section,
      knowledgePoints: JSON.stringify(q.kps),
      type: q.type,
      stem: q.stem,
      question: q.question,
      options: JSON.stringify(q.options),
      answer: JSON.stringify(q.answer),
      explain: q.explain,
      distractors: JSON.stringify(q.distractors ?? {}),
      context: q.context ?? "",
      images: JSON.stringify(q.images ?? []),
      difficulty: q.difficulty,
      source: q.source ?? "自编",
      status: q.status ?? "published",
    };
    await prisma.question.upsert({ where: { id: q.id }, create: { id: q.id, ...data }, update: data });
  }

  const count = await prisma.question.count();
  const users = await prisma.user.count();

  await prisma.conceptCard.deleteMany({});
  for (let i = 0; i < cards.length; i++) {
    const [book, chapter, term, definition, contrast, page] = cards[i] as [
      string,
      string,
      string,
      string,
      string,
      number,
    ];
    await prisma.conceptCard.create({
      data: {
        bank: book.startsWith("必修") ? "req_theory" : "ele_theory",
        book,
        chapter: chapterName(book, chapter),
        term,
        definition,
        contrast,
        page,
        sort: i,
      },
    });
  }

  console.log(`seed 完成：${users} 个账号，${count} 道题，${cards.length} 张概念卡`);
  console.log("章节归类统计（题库 ｜ 教材 ｜ 章节：题数）");
  Array.from(summary.entries())
    .sort((a, b) => a[0].localeCompare(b[0], "zh"))
    .forEach(([label, n]) => console.log(`  ${label}：${n}`));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
