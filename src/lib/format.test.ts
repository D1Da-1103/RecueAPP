import { expect, test } from "vitest";
import { formatDate, formatHours, formatPhone, formatPriceRange, formatRating } from "./format";

test.each([
  [null, null, "Liên hệ báo giá"],
  [50000, null, "Từ 50.000đ"],
  [50000, 50000, "50.000đ"],
  [50000, 1500000, "50.000đ - 1.500.000đ"],
  [0, 20000, "0đ - 20.000đ"],
])("giá %s đến %s", (from, to, text) => {
  expect(formatPriceRange(from, to)).toBe(text);
});

test("giờ, điểm, số điện thoại, ngày theo giờ Việt Nam", () => {
  expect(formatHours({ is_24h: true, opens_at: null, closes_at: null })).toBe("Phục vụ 24/24");
  expect(formatHours({ is_24h: false, opens_at: "20:00", closes_at: "06:00" })).toBe("20:00 - 06:00");
  expect(formatRating(4.5)).toBe("4,5");
  expect(formatPhone("0901234567")).toBe("0901 234 567");
  expect(formatPhone("19001234")).toBe("19001234");
  // 18:00 UTC ngày 25 đã là ngày 26 ở Việt Nam.
  expect(formatDate("2026-12-25T18:00:00Z")).toBe("26/12/2026");
});
