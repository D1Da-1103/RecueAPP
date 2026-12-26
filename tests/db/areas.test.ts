import { beforeEach, describe, expect, test } from "vitest";
import { readSql, setupTestDb } from "./helpers";

const { sql, as } = setupTestDb();

type Area = {
  kind: "PROVINCE" | "WARD" | "OLD_DISTRICT";
  province_name: string;
  ward_name: string | null;
  old_district_name: string | null;
};

beforeEach(async () => {
  // Nạp dữ liệu thật; ba câu lệnh trong file chạy riêng vì driver chỉ nhận một câu mỗi lần.
  for (const statement of readSql("supabase/seed/03_areas.sql").split(/;\r?\n/)) {
    if (statement.trim()) await sql(statement);
  }
});

/** Tìm với quyền của khách không đăng nhập. */
const search = async (query: string | null, limit?: number) =>
  (
    await as<Area>("anon", null, "select * from public.search_areas($1, $2)", [
      query,
      limit ?? null,
    ])
  ).rows;

describe("dữ liệu khu vực", () => {
  test("đủ 34 tỉnh/thành và 3.321 phường/xã/đặc khu", async () => {
    const counts = await sql(
      `select type::text, count(*)::int as n from public.provinces group by 1
       union all select type::text, count(*)::int from public.wards group by 1`,
    );
    expect(Object.fromEntries(counts.map((row) => [row.type, row.n]))).toEqual({
      MUNICIPALITY: 9,
      PROVINCE: 25,
      // 2025: 687 phường, 2.621 xã. Năm 2026 có 22 xã thành phường (Đồng Nai 10, Bắc Ninh 12).
      WARD: 709,
      COMMUNE: 2599,
      SPECIAL_ZONE: 13,
    });
  });

  // Số liệu lấy từ các nghị quyết, độc lập với bộ dữ liệu.
  test.each([
    ["Thành phố Bắc Ninh", 45, 54, 0],
    ["Thành phố Đồng Nai", 33, 62, 0],
    ["Tỉnh Tây Ninh", 14, 82, 0],
    ["Tỉnh Lạng Sơn", 4, 61, 0],
    ["Tỉnh Quảng Ngãi", 9, 86, 1],
  ])("%s: %i phường, %i xã, %i đặc khu", async (name, wards, communes, zones) => {
    const [row] = await sql(
      `select count(*) filter (where w.type = 'WARD')::int as wards,
         count(*) filter (where w.type = 'COMMUNE')::int as communes,
         count(*) filter (where w.type = 'SPECIAL_ZONE')::int as zones
       from public.wards w join public.provinces p on p.code = w.province_code
       where p.name = $1`,
      [name],
    );
    expect(row).toEqual({ wards, communes, zones });
  });

  test("mọi phường/xã đều gắn với ít nhất một quận/huyện cũ", async () => {
    const orphans = await sql(
      `select code from public.wards w
       where not exists (select 1 from public.legacy_area_aliases a where a.ward_code = w.code)`,
    );
    expect(orphans).toEqual([]);
  });
});

describe("search_areas", () => {
  test.each(["ba dinh", "Ba Đình", "BA ĐÌNH", "Ba Đình".normalize("NFD"), "  phường   ba đình "])(
    "không phân biệt dấu, hoa thường, khoảng trắng: %j",
    async (query) => {
      const names = (await search(query)).slice(0, 3).map((a) => `${a.ward_name}, ${a.province_name}`);
      expect(names).toContain("Phường Ba Đình, Thành phố Hà Nội");
    },
  );

  test.each(["quận 1", "Quan 1", "Q1", "q.1", "Q.1 TPHCM"])(
    "quận cũ dẫn tới các phường hiện hành: %j",
    async (query) => {
      const top = (await search(query)).slice(0, 4);
      expect(top.every((a) => a.old_district_name === "Quận 1")).toBe(true);
      expect(top.map((a) => a.ward_name).sort()).toEqual(
        ["Phường Bến Thành", "Phường Cầu Ông Lãnh", "Phường Sài Gòn", "Phường Tân Định"].sort(),
      );
    },
  );

  test("nhớ nhầm loại vẫn ra: quận Thủ Đức", async () => {
    const districts = (await search("quận Thủ Đức")).map((a) => a.old_district_name);
    expect(districts).toContain("Thành phố Thủ Đức");
  });

  test.each([
    ["đồng nai", "PROVINCE", "Thành phố Đồng Nai", null],
    ["tân phú đồng nai", "WARD", "Thành phố Đồng Nai", "Phường Tân Phú"],
    ["Bến Thành quận 1", "OLD_DISTRICT", "Thành phố Hồ Chí Minh", "Phường Bến Thành"],
    ["phú quốc", "WARD", "Tỉnh An Giang", "Đặc khu Phú Quốc"],
    ["m'drak", "WARD", "Tỉnh Đắk Lắk", "Xã M'Drắk"],
    ["gò v", "WARD", "Thành phố Hồ Chí Minh", "Phường Gò Vấp"],
    ["thành phố cao bằng", "OLD_DISTRICT", "Tỉnh Cao Bằng", "Phường Nùng Trí Cao"],
  ])("kết quả đầu tiên cho %j", async (query, kind, province, ward) => {
    expect((await search(query))[0]).toMatchObject({
      kind,
      province_name: province,
      ward_name: ward,
    });
  });

  test("tên có sẵn chữ giống từ chỉ loại: Quan Sơn", async () => {
    const top = (await search("quan son")).slice(0, 2).map((a) => a.ward_name);
    expect(top).toEqual(["Xã Quan Sơn", "Xã Quan Sơn"]);
  });

  test.each([null, "", "a", "%%%", "(.*", "\\", "';--", "xyzxyz"])(
    "không có kết quả và không lỗi: %j",
    async (query) => {
      expect(await search(query)).toEqual([]);
    },
  );

  test("giới hạn số dòng trả về", async () => {
    expect(await search("tân")).toHaveLength(30);
    expect(await search("tân", 5)).toHaveLength(5);
    expect(await search("tân", 100000)).toHaveLength(50);
    expect(await search("tân", -1)).toHaveLength(1);
  });
});
