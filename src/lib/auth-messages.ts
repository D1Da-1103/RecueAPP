export const MIN_PASSWORD = 8;
// Supabase băm mật khẩu bằng bcrypt, chỉ dùng 72 byte đầu.
const MAX_PASSWORD_BYTES = 72;

export function passwordError(password: string): string | null {
  if (password.length < MIN_PASSWORD) return `Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return "Mật khẩu quá dài.";
  return null;
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email hoặc mật khẩu không đúng.",
  email_not_confirmed: "Email chưa được xác nhận. Hãy mở liên kết trong thư chúng tôi đã gửi.",
  user_already_exists: "Email này đã có tài khoản. Hãy đăng nhập.",
  email_exists: "Email này đã có tài khoản. Hãy đăng nhập.",
  email_address_invalid: "Địa chỉ email không hợp lệ.",
  email_address_not_authorized: "Hệ thống chưa gửi được thư tới địa chỉ này.",
  weak_password: "Mật khẩu quá dễ đoán. Hãy chọn mật khẩu khác.",
  same_password: "Mật khẩu mới phải khác mật khẩu cũ.",
  over_email_send_rate_limit: "Đã gửi quá nhiều thư. Hãy thử lại sau ít phút.",
  over_request_rate_limit: "Bạn thử quá nhiều lần. Hãy đợi ít phút.",
  signup_disabled: "Hiện chưa mở đăng ký.",
  user_banned: "Tài khoản này đã bị khóa.",
  reauthentication_needed: "Hãy đăng nhập lại rồi đổi mật khẩu.",
};

/** Không trả nguyên lỗi gốc cho người dùng. */
export function authMessage(code: string | undefined): string {
  return MESSAGES[code ?? ""] ?? "Chưa thực hiện được. Hãy thử lại sau ít phút.";
}
