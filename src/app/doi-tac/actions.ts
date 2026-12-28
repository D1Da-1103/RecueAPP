"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { authMessage, passwordError } from "@/lib/auth-messages";
import { isCardId } from "@/lib/data/cards";
import { done, failure, type FormState, text } from "@/lib/form-state";
import { CARD_IMAGE_BUCKET, MAX_CARD_IMAGES } from "@/lib/images";
import { parseCardForm } from "@/lib/partner/card-form";
import { isPersonalPhone, normalizePhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

// Ai cũng gọi được các action này bằng POST. Mỗi action tự kiểm tra đăng nhập;
// quyền trên từng thẻ do RLS quyết định vì luôn dùng client của người đăng nhập.

const TRY_AGAIN = "Chưa lưu được. Hãy thử lại sau ít phút.";

export async function updateProfile(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const displayName = text(formData, "display_name");
  const phone = normalizePhone(text(formData, "phone"));

  const errors: Record<string, string> = {};
  if (!displayName || displayName.length > 100) errors.display_name = "Nhập tên, tối đa 100 ký tự.";
  if (phone && !isPersonalPhone(phone)) errors.phone = "Số điện thoại không hợp lệ.";
  if (Object.keys(errors).length > 0) return failure("Hãy kiểm tra lại các ô được đánh dấu.", errors);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, phone: phone || null })
    .eq("id", user.id)
    .select("id");
  if (error) {
    console.error("updateProfile", error.message);
    return failure(TRY_AGAIN);
  }
  if (data.length === 0) return failure("Tài khoản đang bị khóa nên không sửa được.");
  refresh();
  return done("Đã lưu hồ sơ.");
}

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const password = String(formData.get("password") ?? "");
  const weak = passwordError(password);
  if (weak) return failure(weak, { password: weak });

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return failure(authMessage(error.code));
  // Người khác đang giữ phiên cũ sẽ bị đăng xuất.
  await supabase.auth.signOut({ scope: "others" });
  return done("Đã đổi mật khẩu.");
}

export async function saveCard(
  cardId: string | null,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  if (cardId !== null && !isCardId(cardId)) return failure("Thẻ không hợp lệ.");
  const parsed = parseCardForm(formData);
  if ("errors" in parsed) {
    return failure("Chưa lưu. Hãy kiểm tra lại các mục được đánh dấu.", parsed.errors);
  }

  const { card, wardCodes, services } = parsed.value;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_card", {
    p_card_id: cardId,
    p_card: card,
    p_ward_codes: wardCodes,
    p_services: services,
  });
  if (error) return failure(saveCardMessage(error));
  if (cardId === null) redirect(`/doi-tac/the/${data}?moi=1`);
  refresh();
  return done("Đã lưu thẻ.");
}

function saveCardMessage(error: { code: string; message: string }): string {
  if (error.message.includes("CARD_NOT_FOUND") || error.code === "42501") {
    return "Bạn không sửa được thẻ này. Thẻ đã bị xóa hoặc tài khoản đang bị khóa.";
  }
  if (error.message.includes("INVALID_SERVICES")) {
    return "Có dịch vụ không còn trong danh mục. Hãy tải lại trang.";
  }
  if (error.code === "23503") {
    return "Khu vực đã chọn không hợp lệ. Hãy chọn lại phường/xã.";
  }
  console.error("save_card", error.code, error.message);
  return TRY_AGAIN;
}

/** Chỉ tạo đơn chờ thanh toán. Thẻ chỉ được kích hoạt khi webhook SePay báo tiền về. */
export async function startPayment(cardId: string): Promise<FormState> {
  await requireUser();
  if (!isCardId(cardId)) return failure("Thẻ không hợp lệ.");
  const supabase = await createClient();
  const { data: orderId, error } = await supabase.rpc("create_payment_order", {
    p_card_id: cardId,
  });
  if (error) {
    if (error.message.includes("CARD_NOT_FOUND")) {
      return failure("Thẻ đã bị xóa hoặc tài khoản đang bị khóa.");
    }
    console.error("create_payment_order", error.code, error.message);
    return failure("Chưa tạo được đơn thanh toán. Hãy thử lại sau ít phút.");
  }
  redirect(`/doi-tac/thanh-toan/${orderId}`);
}

/** Ghi nhận ảnh mà trình duyệt vừa tải lên Storage. Trả về lỗi, hoặc null nếu xong. */
export async function addCardImage(cardId: string, path: string): Promise<string | null> {
  await requireUser();
  if (!isCardId(cardId) || typeof path !== "string") return "Ảnh không hợp lệ.";

  const supabase = await createClient();
  const { error } = await supabase
    .from("card_images")
    .insert({ card_id: cardId, storage_path: path });
  if (error) {
    await supabase.storage.from(CARD_IMAGE_BUCKET).remove([path]);
    if (error.message.includes("IMAGE_LIMIT")) return `Mỗi thẻ tối đa ${MAX_CARD_IMAGES} ảnh.`;
    console.error("addCardImage", error.message);
    return "Chưa lưu được ảnh. Hãy thử lại.";
  }
  refresh();
  return null;
}

export async function removeCardImage(imageId: string): Promise<string | null> {
  await requireUser();
  const failed = "Chưa xóa được ảnh. Hãy thử lại.";
  if (!isCardId(imageId)) return failed;

  const supabase = await createClient();
  // RLS chỉ cho xóa ảnh thuộc thẻ của mình.
  const { data, error } = await supabase
    .from("card_images")
    .delete()
    .eq("id", imageId)
    .select("storage_path");
  if (error || data.length === 0) return failed;

  const storage = await supabase.storage
    .from(CARD_IMAGE_BUCKET)
    .remove(data.map((row) => row.storage_path as string));
  // Ảnh đã rời khỏi thẻ; tệp còn sót trong kho không hiện ở đâu cả.
  if (storage.error) console.error("removeCardImage", storage.error.message);
  refresh();
  return null;
}
