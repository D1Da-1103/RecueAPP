import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/ui/site-header";
import { getMyProfile } from "@/lib/data/partner";

export const metadata: Metadata = {
  title: "Trang đối tác - Cứu hộ giao thông",
  robots: { index: false },
};

const NAV = "inline-flex min-h-12 items-center text-sm font-medium";

export default function PartnerLayout({ children }: LayoutProps<"/doi-tac">) {
  return (
    <>
      <SiteHeader>
        <nav aria-label="Trang đối tác" className="flex gap-4">
          <Link href="/doi-tac" className={NAV}>
            Thẻ
          </Link>
          <Link href="/doi-tac/ho-so" className={NAV}>
            Hồ sơ
          </Link>
        </nav>
      </SiteHeader>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-6">
        <Suspense>
          <SuspendedNotice />
        </Suspense>
        {children}
      </main>
    </>
  );
}

async function SuspendedNotice() {
  const profile = await getMyProfile();
  if (!profile.suspended_at) return null;
  return (
    <p role="alert" className="rounded-lg border border-red-700 p-3">
      <strong>Tài khoản đang bị khóa.</strong> Thẻ của bạn không hiển thị với khách và bạn không sửa
      được nội dung.
      {profile.suspended_reason && ` Lý do: ${profile.suspended_reason}`}
    </p>
  );
}
