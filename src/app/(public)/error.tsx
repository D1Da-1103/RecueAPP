"use client";

import { useEffect } from "react";

export default function PublicError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="text-xl font-bold">Không tải được dữ liệu</h1>
      <p className="mt-2">Kiểm tra kết nối mạng rồi thử lại.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 min-h-12 rounded-lg bg-red-700 px-6 font-bold text-white"
      >
        Thử lại
      </button>
    </main>
  );
}
