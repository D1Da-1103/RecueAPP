import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Đăng ký đối tác" };

export default function SignUpPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Đăng ký đối tác</h1>
        <p className="mt-1 text-neutral-700">
          Dành cho thợ và đơn vị cứu hộ. Khách cần gọi thợ không phải đăng ký.
        </p>
      </div>
      <SignUpForm />
    </>
  );
}
