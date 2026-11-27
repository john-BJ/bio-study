import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import ChangePasswordForm from "./ChangePasswordForm";

export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
      <div className="w-full max-w-[400px]">
        <h1 className="mb-1 font-serif text-[24px] font-bold">修改密码</h1>
        <p className="mb-6 text-[13px] text-muted">
          {user.mustChangePassword ? "首次登录需修改初始密码后才能继续使用" : "修改后需重新登录"}
        </p>
        <div className="card p-6">
          <ChangePasswordForm />
        </div>
      </div>
    </div>
  );
}
