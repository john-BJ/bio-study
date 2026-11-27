"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Eye, EyeOff, Loader2, Pencil, Trash2 } from "lucide-react";

export default function QuestionRowActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");

  async function call(action: string) {
    if (action === "delete" && !confirm(`删除 ${id}？学生端将不再抽到该题，已有错题记录不受影响。`)) return;
    setBusy(action);
    const res = await fetch("/api/admin/questions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const data = await res.json();
    setBusy("");
    if (!res.ok) {
      alert(data.error || "操作失败");
      return;
    }
    if (action === "copy" && data.id) {
      router.push(`/admin/questions/edit?id=${data.id}`);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Link
        href={`/admin/questions/edit?id=${id}`}
        className="rounded-md p-1.5 text-[#5A564B] hover:bg-inner hover:text-primary"
        title="编辑"
      >
        <Pencil size={14} strokeWidth={1.7} />
      </Link>
      <button
        onClick={() => call("toggle")}
        disabled={!!busy}
        className="rounded-md p-1.5 text-[#5A564B] hover:bg-inner hover:text-primary"
        title={status === "published" ? "下架" : "上架"}
      >
        {busy === "toggle" ? <Loader2 size={14} className="animate-spin" /> : status === "published" ? <EyeOff size={14} strokeWidth={1.7} /> : <Eye size={14} strokeWidth={1.7} />}
      </button>
      <button
        onClick={() => call("copy")}
        disabled={!!busy}
        className="rounded-md p-1.5 text-[#5A564B] hover:bg-inner hover:text-primary"
        title="复制"
      >
        <Copy size={14} strokeWidth={1.7} />
      </button>
      <button
        onClick={() => call("delete")}
        disabled={!!busy}
        className="rounded-md p-1.5 text-[#5A564B] hover:bg-badbg hover:text-seal"
        title="删除"
      >
        <Trash2 size={14} strokeWidth={1.7} />
      </button>
    </div>
  );
}
