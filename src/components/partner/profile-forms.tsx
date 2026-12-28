"use client";

import { changePassword, updateProfile } from "@/app/doi-tac/actions";
import { FormMessage, SubmitButton, TextField } from "@/components/ui/form";
import { useFormAction } from "@/components/ui/use-form-action";
import { MIN_PASSWORD } from "@/lib/auth-messages";

export function ProfileForm({ displayName, phone }: { displayName: string; phone: string }) {
  const { state, pending, formProps } = useFormAction(updateProfile);
  return (
    <form {...formProps} className="flex flex-col gap-4">
      <TextField
        label="Tên của bạn hoặc tên tiệm"
        name="display_name"
        autoComplete="name"
        defaultValue={displayName}
        maxLength={100}
        required
        error={state.errors?.display_name}
      />
      <TextField
        label="Điện thoại liên hệ (không bắt buộc)"
        name="phone"
        type="tel"
        autoComplete="tel"
        defaultValue={phone}
        hint="Khách không thấy số này. Số khách gọi là hotline trên từng thẻ."
        error={state.errors?.phone}
      />
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Lưu hồ sơ</SubmitButton>
    </form>
  );
}

export function PasswordForm({ email }: { email: string }) {
  const { state, pending, formProps } = useFormAction(changePassword);
  if (state.status === "done") return <FormMessage state={state} />;
  return (
    <form {...formProps} className="flex flex-col gap-4">
      {/* Giúp trình quản lý mật khẩu biết đang đổi cho tài khoản nào. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <TextField
        label="Mật khẩu mới"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD}
        required
        hint={`Ít nhất ${MIN_PASSWORD} ký tự. Các thiết bị khác sẽ bị đăng xuất.`}
        error={state.errors?.password}
      />
      {!state.errors && <FormMessage state={state} />}
      <SubmitButton pending={pending}>Đổi mật khẩu</SubmitButton>
    </form>
  );
}
