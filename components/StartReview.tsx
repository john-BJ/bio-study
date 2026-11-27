"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function StartReview({ count }: { count: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    const res = await fetch("/api/study/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "review", force: true }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      alert(data.error || "暂无到期题目");
      return;
    }
    router.push(`/study?s=${data.sessionId}`);
  }

  return (
    <button onClick={start} disabled={loading || count === 0} className="btn-primary min-w-[112px] py-2.5">
      {loading && <Loader2 size={15} className="animate-spin" />}
      {count === 0 ? "暂无到期" : "开始复习"}
    </button>
  );
}
