import { apiUser } from "@/lib/auth";
import { findActiveSession } from "@/lib/study";
import { parseJSON, QueueItem } from "@/lib/questions";

export async function GET() {
  const { user, error } = await apiUser();
  if (error) return error;
  const s = await findActiveSession(user!.id);
  if (!s) return Response.json({ session: null });
  const queue = parseJSON<QueueItem[]>(s.queue, []);
  return Response.json({
    session: {
      id: s.id,
      bank: s.bank,
      mode: s.mode,
      plannedTotal: s.plannedTotal,
      answered: s.answered,
      cursor: s.cursor,
      queueLength: queue.length,
      repeatTotal: s.repeatTotal,
      startedAt: s.startedAt,
    },
  });
}
