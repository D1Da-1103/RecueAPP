import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Quên mật khẩu" };

export default function ForgotPasswordPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Quên mật khẩu</h1>
        <p className="mt-1 text-neutral-700">Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu.</p>
      </div>
      <ForgotPasswordForm />
    </>
  );
}
