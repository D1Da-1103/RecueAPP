import { beforeEach, describe, expect, test, vi } from "vitest";
import { RENEWAL_PRICE } from "@/lib/payment/renewal";
import { signSepay } from "@/lib/payment/sepay-signature";
import { setupTestDb } from "./helpers";

/**
 * Chạy webhook thật với CSDL thật: yêu cầu HTTP có chữ ký -> route -> process_sepay_transaction.
 * Chỉ thay lớp kết nối Supabase bằng câu lệnh SQL chạy bằng role service_role.
 */
const { sql, as, createUser, createAreas, createCard } = setupTestDb();

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc: mocks.rpc }) }));

import { POST } from "@/app/api/webhooks/sepay/route";

const SECRET = "khoa-thu";
let owner: string;
let nextId = 5000;

beforeEach(async () => {
  vi.stubEnv("SEPAY_WEBHOOK_SECRET", SECRET);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  mocks.rpc.mockReset().mockImplementation(async (name: string, args: { p_payload: unknown }) => {
    expect(name).toBe("process_sepay_transaction");
    try {
      const { rows } = await as<{ result: string }>(
        "service_role",
        null,
        "select public.process_sepay_transaction($1) as result",
        [JSON.stringify(args.p_payload)],
      );
      return { data: rows[0].result, error: null };
    } catch (error) {
      return { data: null, error };
    }
  });
  await createAreas();
  owner = await createUser();
});

const order = async (user: string, cardId: string) =>
  (
    await as<{ id: string }>("authenticated", user, "select public.create_payment_order($1) as id", [
      cardId,
    ])
  ).rows[0].id;

const codeOf = async (orderId: string) =>
  (await sql<{ code: string }>("select code from public.payment_orders where id = $1", [orderId]))[0]
    .code;

const payload = (code: string | null, over: Record<string, unknown> = {}) => ({
  id: nextId++,
  gateway: "MBBank",
  transactionDate: "2026-12-29 08:30:00",
  accountNumber: "0123456789",
  subAccount: null,
  code,
  content: `${code} chuyen tien`,
  transferType: "in",
  description: "",
  transferAmount: 20000,
  accumulated: 0,
  referenceCode: "FT1",
  ...over,
});

function send(body: string, { secret = SECRET, timestamp = String(Math.floor(Date.now() / 1000)) } = {}) {
  return POST(
    new Request("http://localhost/api/webhooks/sepay", {
      method: "POST",
      headers: {
        "X-SePay-Timestamp": timestamp,
        "X-SePay-Signature": signSepay(body, timestamp, secret),
      },
      body,
    }),
  );
}

const cardState = async (cardId: string) =>
  (
    await sql(
      `select status, (extract(epoch from expired_at - now()) / 86400)::float8 as days
       from public.service_cards where id = $1`,
      [cardId],
    )
  )[0];
const DRAFT = { status: "DRAFT", days: null };

async function expectAccepted(response: Response) {
  expect(response.status).toBe(200);
  expect(await response.text()).toBe('{"success":true}');
}

describe("webhook SePay", () => {
  let card: string;
  let code: string;
  beforeEach(async () => {
    card = await createCard(owner);
    code = await codeOf(await order(owner, card));
  });

  test("thành công: thẻ được kích hoạt 30 ngày", async () => {
    await expectAccepted(await send(JSON.stringify(payload(code))));
    expect(await cardState(card)).toEqual({ status: "ACTIVE", days: 30 });
  });

  test("gửi trùng: vẫn trả 200 để SePay ngừng gửi, chỉ cộng hạn một lần", async () => {
    const body = JSON.stringify(payload(code));
    await expectAccepted(await send(body));
    await expectAccepted(await send(body));
    expect(await cardState(card)).toEqual({ status: "ACTIVE", days: 30 });
    expect(await sql("select id from public.bank_transactions")).toHaveLength(1);
  });

  test("sai chữ ký hoặc yêu cầu cũ: 401, không chạm tới CSDL", async () => {
    const body = JSON.stringify(payload(code));
    const old = String(Math.floor(Date.now() / 1000) - 600);
    for (const response of [await send(body, { secret: "sai" }), await send(body, { timestamp: old })]) {
      expect(response.status).toBe(401);
    }
    const unsigned = new Request("http://localhost/api/webhooks/sepay", { method: "POST", body });
    expect((await POST(unsigned)).status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(await cardState(card)).toEqual(DRAFT);
  });

  test("sai số tiền: nhận và lưu để đối soát, không kích hoạt", async () => {
    await expectAccepted(await send(JSON.stringify(payload(code, { transferAmount: 10000 }))));
    expect(await cardState(card)).toEqual(DRAFT);
    expect(await sql("select unmatched_reason, amount from public.bank_transactions")).toEqual([
      { unmatched_reason: "AMOUNT_MISMATCH", amount: 10000 },
    ]);
  });

  test.each([
    ["sớm: cộng dồn số ngày còn lại", "ACTIVE", 10, 40],
    ["muộn: tính từ hiện tại", "EXPIRED", -10, 30],
  ])("gia hạn %s", async (_, status, daysLeft, expected) => {
    await sql(
      `update public.service_cards
       set status = $2::public.card_status, expired_at = now() + make_interval(days => $3) where id = $1`,
      [card, status, daysLeft],
    );
    await expectAccepted(await send(JSON.stringify(payload(code))));
    expect(await cardState(card)).toEqual({ status: "ACTIVE", days: expected });
  });

  test("nút Gửi thử (id = 0): trả thành công nhưng không lưu gì", async () => {
    await expectAccepted(await send(JSON.stringify(payload(code, { id: 0 }))));
    expect(await sql("select id from public.bank_transactions")).toEqual([]);
    expect(await cardState(card)).toEqual(DRAFT);
  });

  test("nội dung hỏng: 400, không lưu gì", async () => {
    for (const body of [
      "không phải json",
      "[]",
      "null",
      JSON.stringify(payload(code, { id: "abc" })),
      JSON.stringify(payload(code, { transferAmount: undefined })),
    ]) {
      expect((await send(body)).status).toBe(400);
    }
    expect(await sql("select id from public.bank_transactions")).toEqual([]);
  });

  test("CSDL lỗi: 500 để SePay gửi lại, không lộ chi tiết lỗi", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "08006", message: "bí mật" } });
    const response = await send(JSON.stringify(payload(code)));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("bí mật");
  });
});

describe("create_payment_order", () => {
  test("tạo đơn chờ đúng giá; bấm lại thì dùng lại đơn cũ", async () => {
    const card = await createCard(owner);
    const first = await order(owner, card);
    expect(await order(owner, card)).toBe(first);
    expect(await sql("select card_id, amount, status from public.payment_orders")).toEqual([
      { card_id: card, amount: RENEWAL_PRICE, status: "PENDING" },
    ]);
    expect(await cardState(card)).toEqual(DRAFT);
  });

  test("đơn cũ đã trả thì lần gia hạn sau có mã mới", async () => {
    const card = await createCard(owner);
    const first = await order(owner, card);
    await expectAccepted(await send(JSON.stringify(payload(await codeOf(first)))));
    const second = await order(owner, card);
    expect(second).not.toBe(first);
    expect(await codeOf(second)).not.toBe(await codeOf(first));
  });

  test("từ chối thẻ của người khác, thẻ đã xóa, tài khoản bị khóa, khách chưa đăng nhập", async () => {
    const card = await createCard(owner);
    const other = await createUser();
    await expect(order(other, card)).rejects.toThrow(/CARD_NOT_FOUND/);
    await expect(as("anon", null, "select public.create_payment_order($1)", [card])).rejects.toThrow(
      /permission denied/,
    );
    await sql("update public.profiles set suspended_at = now() where id = $1", [owner]);
    await expect(order(owner, card)).rejects.toThrow(/CARD_NOT_FOUND/);
    await sql("update public.profiles set suspended_at = null where id = $1", [owner]);
    await sql("update public.service_cards set deleted_at = now() where id = $1", [card]);
    await expect(order(owner, card)).rejects.toThrow(/CARD_NOT_FOUND/);
    expect(await sql("select id from public.payment_orders")).toEqual([]);
  });

  test("đối tác không tự ghi được đơn, không xem được đơn của người khác", async () => {
    const card = await createCard(owner);
    const id = await order(owner, card);
    for (const statement of [
      "update public.payment_orders set amount = 1",
      "update public.payment_orders set status = 'PAID'",
      `insert into public.payment_orders (card_id, amount) values ('${card}', 1)`,
    ]) {
      await expect(as("authenticated", owner, statement)).rejects.toThrow(/permission denied/);
    }
    const read = "select id from public.payment_orders";
    expect((await as("authenticated", owner, read)).rows).toEqual([{ id }]);
    expect((await as("authenticated", await createUser(), read)).rows).toEqual([]);
  });
});
