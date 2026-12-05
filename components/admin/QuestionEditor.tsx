"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import RichText from "@/components/RichText";
import { BANKS, DIFFICULTY } from "@/lib/banks";
import { TEXTBOOK_MAP } from "@/lib/textbook";

const LETTERS = ["A", "B", "C", "D"];

interface Opt {
  key: string;
  text: string;
  note: string;
}

interface Form {
  bank: string;
  book: string;
  chapter: string;
  section: string;
  knowledgePoints: string;
  type: string;
  question: string;
  stem: string;
  explain: string;
  context: string;
  source: string;
  difficulty: number;
  status: string;
  imagesText: string;
  options: Opt[];
  answer: string[];
  distractors: Record<string, string>;
}

const EMPTY: Form = {
  bank: "req_theory",
  book: BANKS[0].books[0],
  chapter: "",
  section: "",
  knowledgePoints: "",
  type: "single",
  question: "下列叙述正确的是",
  stem: "",
  explain: "",
  context: "",
  source: "自编",
  difficulty: 1,
  status: "published",
  imagesText: "",
  options: LETTERS.map((k) => ({ key: k, text: "", note: "" })),
  answer: [],
  distractors: {},
};

export default function QuestionEditor() {
  const router = useRouter();
  const search = useSearchParams();
  const id = search.get("id");

  const [f, setF] = useState<Form>(EMPTY);
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState("");
  const [errors, setErrors] = useState<{ field: string; message: string }[]>([]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const res = await fetch(`/api/admin/questions?id=${id}`);
      const data = await res.json();
      if (res.ok && data.row) {
        const r = data.row;
        setF({
          bank: r.bank,
          book: r.book,
          chapter: r.chapter,
          section: r.section,
          knowledgePoints: JSON.parse(r.knowledgePoints || "[]").join("；"),
          type: r.type,
          question: r.question,
          stem: r.stem,
          explain: r.explain,
          context: r.context,
          source: r.source,
          difficulty: r.difficulty,
          status: r.status,
          imagesText: (JSON.parse(r.images || "[]") as { src: string; alt: string }[])
            .map((i) => `${i.src}|${i.alt}`)
            .join("\n"),
          options: (JSON.parse(r.options || "[]") as { key: string; text: string; note?: string }[]).map((o) => ({
            key: o.key,
            text: o.text,
            note: o.note ?? "",
          })),
          answer: JSON.parse(r.answer || "[]"),
          distractors: JSON.parse(r.distractors || "{}"),
        });
      }
      setLoading(false);
    })();
  }, [id]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((prev) => ({ ...prev, [k]: v }));

  const activeOptions = f.options.filter((o) => o.text.trim());

  const previewOrder = useMemo(() => activeOptions.map((o) => o.key), [activeOptions]);

  async function save(status?: string) {
    setSaving(status ?? "save");
    setErrors([]);
    const payload = {
      ...(id ? { id } : {}),
      bank: f.bank,
      book: f.book,
      chapter: f.chapter,
      section: f.section,
      knowledgePoints: f.knowledgePoints.split(/[;；,，]/).map((s) => s.trim()).filter(Boolean),
      type: f.type,
      question: f.question,
      stem: f.stem,
      explain: f.explain,
      context: f.context,
      source: f.source,
      difficulty: f.difficulty,
      status: status ?? f.status,
      images: f.imagesText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [src, ...alt] = line.split("|");
          return { src: src.trim(), alt: (alt.join("|") || "题图").trim() };
        }),
      options: activeOptions.map((o) => ({ key: o.key, text: o.text, note: o.note || undefined })),
      answer: f.answer,
      distractors: Object.fromEntries(Object.entries(f.distractors).filter(([, v]) => v?.trim())),
    };

    const res = await fetch("/api/admin/questions", {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { ...payload, action: "update" } : payload),
    });
    const data = await res.json();
    setSaving("");
    if (!res.ok) {
      setErrors(data.fields ?? [{ field: "form", message: data.error || "保存失败" }]);
      return;
    }
    router.push("/admin/questions");
    router.refresh();
  }

  const errFor = (field: string) => errors.find((e) => e.field === field)?.message;

  if (loading) return <div className="card h-[420px] animate-pulse" />;

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <button onClick={() => router.push("/admin/questions")} aria-label="返回" className="text-ink">
          <ArrowLeft size={20} strokeWidth={1.6} />
        </button>
        <div className="flex-1">
          <h1 className="font-serif text-[22px] font-bold">{id ? `编辑题目 ${id}` : "新建题目"}</h1>
          <p className="text-[12px] text-muted">左侧编辑，右侧实时预览（学生端样式）</p>
        </div>
        <button onClick={() => save("draft")} disabled={!!saving} className="btn-ghost px-3 py-2 text-[13px]">
          存为草稿
        </button>
        <button onClick={() => save()} disabled={!!saving} className="btn-primary px-4 py-2 text-[13px]">
          {saving && <Loader2 size={14} className="animate-spin" />}
          <Save size={14} strokeWidth={1.7} />
          保存并发布
        </button>
      </header>

      {errors.length > 0 && (
        <div className="rounded-lg bg-badbg px-4 py-3 text-[13px] text-badicon">
          <p className="font-medium">保存失败：</p>
          <ul className="mt-1 space-y-0.5">
            {errors.map((e, i) => (
              <li key={i}>· {e.message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
        <div className="space-y-3">
          <div className="card grid grid-cols-2 gap-3 p-4">
            <Field label="题库">
              <select
                value={f.bank}
                onChange={(e) => {
                  const b = BANKS.find((x) => x.key === e.target.value)!;
                  setF((prev) => ({ ...prev, bank: b.key, book: b.books[0] }));
                }}
                className={input}
              >
                {BANKS.map((b) => (
                  <option key={b.key} value={b.key}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="册">
              <select
                value={f.book}
                onChange={(e) => {
                  const book = e.target.value;
                  const first = TEXTBOOK_MAP[book]?.chapters[0];
                  setF((prev) => ({ ...prev, book, chapter: first?.name ?? "", section: "" }));
                }}
                className={input}
              >
                {(BANKS.find((b) => b.key === f.bank)?.books ?? []).map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="章（教材目录）">
              <select
                value={f.chapter}
                onChange={(e) => setF((prev) => ({ ...prev, chapter: e.target.value, section: "" }))}
                className={input}
              >
                <option value="">请选择章节</option>
                {(TEXTBOOK_MAP[f.book]?.chapters ?? []).map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
                {f.chapter &&
                  !(TEXTBOOK_MAP[f.book]?.chapters ?? []).some((c) => c.name === f.chapter) && (
                    <option value={f.chapter}>{f.chapter}（未归类，建议改选目录章节）</option>
                  )}
              </select>
            </Field>
            <Field label="节（可手填实验名）">
              <input
                value={f.section}
                list="section-options"
                onChange={(e) => set("section", e.target.value)}
                className={input}
                placeholder="第2节 主动运输与胞吞胞吐"
              />
              <datalist id="section-options">
                {(TEXTBOOK_MAP[f.book]?.chapters.find((c) => c.name === f.chapter)?.sections ?? []).map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </Field>
            <Field label="知识点（分号分隔）">
              <input value={f.knowledgePoints} onChange={(e) => set("knowledgePoints", e.target.value)} className={input} placeholder="物质跨膜运输;载体蛋白" />
            </Field>
            <Field label="题型">
              <select value={f.type} onChange={(e) => set("type", e.target.value)} className={input}>
                <option value="single">单选</option>
                <option value="multiple">不定项</option>
                <option value="judge">判断</option>
                <option value="exp">实验分析</option>
                <option value="chart">图表分析</option>
              </select>
            </Field>
          </div>

          <div className="card space-y-3 p-4">
            <Field label="题干（支持 **术语**、H~2~O、CO^2^、![](图片)、|表格|）">
              <textarea
                value={f.stem}
                onChange={(e) => set("stem", e.target.value)}
                rows={5}
                className={`${input} leading-relaxed`}
                placeholder="葡萄糖进入红细胞时，需要**载体蛋白**协助，但不消耗 ATP……"
              />
            </Field>
            <Field label="提问句">
              <input value={f.question} onChange={(e) => set("question", e.target.value)} className={input} />
            </Field>
          </div>

          <div className="card space-y-2 p-4">
            <p className="text-[13px] font-medium text-[#4A463C]">选项（勾选正确答案）</p>
            {f.options.map((o, i) => (
              <div key={o.key} className="grid grid-cols-[28px_1fr_1fr_28px] items-center gap-2">
                <span className="text-center text-[13px] font-medium">{o.key}</span>
                <input
                  value={o.text}
                  onChange={(e) => {
                    const next = [...f.options];
                    next[i] = { ...o, text: e.target.value };
                    set("options", next);
                  }}
                  placeholder="选项内容"
                  className={input}
                />
                <input
                  value={o.note}
                  onChange={(e) => {
                    const next = [...f.options];
                    next[i] = { ...o, note: e.target.value };
                    set("options", next);
                  }}
                  placeholder="副文案（可选）"
                  className={input}
                />
                <input
                  type="checkbox"
                  checked={f.answer.includes(o.key)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? f.type === "multiple"
                        ? [...f.answer, o.key]
                        : [o.key]
                      : f.answer.filter((k) => k !== o.key);
                    set("answer", next);
                  }}
                  className="h-4 w-4 accent-[#1E4A3D]"
                />
              </div>
            ))}
            <p className="text-[11px] text-muted">单选题勾选多个时以后一次勾选为准；选项留空视为不启用</p>
          </div>

          <div className="card space-y-3 p-4">
            <Field label="正解说明（可分行、用 ①②③ 分步）">
              <textarea value={f.explain} onChange={(e) => set("explain", e.target.value)} rows={4} className={input} />
            </Field>
            <Field label="其他项错因（对应 A/B/C/D）">
              <div className="space-y-1.5">
                {LETTERS.map((k) => (
                  <div key={k} className="flex items-center gap-2">
                    <span className="w-4 text-[13px]">{k}</span>
                    <input
                      value={f.distractors[k] ?? ""}
                      onChange={(e) => set("distractors", { ...f.distractors, [k]: e.target.value })}
                      className={input}
                      placeholder="只讲错因，不复述选项"
                    />
                  </div>
                ))}
              </div>
            </Field>
            <Field label="情境材料 / 教材原文">
              <textarea value={f.context} onChange={(e) => set("context", e.target.value)} rows={2} className={input} />
            </Field>
            <Field label="图片（每行：路径|说明）">
              <textarea
                value={f.imagesText}
                onChange={(e) => set("imagesText", e.target.value)}
                rows={2}
                className={`${input} font-mono text-[12px]`}
                placeholder="/uploads/sample/cell.svg|植物细胞结构示意图"
              />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="难度">
                <select value={f.difficulty} onChange={(e) => set("difficulty", Number(e.target.value))} className={input}>
                  {[1, 2, 3].map((d) => (
                    <option key={d} value={d}>
                      {DIFFICULTY[d]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="来源">
                <input value={f.source} onChange={(e) => set("source", e.target.value)} className={input} />
              </Field>
              <Field label="状态">
                <select value={f.status} onChange={(e) => set("status", e.target.value)} className={input}>
                  <option value="published">已发布</option>
                  <option value="draft">草稿</option>
                </select>
              </Field>
            </div>
          </div>
        </div>

        {/* 实时预览 */}
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <p className="mb-2 px-1 text-[12px] text-muted">学生端预览</p>
          <div className="card p-5">
            <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
              <span>{DIFFICULTY[f.difficulty]}</span>
              <span>·</span>
              <span>{f.book}</span>
              <span>·</span>
              <span className="truncate">{f.knowledgePoints.split(/[;；]/)[0] || "知识点"}</span>
            </div>
            <div className="stem-serif preview text-ink">
              {f.stem ? <RichText text={f.stem} highlight /> : <p className="text-muted">题干预览</p>}
            </div>
            {f.imagesText
              .split("\n")
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line, i) => {
                const [src, ...alt] = line.split("|");
                return (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={i}
                    src={src.trim()}
                    alt={(alt.join("|") || "题图").trim()}
                    className="mx-auto mt-2 max-h-[180px] rounded-lg border border-line object-contain"
                  />
                );
              })}
            <p className="mt-3 text-[14px] font-medium">{f.question}</p>
            <div className="mt-3 grid gap-2">
              {previewOrder.map((k, i) => {
                const o = activeOptions.find((x) => x.key === k)!;
                return (
                  <div key={k} className="opt">
                    <span className="opt-letter">{"ABCDE"[i]}</span>
                    <span className="flex-1">
                      <span className="block text-[14px]">{o.text}</span>
                      {o.note && <span className="text-[12px] text-muted">{o.note}</span>}
                    </span>
                  </div>
                );
              })}
              {previewOrder.length === 0 && <p className="text-[13px] text-muted">填写选项后显示</p>}
            </div>
            <p className="mt-3 text-[11px] text-muted">
              正确答案：{f.answer.length ? f.answer.join("、") : "未设置"} · 学生端会按 optionOrder 打乱显示顺序
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

const input =
  "w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] text-[#5A564B]">{label}</span>
      {children}
    </label>
  );
}
