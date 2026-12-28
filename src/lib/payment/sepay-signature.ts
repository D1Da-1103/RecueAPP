import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDS = 5 * 60;

export function signSepay(rawBody: Uint8Array | string, timestamp: string, secret: string): string {
  return `sha256=${createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest("hex")}`;
}

/**
 * Chữ ký là HMAC-SHA256 của "{timestamp}.{raw_body}". Phải tính trên đúng các byte nhận được,
 * không parse rồi ghép lại JSON. Timestamp cũ bị từ chối để không phát lại được yêu cầu cũ.
 * https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc
 */
export function verifySepay(
  rawBody: Uint8Array,
  headers: Headers,
  secret: string,
  now = Date.now(),
): boolean {
  const timestamp = headers.get("x-sepay-timestamp") ?? "";
  const signature = headers.get("x-sepay-signature") ?? "";
  if (!/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false;

  const expected = Buffer.from(signSepay(rawBody, timestamp, secret));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
