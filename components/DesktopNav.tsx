"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";

const ITEMS = [
  { href: "/", label: "学习" },
  { href: "/review", label: "复习" },
  { href: "/mistakes", label: "错题本" },
  { href: "/cards", label: "概念卡" },
  { href: "/leaderboard", label: "排行榜" },
  { href: "/settings", label: "学习设置" },
  { href: "/me", label: "我的" },
];

export default function DesktopNav({
  nickname,
  role,
}: {
  nickname: string;
  role: string;
  pendingReview: number;
}) {
  const pathname = usePathname();
  return (
    <header className="hidden border-b border-line bg-[#FBF9F2]/90 backdrop-blur md:block">
      <div className="shell flex h-16 items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-primary font-serif text-[17px] text-white">
              生
            </span>
            <span className="font-serif text-[20px] font-bold tracking-wide text-ink">知微生物</span>
          </Link>
          <nav className="flex items-center gap-1">
            {ITEMS.map((it) => {
              const active = it.href === "/" ? pathname === "/" : pathname.startsWith(it.href);
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  className={`rounded-lg px-3 py-1.5 text-[14px] transition-colors ${
                    active ? "bg-okbg font-medium text-primary" : "text-[#5A564B] hover:text-primary"
                  }`}
                >
                  {it.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          {role === "admin" && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] text-primary"
            >
              <ShieldCheck size={14} strokeWidth={1.6} />
              管理后台
            </Link>
          )}
          <span className="text-[13px] text-muted">{nickname}</span>
          <form action="/api/auth/logout" method="post">
            <button className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-seal">
              <LogOut size={14} strokeWidth={1.6} />
              退出
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
