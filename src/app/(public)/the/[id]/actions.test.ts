import { beforeEach, expect, test, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": "1.1.1.1" }) }));

import { reportCard } from "./actions";

const cardId = "00000000-0000-4000-8000-000000000001";
const report = (fields: Record<string, string>, id = cardId) => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.set(key, value));
  return reportCard(id, { status: "idle", message: "" }, form);
};

beforeEach(() => {
  vi.stubEnv("IP_HASH_SECRET", "khoa-thu");
  rpc.mockReset().mockResolvedValue({ data: "OK", error: null });
});

test("gửi báo cáo hợp lệ, chỉ truyền HMAC của IP", async () => {
  expect((await report({ reason: "FRAUD", detail: "Lừa đảo" })).status).toBe("done");
  const [name, args] = rpc.mock.calls[0];
  expect(name).toBe("submit_card_report");
  expect(args).toMatchObject({ p_card_id: cardId, p_reason: "FRAUD", p_detail: "Lừa đảo" });
  expect(args.p_ip_hmac).toMatch(/^[0-9a-f]{64}$/);
  expect(JSON.stringify(args)).not.toContain("1.1.1.1");
});

test("từ chối dữ liệu sai mà không gọi CSDL", async () => {
  expect((await report({ reason: "FRAUD" }, "abc")).status).toBe("error");
  expect((await report({ reason: "HACK" })).status).toBe("error");
  expect((await report({ reason: "FRAUD", detail: "a".repeat(1001) })).status).toBe("error");
  expect(rpc).not.toHaveBeenCalled();
});

test.each([
  [{ data: "IP_LIMIT", error: null }, /nhiều lần/],
  [{ data: "CARD_NOT_FOUND", error: null }, /không còn/],
  [{ data: null, error: { message: "chi tiết nội bộ" } }, /Chưa gửi được/],
])("báo lỗi dễ hiểu, không lộ lỗi nội bộ", async (result, message) => {
  rpc.mockResolvedValue(result);
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  const state = await report({ reason: "FRAUD" });
  expect(state).toMatchObject({ status: "error", message: expect.stringMatching(message) });
  expect(state.message).not.toContain("nội bộ");
  spy.mockRestore();
});
