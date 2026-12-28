import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Đăng nhập đối tác" };

export default function SignInPage({ searchParams }: PageProps<"/dang-nhap">) {
  return (
    <>
      <h1 className="text-2xl font-bold">Đăng nhập đối tác</h1>
      <Suspense fallback={<p role="status">Đang tải...</p>}>
        <SignInContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function SignInContent({
  searchParams,
}: {
  searchParams: PageProps<"/dang-nhap">["searchParams"];
}) {
  const { next, loi } = await searchParams;
  return (
    <>
      {loi === "lien-ket" && (
        <p role="alert" className="rounded-lg bg-neutral-100 p-3">
          Liên kết đã hết hạn, đã dùng rồi, hoặc được mở ở trình duyệt khác. Nếu bạn vừa đăng ký, email
          có thể đã được xác nhận: hãy thử đăng nhập.
        </p>
      )}
      <SignInForm next={typeof next === "string" ? next : undefined} />
    </>
  );
}
