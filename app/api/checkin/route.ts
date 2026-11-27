import { apiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dayKey } from "@/lib/questions";

export async function POST() {
  const { user, error } = await apiUser();
  if (error) return error;
  const date = dayKey();
  const existing = await prisma.checkin.findUnique({
    where: { userId_date: { userId: user!.id, date } },
  });
  if (existing) return Response.json({ ok: true, already: true });
  await prisma.checkin.create({ data: { userId: user!.id, date } });
  return Response.json({ ok: true });
}

export async function GET() {
  const { user, error } = await apiUser();
  if (error) return error;
  const rows = await prisma.checkin.findMany({ where: { userId: user!.id }, orderBy: { date: "desc" }, take: 60 });
  return Response.json({ days: rows.map((r) => r.date) });
}
