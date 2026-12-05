"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ImageOff, Loader2, PlayCircle, X } from "lucide-react";
import RichText from "@/components/RichText";
import { DIFFICULTY, TYPE_LABEL } from "@/lib/banks";
import { bookShort } from "@/lib/textbook";

interface OptionView {
  key: string;
  letter: string;
  text: string;
  note: string;
}
interface QuestionView {
  id: string;
  bank: string;
  book: string;
  chapter: string;
  section: string;
  knowledgePoints: string[];
  type: string;
  stem: string;
  question: string;
  images: { src: string; alt: string }[];
  context: string;
  difficulty: number;
  source: string;
  video: string | null;
  options: OptionView[];
  optionOrder: string[];
}
interface SessionView {
  finished: boolean;
  sessionId: string;
  bank: string;
  mode: string;
  plannedTotal: number;
  answered: number;
  correct: number;
  cursor: number;
  repeatTotal: number;
  isRepeat: boolean;
  question: QuestionView;
  draftSelected: string[];
}
interface GradeResp {
  correct: boolean;
  answer: string[];
  explain: string;
  distractors: Record<string, string>;
  context: string;
  source: string;
  book: string;
  chapter: string;
  section: string;
  knowledgePoints: string[];
  isRepeat: boolean;
  repeatAdded: boolean;
  finished: boolean;
  answered: number;
  plannedTotal: number;
  repeatTotal: number;
  duplicate?: boolean;
}

export default function StudyRunner() {
  const router = useRouter();
  const search = useSearchParams();

  const [phase, setPhase] = useState<"boot" | "resume" | "loading" | "ready" | "error">("boot");
  const [err, setErr] = useState("");
  const [view, setView] = useState<SessionView | null>(null);
  const [grade, setGrade] = useState<GradeResp | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState("");
  const [exitOpen, setExitOpen] = useState(false);
  const [resumeInfo, setResumeInfo] = useState<{ id: string; answered: number; plannedTotal: number } | null>(null);
  const [attemptKey, setAttemptKey] = useState("");
  const qStart = useRef(Date.now());
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const loadSession = useCallback(
    async (id: string) => {
      setPhase("loading");
      try {
        const res = await fetch(`/api/study/${id}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "加载失败");
        if (data.skipped) return loadSession(id);
        if (data.finished) {
          router.replace(`/study/result?s=${id}`);
          return;
        }
        setView(data);
        setGrade(null);
        setSelected(Array.isArray(data.draftSelected) ? data.draftSelected : []);
        setAttemptKey(
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(16).slice(2)}`
        );
        setPhase("ready");
        qStart.current = Date.now();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "加载失败");
        setPhase("error");
      }
    },
    [router]
  );

  const startNew = useCallback(
    async (force = false) => {
      setPhase("loading");
      try {
        const res = await fetch("/api/study/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "learn", force }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErr(data.error || "无法开始本轮练习");
          setPhase("error");
          return;
        }
        if (data.resumed && data.sessionId) {
          router.replace(`/study?s=${data.sessionId}`);
          return loadSession(data.sessionId);
        }
        router.replace(`/study?s=${data.sessionId}`);
        await loadSession(data.sessionId);
      } catch {
        setErr("网络异常，请重试");
        setPhase("error");
      }
    },
    [loadSession, router]
  );

  /* 启动 */
  useEffect(() => {
    const s = search.get("s");
    if (s) {
      loadSession(s);
      return;
    }
    (async () => {
      try {
        const res = await fetch("/api/study/active", { cache: "no-store" });
        const data = await res.json();
        if (data.session) {
          setResumeInfo({
            id: data.session.id,
            answered: data.session.answered,
            plannedTotal: data.session.plannedTotal,
          });
          setPhase("resume");
          return;
        }
      } catch {
        /* ignore */
      }
      startNew();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 草稿保存 */
  const saveDraft = (keys: string[]) => {
    if (!view) return;
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      fetch(`/api/study/${view.sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selected: keys }),
      }).catch(() => {});
    }, 400);
  };

  const choose = (key: string) => {
    if (grade || !view) return;
    let next: string[];
    if (view.question.type === "multiple") {
      next = selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key];
    } else {
      next = [key];
    }
    setSelected(next);
    saveDraft(next);
  };

  const submit = async (guess = false) => {
    if (!view || submitting) return;
    if (!selected.length) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/study/${view.sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selected, guess, attemptKey, durationMs: Date.now() - qStart.current }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.skipped) {
          await loadSession(view.sessionId);
          return;
        }
        throw new Error(data.error || "提交失败");
      }
      setGrade(data);
    } catch {
      flash("提交失败，选择已保留，可点重试");
    } finally {
      setSubmitting(false);
    }
  };

  const next = async () => {
    if (!view) return;
    if (grade?.finished) {
      router.replace(`/study/result?s=${view.sessionId}`);
      return;
    }
    await loadSession(view.sessionId);
  };

  /* 键盘 */
  useEffect(() => {
    if (phase !== "ready" || !view) return;
    const onKey = (e: KeyboardEvent) => {
      if (exitOpen) return;
      const key = e.key.toLowerCase();
      if (!grade) {
        const idx = "abcd".indexOf(key) > -1 ? "abcd".indexOf(key) : "1234".indexOf(key);
        if (idx > -1 && view.question.options[idx]) {
          e.preventDefault();
          choose(view.question.options[idx].key);
          return;
        }
        if (e.key === "Enter") {
          e.preventDefault();
          submit(false);
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (phase === "boot" || phase === "loading") return <Loading />;

  if (phase === "error")
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-[15px] text-ink">{err || "加载失败"}</p>
        <div className="flex gap-2">
          <button onClick={() => router.push("/")} className="btn-ghost">
            回首页
          </button>
          <button onClick={() => startNew(true)} className="btn-primary">
            重新开始
          </button>
        </div>
      </div>
    );

  if (phase === "resume" && resumeInfo)
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="card w-full max-w-[380px] p-6 text-center">
          <h2 className="font-serif text-[20px] font-bold">继续上次？</h2>
          <p className="mt-2 text-[13px] text-muted">
            上次进行到第 {Math.min(resumeInfo.answered + 1, resumeInfo.plannedTotal)} / {resumeInfo.plannedTotal} 题
          </p>
          <div className="mt-5 space-y-2">
            <button onClick={() => loadSession(resumeInfo.id)} className="btn-primary w-full">
              继续作答
            </button>
            <button
              onClick={() => startNew(true)}
              className="w-full rounded-lg border border-line bg-white py-2.5 text-[14px] text-[#5A564B]"
            >
              放弃并重新开始
            </button>
          </div>
        </div>
      </div>
    );

  if (!view) return <Loading />;

  const q = view.question;
  const answered = grade ? grade.answered : view.answered;
  const planned = view.plannedTotal;
  const repeatCount = grade ? grade.repeatTotal : view.repeatTotal;
  const isLong = q.stem.replace(/\*\*/g, "").length > 120;
  const pct = Math.min(100, (answered / Math.max(planned, 1)) * 100);

  const correctKeys = grade ? grade.answer : [];
  const wrongSelected = grade && !grade.correct ? selected : [];

  return (
    <div className="min-h-screen pb-[104px]">
      {/* 顶栏 */}
      <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
        <div className="shell flex items-center gap-3 py-3">
          <span className="shrink-0 text-[15px] font-medium">{view.mode === "review" ? "复习" : "学习"}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-primary transition-all duration-200" style={{ width: `${pct}%` }} />
              </div>
              <span className="shrink-0 font-mono text-[12px] tabular-nums text-muted">
                {answered} / {planned}
              </span>
              {repeatCount > 0 && <span className="shrink-0 text-[11px] text-muted">含重做 {repeatCount}</span>}
            </div>
          </div>
          <button
            onClick={() => setExitOpen(true)}
            aria-label="退出"
            className="shrink-0 rounded-md p-1 text-[#5A564B] hover:bg-inner"
          >
            <X size={20} strokeWidth={1.6} />
          </button>
        </div>
      </header>

      <main className="shell pt-4">
        <div className="relative card p-5 md:p-7">
          {view.isRepeat && (
            <span className="absolute right-4 top-3 text-[11px] text-muted">重做</span>
          )}

          {/* 标签行：难度 · 教材 · 章节 */}
          <div className="mb-3 flex items-start justify-between gap-2 text-[12px] text-muted">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span>{DIFFICULTY[q.difficulty] ?? "基础"}</span>
              <span className="text-[#D8D2C2]">·</span>
              <span className="shrink-0 rounded-[4px] bg-inner px-1.5 py-0.5 text-[11px] text-[#5A564B]">
                {bookShort(q.book)}
              </span>
              <span className="truncate" title={`${q.book} ${q.chapter}`}>
                {q.chapter}
              </span>
              {q.knowledgePoints[0] && (
                <span className="hidden truncate text-[11px] sm:inline">· {q.knowledgePoints[0]}</span>
              )}
            </div>
            <span className="shrink-0">{TYPE_LABEL[q.type] ?? "单选"}</span>
          </div>

          {/* 题干 */}
          <div className={`stem-serif ${isLong ? "long" : ""} text-ink`}>
            <RichText text={q.stem} highlight />
          </div>

          {/* 图片 */}
          {q.images?.length > 0 && (
            <div className="mt-3 space-y-2">
              {q.images.map((img) => (
                <QuestionImage key={img.src} src={img.src} alt={img.alt} />
              ))}
            </div>
          )}

          {/* 提问句 */}
          <p className="mt-4 text-[15px] font-medium">{q.question}</p>

          {/* 情境材料 */}
          {q.context && (
            <details className="group mt-3 rounded-[12px] bg-inner px-3.5 py-2.5">
              <summary className="flex cursor-pointer list-none items-center gap-1 text-[13px] text-muted">
                <ChevronDown size={14} className="transition-transform group-open:rotate-180" />
                情境材料
              </summary>
              <div className="mt-2 text-[13px] leading-relaxed text-[#4A463C]">
                <RichText text={q.context} />
              </div>
            </details>
          )}

          {/* 选项 */}
          <div className="mt-5 grid items-stretch gap-3 md:grid-cols-2">
            {q.options.map((o) => {
              const isSel = selected.includes(o.key);
              const isRight = correctKeys.includes(o.key);
              const isWrong = wrongSelected.includes(o.key);
              const cls = grade
                ? isRight
                  ? "opt opt-locked opt-correct"
                  : isWrong
                    ? "opt opt-locked opt-wrong"
                    : "opt opt-locked"
                : isSel
                  ? "opt opt-selected"
                  : "opt";
              return (
                <button
                  key={o.key}
                  onClick={() => choose(o.key)}
                  disabled={!!grade}
                  className={cls}
                  aria-pressed={isSel}
                >
                  <span className="opt-letter">
                    {grade && isRight ? (
                      <Check size={13} strokeWidth={3} />
                    ) : grade && isWrong ? (
                      <X size={13} strokeWidth={3} />
                    ) : (
                      o.letter
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] leading-snug">{o.text}</span>
                    {o.note && <span className="mt-0.5 block text-[13px] text-muted">{o.note}</span>}
                  </span>
                </button>
              );
            })}
          </div>

          {q.source && <p className="mt-4 text-right text-[12px] text-muted">——《{q.source}》</p>}

          {/* 解析面板 */}
          {grade && <ExplainPanel grade={grade} q={q} />}
        </div>
      </main>

      {/* 底部操作条 */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="shell flex items-center justify-end gap-3 py-3">
          {!grade && (
            <button
              onClick={() => submit(true)}
              disabled={submitting}
              className="text-[13px] text-muted underline-offset-4 hover:text-primary disabled:opacity-50"
            >
              不确定
            </button>
          )}
          <button
            onClick={() => {
              if (grade) next();
              else submit(false);
            }}
            disabled={submitting || (!grade && !selected.length)}
            className="btn-primary min-w-[120px] py-2.5"
          >
            {submitting && <Loader2 size={15} className="animate-spin" />}
            {grade ? (grade.finished ? "查看结果" : "下一题") : selected.length ? "提交" : "请选择"}
            {!submitting && <ArrowRight size={15} strokeWidth={1.8} />}
          </button>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-[92px] left-1/2 z-40 -translate-x-1/2 rounded-full bg-ink/90 px-4 py-2 text-[13px] text-white">
          {toast}
        </div>
      )}

      {exitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-6">
          <div className="w-full max-w-[320px] rounded-card border border-line bg-card p-5 text-center">
            <p className="text-[15px]">退出将保存进度，确定退出？</p>
            <div className="mt-4 flex gap-2">
              <button onClick={() => setExitOpen(false)} className="btn-ghost flex-1">
                继续作答
              </button>
              <button
                onClick={async () => {
                  if (view) {
                    await fetch(`/api/study/${view.sessionId}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ selected }),
                    }).catch(() => {});
                  }
                  router.push("/");
                }}
                className="btn-primary flex-1 py-2.5"
              >
                退出
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Loading() {
  return (
    <div className="shell py-4">
      <div className="mb-4 flex items-center gap-3">
        <div className="skeleton h-5 w-14" />
        <div className="skeleton h-[3px] flex-1" />
        <div className="skeleton h-4 w-12" />
      </div>
      <div className="card space-y-4 p-6">
        <div className="skeleton h-3 w-40" />
        <div className="skeleton h-6 w-full" />
        <div className="skeleton h-6 w-2/3" />
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-[62px] w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

function QuestionImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  if (failed)
    return (
      <div className="flex h-[180px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-inner text-muted">
        <ImageOff size={22} strokeWidth={1.4} />
        <span className="text-[12px]">图片加载失败</span>
      </div>
    );
  return (
    <>
      <button onClick={() => setZoom(true)} className="block w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className="mx-auto max-h-[320px] w-auto max-w-full rounded-lg border border-line object-contain"
        />
      </button>
      <p className="text-center text-[12px] text-muted">{alt}</p>
      {zoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setZoom(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} className="max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}
    </>
  );
}

function ExplainPanel({ grade, q }: { grade: GradeResp; q: QuestionView }) {
  const [openDistract, setOpenDistract] = useState(false);
  const [openTextbook, setOpenTextbook] = useState(false);

  const displayOrder = q.options; // 已按显示顺序
  const correctLetters = displayOrder.filter((o) => grade.answer.includes(o.key));
  const wrongList = displayOrder
    .filter((o) => !grade.answer.includes(o.key))
    .map((o) => ({ letter: o.letter, key: o.key, text: grade.distractors?.[o.key] ?? "" }))
    .filter((x) => x.text);

  return (
    <section
      className="panel-open mt-5 rounded-[14px] p-4"
      style={{ background: grade.correct ? "var(--ok-panel)" : "var(--bad-panel)" }}
    >
      <h3 className={`font-serif text-[17px] font-bold ${grade.correct ? "text-primary" : "text-badicon"}`}>
        {grade.correct ? "答对了。" : "这一处，再留意一下。"}
      </h3>

      <p className="mt-1.5 text-[14px] font-medium">
        正解：
        {correctLetters.map((o) => `${o.letter} · ${o.text}`).join("；")}
      </p>

      <div className="mt-3 rounded-[10px] bg-white/70 p-3.5">
        <RichText text={grade.explain} className="text-[14px] leading-[1.8]" />
      </div>

      <div className="mt-3 flex gap-2 border-t border-black/5 pt-3">
        <span className="shrink-0 text-[12px] text-muted">题意</span>
        <p className="text-[13px] leading-relaxed text-[#4A463C]">{q.question}</p>
      </div>

      {wrongList.length > 0 && (
        <div className="mt-2">
          <button
            onClick={() => setOpenDistract((v) => !v)}
            className="flex items-center gap-1 text-[13px] text-[#5A564B]"
          >
            <ChevronDown size={14} className={`transition-transform ${openDistract ? "rotate-180" : ""}`} />
            其他三项为什么错？
          </button>
          {openDistract && (
            <ul className="mt-2 space-y-1.5 rounded-[10px] bg-white/60 p-3">
              {wrongList.map((w) => (
                <li key={w.key} className="flex gap-2 text-[13px] leading-relaxed">
                  <span className="shrink-0 font-medium text-badicon">{w.letter}</span>
                  <span className="text-[#4A463C]">{w.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {grade.context && (
        <div className="mt-2">
          <button
            onClick={() => setOpenTextbook((v) => !v)}
            className="flex items-center gap-1 text-[13px] text-[#5A564B]"
          >
            <ChevronDown size={14} className={`transition-transform ${openTextbook ? "rotate-180" : ""}`} />
            看教材原文
          </button>
          {openTextbook && (
            <div className="mt-2 rounded-[10px] bg-white/60 p-3">
              <p className="text-[13px] leading-relaxed text-[#4A463C]">{grade.context}</p>
              <p className="mt-1.5 text-[12px] text-muted">
                《{grade.book}》{grade.chapter} {grade.section}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-dashed border-black/10 bg-white/50 px-3 py-2 text-[12px] text-muted">
        <PlayCircle size={14} strokeWidth={1.5} />
        视频待更新
      </div>

      {grade.isRepeat && grade.correct && (
        <p className="mt-2 text-[12px] text-okicon">这次对了，已加入巩固</p>
      )}

      {!grade.correct && (
        <p className="mt-2 text-right text-[12px] text-muted">
          <Link href="/mistakes" className="hover:text-primary">
            已收进错题本，去查看 →
          </Link>
        </p>
      )}
    </section>
  );
}
