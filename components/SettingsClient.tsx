"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { COUNT_MAX, COUNT_MIN, COUNT_STEP, GRADES, MODES } from "@/lib/banks";

interface Settings {
  bank: string;
  grade: string;
  count: number;
  mode: string;
  scope: { books: string[]; chapters: string[]; kps: string[] };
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
  chapters,
  kps,
  checkinDays,
  today,
}: {
  initial: Settings;
  banks: BankItem[];
  chapters: string[];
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

        {s.mode === "topic" && (
          <div className="card mt-3 p-3.5">
            <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
              {(
                [
                  ["chapters", "章节"],
                  ["books", "册"],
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
            <div className="flex max-h-[220px] flex-wrap gap-2 overflow-y-auto">
              {(scopeTab === "books" ? bank.books : scopeTab === "chapters" ? chapters : kps).map((v) => {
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
              {(scopeTab === "books" ? bank.books : scopeTab === "chapters" ? chapters : kps).length === 0 && (
                <p className="text-[12px] text-muted">该题库暂无可选范围</p>
              )}
            </div>
            {!s.scope.books.length && !s.scope.chapters.length && !s.scope.kps.length && (
              <p className="mt-2 text-[12px] text-badicon">请至少选择 1 个范围，否则无法开始专项学</p>
            )}
          </div>
        )}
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
            if (!confirm("恢复默认设置？题库、年级、题量、模式都会回到初始值。")) return;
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
