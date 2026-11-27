import { prisma } from "@/lib/db";
import CardsClient from "@/components/CardsClient";

export const dynamic = "force-dynamic";

export default async function CardsPage() {
  const cards = await prisma.conceptCard.findMany({ orderBy: [{ book: "asc" }, { sort: "asc" }] });
  return (
    <CardsClient
      cards={cards.map((c) => ({
        id: c.id,
        book: c.book,
        chapter: c.chapter,
        term: c.term,
        definition: c.definition,
        contrast: c.contrast,
        page: c.page,
      }))}
    />
  );
}
