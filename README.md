# 知微生物 · 高中生物刷题学习网站

移动优先、桌面可用的高中生物刷题系统。米白纸感底色 + 墨绿主色 + 宋体标题，逐题作答、判定即展开解析、错题自动入库并按 SM-2 调度复习；后台可管理题库、批量导入 Excel 并整批回滚。

- **技术栈**：Next.js 14（App Router）+ TypeScript + Tailwind CSS + Prisma + SQLite
- **验收状态**：生产构建下冒烟链路 **59 / 59 通过**（见 `docs/smoke-report.txt`，可 `npm run smoke` 复跑）
- **首版范围**：登录 / 首页 / 答题 / 结算 / 错题本 / 复习 / 概念卡 / 排行榜 / 设置 / 个人 / 后台 5 页，含 30 道示例题与 22 张概念卡

---

## 一、快速开始

环境要求：Node.js ≥ 18（推荐 20/22）。

```bash
npm install

# Windows
copy .env.example .env
# macOS / Linux
cp .env.example .env

npm run setup     # 建表 + 写入 6 个账号、30 道题、22 张概念卡
npm run dev       # http://localhost:3000
```

生产模式：

```bash
npm run build
npm start          # 默认 3000 端口，可用 -p 3100 指定
```

常用脚本：

| 命令 | 说明 |
|---|---|
| `npm run setup` | `prisma db push` + seed（可重复执行，题目按 id upsert） |
| `npm run reset-demo` | 清空学生作答/错题/复习/签到数据，保留题库 |
| `npm run typecheck` | TypeScript 全量类型检查 |
| `npm run smoke` | 冒烟验收脚本（需先启动服务，默认 `http://localhost:3000`） |
| `npm run build` | 生产构建 |

> 冒烟脚本会清空 `stu01` / `stu02` 的作答数据以保证可复跑，用于验收而非日常使用。

---

## 二、账号

| 账号 | 密码 | 角色 | 说明 |
|---|---|---|---|
| `admin` | `Bio@Admin2026` | 管理员 | 首次登录强制改密，改密后进后台 |
| `stu01` | `Bio@Stu2026` | 学生 | 主测试账号 |
| `stu02` | `Bio@Stu2026` | 学生 | 用于验证数据隔离 |
| `stu03` | `Bio@Stu2026` | 学生 | 首次登录强制改密 |
| `stu04` / `stu05` | `Bio@Stu2026` | 学生 | 排行榜、并发场景 |

登录仅「用户名 + 密码」，无注册入口、无验证码；连续失败 5 次锁定 10 分钟；会话为 7 天有效的 httpOnly Cookie。

---

## 三、功能与页面

### 学生端

| 路径 | 内容 |
|---|---|
| `/login` | 唯一入口，支持 `?redirect=` 回跳 |
| `/` | 学习地图：题库卡（当前模式 / 今日已学 / 本轮题量 / 开始学习 / 切换题库）、复习入口、错题本入口、排行榜入口、签到 |
| `/study` | 全屏答题：进度条（含重做计数）、标签行、题干（衬线，长题干降档）、图片灯箱、情境材料折叠、2×2 选项、解析面板、吸底操作条、键盘 A–D / 1–4 / Enter / Esc |
| `/study/result` | 结算：新题正确率、用时、重做纠正 n/m、本轮错题、再练一轮 / 只练错题 / 回首页 |
| `/review` | 到期复习队列（只抽做过的题），开始复习 |
| `/mistakes` | 错题本：状态/题库/时间筛选，最近错误 / 错得最多排序，展开看快照解析，单题重做，移出（二次确认） |
| `/cards` | 概念卡：名词 + 一句话定义 + 易混对比 + 教材页码，支持搜索 |
| `/leaderboard` | 今日班级排行（只算新题答对，重做不计分） |
| `/settings` | 学习设置：题库、年级、题量滑块 5–100（步进 5）、学习模式（顺序/随机/专项）、签到月历；**改动即时生效，无保存按钮** |
| `/me` | 昵称修改（不可重名）、改密、退出 |

### 管理后台（`/admin`，学生访问返回 403）

| 路径 | 内容 |
|---|---|
| `/admin` | 数据看板：今日活跃 / 今日答题 / 累计答题 / 整体正确率、四题库正确率、7 日趋势折线、错题 TOP10 |
| `/admin/questions` | 4 题库分栏、状态筛选、搜索、分页；行内编辑 / 上下架 / 复制 / 软删除 |
| `/admin/questions/edit` | 左表单右实时预览（学生端同款卡片），支持存草稿、图片路径、干扰项解析 |
| `/admin/import` | 下载模板 → 上传 xlsx → 校验报告（总/成功/更新/失败 + 行号原因 + 缺图提示）→ 前 5 行真实卡片预览 → 确认导入 → 批次回滚 |
| `/admin/accounts` | 重置密码、停用/启用、新增学生（用户名/昵称唯一校验），不能停用自己或最后一名管理员 |
| `/admin/logs` | 操作日志（导入、回滚、题目增删改、账号操作），保留 90 天 |

---

## 四、核心规则的实现位置（便于 review）

| 规则 | 实现 |
|---|---|
| 抽题分流：学习只出未做过、复习只出做过的到期题 | `lib/study.ts` → `buildLearnQueue` / `buildReviewQueue`；「做过」只看 `Attempt`，与掌握状态无关 |
| 选项乱序按 key 判分 | `lib/questions.ts` → `shouldShuffle` / `buildOptionOrder` / `displayOptions`；命中「以上/均正确/①②③/实验步骤顺序/数值区间递进」与判断题时保持原序 |
| 乱序结果一轮固定 | 开轮时写入队列快照 `queue[].order`，回插副本沿用同一顺序 |
| 错题当轮回插第 3~5 题 | `app/api/study/[id]/answer/route.ts`，向已生成的有序队列 `splice`，剩余不足 3 题时插到队尾；同题一轮最多 1 次；分母不变、显示「含重做 N」 |
| 判分幂等 | `Attempt.attemptKey` 唯一索引 + 游标抢占（`updateMany where cursor`），双击提交只落 1 条 |
| 错题快照 | 判错时序列化题干/选项/顺序/答案/解析/干扰项/图片到 `MistakeItem.snapshot`，错题本只读快照 |
| 复习调度（简化 SM-2） | 答错 +1 天且 `stage` 归零；答对 +3 天；复习模式连对 2 次标记 `mastered` 并移出队列；「不确定」记为 guess，不计入掌握 |
| 移出错题本同步退出复习 | `app/api/mistakes/route.ts` 同一事务内删 `ReviewItem` |
| 学习题量变更只影响下一轮 | 开轮时读取设置生成快照，进行中的轮次不受影响 |
| 权限 | 中间件校验会话存在，接口 `apiUser(true)` 校验角色；学生调用 `/api/admin/*` 一律 403；数据按会话 `userId` 过滤，忽略请求体中的 userId |
| 导入回滚 | `ImportBatch.report` 记录新增 id 与被更新题目的「导入前快照」，回滚时删除新增、还原更新 |
| 进度恢复 | `StudySession.cursor` + `draft`（未提交的选中态），刷新返回当前题；重进提示「继续上次（第 n/m 题）？」 |

---

## 五、目录结构

```
app/
  (app)/            学生端布局（Tab 导航，服务端鉴权）
  study/            答题页与结算页（全屏布局）
  admin/            后台（独立布局 + 角色守卫）
  api/              auth / study / mistakes / settings / checkin / me / admin
  login/            登录页；change-password/ 强制改密页
components/
  layout/           导航与框架（DesktopNav / TabBar / AdminNav）
  study/            答题链路（StudyRunner / ResultActions / StartReview）
  admin/            后台业务组件（题库编辑、批量导入、账号管理）
  *.tsx             页面级组件（首页、错题本、设置、概念卡、个人中心、通用富文本）
lib/                鉴权、题库定义、判分与队列、导入与后台校验
prisma/
  schema.prisma     数据模型
  seed.ts           种子脚本（账号 / 题库 / 概念卡）
  data/cards.ts     概念卡数据
public/uploads/     题目图片（示例图为 SVG，位于 sample/）
scripts/            smoke.mjs 冒烟验收、reset-demo.mjs 清数据
docs/               冒烟验收报告、验收清单执行记录
middleware.ts       未登录跳转与 redirect 参数
```

---

## 六、设计规范落地

- 色板、圆角、间距按设计稿 token 写在 `tailwind.config.ts` 与 `app/globals.css`（`--paper/--primary/--seal/--ok-*/--bad-*`）
- 字体不依赖 CDN：使用 `Noto Serif SC / Songti SC / SimSun` 与 `Noto Sans SC / PingFang SC / Microsoft YaHei` 字体栈，离线可用、无 FOUT
- 只有 CSS transition（160–240ms ease-out），解析面板高度动画展开，无弹窗打断
- 断点：`<768px` 单列选项、Tab 固定底部并留 `safe-area`、题干 22px、表格横向滚动；`≥768px` 内容最大宽 960 居中
- 深色系统下仍强制浅色主题（`color-scheme: light`）
- 空态、加载骨架、图片失败占位、提交失败保留选择并提示重试

---

## 七、验收

```bash
npm run build && npm start        # 另开一个终端
BASE_URL=http://localhost:3000 npm run smoke
```

脚本覆盖冒烟 §2 与 §4 的主链路：登录与越权、设置持久化、开轮出题、判分、回插位置与现场、快照抗改题、结算、错题计数、学习/复习分流、复习连对 2 次掌握、账号隔离、导入校验/预览/提交/回滚、题目上下架、管理员自我保护。

最近一次结果：**59 项通过 / 0 项失败**，完整输出见 `docs/smoke-report.txt`。

如需人工复核，另附 `docs/验收清单-执行记录.md`（对照原始 180 条用例的抽样结论与未覆盖项说明）。

---

## 八、已知边界（首版有意未做）

1. **视频解析**：界面保留视频卡位，一律显示「视频待更新」，无内容源。
2. **图片上传**：题目图片通过路径引用（`public/uploads/...`），后台填路径即可；未做浏览器上传组件与 WebP 压缩转码。
3. **数据库**：本地/单机 SQLite（`prisma/dev.db`，已在 .gitignore）。要多实例部署请把 `prisma/schema.prisma` 的 provider 改成 `postgresql` 并换 `DATABASE_URL`。
4. **不做**：注册、找回密码、支付、社交、多班级/多机构、消息通知。
5. **实验题解析**：以「①②③」分步富文本呈现，未强制拆成「目的/原理/步骤/结论」标签块。
6. **排行榜**：按「今日新题答对题数」排名，仅展示昵称与分数；未做跨天/周榜。

---

## 九、仓库

代码托管：<https://github.com/john-BJ/bio-study>（`main` 分支）

仓库已按可直接提交的状态整理：`.gitignore` 排除 `node_modules`、`.next`、`.nextdev`、`.env`、本地数据库 `prisma/*.db` 与 `tsconfig.tsbuildinfo`，仅保留示例图 `public/uploads/sample`。克隆后按「一、快速开始」执行 `npm install && npm run setup && npm run dev` 即可得到同样的 6 个账号与 30 道示例题。

```bash
git clone https://github.com/john-BJ/bio-study.git
cd bio-study
```

## 十、许可

仅用于教学与学习演示。教材定位与人教版 2019 版一致，示例题目为自编内容。
