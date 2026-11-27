"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

interface Card {
  id: string;
  book: string;
  chapter: string;
  term: string;
  definition: string;
  contrast: string;
  page: number;
}

export default function CardsClient({ cards }: { cards: Card[] }) {
  const [kw, setKw] = useState("");

  const filtered = useMemo(() => {
    const k = kw.trim();
    if (!k) return cards;
    return cards.filter(
      (c) => c.term.includes(k) || c.definition.includes(k) || c.contrast.includes(k) || c.chapter.includes(k)
    );
  }, [cards, kw]);

  const groups = useMemo(() => {
    const map = new Map<string, Map<string, Card[]>>();
    for (const c of filtered) {
      if (!map.has(c.book)) map.set(c.book, new Map());
      const byChapter = map.get(c.book)!;
      if (!byChapter.has(c.chapter)) byChapter.set(c.chapter, []);
      byChapter.get(c.chapter)!.push(c);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-serif text-[26px] font-bold">概念卡</h1>
        <p className="mt-1 text-[12px] text-muted">名词 + 一句话定义 + 易混对比 + 教材页码，考前速查</p>
      </header>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" strokeWidth={1.6} />
        <input
          value={kw}
          onChange={(e) => setKw(e.target.value)}
          placeholder="搜索名词、章节或知识点，如「主动运输」"
          className="w-full rounded-lg border border-line bg-white py-2.5 pl-9 pr-3 text-[14px] outline-none focus:border-primary"
        />
      </div>

      {groups.length === 0 ? (
        <div className="card py-12 text-center">
          <p className="text-[14px]">没有匹配的概念卡</p>
          <p className="mt-1 text-[12px] text-muted">换个关键词试试</p>
        </div>
      ) : (
        groups.map(([book, chapters]) => (
          <section key={book} className="space-y-2">
            <h2 className="px-1 pt-1 text-[13px] font-medium tracking-[0.06em] text-[#4A463C]">{book}</h2>
            {Array.from(chapters.entries()).map(([chapter, list]) => (
              <div key={chapter} className="card overflow-hidden">
                <p className="border-b border-line bg-inner px-4 py-2 text-[12px] text-muted">{chapter}</p>
                <ul className="divide-y divide-line">
                  {list.map((c) => (
                    <li key={c.id} className="px-4 py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-serif text-[16px] font-bold">{c.term}</h3>
                        <span className="shrink-0 text-[11px] text-muted">P{c.page}</span>
                      </div>
                      <p className="mt-1 text-[13px] leading-relaxed text-[#4A463C]">{c.definition}</p>
                      {c.contrast && (
                        <p className="mt-1.5 rounded-md bg-inner px-2.5 py-1.5 text-[12px] leading-relaxed text-muted">
                          易混：{c.contrast}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}
