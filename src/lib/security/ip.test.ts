import { afterEach, expect, test, vi } from "vitest";
import { getClientIp, hashIp } from "./ip";

afterEach(() => vi.unstubAllEnvs());

test("lấy IP từ header, không có thì là unknown", () => {
  expect(getClientIp(new Headers({ "x-real-ip": "1.1.1.1" }))).toBe("1.1.1.1");
  expect(getClientIp(new Headers({ "x-forwarded-for": "2.2.2.2, 3.3.3.3" }))).toBe("2.2.2.2");
  expect(getClientIp(new Headers())).toBe("unknown");
});

test("HMAC ổn định, phụ thuộc khóa và không chứa IP gốc", () => {
  vi.stubEnv("IP_HASH_SECRET", "khoa-1");
  const first = hashIp("1.1.1.1");
  expect(first).toMatch(/^[0-9a-f]{64}$/);
  expect(hashIp("1.1.1.1")).toBe(first);
  expect(hashIp("1.1.1.2")).not.toBe(first);
  vi.stubEnv("IP_HASH_SECRET", "khoa-2");
  expect(hashIp("1.1.1.1")).not.toBe(first);
});

test("thiếu khóa thì báo lỗi thay vì băm bằng khóa rỗng", () => {
  vi.stubEnv("IP_HASH_SECRET", "");
  expect(() => hashIp("1.1.1.1")).toThrow(/IP_HASH_SECRET/);
});
