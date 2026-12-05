"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Loader2, RotateCcw, Trash2, X } from "lucide-react";
import RichText from "@/components/RichText";
import { BANKS, BANK_MAP, TYPE_LABEL } from "@/lib/banks";
import { bookShort } from "@/lib/textbook";
import { fmt, plainText } from "@/lib/questions";

interface Item {
  id: string;
  questionId: string;
  bank: string;
  status: string;
  wrongCount: number;
  lastWrongAt: string;
  knowledgePoints: string[];
  book: string;
  chapter: string;
  type: string;
  stem: string;
  question: string;
  images: { src: string; alt: string }[];
  options: { key: string; text: string; note?: string }[];
  answer: string[];
  explain: string;
  distractors: Record<string, string>;
  context: string;
  source: string;
  section: string;
  optionOrder: string[];
}

const STATUS_LABEL: Record<string, string> = {
  active: "未订正",
  corrected: "已订正",
  mastered: "已掌握",
  removed: "已移出",
};

const LETTERS = "ABCDE";

function orderedOptions(item: Item) {
  const map = new Map(item.options.map((o) => [o.key, o]));
  const order = item.optionOrder?.length ? item.optionOrder : item.options.map((o) => o.key);
  return order
    .map((k, i) => {
      const o = map.get(k);
      return o ? { ...o, letter: LETTERS[i] ?? "?" } : null;
    })
    .filter((x): x is { key: string; text: string; note?: string; letter: string } => !!x);
}

export default function MistakesClient() {
  const [items, setItems] = useState<Item[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("default");
  const [bank, setBank] = useState("");
  const [time, setTime] = useState("0");
  const [sort, setSort] = useState("recent");
  const [openId, setOpenId] = useState<string | null>(null);
  const [redo, setRedo] = useState<{ item: Item; selected: string[]; result: null | { correct: boolean; answer: string[] } } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams({ status, sort, time });
    if (bank) qs.set("bank", bank);
    const res = await fetch(`/api/mistakes?${qs.toString()}`, { cache: "no-store" });
    const data = await res.json();
    setItems(data.items ?? []);
    setCounts(data.counts ?? {});
    setLoading(false);
  }, [status, bank, time, sort]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(item: Item) {
    if (!confirm("移出后不再出现在错题本与复习中（30 天内可恢复）。确定移出？")) return;
    setBusy(true);
    await fetch("/api/mistakes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: item.questionId, action: "remove" }),
    });
    setBusy(false);
    setOpenId(null);
    load();
  }

  async function submitRedo() {
    if (!redo || !redo.selected.length) return;
    setBusy(true);
    const res = await fetch("/api/mistakes/redo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: redo.item.questionId, selected: redo.selected }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      alert(data.error || "提交失败，请重试");
      return;
    }
    setRedo({ ...redo, result: { correct: data.correct, answer: data.answer } });
    load();
  }

  const total = (counts.active ?? 0) + (counts.corrected ?? 0);

  return (
    <div className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="font-serif text-[26px] font-bold">错题本</h1>
        <span className="text-[12px] text-muted">
          未订正 {counts.active ?? 0} · 已订正 {counts.corrected ?? 0}
        </span>
      </header>

      {/* 筛选 */}
      <div className="space-y-2">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {[
            ["default", "默认"],
            ["active", "未订正"],
            ["corrected", "已订正"],
            ["mastered", "已掌握"],
            ["all", "全部"],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setStatus(k)}
              className={`shrink-0 rounded-full border px-3 py-1 text-[12px] ${
                status === k ? "border-primary bg-primary text-white" : "border-line bg-white text-[#5A564B]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={bank}
            onChange={(e) => setBank(e.target.value)}
            className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[12px] text-[#5A564B] outline-none"
          >
            <option value="">全部题库</option>
            {BANKS.map((b) => (
              <option key={b.key} value={b.key}>
                {b.short}
              </option>
            ))}
          </select>
          <select
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[12px] text-[#5A564B] outline-none"
          >
            <option value="0">全部时间</option>
            <option value="7">最近 7 天</option>
            <option value="30">最近 30 天</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[12px] text-[#5A564B] outline-none"
          >
            <option value="recent">最近错误</option>
            <option value="count">错得最多</option>
          </select>
          {loading && <Loader2 size={14} className="animate-spin text-muted" />}
        </div>
      </div>

      {!loading && items.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <p className="text-[15px]">{total === 0 ? "还没有错题，去练几题吧" : "当前筛选下没有记录"}</p>
          <p className="text-[12px] text-muted">答错的题会自动出现在这里，并保留当时的题干与解析</p>
          <Link href="/" className="btn-primary mt-1">
            开始学习
          </Link>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const opened = openId === item.id;
            const opts = orderedOptions(item);
            return (
              <li key={item.id} className="card overflow-hidden">
                <div className="p-4">
                  <button
                    onClick={() => setOpenId(opened ? null : item.id)}
                    className="flex w-full items-start gap-3 text-left"
                  >
                    {item.images?.[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.images[0].src}
                        alt={item.images[0].alt}
                        className="h-12 w-12 shrink-0 rounded-md border border-line object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[14px] leading-relaxed text-ink">{plainText(item.stem)}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                        <span>错误 {item.wrongCount} 次</span>
                        <span className="text-[#D8D2C2]">·</span>
                        <span>最近 {fmt(item.lastWrongAt)}</span>
                        {item.status !== "active" && (
                          <>
                            <span className="text-[#D8D2C2]">·</span>
                            <span className={item.status === "mastered" ? "text-okicon" : ""}>
                              {STATUS_LABEL[item.status]}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {item.knowledgePoints.slice(0, 3).map((k) => (
                          <span key={k} className="chip">
                            {k}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ChevronDown
                      size={16}
                      className={`mt-1 shrink-0 text-[#B6B1A2] transition-transform ${opened ? "rotate-180" : ""}`}
                    />
                  </button>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[11px] text-muted" title={`${item.book} ${item.chapter}`}>
                      {BANK_MAP[item.bank]?.short ?? item.bank} · {TYPE_LABEL[item.type] ?? "单选"} · {bookShort(item.book)}
                      {item.chapter ? ` · ${item.chapter}` : ""}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setRedo({ item, selected: [], result: null })}
                        className="inline-flex items-center gap-1 text-[13px] text-primary"
                      >
                        <RotateCcw size={13} strokeWidth={1.7} />
                        重做
                      </button>
                      {item.status !== "removed" && (
                        <button
                          onClick={() => remove(item)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-seal"
                        >
                          <Trash2 size={13} strokeWidth={1.7} />
                          移出
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {opened && (
                  <div className="border-t border-line bg-inner px-4 py-3.5">
                    <div className="text-[14px] leading-relaxed">
                      <RichText text={item.stem} highlight />
                    </div>
                    <p className="mt-2 text-[13px] font-medium">{item.question ?? ""}</p>
                    <ul className="mt-2 space-y-1.5">
                      {opts.map((o) => {
                        const right = item.answer.includes(o.key);
                        return (
                          <li
                            key={o.key}
                            className={`flex gap-2 rounded-md px-2 py-1.5 text-[13px] ${
                              right ? "bg-okbg text-okicon" : "text-[#4A463C]"
                            }`}
                          >
                            <span className="shrink-0 font-medium">{o.letter}</span>
                            <span>{o.text}</span>
                            {right && <Check size={13} className="mt-1 shrink-0" />}
                          </li>
                        );
                      })}
                    </ul>
                    <div className="mt-2.5 rounded-[10px] bg-white/70 p-3">
                      <p className="mb-1 text-[12px] font-medium text-primary">解析</p>
                      <RichText text={item.explain} />
                    </div>
                    {item.context && (
                      <p className="mt-2 text-[12px] leading-relaxed text-muted">
                        教材原文：{item.context}
                        <span className="ml-1">
                          ——《{item.book}》{item.chapter}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* 重做弹层 */}
      {redo && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 px-0 pb-0 md:items-center md:px-4">
          <div className="max-h-[88vh] w-full max-w-[560px] overflow-y-auto rounded-t-card border border-line bg-card p-4 md:rounded-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-[17px] font-bold">单题重做</h2>
              <button onClick={() => setRedo(null)} aria-label="关闭" className="text-muted">
                <X size={18} />
              </button>
            </div>
            <RichText text={redo.item.stem} highlight />
            <p className="mt-2 text-[14px] font-medium">{redo.item.question}</p>
            <div className="mt-3 space-y-2">
              {orderedOptions(redo.item).map((o) => {
                const chosen = redo.selected.includes(o.key);
                const right = redo.result?.answer.includes(o.key);
                const wrong = redo.result && chosen && !right;
                return (
                  <button
                    key={o.key}
                    disabled={!!redo.result}
                    onClick={() => setRedo({ ...redo, selected: [o.key] })}
                    className={`w-full text-left ${
                      redo.result
                        ? right
                          ? "opt opt-locked opt-correct"
                          : wrong
                            ? "opt opt-locked opt-wrong"
                            : "opt opt-locked"
                        : chosen
                          ? "opt opt-selected"
                          : "opt"
                    }`}
                  >
                    <span className="opt-letter">{o.letter}</span>
                    <span className="flex-1 text-[14px]">{o.text}</span>
                  </button>
                );
              })}
            </div>
            {redo.result && (
              <div
                className="mt-3 rounded-[10px] p-3"
                style={{ background: redo.result.correct ? "var(--ok-panel)" : "var(--bad-panel)" }}
              >
                <p className={`text-[14px] font-medium ${redo.result.correct ? "text-primary" : "text-badicon"}`}>
                  {redo.result.correct ? "答对了。" : "这一处，再留意一下。"}
                </p>
                <RichText text={redo.item.explain} className="mt-1.5" />
              </div>
            )}
            <div className="mt-4 flex gap-2">
              {!redo.result ? (
                <button onClick={submitRedo} disabled={busy || !redo.selected.length} className="btn-primary flex-1">
                  {busy && <Loader2 size={15} className="animate-spin" />}
                  提交
                </button>
              ) : (
                <button onClick={() => setRedo(null)} className="btn-primary flex-1">
                  完成
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">单题重做不占题量、不计入排行榜</p>
          </div>
        </div>
      )}
    </div>
  );
}
