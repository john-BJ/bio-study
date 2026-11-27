"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, X } from "lucide-react";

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
  count,
  todayLearned,
  remaining,
  total,
  banks,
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
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [switching, setSwitching] = useState(false);

  const empty = total === 0;
  const finished = remaining === 0 && total > 0;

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
                {remaining < total && remaining > 0 ? ` · 本库仅剩 ${remaining} 题未做` : ""}
              </p>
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
                    该题库暂无题目
                  </button>
                  <p className="mt-2 text-center text-[12px] text-muted">请联系管理员导入题目</p>
                </>
              ) : finished ? (
                <>
                  <button disabled className="btn-primary w-full py-3">
                    该题库已全部练完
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
          </div>
        </div>
      )}
    </>
  );
}
