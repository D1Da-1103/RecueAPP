import Link from "next/link";
import type { ReactNode } from "react";

export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="border-b border-neutral-200">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-4 px-4">
        <Link href="/" className="inline-flex min-h-12 items-center font-bold">
          Cứu hộ giao thông
        </Link>
        {children}
      </div>
    </header>
  );
}
