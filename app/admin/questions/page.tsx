import Link from "next/link";
import { prisma } from "@/lib/db";
import { BANKS, BANK_MAP, DIFFICULTY, TYPE_LABEL } from "@/lib/banks";
import QuestionRowActions from "@/components/admin/QuestionRowActions";
import { fmt, plainText } from "@/lib/questions";
import { bookShort } from "@/lib/textbook";

export const dynamic = "force-dynamic";

const SIZE = 20;

export default async function AdminQuestionsPage({
  searchParams,
}: {
  searchParams: { bank?: string; status?: string; q?: string; page?: string };
}) {
  const bank = searchParams.bank || "";
  const status = searchParams.status || "";
  const q = searchParams.q || "";
  const page = Math.max(1, Number(searchParams.page || 1));

  const where: Record<string, unknown> = { deletedAt: null };
  if (bank) where.bank = bank;
  if (status) where.status = status;
  if (q) where.OR = [{ id: { contains: q } }, { stem: { contains: q } }, { knowledgePoints: { contains: q } }];

  const [total, rows, counts] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * SIZE,
      take: SIZE,
      select: {
        id: true,
        bank: true,
        book: true,
        chapter: true,
        type: true,
        stem: true,
        difficulty: true,
        status: true,
        updatedAt: true,
        knowledgePoints: true,
      },
    }),
    prisma.question.groupBy({ by: ["bank"], where: { deletedAt: null }, _count: { bank: true } }),
  ]);

  const pages = Math.max(1, Math.ceil(total / SIZE));
  const countMap = new Map(counts.map((c) => [c.bank, c._count.bank]));

  const link = (over: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { bank, status, q, page: 1, ...over };
    Object.entries(merged).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && !(k === "page" && v === 1)) sp.set(k, String(v));
    });
    const s = sp.toString();
    return `/admin/questions${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-serif text-[24px] font-bold">题库管理</h1>
          <p className="mt-1 text-[12px] text-muted">
            共 {total} 条 · 4 个题库分栏，草稿题不会出现在学生端
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/import" className="btn-ghost px-3 py-2 text-[13px]">
            批量导入
          </Link>
          <Link href="/admin/questions/edit" className="btn-primary px-3 py-2 text-[13px]">
            新建题目
          </Link>
        </div>
      </header>

      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        <Link
          href={link({ bank: undefined })}
          className={`shrink-0 rounded-full border px-3 py-1 text-[12px] ${
            !bank ? "border-primary bg-primary text-white" : "border-line bg-white text-[#5A564B]"
          }`}
        >
          全部
        </Link>
        {BANKS.map((b) => (
          <Link
            key={b.key}
            href={link({ bank: b.key })}
            className={`shrink-0 rounded-full border px-3 py-1 text-[12px] ${
              bank === b.key ? "border-primary bg-primary text-white" : "border-line bg-white text-[#5A564B]"
            }`}
          >
            {b.short} {countMap.get(b.key) ?? 0}
          </Link>
        ))}
      </div>

      <form className="card flex flex-wrap items-center gap-2 p-3" action="/admin/questions">
        {bank && <input type="hidden" name="bank" value={bank} />}
        <select
          name="status"
          defaultValue={status}
          className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[12px] outline-none"
        >
          <option value="">全部状态</option>
          <option value="published">已发布</option>
          <option value="draft">草稿</option>
        </select>
        <input
          name="q"
          defaultValue={q}
          placeholder="搜索题号 / 题干 / 知识点"
          className="min-w-[160px] flex-1 rounded-lg border border-line bg-white px-3 py-1.5 text-[13px] outline-none focus:border-primary"
        />
        <button className="btn-ghost px-3 py-1.5 text-[13px]">筛选</button>
      </form>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead>
              <tr className="border-b border-line bg-inner text-left text-[12px] text-muted">
                <th className="px-3 py-2.5 font-normal">题号</th>
                <th className="px-3 py-2.5 font-normal">题干</th>
                <th className="px-3 py-2.5 font-normal">题库 / 教材·章节</th>
                <th className="px-3 py-2.5 font-normal">类型</th>
                <th className="px-3 py-2.5 font-normal">难度</th>
                <th className="px-3 py-2.5 font-normal">状态</th>
                <th className="px-3 py-2.5 font-normal">更新</th>
                <th className="px-3 py-2.5 text-right font-normal">操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-3 py-10 text-center text-[13px] text-muted">
                    没有符合条件的题目
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2.5 font-mono text-[12px] text-muted">{r.id}</td>
                  <td className="max-w-[320px] px-3 py-2.5">
                    <p className="truncate">{plainText(r.stem, 60)}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted">{r.chapter}</p>
                  </td>
                  <td className="px-3 py-2.5 text-[12px] text-muted">
                    {BANK_MAP[r.bank]?.short ?? r.bank}
                    <br />
                    <span className="text-[11px]" title={`${r.book} ${r.chapter}`}>
                      {bookShort(r.book)} · {r.chapter}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[12px]">{TYPE_LABEL[r.type] ?? r.type}</td>
                  <td className="px-3 py-2.5 text-[12px]">{DIFFICULTY[r.difficulty]}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] ${
                        r.status === "published" ? "bg-okbg text-okicon" : "bg-inner text-muted"
                      }`}
                    >
                      {r.status === "published" ? "已发布" : "草稿"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[12px] text-muted">{fmt(r.updatedAt)}</td>
                  <td className="px-3 py-2.5">
                    <QuestionRowActions id={r.id} status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2 text-[13px]">
          {page > 1 && (
            <Link href={link({ page: page - 1 })} className="btn-ghost px-3 py-1.5 text-[12px]">
              上一页
            </Link>
          )}
          <span className="text-muted">
            {page} / {pages}
          </span>
          {page < pages && (
            <Link href={link({ page: page + 1 })} className="btn-ghost px-3 py-1.5 text-[12px]">
              下一页
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
