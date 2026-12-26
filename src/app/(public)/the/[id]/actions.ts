"use server";

import { headers } from "next/headers";
import { isCardId } from "@/lib/data/cards";
import { MAX_REPORT_DETAIL, REPORT_REASONS, type ReportState } from "@/lib/reports";
import { getClientIp, hashIp } from "@/lib/security/ip";
import { createAdminClient } from "@/lib/supabase/admin";

const failure = (message: string): ReportState => ({ status: "error", message });

/** Ai cũng gọi được action này nên phải tự kiểm tra mọi dữ liệu nhận vào. */
export async function reportCard(
  cardId: string,
  _previous: ReportState,
  formData: FormData,
): Promise<ReportState> {
  const reason = formData.get("reason");
  const detail = formData.get("detail") ?? "";

  if (!isCardId(cardId)) return failure("Thẻ không hợp lệ.");
  if (!REPORT_REASONS.some((item) => item.value === reason)) {
    return failure("Hãy chọn một lý do.");
  }
  if (typeof detail !== "string" || detail.length > MAX_REPORT_DETAIL) {
    return failure(`Mô tả tối đa ${MAX_REPORT_DETAIL} ký tự.`);
  }

  const { data, error } = await createAdminClient().rpc("submit_card_report", {
    p_card_id: cardId,
    p_reason: reason,
    p_detail: detail,
    p_ip_hmac: hashIp(getClientIp(await headers())),
  });
  if (error) {
    console.error("submit_card_report", error.message);
    return failure("Chưa gửi được báo cáo. Hãy thử lại sau ít phút.");
  }
  if (data === "IP_LIMIT") {
    return failure("Bạn đã báo cáo thẻ này nhiều lần hôm nay. Chúng tôi đang xem xét.");
  }
  if (data === "CARD_NOT_FOUND") return failure("Thẻ này không còn hiển thị.");
  return { status: "done", message: "Đã gửi báo cáo. Cảm ơn bạn, chúng tôi sẽ kiểm tra thẻ này." };
}
