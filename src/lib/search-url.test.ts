import { describe, expect, test } from "vitest";
import { buildSearchUrl, parseCardSearch } from "./search-url";

describe("parseCardSearch", () => {
  test("đọc đủ tham số", () => {
    expect(parseCardSearch({ loai: "va-lop", tinh: "79", phuong: "26740", sl: "40" })).toEqual({
      service: "va-lop",
      provinceCode: "79",
      wardCode: "26740",
      limit: 40,
    });
  });

  test("bỏ qua giá trị sai dạng", () => {
    const search = parseCardSearch({ loai: "<script>", tinh: "79'; drop", phuong: "1", sl: "x" });
    expect(search).toEqual({ limit: 20 });
  });

  test("phường mà không có tỉnh thì bỏ phường", () => {
    expect(parseCardSearch({ phuong: "26740" }).wardCode).toBeUndefined();
  });

  test.each([
    ["-5", 20],
    ["99999", 200],
    ["2.5", 20],
  ])("giới hạn số lượng %s thành %i", (sl, limit) => {
    expect(parseCardSearch({ sl }).limit).toBe(limit);
  });

  test("tham số lặp lại thì lấy giá trị đầu", () => {
    expect(parseCardSearch({ tinh: ["79", "01"] }).provinceCode).toBe("79");
  });
});

test("buildSearchUrl đi rồi về giữ nguyên bộ lọc", () => {
  const search = { service: "va-lop", provinceCode: "79", wardCode: "26740", limit: 40 };
  const url = buildSearchUrl(search);
  expect(url).toBe("/tim-tho?loai=va-lop&tinh=79&phuong=26740&sl=40");
  expect(parseCardSearch(Object.fromEntries(new URL(url, "http://x").searchParams))).toEqual(search);
  expect(buildSearchUrl({})).toBe("/tim-tho");
});
