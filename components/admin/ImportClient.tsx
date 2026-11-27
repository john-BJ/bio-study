"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, Upload, Undo2 } from "lucide-react";
import RichText from "@/components/RichText";

interface Batch {
  id: string;
  filename: string;
  totalRows: number;
  okRows: number;
  updateRows: number;
  failRows: number;
  rolledBack: boolean;
  createdAt: string;
}

interface PreviewRow {
  id?: string;
  action: "create" | "update";
  rowNo?: number;
  bank: string;
  book: string;
  chapter: string;
  knowledgePoints: string[];
  type: string;
  question: string;
  stem: string;
  options: { key: string; text: string; note?: string }[];
  answer: string[];
  difficulty: number;
}

export default function ImportClient({ batches }: { batches: Batch[] }) {
  const router = useRouter();
  const [phase, setPhase] = useState<"idle" | "parsing" | "preview" | "committing" | "done">("idle");
  const [report, setReport] = useState<{
    filename: string;
    totalRows: number;
    okCount: number;
    updateCount: number;
    failCount: number;
    failures: { rowNo: number; errors: string[] }[];
    warnings: { rowNo: number; text: string }[];
    rows: PreviewRow[];
    preview: PreviewRow[];
  } | null>(null);
  const [result, setResult] = useState<{ created: number; updated: number } | null>(null);
  const [err, setErr] = useState("");
  const [busyBatch, setBusyBatch] = useState("");

  async function onFile(file: File) {
    setPhase("parsing");
    setErr("");
    setResult(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/import", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "解析失败");
      setPhase("idle");
      return;
    }
    setReport(data);
    setPhase("preview");
  }

  async function commit() {
    if (!report) return;
    setPhase("committing");
    const res = await fetch("/api/admin/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "commit",
        filename: report.filename,
        totalRows: report.totalRows,
        failCount: report.failCount,
        rows: report.rows,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "导入失败");
      setPhase("preview");
      return;
    }
    setResult({ created: data.created, updated: data.updated });
    setPhase("done");
    router.refresh();
  }

  async function rollback(batchId: string) {
    if (!confirm("回滚该批次？新增题目会被删除，被更新的题目恢复导入前内容。")) return;
    setBusyBatch(batchId);
    const res = await fetch("/api/admin/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rollback", batchId }),
    });
    const data = await res.json();
    setBusyBatch("");
    if (!res.ok) {
      alert(data.error || "回滚失败");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-serif text-[24px] font-bold">批量导入</h1>
        <p className="mt-1 text-[12px] text-muted">
          列名固定：id / bank / book / chapter / section / knowledge_points / type / question / stem / opt_a…
          ；单元格内换行用 ↵，多值用 ; 分隔
        </p>
        <a href="/api/admin/import" className="btn-ghost mt-2 inline-flex px-3 py-1.5 text-[12px]">
          下载导入模板
        </a>
      </header>

      <section className="card p-5">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-line bg-inner px-4 py-8 text-center hover:border-primary">
          <Upload size={20} className="text-primary" strokeWidth={1.6} />
          <span className="text-[14px]">选择 xlsx 文件</span>
          <span className="text-[12px] text-muted">≤8MB，支持 .xlsx / .xls；导入前会先校验并预览</span>
          <input
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFile(file);
              e.currentTarget.value = "";
            }}
          />
        </label>

        {phase === "parsing" && (
          <p className="mt-3 flex items-center gap-2 text-[13px] text-muted">
            <Loader2 size={14} className="animate-spin" />
            解析并校验中…
          </p>
        )}
        {err && <p className="mt-3 rounded-lg bg-badbg px-3 py-2 text-[13px] text-badicon">{err}</p>}
      </section>

      {report && (phase === "preview" || phase === "committing") && (
        <section className="card p-5">
          <h2 className="font-serif text-[17px] font-bold">校验报告 · {report.filename}</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 text-[13px] md:grid-cols-4">
            {[
              ["总行数", report.totalRows],
              ["可导入", report.okCount],
              ["其中更新", report.updateCount],
              ["失败", report.failCount],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-lg bg-inner px-3 py-2">
                <p className="font-serif text-[20px]">{v}</p>
                <p className="text-[11px] text-muted">{k}</p>
              </div>
            ))}
          </div>

          {report.failures.length > 0 && (
            <div className="mt-3 rounded-lg bg-badbg px-3 py-2 text-[12px] text-badicon">
              <p className="mb-1 flex items-center gap-1 font-medium">
                <AlertTriangle size={13} />
                失败行（不影响成功行导入）
              </p>
              <ul className="max-h-[140px] space-y-0.5 overflow-y-auto">
                {report.failures.map((f) => (
                  <li key={f.rowNo}>
                    第 {f.rowNo} 行：{f.errors.join("；")}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.warnings.length > 0 && (
            <div className="mt-2 rounded-lg bg-inner px-3 py-2 text-[12px] text-muted">
              <p className="mb-1 font-medium">提示</p>
              <ul className="max-h-[100px] space-y-0.5 overflow-y-auto">
                {report.warnings.map((w, i) => (
                  <li key={i}>
                    第 {w.rowNo} 行：{w.text}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-4 text-[13px] font-medium">前 5 行预览</p>
          <div className="mt-2 space-y-2">
            {report.preview.map((r) => (
              <div key={`${r.rowNo}-${r.id}`} className="rounded-[12px] border border-line p-3">
                <div className="mb-1 flex items-center gap-2 text-[11px] text-muted">
                  <span className={`rounded-full px-2 py-0.5 ${r.action === "update" ? "bg-badbg text-badicon" : "bg-okbg text-okicon"}`}>
                    {r.action === "update" ? `更新 ${r.id}` : "新增"}
                  </span>
                  <span>{r.book}</span>
                  <span>·</span>
                  <span className="truncate">{r.chapter}</span>
                </div>
                <RichText text={r.stem} />
                <p className="mt-1 text-[12px] font-medium">{r.question}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {r.options.map((o) => (
                    <span
                      key={o.key}
                      className={`rounded px-1.5 py-0.5 text-[11px] ${
                        r.answer.includes(o.key) ? "bg-okbg text-okicon" : "bg-inner text-muted"
                      }`}
                    >
                      {o.key} {o.text}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setReport(null)} className="btn-ghost px-4 py-2 text-[13px]">
              取消
            </button>
            <button onClick={commit} disabled={phase === "committing" || report.okCount === 0} className="btn-primary px-4 py-2 text-[13px]">
              {phase === "committing" && <Loader2 size={14} className="animate-spin" />}
              确认导入 {report.okCount} 行
            </button>
          </div>
        </section>
      )}

      {phase === "done" && result && (
        <section className="card flex items-start gap-3 p-5">
          <CheckCircle2 size={20} className="mt-0.5 text-okicon" />
          <div>
            <p className="text-[15px] font-medium">导入完成</p>
            <p className="mt-1 text-[13px] text-muted">
              新增 {result.created} 题，更新 {result.updated} 题；学生端立即可抽到已发布题目
            </p>
            <button
              onClick={() => {
                setReport(null);
                setResult(null);
                setPhase("idle");
              }}
              className="btn-text mt-2"
            >
              再导入一份
            </button>
          </div>
        </section>
      )}

      <section className="card p-5">
        <h2 className="font-serif text-[17px] font-bold">导入批次</h2>
        {batches.length === 0 ? (
          <p className="mt-3 text-[13px] text-muted">暂无导入记录</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {batches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-2 py-2.5 text-[13px]">
                <span className="min-w-0 flex-1 truncate">{b.filename}</span>
                <span className="text-[12px] text-muted">
                  {b.createdAt} · 新增 {b.okRows - b.updateRows} / 更新 {b.updateRows} / 失败 {b.failRows}
                </span>
                {b.rolledBack ? (
                  <span className="rounded-full bg-inner px-2 py-0.5 text-[11px] text-muted">已回滚</span>
                ) : (
                  <button
                    onClick={() => rollback(b.id)}
                    disabled={busyBatch === b.id}
                    className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[12px] text-[#5A564B] hover:border-seal hover:text-seal"
                  >
                    {busyBatch === b.id ? <Loader2 size={12} className="animate-spin" /> : <Undo2 size={12} />}
                    回滚
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
