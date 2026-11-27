"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";

export default function CheckinButton({ checked }: { checked: boolean }) {
  const router = useRouter();
  const [done, setDone] = useState(checked);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function checkin() {
    if (done || loading) return;
    setLoading(true);
    setErr("");
    const res = await fetch("/api/checkin", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setErr(data.error || "签到失败");
      return;
    }
    setDone(true);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end">
      <button
        onClick={checkin}
        disabled={done}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] transition-colors ${
          done
            ? "border-okline bg-okbg text-primary"
            : "border-line bg-white text-[#5A564B] hover:border-primary hover:text-primary"
        }`}
      >
        {loading ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} strokeWidth={2} />}
        {done ? "今日已签" : "签到"}
      </button>
      {err && <span className="mt-1 text-[11px] text-badicon">{err}</span>}
    </div>
  );
}
