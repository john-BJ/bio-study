"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronRight, Minus, Plus, X } from "lucide-react";
import { COUNT_MAX, COUNT_MIN, COUNT_STEP, GRADES, MODES } from "@/lib/banks";
import type { ScopeBookNode } from "@/lib/textbook";

interface Settings {
  bank: string;
  grade: string;
  count: number;
  mode: string;
  scope: { books: string[]; chapters: string[]; kps: string[] };
  reviewScope: boolean;
}
interface BankItem {
  key: string;
  name: string;
  short: string;
  books: string[];
}

export default function SettingsClient({
  initial,
  banks,
  chapterTree,
  kps,
  checkinDays,
  today,
}: {
  initial: Settings;
  banks: BankItem[];
  chapterTree: ScopeBookNode[];
  kps: string[];
  checkinDays: string[];
  today: string;
}) {
  const router = useRouter();
  const [s, setS] = useState<Settings>(initial);
  const [bankOpen, setBankOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [scopeTab, setScopeTab] = useState<"books" | "chapters" | "kps">("chapters");

  useEffect(() => setS(initial), [initial]);

  const bank = banks.find((b) => b.key === s.bank) ?? banks[0];
  const modeHint = MODES.find((m) => m.key === s.mode)?.hint ?? "";

  async function save(patch: Partial<Settings>, opts: { refresh?: boolean } = {}) {
    const next = { ...s, ...patch } as Settings;
    setS(next);
    setSaving(true);
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setToast(data.error || "保存失败");
      setTimeout(() => setToast(""), 2200);
      return;
    }
    if (opts.refresh) router.refresh();
  }

  function setCount(n: number) {
    const clamped = Math.min(COUNT_MAX, Math.max(COUNT_MIN, Math.round(n / COUNT_STEP) * COUNT_STEP));
    save({ count: clamped });
  }

  function toggleScope(group: "books" | "chapters" | "kps", value: string) {
    const cur = s.scope[group];
    const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    save({ scope: { ...s.scope, [group]: next } });
  }

  const chapterSet = useMemo(() => new Set(s.scope.chapters), [s.scope.chapters]);

  const selectedQuestions = useMemo(
    () =>
      chapterTree.reduce(
        (n, b) => n + b.chapters.filter((c) => chapterSet.has(c.key)).reduce((m, c) => m + c.count, 0),
        0
      ),
    [chapterTree, chapterSet]
  );

  function toggleChapter(key: string) {
    const cur = s.scope.chapters;
    save({ scope: { ...s.scope, chapters: cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key] } });
  }

  function toggleBook(node: ScopeBookNode) {
    const keys = node.chapters.map((c) => c.key);
    const allOn = keys.length > 0 && keys.every((k) => chapterSet.has(k));
    const next = allOn
      ? s.scope.chapters.filter((k) => !keys.includes(k))
      : Array.from(new Set([...s.scope.chapters, ...keys]));
    save({ scope: { ...s.scope, chapters: next } });
  }

  const pct = ((s.count - COUNT_MIN) / (COUNT_MAX - COUNT_MIN)) * 100;

  /* --------- 签到表 --------- */
  const cal = useMemo(() => {
    const [y, m] = today.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const startWeekday = (first.getDay() + 6) % 7; // 周一为 0
    const cells: (number | null)[] = Array(startWeekday).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return { y, m, cells, daysInMonth };
  }, [today]);

  const checkedSet = new Set(checkinDays);
  const monthChecked = checkinDays.filter((d) => d.startsWith(today.slice(0, 7))).length;

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center gap-3">
        <button onClick={() => router.push("/")} aria-label="返回" className="text-ink">
          <ArrowLeft size={20} strokeWidth={1.6} />
        </button>
        <h1 className="font-serif text-[24px] font-bold">学习设置</h1>
        {saving && <span className="text-[11px] text-muted">保存中…</span>}
      </div>

      {/* 当前题库 */}
      <button onClick={() => setBankOpen(true)} className="card flex w-full items-center gap-3.5 p-3.5 text-left">
        <div className="mini-book" aria-hidden>
          <span>高中</span>
          <span>{bank.short.slice(0, 2)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium">{bank.name}</p>
          <p className="mt-0.5 truncate text-[12px] text-muted">{bank.books.join(" / ")}</p>
        </div>
        <span className="chip">{s.grade}</span>
        <ChevronRight size={16} className="text-[#B6B1A2]" />
      </button>

      {/* 年级 */}
      <section>
        <h2 className="mb-2 px-1 text-[15px] font-medium text-[#4A463C]">年级</h2>
        <div className="no-scrollbar flex gap-2 overflow-x-auto md:grid md:grid-cols-3">
          {GRADES.map((g) => (
            <button
              key={g}
              onClick={() => save({ grade: g })}
              className={`seg min-w-[88px] ${s.grade === g ? "seg-on" : ""}`}
            >
              {g}
            </button>
          ))}
        </div>
        <p className="mt-1.5 px-1 text-[12px] text-muted">年级只影响默认难度与排行榜分组，不限制可练题库</p>
      </section>

      {/* 题量 */}
      <section className="card p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-medium text-[#4A463C]">一次答题数</h2>
          <span className="text-[12px] text-muted">下一轮生效</span>
        </div>
        <div className="mt-4 flex items-center gap-5">
          <div className="min-w-0 flex-1">
            <input
              type="range"
              min={COUNT_MIN}
              max={COUNT_MAX}
              step={COUNT_STEP}
              value={s.count}
              onChange={(e) => setS({ ...s, count: Number(e.target.value) })}
              onMouseUp={(e) => setCount(Number((e.target as HTMLInputElement).value))}
              onTouchEnd={(e) => setCount(Number((e.target as HTMLInputElement).value))}
              onKeyUp={(e) => setCount(Number((e.target as HTMLInputElement).value))}
              style={{
                background: `linear-gradient(to right, #1E4A3D 0%, #1E4A3D ${pct}%, #E7E2D4 ${pct}%, #E7E2D4 100%)`,
              }}
            />
            <div className="mt-2 flex justify-between text-[11px] text-muted">
              <span>5</span>
              <span>30</span>
              <span>100</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={() => setCount(s.count - COUNT_STEP)}
              disabled={s.count <= COUNT_MIN}
              aria-label="减少 5 题"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-white text-ink disabled:opacity-35"
            >
              <Minus size={14} />
            </button>
            <span className="flex items-baseline gap-0.5 px-1">
              <span className="font-serif text-[24px] leading-none">{s.count}</span>
              <span className="text-[12px] text-muted">题</span>
            </span>
            <button
              onClick={() => setCount(s.count + COUNT_STEP)}
              disabled={s.count >= COUNT_MAX}
              aria-label="增加 5 题"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-white text-ink disabled:opacity-35"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* 学习模式 */}
      <section>
        <h2 className="mb-2 px-1 text-[15px] font-medium text-[#4A463C]">学习模式</h2>
        <div className="no-scrollbar flex gap-2 overflow-x-auto md:grid md:grid-cols-3">
          {MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => save({ mode: m.key })}
              className={`seg min-w-[96px] ${s.mode === m.key ? "seg-on" : ""}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 px-1 text-[12px] text-muted">{modeHint}</p>
      </section>

      {/* 章节范围 */}
      <section>
        <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
          <h2 className="text-[15px] font-medium text-[#4A463C]">章节范围</h2>
          <span className="text-[12px] text-muted">三种模式都只在此范围内出题</span>
        </div>
        <div className="card p-3.5">
          <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
            {(
              [
                ["chapters", "章节"],
                ["books", "教材"],
                ["kps", "知识点"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setScopeTab(k)}
                className={`rounded-full px-3 py-1 text-[12px] ${
                  scopeTab === k ? "bg-primary text-white" : "border border-line bg-white text-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {scopeTab === "chapters" ? (
            <div className="max-h-[320px] space-y-2 overflow-y-auto pr-0.5">
              <button
                onClick={() => save({ scope: { ...s.scope, chapters: [] } })}
                className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-[12px] ${
                  s.scope.chapters.length === 0
                    ? "border-primary bg-okbg text-primary"
                    : "border-line bg-white text-[#5A564B]"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-[4px] border ${
                    s.scope.chapters.length === 0 ? "border-primary bg-primary text-white" : "border-line"
                  }`}
                >
                  {s.scope.chapters.length === 0 && <Check size={11} strokeWidth={3} />}
                </span>
                全部章节
                <span className="ml-auto text-[11px] text-muted">
                  {chapterTree.reduce((n, b) => n + b.count, 0)} 题
                </span>
              </button>

              {chapterTree.map((book) => {
                const keys = book.chapters.map((c) => c.key);
                const on = keys.filter((k) => chapterSet.has(k)).length;
                const allOn = keys.length > 0 && on === keys.length;
                return (
                  <div key={book.book} className="rounded-lg border border-line bg-white">
                    <div className="flex items-center gap-2 border-b border-line px-3 py-2">
                      <button onClick={() => toggleBook(book)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
                            allOn ? "border-primary bg-primary text-white" : on > 0 ? "border-primary text-primary" : "border-line"
                          }`}
                        >
                          {allOn ? <Check size={11} strokeWidth={3} /> : on > 0 ? <span className="h-[2px] w-2 rounded bg-primary" /> : null}
                        </span>
                        <span className="truncate text-[13px] font-medium">{book.short}</span>
                        <span className="truncate text-[12px] text-muted">{book.title}</span>
                      </button>
                      <span className="shrink-0 text-[11px] text-muted">{book.count} 题</span>
                      <button onClick={() => toggleBook(book)} className="shrink-0 text-[11px] text-primary">
                        {allOn ? "取消" : "全选"}
                      </button>
                    </div>
                    <ul className="divide-y divide-line/70">
                      {book.chapters.map((c) => {
                        const picked = chapterSet.has(c.key);
                        return (
                          <li key={c.key}>
                            <button onClick={() => toggleChapter(c.key)} className="flex w-full items-center gap-2 px-3 py-2 text-left">
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
                                  picked ? "border-primary bg-primary text-white" : "border-line"
                                }`}
                              >
                                {picked && <Check size={11} strokeWidth={3} />}
                              </span>
                              <span className={`min-w-0 flex-1 truncate text-[13px] ${picked ? "text-primary" : "text-[#4A463C]"}`}>
                                {c.chapter}
                              </span>
                              <span className="shrink-0 text-[11px] text-muted">{c.count} 题</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
              {chapterTree.length === 0 && <p className="text-[12px] text-muted">该题库暂无可选章节</p>}
            </div>
          ) : (
            <div className="flex max-h-[220px] flex-wrap gap-2 overflow-y-auto">
              {(scopeTab === "books" ? bank.books : kps).map((v) => {
                const on = s.scope[scopeTab].includes(v);
                return (
                  <button
                    key={v}
                    onClick={() => toggleScope(scopeTab, v)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[12px] transition-colors ${
                      on ? "border-primary bg-primary text-white" : "border-line bg-white text-[#5A564B]"
                    }`}
                  >
                    {v.replace("｜", " · ")}
                  </button>
                );
              })}
              {(scopeTab === "books" ? bank.books : kps).length === 0 && (
                <p className="text-[12px] text-muted">该题库暂无可选范围</p>
              )}
            </div>
          )}

          <p className="mt-2 text-[12px] text-muted">
            {s.scope.chapters.length || s.scope.books.length || s.scope.kps.length
              ? `已选 ${s.scope.chapters.length} 章${s.scope.books.length ? `、${s.scope.books.length} 册` : ""}${
                  s.scope.kps.length ? `、${s.scope.kps.length} 个知识点` : ""
                }${s.scope.chapters.length ? `，共 ${selectedQuestions} 题` : ""}`
              : "未选 = 全库出题，随时可回来收窄范围"}
          </p>

          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-line bg-white px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[13px] font-medium">复习也按此范围</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                {s.reviewScope
                  ? "开启：复习只抽所选范围内的到期题"
                  : "关闭：复习仍按全库到期队列抽取"}
              </p>
            </div>
            <button
              role="switch"
              aria-checked={s.reviewScope}
              aria-label="复习也按章节范围"
              onClick={() => save({ reviewScope: !s.reviewScope })}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                s.reviewScope ? "bg-primary" : "bg-[#E7E2D4]"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${
                  s.reviewScope ? "left-[22px]" : "left-0.5"
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* 签到表 */}
      <section className="card p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-medium text-[#4A463C]">签到表</h2>
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-muted">已签 {monthChecked} 天</span>
            <span className="text-[13px] text-muted">
              {cal.y} / {String(cal.m).padStart(2, "0")}
            </span>
          </div>
        </div>
        <div className="mt-3 border-t border-line pt-3">
          <div className="grid grid-cols-7 pb-1.5 text-center text-[12px] text-muted">
            {["一", "二", "三", "四", "五", "六", "日"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1">
            {cal.cells.map((d, i) => {
              if (!d) return <span key={`e${i}`} className="h-10" />;
              const key = `${cal.y}-${String(cal.m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
              const isToday = key === today;
              const isChecked = checkedSet.has(key);
              const isFuture = key > today;
              return (
                <span key={key} className="flex h-10 items-center justify-center">
                  <span
                    className={`flex h-[28px] w-[28px] items-center justify-center rounded-full text-[14px] ${
                      isChecked
                        ? "bg-primary text-white"
                        : isToday
                          ? "border border-primary font-bold text-primary"
                          : isFuture
                            ? "text-[#C9C4B5]"
                            : "text-[#5A564B]"
                    }`}
                  >
                    {d}
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      </section>

      <div className="pt-1 text-center">
        <button
          onClick={async () => {
            if (!confirm("恢复默认设置？题库、年级、题量、模式、章节范围都会回到初始值。")) return;
            const res = await fetch("/api/settings", { method: "POST" });
            const data = await res.json();
            setS(data);
            router.refresh();
            setToast("已恢复默认");
            setTimeout(() => setToast(""), 1800);
          }}
          className="btn-text"
        >
          恢复默认
        </button>
      </div>

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink/90 px-4 py-2 text-[13px] text-white md:bottom-8">
          {toast}
        </div>
      )}

      {bankOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 px-4 pb-4 md:items-center md:pb-0"
          onClick={() => setBankOpen(false)}
        >
          <div
            className="w-full max-w-[420px] rounded-card border border-line bg-card p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-[17px] font-bold">选择题库</h2>
              <button onClick={() => setBankOpen(false)} aria-label="关闭" className="text-muted">
                <X size={18} />
              </button>
            </div>
            <ul className="space-y-2">
              {banks.map((b) => (
                <li key={b.key}>
                  <button
                    onClick={() => {
                      setBankOpen(false);
                      save({ bank: b.key, grade: b.key.startsWith("ele") ? "高二" : "高一" }, { refresh: true });
                    }}
                    className={`w-full rounded-[12px] border px-3.5 py-3 text-left ${
                      b.key === s.bank ? "border-okline bg-okbg" : "border-line bg-white hover:border-[#D8D2C2]"
                    }`}
                  >
                    <p className="text-[14px] font-medium">{b.name}</p>
                    <p className="mt-0.5 truncate text-[12px] text-muted">{b.books.join(" / ")}</p>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
