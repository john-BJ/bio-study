import { prisma } from "@/lib/db";
import { fmt } from "@/lib/questions";

export const dynamic = "force-dynamic";

const ACTION_LABEL: Record<string, string> = {
  create_question: "新建题目",
  update_question: "编辑题目",
  toggle_question: "上下架",
  copy_question: "复制题目",
  delete_question: "删除题目",
  import: "批量导入",
  rollback: "回滚批次",
  create_account: "新增账号",
  reset_password: "重置密码",
  disable_account: "停用账号",
  enable_account: "启用账号",
};

export default async function LogsPage() {
  const logs = await prisma.operationLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  const admins = await prisma.user.findMany({ where: { role: "admin" }, select: { id: true, nickname: true } });
  const adminMap = new Map(admins.map((a) => [a.id, a.nickname]));

  const since = new Date(Date.now() - 90 * 86400000);
  const kept = logs.filter((l) => l.createdAt >= since);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-serif text-[24px] font-bold">操作日志</h1>
        <p className="mt-1 text-[12px] text-muted">最近 100 条，保留 90 天</p>
      </header>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead>
              <tr className="border-b border-line bg-inner text-left text-[12px] text-muted">
                <th className="px-3 py-2.5 font-normal">时间</th>
                <th className="px-3 py-2.5 font-normal">操作人</th>
                <th className="px-3 py-2.5 font-normal">动作</th>
                <th className="px-3 py-2.5 font-normal">对象</th>
                <th className="px-3 py-2.5 font-normal">说明</th>
              </tr>
            </thead>
            <tbody>
              {kept.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-10 text-center text-[13px] text-muted">
                    暂无操作记录
                  </td>
                </tr>
              )}
              {kept.map((l) => (
                <tr key={l.id} className="border-b border-line last:border-0">
                  <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-muted">{fmt(l.createdAt, true)}</td>
                  <td className="px-3 py-2.5">{adminMap.get(l.adminId) ?? "管理员"}</td>
                  <td className="px-3 py-2.5">{ACTION_LABEL[l.action] ?? l.action}</td>
                  <td className="px-3 py-2.5 font-mono text-[12px] text-muted">{l.target}</td>
                  <td className="max-w-[280px] truncate px-3 py-2.5 text-[12px] text-muted">{l.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
