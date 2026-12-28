"use client";

import Link from "next/link";
import { requestPasswordReset, signIn, signUp } from "@/app/(auth)/actions";
import { FormMessage, SubmitButton, TextField } from "@/components/ui/form";
import { useFormAction } from "@/components/ui/use-form-action";
import { MIN_PASSWORD } from "@/lib/auth-messages";

const LINK = "inline-flex min-h-11 items-center font-medium text-red-700";
const FORM = "flex flex-col gap-4";

export function SignInForm({ next }: { next?: string }) {
  const { state, pending, formProps } = useFormAction(signIn);
  return (
    <form {...formProps} className={FORM}>
      <input type="hidden" name="next" value={next ?? ""} />
      <TextField label="Email" name="email" type="email" autoComplete="email" required />
      <TextField
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Đăng nhập</SubmitButton>
      <div className="flex flex-wrap justify-between gap-x-4">
        <Link href="/dang-ky" className={LINK}>
          Tạo tài khoản
        </Link>
        <Link href="/quen-mat-khau" className={LINK}>
          Quên mật khẩu
        </Link>
      </div>
    </form>
  );
}

export function SignUpForm() {
  const { state, pending, formProps } = useFormAction(signUp);
  if (state.status === "done") return <FormMessage state={state} />;
  return (
    <form {...formProps} className={FORM}>
      <TextField
        label="Tên của bạn hoặc tên tiệm"
        name="display_name"
        autoComplete="name"
        maxLength={100}
        required
        error={state.errors?.display_name}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={state.errors?.email}
      />
      <TextField
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD}
        required
        hint={`Ít nhất ${MIN_PASSWORD} ký tự.`}
        error={state.errors?.password}
      />
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Đăng ký</SubmitButton>
      <Link href="/dang-nhap" className={LINK}>
        Đã có tài khoản? Đăng nhập
      </Link>
    </form>
  );
}

export function ForgotPasswordForm() {
  const { state, pending, formProps } = useFormAction(requestPasswordReset);
  if (state.status === "done") return <FormMessage state={state} />;
  return (
    <form {...formProps} className={FORM}>
      <TextField label="Email" name="email" type="email" autoComplete="email" required />
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Gửi liên kết</SubmitButton>
      <Link href="/dang-nhap" className={LINK}>
        Quay lại đăng nhập
      </Link>
    </form>
  );
}
