"use server";

import { redirect } from "next/navigation";
import { authMessage, passwordError } from "@/lib/auth-messages";
import { requireEnv } from "@/lib/env";
import { done, failure, type FormState, text } from "@/lib/form-state";
import { PARTNER_HOME, safeNext } from "@/lib/login-url";
import { createClient } from "@/lib/supabase/server";

const EMAIL = /^\S+@\S+\.\S+$/;

function confirmUrl(next: string) {
  const siteUrl = requireEnv("SITE_URL", process.env.SITE_URL);
  return new URL(`/xac-nhan?next=${encodeURIComponent(next)}`, siteUrl).href;
}

const password = (formData: FormData) => String(formData.get("password") ?? "");

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email");
  if (!email || !password(formData)) return failure("Hãy nhập email và mật khẩu.");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: password(formData),
  });
  if (error) return failure(authMessage(error.code));
  redirect(safeNext(formData.get("next")));
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const displayName = text(formData, "display_name");
  const email = text(formData, "email");
  const weak = passwordError(password(formData));

  const errors: Record<string, string> = {};
  if (!displayName || displayName.length > 100) errors.display_name = "Nhập tên, tối đa 100 ký tự.";
  if (!EMAIL.test(email)) errors.email = "Địa chỉ email không hợp lệ.";
  if (weak) errors.password = weak;
  if (Object.keys(errors).length > 0) return failure("Hãy kiểm tra lại các ô được đánh dấu.", errors);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: password(formData),
    options: { data: { display_name: displayName }, emailRedirectTo: confirmUrl(PARTNER_HOME) },
  });
  if (error) return failure(authMessage(error.code));
  // Có phiên ngay nghĩa là Supabase đang tắt bước xác nhận email.
  if (data.session) redirect(PARTNER_HOME);
  return done(
    `Chúng tôi đã gửi thư tới ${email}. Mở liên kết trong thư, trên chính trình duyệt này, để hoàn tất đăng ký. ` +
      "Nếu không thấy thư, hãy xem mục thư rác hoặc thử đăng nhập vì email có thể đã có tài khoản.",
  );
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email");
  if (!EMAIL.test(email)) return failure("Địa chỉ email không hợp lệ.");

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: confirmUrl(`${PARTNER_HOME}/mat-khau`),
  });
  if (error) return failure(authMessage(error.code));
  // Không cho biết email có tài khoản hay không.
  return done(
    `Nếu ${email} có tài khoản, bạn sẽ nhận được thư đặt lại mật khẩu. Hãy mở liên kết trên chính trình duyệt này.`,
  );
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/dang-nhap");
}
