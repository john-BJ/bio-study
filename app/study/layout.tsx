import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function StudyLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/study");
  if (user.mustChangePassword) redirect("/change-password");
  return <div className="min-h-screen bg-paper">{children}</div>;
}
