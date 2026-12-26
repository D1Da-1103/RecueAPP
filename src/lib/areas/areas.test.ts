import { describe, expect, test } from "vitest";
import { groupAreaMatches } from "./group";
import { parseArea } from "./remembered";
import { areaLabel, type AreaMatch, toSelectedArea } from "./types";

const match = (kind: AreaMatch["kind"], ward: string | null, district: string | null = null) =>
  ({
    kind,
    province_code: "79",
    province_name: "Thành phố Hồ Chí Minh",
    ward_code: ward && `code-${ward}`,
    ward_name: ward,
    old_district_name: district,
    old_province_name: district && "Thành phố Hồ Chí Minh",
  }) satisfies AreaMatch;

test("gom phường theo quận/huyện cũ, giữ thứ tự xuất hiện", () => {
  const groups = groupAreaMatches([
    match("PROVINCE", null),
    match("WARD", "Phường A"),
    match("OLD_DISTRICT", "Phường B", "Quận 1"),
    match("OLD_DISTRICT", "Phường C", "Quận 10"),
    match("OLD_DISTRICT", "Phường D", "Quận 1"),
  ]);
  expect(groups.map((g) => [g.heading, g.matches.map((m) => m.ward_name)])).toEqual([
    [null, [null, "Phường A"]],
    ["Quận 1 cũ (Thành phố Hồ Chí Minh)", ["Phường B", "Phường D"]],
    ["Quận 10 cũ (Thành phố Hồ Chí Minh)", ["Phường C"]],
  ]);
});

test("nhãn khu vực có phường và không có phường", () => {
  expect(areaLabel(toSelectedArea(match("WARD", "Phường A")))).toBe(
    "Phường A, Thành phố Hồ Chí Minh",
  );
  expect(areaLabel(toSelectedArea(match("PROVINCE", null)))).toBe("Thành phố Hồ Chí Minh");
});

describe("parseArea", () => {
  test("đọc lại khu vực đã nhớ", () => {
    const area = { provinceCode: "79", provinceName: "Thành phố Hồ Chí Minh" };
    expect(parseArea(JSON.stringify(area))).toEqual(area);
  });
  test.each([null, "", "không phải json", "null", "{}", '{"provinceCode":79}'])(
    "dữ liệu hỏng thì coi như chưa chọn: %j",
    (raw) => {
      expect(parseArea(raw)).toBeNull();
    },
  );
});
