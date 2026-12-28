import { type ReactNode, Suspense } from "react";

/**
 * Bọc nội dung từng trang đối tác. Đặt ở trang chứ không ở layout để khi chuyển giữa
 * các trang, trang mới hiện ngay với dòng chờ thay vì đứng yên.
 */
export function PartnerPage({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-neutral-600">
          Đang tải...
        </p>
      }
    >
      {children}
    </Suspense>
  );
}
