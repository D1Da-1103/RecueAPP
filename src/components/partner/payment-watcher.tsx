"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { SECONDARY_BUTTON } from "@/components/ui/form";

const EVERY_MS = 5_000;
const STOP_AFTER_MS = 10 * 60_000;

/**
 * Hỏi lại server xem đơn đã được webhook xác nhận chưa. Chỉ đọc: trình duyệt không bao giờ
 * tự báo là đã trả tiền.
 */
export function PaymentWatcher() {
  const router = useRouter();
  const [stopped, setStopped] = useState(false);
  const [checking, startChecking] = useTransition();

  useEffect(() => {
    if (stopped) return;
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = setInterval(refresh, EVERY_MS);
    const limit = setTimeout(() => setStopped(true), STOP_AFTER_MS);
    // Vừa quay lại từ ứng dụng ngân hàng thì hỏi ngay.
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      clearTimeout(limit);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, stopped]);

  if (!stopped) {
    return (
      <p role="status" className="rounded-lg bg-neutral-100 p-3">
        Đang chờ tiền về. Trang tự cập nhật, bạn không cần bấm gì thêm.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-neutral-100 p-3">
      <p role="status">Chưa nhận được tiền sau 10 phút.</p>
      <button
        type="button"
        disabled={checking}
        onClick={() => startChecking(() => router.refresh())}
        className={SECONDARY_BUTTON}
      >
        {checking ? "Đang kiểm tra..." : "Kiểm tra lại"}
      </button>
    </div>
  );
}
