"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronDown, Loader2, X } from "lucide-react";
import type { ScopeBookNode } from "@/lib/textbook";

interface BankItem {
  key: string;
  name: string;
  short: string;
  books: string[];
}

export default function HomeHero({
  bank,
  bankName,
  bookLabel,
  modeLabel,
  mode,
  count,
  todayLearned,
  remaining,
  total,
  banks,
  chapterTree,
  chapterKeys,
  rangeText,
}: {
  bank: string;
  bankName: string;
  bookLabel: string;
  modeLabel: string;
  mode: string;
  count: number;
  todayLearned: number;
  remaining: number;
  total: number;
  difficulty: string;
  banks: BankItem[];
  chapterTree: ScopeBookNode[];
  chapterKeys: string[];
  rangeText: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [switching, setSwitching] = useState(false);

  const [rangeOpen, setRangeOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(chapterKeys);
  const [saving, setSaving] = useState(false);
  const [rangeErr, setRangeErr] = useState("");

  const empty = total === 0;
  const finished = remaining === 0 && total > 0;
  const ranged = chapterKeys.length > 0;

  const draftSet = useMemo(() => new Set(draft), [draft]);
  const draftCount = useMemo(() => {
    let n = 0;
    chapterTree.forEach((b) => b.chapters.forEach((c) => draftSet.has(c.key) && (n += c.count)));
    return n;
  }, [chapterTree, draftSet]);

  function openRange() {
    setDraft(chapterKeys);
    setRangeErr("");
    setRangeOpen(true);
  }

  function toggleChapter(key: string) {
    setDraft((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  }

  function toggleBook(book: ScopeBookNode) {
    const keys = book.chapters.map((c) => c.key);
    const allOn = keys.every((k) => draftSet.has(k));
    setDraft((cur) => (allOn ? cur.filter((k) => !keys.includes(k)) : Array.from(new Set([...cur, ...keys]))));
  }

  async function saveRange(start: boolean) {
    setRangeErr("");
    setSaving(true);
    const scope = { books: [], chapters: draft, kps: [] };

    if (!start) {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope }),
      });
      setSaving(false);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setRangeErr(data.error || "保存失败");
        return;
      }
      setRangeOpen(false);
      router.refresh();
      return;
    }

    const res = await fetch("/api/study/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "learn", scope }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setRangeErr(data.error || "无法开始，请稍后重试");
      return;
    }
    if (data.resumed && data.sessionId) {
      setRangeOpen(false);
      router.push(`/study?s=${data.sessionId}`);
      return;
    }
    setRangeOpen(false);
    router.push(`/study?s=${data.sessionId}`);
  }

  async function start() {
    setErr("");
    setLoading(true);
    const res = await fetch("/api/study/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "learn" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoading(false);
      setErr(data.error || "无法开始，请稍后重试");
      return;
    }
    router.push(`/study?s=${data.sessionId}`);
  }

  async function switchBank(key: string) {
    setSwitching(true);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bank: key }),
    });
    setSwitching(false);
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <section className="card overflow-hidden">
        <div className="grid md:grid-cols-[40%_60%]">
          <div className="relative flex items-center justify-center gap-4 bg-inner px-6 py-6 md:py-8">
            <div className="flex flex-col items-center">
              <div className="book3d">
                <div className="book-spine" />
                <div className="book-face">
                  <span className="book-title">高中必修</span>
                  <span className="book-sub">理论</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setOpen(true)}
              className="absolute bottom-3 right-4 text-[12px] text-muted transition-colors hover:text-primary md:static md:mt-2 md:self-end"
            >
              切换题库 →
            </button>
          </div>

          <div className="flex flex-col justify-between p-5 md:p-7">
            <div>
              <span className="label-meta">{modeLabel}</span>
              <h1 className="mt-1.5 font-serif text-[28px] font-bold leading-none">学习</h1>
              <p className="mt-2 text-[12px] text-muted">
                {bankName} · 共 {total} 题
                {remaining < total && remaining > 0 ? ` · 该范围仅剩 ${remaining} 题未做` : ""}
              </p>

              <button
                onClick={openRange}
                className={`mt-2.5 flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] transition-colors ${
                  ranged
                    ? "border-primary/40 bg-okbg text-primary"
                    : "border-line bg-white text-[#5A564B] hover:border-[#D8D2C2]"
                }`}
              >
                <span className="shrink-0 text-muted">章节范围</span>
                <span className="truncate font-medium">{ranged ? rangeText : "全部章节"}</span>
                {ranged && <span className="shrink-0 text-[11px] text-muted">{total} 题</span>}
                <ChevronDown size={13} className="shrink-0" />
              </button>
            </div>

            <div className="mt-5 flex items-end gap-8 border-t border-line pt-4">
              <div>
                <p className="font-serif text-[26px] leading-none text-ink">{todayLearned}</p>
                <p className="mt-1 text-[12px] text-muted">今日已学</p>
              </div>
              <div>
                <p className="font-serif text-[26px] leading-none text-ink">{Math.min(count, remaining || count)}</p>
                <p className="mt-1 text-[12px] text-muted">本轮题量</p>
              </div>
            </div>

            <div className="mt-5">
              {empty ? (
                <>
                  <button disabled className="btn-primary w-full py-3">
                    {ranged ? "该章节范围暂无题目" : "该题库暂无题目"}
                  </button>
                  <p className="mt-2 text-center text-[12px] text-muted">
                    {ranged ? "换一个章节范围，或切换到全部章节" : "请联系管理员导入题目"}
                  </p>
                </>
              ) : finished ? (
                <>
                  <button disabled className="btn-primary w-full py-3">
                    {ranged ? "所选章节已全部练完" : "该题库已全部练完"}
                  </button>
                  <button
                    onClick={() => router.push("/review")}
                    className="mt-2 w-full py-2 text-[13px] text-primary underline underline-offset-4"
                  >
                    去复习 →
                  </button>
                </>
              ) : (
                <button onClick={start} disabled={loading} className="btn-primary w-full py-3">
                  {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                  {loading ? "出题中" : "开始学习"}
                  {!loading && <ArrowRight size={16} strokeWidth={1.8} />}
                </button>
              )}
              {err && <p className="mt-2 text-center text-[12px] text-badicon">{err}</p>}
            </div>
          </div>
        </div>
      </section>

      {/* 切换题库 */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 px-4 pb-4 md:items-center md:pb-0"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-[420px] rounded-card border border-line bg-card p-4 shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-[17px] font-bold">切换题库</h2>
              <button onClick={() => setOpen(false)} aria-label="关闭" className="text-muted">
                <X size={18} />
              </button>
            </div>
            <ul className="space-y-2">
              {banks.map((b) => (
                <li key={b.key}>
                  <button
                    onClick={() => switchBank(b.key)}
                    disabled={switching}
                    className={`w-full rounded-[12px] border px-3.5 py-3 text-left transition-colors ${
                      b.key === bank ? "border-okline bg-okbg" : "border-line bg-white hover:border-[#D8D2C2]"
                    }`}
                  >
                    <p className="text-[14px] font-medium">{b.name}</p>
                    <p className="mt-0.5 truncate text-[12px] text-muted">{b.books.join(" / ")}</p>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">切换题库会清空已选章节范围</p>
          </div>
        </div>
      )}

      {/* 章节范围 */}
      {rangeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 px-4 pb-4 md:items-center md:pb-0"
          onClick={() => setRangeOpen(false)}
        >
          <div
            className="flex max-h-[86vh] w-full max-w-[520px] flex-col rounded-card border border-line bg-card p-4 shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-1 flex items-center justify-between">
              <h2 className="font-serif text-[17px] font-bold">选择章节范围</h2>
              <button onClick={() => setRangeOpen(false)} aria-label="关闭" className="text-muted">
                <X size={18} />
              </button>
            </div>
            <p className="text-[12px] text-muted">
              {bankName} · 按教材 / 章节挑题，不选即全部章节
            </p>

            {chapterTree.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-muted">该题库暂无可选章节</p>
            ) : (
              <div className="-mx-1 mt-3 flex-1 overflow-y-auto px-1">
                <button
                  onClick={() => setDraft([])}
                  className={`mb-2 flex w-full items-center gap-2 rounded-[10px] border px-3 py-2 text-left text-[13px] ${
                    draft.length === 0 ? "border-primary bg-okbg text-primary" : "border-line bg-white text-[#5A564B]"
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-[4px] border ${
                      draft.length === 0 ? "border-primary bg-primary text-white" : "border-line"
                    }`}
                  >
                    {draft.length === 0 && <Check size={11} strokeWidth={3} />}
                  </span>
                  全部章节
                  <span className="ml-auto text-[11px] text-muted">
                    {chapterTree.reduce((n, b) => n + b.count, 0)} 题
                  </span>
                </button>

                {chapterTree.map((book) => {
                  const keys = book.chapters.map((c) => c.key);
                  const on = keys.filter((k) => draftSet.has(k)).length;
                  const allOn = on === keys.length && keys.length > 0;
                  return (
                    <div key={book.book} className="mb-2 rounded-[10px] border border-line bg-white">
                      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
                        <button
                          onClick={() => toggleBook(book)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
                              allOn
                                ? "border-primary bg-primary text-white"
                                : on > 0
                                  ? "border-primary text-primary"
                                  : "border-line"
                            }`}
                          >
                            {allOn ? (
                              <Check size={11} strokeWidth={3} />
                            ) : on > 0 ? (
                              <span className="h-[2px] w-2 rounded bg-primary" />
                            ) : null}
                          </span>
                          <span className="truncate text-[13px] font-medium">{book.short}</span>
                          <span className="truncate text-[12px] text-muted">{book.title}</span>
                        </button>
                        <span className="shrink-0 text-[11px] text-muted">{book.count} 题</span>
                        <button onClick={() => toggleBook(book)} className="shrink-0 text-[11px] text-primary">
                          {allOn ? "取消本册" : "全选本册"}
                        </button>
                      </div>
                      <ul className="divide-y divide-line/70">
                        {book.chapters.map((c) => {
                          const picked = draftSet.has(c.key);
                          return (
                            <li key={c.key}>
                              <button
                                onClick={() => toggleChapter(c.key)}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left"
                              >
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
              </div>
            )}

            {rangeErr && <p className="mt-2 text-[12px] text-badicon">{rangeErr}</p>}

            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-2 text-[12px] text-muted">
                已选 {draft.length} 章 · 共 {draftCount} 题
              </p>
              <div className="flex items-center gap-2">
                <button onClick={() => setDraft([])} className="btn-ghost px-3 py-2 text-[13px]">
                  清空
                </button>
                <button
                  onClick={() => saveRange(false)}
                  disabled={saving}
                  className="btn-ghost flex-1 px-3 py-2 text-[13px]"
                >
                  仅保存
                </button>
                <button
                  onClick={() => saveRange(true)}
                  disabled={saving}
                  className="btn-primary flex-1 px-3 py-2 text-[13px]"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : null}
                  按此范围开始
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
