import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import TabBar from "@/components/layout/TabBar";
import DesktopNav from "@/components/layout/DesktopNav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password");

  const [mistakeCount, pendingReview] = await Promise.all([
    prisma.mistakeItem.count({ where: { userId: user.id, status: "active" } }),
    prisma.reviewItem.count({ where: { userId: user.id, mastered: false, nextReviewAt: { lte: new Date() } } }),
  ]);

  return (
    <div className="min-h-screen bg-paper pb-24 md:pb-10">
      <DesktopNav nickname={user.nickname} role={user.role} pendingReview={pendingReview} />
      <main className="shell pt-4 md:pt-6">{children}</main>
      <TabBar mistakeCount={mistakeCount} />
      <footer className="mt-10 hidden pb-6 text-center md:block">
        <Link href="/me" className="text-[12px] text-muted hover:text-primary">
          知微生物 · 人教版 2019 版 · 仅供学习使用
        </Link>
      </footer>
    </div>
  );
}
