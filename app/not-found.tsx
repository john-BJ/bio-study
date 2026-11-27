import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-paper px-6 text-center">
      <p className="font-serif text-[40px] font-bold text-primary">404</p>
      <p className="text-[15px]">这个页面不存在</p>
      <p className="text-[12px] text-muted">可能是链接过期，或题目已被删除</p>
      <Link href="/" className="btn-primary mt-2">
        回到学习首页
      </Link>
    </div>
  );
}
