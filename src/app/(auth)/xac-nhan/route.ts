import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { safeNext } from "@/lib/login-url";
import { createClient } from "@/lib/supabase/server";

/**
 * Đích của liên kết trong thư xác nhận và đặt lại mật khẩu.
 *   ?code=        mẫu thư mặc định của Supabase, phải mở cùng trình duyệt đã gửi yêu cầu
 *   ?token_hash=  mẫu thư tùy chỉnh (cần SMTP riêng), mở ở đâu cũng được
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type");

  let confirmed = false;
  if (code) {
    const { error } = await (await createClient()).auth.exchangeCodeForSession(code);
    confirmed = !error;
  } else if (tokenHash && (type === "email" || type === "recovery")) {
    const { error } = await (await createClient()).auth.verifyOtp({ type, token_hash: tokenHash });
    confirmed = !error;
  }

  redirect(confirmed ? safeNext(params.get("next")) : "/dang-nhap?loi=lien-ket");
}
