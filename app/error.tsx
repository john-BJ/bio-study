"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-paper px-6 text-center">
      <p className="font-serif text-[22px] font-bold">页面出了点问题</p>
      <p className="max-w-[360px] text-[13px] text-muted">
        已记录本次错误，你可以重试；若反复出现，请把操作步骤告诉管理员。
      </p>
      <div className="mt-2 flex gap-2">
        <button onClick={reset} className="btn-primary px-4 py-2.5">
          重试
        </button>
        <a href="/" className="btn-ghost px-4 py-2.5">
          回首页
        </a>
      </div>
    </div>
  );
}
