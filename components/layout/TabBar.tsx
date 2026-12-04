"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings2, Layers, Compass, NotebookPen, User } from "lucide-react";

const ITEMS = [
  { href: "/settings", label: "学习设置", icon: Settings2 },
  { href: "/cards", label: "概念卡", icon: Layers },
  { href: "/", label: "学习", icon: Compass },
  { href: "/mistakes", label: "错题本", icon: NotebookPen },
  { href: "/me", label: "我的", icon: User },
];

export default function TabBar({ mistakeCount = 0 }: { mistakeCount?: number }) {
  const pathname = usePathname();
  return (
    <nav className="tabbar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[#FBF9F2]/95 backdrop-blur md:hidden">
      <ul className="mx-auto flex max-w-shell items-end justify-around px-2 pb-2 pt-1.5">
        {ITEMS.map((it) => {
          const active = it.href === "/" ? pathname === "/" : pathname.startsWith(it.href);
          const Icon = it.icon;
          return (
            <li key={it.href} className="flex-1">
              <Link href={it.href} className="flex flex-col items-center gap-1 py-1">
                <span
                  className={`relative flex h-8 w-11 items-center justify-center rounded-[12px] transition-all duration-150 ${
                    active ? "-translate-y-1 bg-primary text-white" : "text-[#9C9789]"
                  }`}
                >
                  <Icon size={18} strokeWidth={1.5} />
                  {it.href === "/mistakes" && mistakeCount > 0 && (
                    <span className="absolute -right-1 -top-1 min-w-[16px] rounded-full bg-seal px-1 text-[10px] leading-[16px] text-white">
                      {mistakeCount > 99 ? "99+" : mistakeCount}
                    </span>
                  )}
                </span>
                <span className={`text-[12px] ${active ? "font-medium text-primary" : "text-[#9C9789]"}`}>
                  {it.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
