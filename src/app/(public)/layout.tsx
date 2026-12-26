import Link from "next/link";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-neutral-200">
        <div className="mx-auto w-full max-w-md px-4">
          <Link href="/" className="inline-flex min-h-12 items-center font-bold">
            Cứu hộ giao thông
          </Link>
        </div>
      </header>
      {children}
    </>
  );
}
