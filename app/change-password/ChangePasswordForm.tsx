"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ChangePasswordForm() {
  const router = useRouter();
  const [oldPassword, setOld] = useState("");
  const [newPassword, setNew] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (newPassword !== confirm) return setMsg("两次输入的新密码不一致");
    setLoading(true);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oldPassword, newPassword }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return setMsg(data.error || "修改失败");
    router.replace("/login?changed=1");
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {[
        { label: "原密码", value: oldPassword, set: setOld },
        { label: "新密码（≥8 位，含字母与数字）", value: newPassword, set: setNew },
        { label: "确认新密码", value: confirm, set: setConfirm },
      ].map((f) => (
        <label key={f.label} className="block">
          <span className="mb-1.5 block text-[13px] text-[#5A564B]">{f.label}</span>
          <input
            type="password"
            value={f.value}
            onChange={(e) => f.set(e.target.value)}
            className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 outline-none focus:border-primary"
            required
          />
        </label>
      ))}
      {msg && <p className="rounded-lg bg-badbg px-3 py-2 text-[13px] text-badicon">{msg}</p>}
      <button className="btn-primary w-full" disabled={loading}>
        {loading ? "提交中" : "确认修改"}
      </button>
    </form>
  );
}
