import { prisma } from "@/lib/db";
import AccountsClient from "@/components/admin/AccountsClient";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const users = await prisma.user.findMany({ orderBy: [{ role: "asc" }, { username: "asc" }] });

  const stats = await prisma.attempt.groupBy({
    by: ["userId"],
    _count: { userId: true },
  });
  const attemptMap = new Map(stats.map((s) => [s.userId, s._count.userId]));

  const mistakeStats = await prisma.mistakeItem.groupBy({ by: ["userId"], where: { status: "active" }, _count: { userId: true } });
  const mistakeMap = new Map(mistakeStats.map((s) => [s.userId, s._count.userId]));

  return (
    <AccountsClient
      rows={users.map((u) => ({
        id: u.id,
        username: u.username,
        nickname: u.nickname,
        role: u.role,
        disabled: u.disabled,
        mustChangePassword: u.mustChangePassword,
        locked: !!u.lockedUntil && u.lockedUntil.getTime() > Date.now(),
        attempts: attemptMap.get(u.id) ?? 0,
        mistakes: mistakeMap.get(u.id) ?? 0,
      }))}
    />
  );
}
