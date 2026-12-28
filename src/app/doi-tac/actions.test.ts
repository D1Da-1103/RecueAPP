import { beforeEach, expect, test, vi } from "vitest";
import { IDLE } from "@/lib/form-state";

const mocks = vi.hoisted(() => ({
  user: { id: "u1", email: "a@b.vn" } as { id: string; email: string } | null,
  rpc: vi.fn(),
}));
class Redirect extends Error {}
vi.mock("next/cache", () => ({ refresh: vi.fn(), io: async () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: mocks.rpc,
    auth: {
      getClaims: async () => ({
        data: mocks.user && { claims: { sub: mocks.user.id, email: mocks.user.email } },
      }),
    },
  }),
}));

import { addCardImage, changePassword, removeCardImage, saveCard, startPayment, updateProfile } from "./actions";

const cardId = "00000000-0000-4000-8000-000000000001";
const form = () => {
  const data = new FormData();
  const fields = {
    name: "Cứu hộ A",
    hotline: "0901234567",
    province_code: "79",
    base_ward_code: "26740",
    service: "va-lop",
  };
  Object.entries(fields).forEach(([key, value]) => data.set(key, value));
  return data;
};

beforeEach(() => {
  mocks.user = { id: "u1", email: "a@b.vn" };
  mocks.rpc.mockReset().mockResolvedValue({ data: cardId, error: null });
});

test("mọi action đều đòi đăng nhập", async () => {
  mocks.user = null;
  const calls = [
    () => updateProfile(IDLE, new FormData()),
    () => changePassword(IDLE, new FormData()),
    () => saveCard(null, IDLE, form()),
    () => addCardImage(cardId, "a"),
    () => removeCardImage(cardId),
    () => startPayment(cardId),
  ];
  for (const call of calls) await expect(call()).rejects.toThrow("/dang-nhap");
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("tạo thẻ xong thì chuyển sang trang sửa, sửa xong thì ở lại", async () => {
  await expect(saveCard(null, IDLE, form())).rejects.toThrow(`/doi-tac/the/${cardId}?moi=1`);
  expect((await saveCard(cardId, IDLE, form())).status).toBe("done");
  expect(mocks.rpc).toHaveBeenLastCalledWith(
    "save_card",
    expect.objectContaining({ p_card_id: cardId }),
  );
});

test("form sai thì không gọi CSDL", async () => {
  const state = await saveCard(null, IDLE, new FormData());
  expect(state.errors).toHaveProperty("hotline");
  expect((await saveCard("abc", IDLE, form())).status).toBe("error");
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("lỗi CSDL được đổi thành câu dễ hiểu, không lộ chi tiết", async () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  for (const [error, expected] of [
    [{ code: "P0001", message: "CARD_NOT_FOUND" }, /không sửa được/],
    [{ code: "42501", message: "row-level security" }, /không sửa được/],
    [{ code: "23503", message: "foreign key" }, /Khu vực/],
    [{ code: "XX000", message: "nội bộ" }, /thử lại/],
  ] as const) {
    mocks.rpc.mockResolvedValue({ data: null, error });
    expect((await saveCard(cardId, IDLE, form())).message).toMatch(expected);
  }
  spy.mockRestore();
});

test("đăng tin: chuyển sang trang thanh toán của đơn, báo lỗi rõ khi không tạo được", async () => {
  const orderId = "00000000-0000-4000-8000-0000000000aa";
  mocks.rpc.mockResolvedValueOnce({ data: orderId, error: null });
  await expect(startPayment(cardId)).rejects.toThrow(`/doi-tac/thanh-toan/${orderId}`);
  expect(mocks.rpc).toHaveBeenLastCalledWith("create_payment_order", { p_card_id: cardId });

  mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: "CARD_NOT_FOUND" } });
  expect((await startPayment(cardId)).status).toBe("error");

  mocks.rpc.mockClear();
  expect((await startPayment("x")).status).toBe("error");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
