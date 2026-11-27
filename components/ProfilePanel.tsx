"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound, LogOut, Loader2 } from "lucide-react";

export default function ProfilePanel({ initialNickname, isAdmin }: { initialNickname: string; isAdmin: boolean }) {
  const router = useRouter();
  const [nickname, setNickname] = useState(initialNickname);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function saveNickname() {
    setLoading(true);
    setMsg("");
    const res = await fetch("/api/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname }),
    });
    const data = await res.json();
    setLoading(false);
    setMsg(res.ok ? "已保存" : data.error || "保存失败");
    if (res.ok) router.refresh();
  }

  return (
    <section className="card p-5">
      <h2 className="text-[15px] font-medium text-[#4A463C]">昵称</h2>
      <p className="mt-1 text-[12px] text-muted">昵称显示在排行榜，不能与其他同学重名</p>
      <div className="mt-3 flex gap-2">
        <input
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={12}
          className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-[14px] outline-none focus:border-primary"
        />
        <button onClick={saveNickname} disabled={loading || !nickname.trim()} className="btn-ghost px-4">
          {loading && <Loader2 size={14} className="animate-spin" />}
          保存
        </button>
      </div>
      {msg && <p className="mt-2 text-[12px] text-primary">{msg}</p>}

      <div className="mt-5 space-y-2 border-t border-line pt-4">
        <Link href="/change-password" className="flex items-center justify-between rounded-lg px-1 py-2 text-[14px]">
          <span className="inline-flex items-center gap-2">
            <KeyRound size={15} strokeWidth={1.6} className="text-muted" />
            修改密码
          </span>
          <span className="text-[12px] text-muted">→</span>
        </Link>
        {isAdmin && (
          <Link href="/admin" className="flex items-center justify-between rounded-lg px-1 py-2 text-[14px]">
            <span>管理后台</span>
            <span className="text-[12px] text-muted">→</span>
          </Link>
        )}
        <form action="/api/auth/logout" method="post" className="border-t border-line pt-3">
          <button className="inline-flex items-center gap-2 py-1 text-[14px] text-seal">
            <LogOut size={15} strokeWidth={1.6} />
            退出登录
          </button>
        </form>
      </div>
    </section>
  );
}
