"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function ResultActions({ wrongIds }: { wrongIds: string[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState<"" | "again" | "wrong">("");

  async function start(kind: "again" | "wrong") {
    setLoading(kind);
    const res = await fetch("/api/study/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(kind === "wrong" ? { mode: "wrong", ids: wrongIds, force: true } : { mode: "learn", force: true }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading("");
    if (!res.ok) {
      alert(data.error || "无法开始");
      router.push(kind === "wrong" ? "/mistakes" : "/");
      return;
    }
    router.push(`/study?s=${data.sessionId}`);
  }

  return (
    <div className="mt-4 grid gap-2 md:grid-cols-3">
      <button onClick={() => start("again")} disabled={!!loading} className="btn-primary">
        {loading === "again" && <Loader2 size={15} className="animate-spin" />}
        再练一轮（只出未做过的）
      </button>
      <button
        onClick={() => start("wrong")}
        disabled={!!loading || !wrongIds.length}
        className="btn-ghost justify-center py-3 disabled:opacity-50"
      >
        {loading === "wrong" && <Loader2 size={15} className="animate-spin" />}
        只练错题
      </button>
      <button
        onClick={() => router.push("/")}
        className="rounded-lg border border-line bg-white py-3 text-center text-[15px] text-[#5A564B]"
      >
        回首页
      </button>
    </div>
  );
}
