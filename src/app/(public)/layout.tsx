import Link from "next/link";
import { SiteHeader } from "@/components/ui/site-header";
import { PARTNER_HOME } from "@/lib/login-url";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader>
        {/* Khách hiếm khi bấm nên không tải trước trang đối tác. */}
        <Link
          href={PARTNER_HOME}
          prefetch={false}
          className="inline-flex min-h-12 items-center text-sm text-neutral-700"
        >
          Dành cho thợ
        </Link>
      </SiteHeader>
      {children}
    </>
  );
}
