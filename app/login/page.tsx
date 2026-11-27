import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "./LoginForm";
import { getCurrentUser } from "@/lib/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { redirect?: string; closed?: string };
}) {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[10px] bg-primary font-serif text-[28px] text-white">
            生
          </div>
          <h1 className="font-serif text-[30px] font-bold tracking-wide text-ink">知微生物</h1>
          <p className="mt-2 text-[13px] tracking-[0.08em] text-muted">高中生物 · 概念与实验</p>
        </div>

        <div className="card p-6">
          <LoginForm redirectTo={searchParams.redirect} />
        </div>

        {searchParams.closed === "1" && (
          <p className="mt-4 rounded-lg bg-badbg px-4 py-3 text-[13px] text-badicon">
            该账号已停用，请联系管理员。
          </p>
        )}

        <div className="mt-6 text-center text-[12px] leading-relaxed text-muted">
          <p>内测账号：stu01 / Bio@Stu2026</p>
          <p className="mt-1">管理员：admin / Bio@Admin2026（首次登录需改密）</p>
        </div>

        <p className="mt-8 text-center text-[11px] text-[#B6B1A2]">
          <Link href="/" className="hover:text-primary">
            知微生物
          </Link>
          · 人教版 2019 版 · 仅供学习使用
        </p>
      </div>
    </div>
  );
}
