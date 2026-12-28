"use client";

import { useState } from "react";

export function CopyRow({ label, value, copy }: { label: string; value: string; copy?: string }) {
  const [note, setNote] = useState("");

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(copy ?? value);
      setNote("Đã chép");
    } catch {
      // Trình duyệt chặn khi trang không chạy https.
      setNote("Không chép được");
    }
    setTimeout(() => setNote(""), 2000);
  }

  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <dt className="text-sm text-neutral-600">{label}</dt>
        <dd className="font-bold wrap-anywhere">{value}</dd>
      </div>
      <dd className="shrink-0">
        <button
          type="button"
          onClick={onCopy}
          aria-label={`Chép ${label.toLowerCase()}`}
          className="min-h-11 px-2 font-medium text-red-700"
        >
          <span aria-live="polite">{note || "Chép"}</span>
        </button>
      </dd>
    </div>
  );
}
