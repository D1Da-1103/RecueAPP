// Gửi một webhook SePay giả, có chữ ký đúng, tới máy đang chạy "npm run dev".
//   npm run sepay:simulate -- CHGT1234567890          đủ 20.000đ
//   npm run sepay:simulate -- CHGT1234567890 10000    sai số tiền
//   npm run sepay:simulate -- CHGT1234567890 20000 5  chỉ định id, gửi lại lần nữa để thử trùng
// Chỉ gửi tới localhost. Cần SEPAY_WEBHOOK_SECRET trong .env.local.
import { createHmac } from "node:crypto";

const [code, amount = "20000", id = String(Date.now())] = process.argv.slice(2);
const secret = process.env.SEPAY_WEBHOOK_SECRET;
if (!code || !secret) {
  console.error(code ? "Thiếu SEPAY_WEBHOOK_SECRET trong .env.local" : "Thiếu mã thanh toán CHGT...");
  process.exit(1);
}

const body = JSON.stringify({
  id: Number(id),
  gateway: "MBBank",
  // SePay gửi giờ Việt Nam, dạng "2026-12-29 08:30:00".
  transactionDate: new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 19).replace("T", " "),
  accountNumber: process.env.SEPAY_ACCOUNT_NUMBER ?? "",
  subAccount: null,
  code,
  content: `${code} chuyen tien`,
  transferType: "in",
  description: "Giao dich gia lap",
  transferAmount: Number(amount),
  accumulated: 0,
  referenceCode: `GIALAP${id}`,
});
const timestamp = String(Math.floor(Date.now() / 1000));
const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

const response = await fetch("http://localhost:3000/api/webhooks/sepay", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-SePay-Timestamp": timestamp,
    "X-SePay-Signature": `sha256=${signature}`,
  },
  body,
});
console.log(`id ${id}: HTTP ${response.status}`, await response.text());
