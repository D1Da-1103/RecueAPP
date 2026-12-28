import { expect, test } from "vitest";
import { signSepay, verifySepay } from "./sepay-signature";
import { vietQrUrl } from "./vietqr";

const SECRET = "khoa-thu";
const NOW = 1_700_000_000;
const body = new TextEncoder().encode('{"id":1}');
// Tính bằng openssl, độc lập với code: printf '1700000000.{"id":1}' | openssl dgst -sha256 -hmac khoa-thu
const SIGNATURE =
  "sha256=1a98fd6e7005276c4a3f0402f462f5379a8db48d5201df31bcd4034b54cd9c9e";

const verify = (over: { body?: Uint8Array; signature?: string; timestamp?: string; secret?: string; now?: number } = {}) => {
  const headers = new Headers();
  headers.set("X-SePay-Signature", over.signature ?? SIGNATURE);
  headers.set("X-SePay-Timestamp", over.timestamp ?? String(NOW));
  return verifySepay(over.body ?? body, headers, over.secret ?? SECRET, (over.now ?? NOW) * 1000);
};

test("chấp nhận chữ ký đúng, lệch giờ tối đa 5 phút", () => {
  expect(verify()).toBe(true);
  expect(verify({ now: NOW + 300 })).toBe(true);
  expect(verify({ now: NOW - 300 })).toBe(true);
});

test.each([
  ["nội dung bị sửa dù chỉ một khoảng trắng", { body: new TextEncoder().encode('{"id": 1}') }],
  ["khóa khác", { secret: "khoa-khac" }],
  ["thiếu tiền tố sha256=", { signature: SIGNATURE.slice(7) }],
  ["chữ ký rỗng", { signature: "" }],
  ["đổi timestamp mà không ký lại", { timestamp: String(NOW + 1) }],
  ["timestamp rỗng", { timestamp: "" }],
  ["yêu cầu cũ quá 5 phút", { now: NOW + 301 }],
  ["yêu cầu ở tương lai quá 5 phút", { now: NOW - 301 }],
])("từ chối: %s", (_, over) => {
  expect(verify(over)).toBe(false);
});

test("timestamp không phải số bị từ chối dù ký đúng", () => {
  for (const timestamp of ["abc", "-1700000000", "1.7e9", "NaN"]) {
    expect(verify({ timestamp, signature: signSepay(body, timestamp, SECRET) })).toBe(false);
  }
});

test("ảnh VietQR mang đúng số tiền và mã, mã hóa ký tự lạ", () => {
  const url = new URL(
    vietQrUrl({ bank: "MBBank", number: "0123&x=1", holder: "A" }, { amount: 20000, code: "CHGT0123456789" }),
  );
  expect(url.origin + url.pathname).toBe("https://vietqr.app/img");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    acc: "0123&x=1",
    bank: "MBBank",
    amount: "20000",
    des: "CHGT0123456789",
    template: "compact",
  });
});
