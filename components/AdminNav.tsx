"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookText, Upload, Users, ScrollText, ArrowLeft } from "lucide-react";

const ITEMS = [
  { href: "/admin", label: "数据看板", icon: BarChart3 },
  { href: "/admin/questions", label: "题库管理", icon: BookText },
  { href: "/admin/import", label: "批量导入", icon: Upload },
  { href: "/admin/accounts", label: "账号管理", icon: Users },
  { href: "/admin/logs", label: "操作日志", icon: ScrollText },
];

export default function AdminNav({ nickname }: { nickname: string }) {
  const pathname = usePathname();
  return (
    <header className="border-b border-line bg-[#FBF9F2]">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-primary font-serif text-[16px] text-white">
              生
            </span>
            <div>
              <p className="text-[15px] font-medium leading-tight">知微生物 · 管理后台</p>
              <p className="text-[11px] text-muted">{nickname}</p>
            </div>
          </div>
          <Link href="/" className="inline-flex items-center gap-1 text-[12px] text-muted md:hidden">
            <ArrowLeft size={13} />
            学生端
          </Link>
        </div>
        <nav className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto md:mx-0">
          {ITEMS.map((it) => {
            const active = it.href === "/admin" ? pathname === "/admin" : pathname.startsWith(it.href);
            const Icon = it.icon;
            return (
              <Link
                key={it.href}
                href={it.href}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                  active ? "bg-okbg font-medium text-primary" : "text-[#5A564B] hover:text-primary"
                }`}
              >
                <Icon size={15} strokeWidth={1.6} />
                {it.label}
              </Link>
            );
          })}
          <Link
            href="/"
            className="hidden shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted md:inline-flex"
          >
            <ArrowLeft size={15} strokeWidth={1.6} />
            学生端
          </Link>
        </nav>
      </div>
    </header>
  );
}
