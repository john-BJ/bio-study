import { prisma } from "@/lib/db";
import ImportClient from "@/components/admin/ImportClient";
import { fmt } from "@/lib/questions";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const batches = await prisma.importBatch.findMany({ orderBy: { createdAt: "desc" }, take: 10 });
  return (
    <ImportClient
      batches={batches.map((b) => ({
        id: b.id,
        filename: b.filename,
        totalRows: b.totalRows,
        okRows: b.okRows,
        updateRows: b.updateRows,
        failRows: b.failRows,
        rolledBack: b.rolledBack,
        createdAt: fmt(b.createdAt, true),
      }))}
    />
  );
}
