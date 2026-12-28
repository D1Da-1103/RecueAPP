import { describe, expect, test } from "vitest";
import { isHotline, isPersonalPhone, normalizePhone } from "@/lib/phone";
import { foldVietnamese } from "@/lib/text";
import { parseCardForm, parsePrice } from "./card-form";
import { cardState } from "./card-state";

const valid = {
  name: "Cứu hộ A",
  hotline: "0901.234 567",
  province_code: "79",
  base_ward_code: "26740",
  hours: "24h",
  service: ["va-lop"],
  "price_from:va-lop": "50.000",
};

function parse(overrides: Record<string, string | string[]> = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ ...valid, ...overrides })) {
    for (const item of [value].flat()) form.append(key, item);
  }
  return parseCardForm(form);
}

const errorsOf = (overrides: Record<string, string | string[]>) => {
  const result = parse(overrides);
  return "errors" in result ? Object.keys(result.errors) : [];
};

describe("parseCardForm", () => {
  test("form hợp lệ, chuẩn hóa số điện thoại và giá", () => {
    expect(parse({ ward: ["26743", "<x>"], opens_at: "07:00" })).toEqual({
      value: {
        card: {
          name: "Cứu hộ A",
          description: "",
          hotline: "0901234567",
          province_code: "79",
          base_ward_code: "26740",
          base_address: "",
          is_24h: true,
          opens_at: null,
          closes_at: null,
        },
        wardCodes: ["26743"],
        services: [{ slug: "va-lop", price_from: 50000, price_to: null, note: "" }],
      },
    });
  });

  test("nhận giờ qua đêm", () => {
    expect(errorsOf({ hours: "custom", opens_at: "20:00", closes_at: "06:00" })).toEqual([]);
  });

  test.each([
    [{ name: "ab" }, "name"],
    [{ hotline: "12345" }, "hotline"],
    [{ base_ward_code: "" }, "base"],
    [{ description: "a".repeat(2001) }, "description"],
    [{ service: [] }, "services"],
    [{ hours: "custom", opens_at: "07:00", closes_at: "07:00" }, "hours"],
    [{ hours: "custom", opens_at: "25:00", closes_at: "07:00" }, "hours"],
    [{ "price_from:va-lop": "năm chục" }, "service:va-lop"],
    [{ "price_from:va-lop": "-5" }, "service:va-lop"],
    [{ "price_to:va-lop": "10.000" }, "service:va-lop"],
    [{ "price_from:va-lop": "", "price_to:va-lop": "10.000" }, "service:va-lop"],
  ])("báo lỗi đúng ô: %j", (overrides, field) => {
    expect(errorsOf(overrides)).toEqual([field]);
  });
});

test("parsePrice", () => {
  expect(["", "50.000", "50 000đ", "0"].map(parsePrice)).toEqual([null, 50000, 50000, 0]);
  expect(parsePrice("999999999999")).toBeNaN();
});

test("số điện thoại", () => {
  expect(normalizePhone("(+84) 901-234.567")).toBe("+84901234567");
  expect(isHotline("19001234")).toBe(true);
  expect(isPersonalPhone("19001234")).toBe(false);
});

test("bỏ dấu tiếng Việt", () => {
  expect(foldVietnamese("Phường Thủ Đức")).toBe("phuong thu duc");
});

test("cardState: khóa trước tiên, quá hạn không đợi cron", () => {
  const now = Date.parse("2026-12-28T00:00:00Z");
  const card = { status: "ACTIVE" as const, expired_at: "2026-12-29T00:00:00Z", suspended_at: null };
  expect(cardState(card, now)).toBe("ACTIVE");
  expect(cardState({ ...card, expired_at: "2026-12-28T00:00:00Z" }, now)).toBe("EXPIRED");
  expect(cardState({ ...card, suspended_at: "2026-12-01T00:00:00Z" }, now)).toBe("SUSPENDED");
  expect(cardState({ status: "DRAFT", expired_at: null, suspended_at: null }, now)).toBe("DRAFT");
});
