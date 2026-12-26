import { beforeEach, expect, test, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));

import { POST } from "./route";

const cardId = "00000000-0000-4000-8000-000000000001";
const send = (body: string, headers: Record<string, string> = {}) =>
  POST(new Request("http://localhost/api/card-events", { method: "POST", body, headers }));

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
});

test("ghi nhận lượt gọi hợp lệ", async () => {
  const response = await send(JSON.stringify({ cardId, event: "CALL" }), {
    "sec-fetch-site": "same-origin",
  });
  expect(response.status).toBe(204);
  expect(rpc).toHaveBeenCalledWith("record_card_event", { p_card_id: cardId, p_event: "CALL" });
});

test.each([
  "không phải json",
  "null",
  JSON.stringify({ cardId: "abc", event: "VIEW" }),
  JSON.stringify({ cardId, event: "DELETE" }),
])("từ chối dữ liệu sai: %s", async (body) => {
  expect((await send(body)).status).toBe(400);
  expect(rpc).not.toHaveBeenCalled();
});

test("từ chối yêu cầu từ trang khác", async () => {
  const body = JSON.stringify({ cardId, event: "VIEW" });
  expect((await send(body, { "sec-fetch-site": "cross-site" })).status).toBe(403);
  expect(rpc).not.toHaveBeenCalled();
});
