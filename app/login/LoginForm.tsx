"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function LoginForm({ redirectTo }: { redirectTo?: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "登录失败，请重试");
        setLoading(false);
        return;
      }
      const target = data.mustChangePassword ? "/change-password" : redirectTo || data.redirect || "/";
      router.replace(target);
      router.refresh();
    } catch {
      setError("网络异常，请检查连接后重试");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-[13px] text-[#5A564B]">用户名</span>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-[15px] outline-none transition-colors focus:border-primary"
          placeholder="stu01"
          required
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[13px] text-[#5A564B]">密码</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-[15px] outline-none transition-colors focus:border-primary"
          placeholder="••••••••"
          required
        />
      </label>

      {error && <p className="rounded-lg bg-badbg px-3 py-2 text-[13px] text-badicon">{error}</p>}

      <button type="submit" disabled={loading} className="btn-primary w-full py-3">
        {loading && <Loader2 size={16} className="animate-spin" />}
        {loading ? "登录中" : "登 录"}
      </button>

      <p className="pt-1 text-center text-[12px] text-muted">无注册入口，账号由管理员发放</p>
    </form>
  );
}
