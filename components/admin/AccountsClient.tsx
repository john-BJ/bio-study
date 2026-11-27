"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, Power, UserPlus } from "lucide-react";

interface Row {
  id: string;
  username: string;
  nickname: string;
  role: string;
  disabled: boolean;
  mustChangePassword: boolean;
  locked: boolean;
  attempts: number;
  mistakes: number;
}

export default function AccountsClient({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ username: "", nickname: "", password: "" });
  const [msg, setMsg] = useState("");

  async function call(body: Record<string, unknown>, key: string) {
    setBusy(key);
    setMsg("");
    const res = await fetch("/api/admin/accounts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setBusy("");
    if (!res.ok) {
      alert(data.error || "操作失败");
      return;
    }
    router.refresh();
  }

  async function resetPassword(row: Row) {
    const pwd = prompt(`为 ${row.username} 设置新密码（≥8 位，含字母与数字）`, "Bio@Stu2026");
    if (!pwd) return;
    await call({ id: row.id, action: "reset", password: pwd }, `reset-${row.id}`);
    setMsg(`已重置 ${row.username} 的密码，该账号下次登录需改密`);
  }

  async function create() {
    setBusy("create");
    setMsg("");
    const res = await fetch("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setBusy("");
    if (!res.ok) {
      setMsg(data.error || "创建失败");
      return;
    }
    setOpen(false);
    setForm({ username: "", nickname: "", password: "" });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-serif text-[24px] font-bold">账号管理</h1>
          <p className="mt-1 text-[12px] text-muted">共 {rows.length} 个账号 · 停用后无法登录，历史数据保留</p>
        </div>
        <button onClick={() => setOpen(true)} className="btn-primary px-3 py-2 text-[13px]">
          <UserPlus size={14} strokeWidth={1.7} />
          新增学生账号
        </button>
      </header>

      {msg && <p className="rounded-lg bg-okbg px-3 py-2 text-[13px] text-okicon">{msg}</p>}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="border-b border-line bg-inner text-left text-[12px] text-muted">
                <th className="px-3 py-2.5 font-normal">用户名</th>
                <th className="px-3 py-2.5 font-normal">昵称</th>
                <th className="px-3 py-2.5 font-normal">角色</th>
                <th className="px-3 py-2.5 font-normal">答题</th>
                <th className="px-3 py-2.5 font-normal">未订正错题</th>
                <th className="px-3 py-2.5 font-normal">状态</th>
                <th className="px-3 py-2.5 text-right font-normal">操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2.5 font-mono text-[12px]">{r.username}</td>
                  <td className="px-3 py-2.5">{r.nickname}</td>
                  <td className="px-3 py-2.5 text-[12px]">{r.role === "admin" ? "管理员" : "学生"}</td>
                  <td className="px-3 py-2.5 text-[12px] text-muted">{r.attempts}</td>
                  <td className="px-3 py-2.5 text-[12px] text-muted">{r.mistakes}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] ${
                          r.disabled ? "bg-badbg text-badicon" : "bg-okbg text-okicon"
                        }`}
                      >
                        {r.disabled ? "已停用" : "正常"}
                      </span>
                      {r.mustChangePassword && (
                        <span className="rounded-full bg-inner px-2 py-0.5 text-[11px] text-muted">待改密</span>
                      )}
                      {r.locked && <span className="rounded-full bg-badbg px-2 py-0.5 text-[11px] text-badicon">锁定中</span>}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => resetPassword(r)}
                        disabled={!!busy}
                        className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[12px] hover:border-primary hover:text-primary"
                      >
                        {busy === `reset-${r.id}` ? <Loader2 size={11} className="animate-spin" /> : <KeyRound size={11} />}
                        重置密码
                      </button>
                      <button
                        onClick={() => call({ id: r.id, action: "toggle" }, `toggle-${r.id}`)}
                        disabled={!!busy}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[12px] ${
                          r.disabled
                            ? "border-line hover:border-primary hover:text-primary"
                            : "border-line text-[#5A564B] hover:border-seal hover:text-seal"
                        }`}
                      >
                        <Power size={11} />
                        {r.disabled ? "启用" : "停用"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4">
          <div className="w-full max-w-[400px] rounded-card border border-line bg-card p-5">
            <h2 className="font-serif text-[18px] font-bold">新增学生账号</h2>
            <div className="mt-3 space-y-2.5">
              {[
                ["用户名（3–16 位字母数字）", "username"],
                ["昵称", "nickname"],
                ["初始密码（≥8 位含字母数字）", "password"],
              ].map(([label, key]) => (
                <label key={key} className="block">
                  <span className="mb-1 block text-[12px] text-[#5A564B]">{label}</span>
                  <input
                    value={form[key as keyof typeof form]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="w-full rounded-lg border border-line bg-white px-3 py-2 text-[13px] outline-none focus:border-primary"
                  />
                </label>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button onClick={() => setOpen(false)} className="btn-ghost flex-1 py-2 text-[13px]">
                取消
              </button>
              <button onClick={create} disabled={busy === "create"} className="btn-primary flex-1 py-2 text-[13px]">
                {busy === "create" && <Loader2 size={13} className="animate-spin" />}
                创建
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">新账号首次登录需修改密码</p>
          </div>
        </div>
      )}
    </div>
  );
}
