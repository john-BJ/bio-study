import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AdminNav from "@/components/layout/AdminNav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/admin");
  if (user.role !== "admin") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="font-serif text-[22px] font-bold">403</p>
        <p className="text-[14px] text-muted">你没有访问管理后台的权限</p>
        <a href="/" className="btn-primary mt-2">
          回到学习首页
        </a>
      </div>
    );
  }
  if (user.mustChangePassword) redirect("/change-password");

  return (
    <div className="min-h-screen bg-paper">
      <AdminNav nickname={user.nickname} />
      <main className="mx-auto w-full max-w-[1100px] px-4 py-5 md:px-6 md:py-7">{children}</main>
    </div>
  );
}
