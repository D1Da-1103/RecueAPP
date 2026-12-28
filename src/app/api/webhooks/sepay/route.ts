import { requireEnv } from "@/lib/env";
import { verifySepay } from "@/lib/payment/sepay-signature";
import { createAdminClient } from "@/lib/supabase/admin";

const reject = (status: number, error: string) =>
  Response.json({ success: false, error }, { status });

/**
 * Nơi DUY NHẤT kích hoạt và gia hạn thẻ. Mọi kiểm tra về mã, số tiền, giao dịch trùng nằm
 * trong process_sepay_transaction, chạy trong một transaction.
 *
 * SePay coi là thành công khi nhận 200 kèm {"success": true}. Mã khác 2xx được gửi lại nếu bật
 * "Tự động gửi lại khi server trả lỗi", nên lỗi tạm thời phải trả 5xx để không mất tiền của khách.
 */
export async function POST(request: Request) {
  const secret = requireEnv("SEPAY_WEBHOOK_SECRET", process.env.SEPAY_WEBHOOK_SECRET);
  const rawBody = new Uint8Array(await request.arrayBuffer());
  if (!verifySepay(rawBody, request.headers, secret)) {
    return reject(401, "Chữ ký không hợp lệ");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return reject(400, "Nội dung không phải JSON");
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return reject(400, "Nội dung không đúng dạng");
  }

  const { data: result, error } = await createAdminClient().rpc("process_sepay_transaction", {
    p_payload: payload,
  });
  if (error) {
    console.error("process_sepay_transaction", error.code, error.message);
    // Nhóm 22: dữ liệu sai dạng, gửi lại cũng vô ích.
    return error.code?.startsWith("22")
      ? reject(400, "Dữ liệu giao dịch không hợp lệ")
      : reject(500, "Chưa xử lý được, hãy gửi lại");
  }

  // MATCHED, UNMATCHED (chờ admin đối soát), DUPLICATE và IGNORED đều là đã nhận xong.
  console.info("sepay", result);
  return Response.json({ success: true });
}
