// Sinh supabase/seed/03_areas.sql từ hai bộ dữ liệu nguồn mở (xem AREAS_SOURCES.md).
// Chạy: npm run build:areas
//
// Khi có thay đổi hành chính mới: đổi commit bên dưới, sửa EXPECTED theo nghị quyết,
// chạy lại rồi xem diff của file seed trước khi áp lên CSDL.
import { writeFileSync } from "node:fs";

const UNITS_COMMIT = "8b78ba5118715e1fa81769286724db79346abf52"; // v5.2.0, 388/NQ-UBTVQH16
const LEGACY_COMMIT = "7fac8c45805aad9916b17237c54baf4502303b93";
const UNITS_URL = `https://raw.githubusercontent.com/ThangLeQuoc/vietnamese-provinces-database/${UNITS_COMMIT}/json/vn_only_simplified_json_generated_data_vn_units_minified.json`;
const LEGACY_URL = `https://raw.githubusercontent.com/tranngocminhhieu/vietnamadminunits/${LEGACY_COMMIT}/data/interim/convert_legacy_2025_simple.csv`;
const OUTPUT = new URL("../supabase/seed/03_areas.sql", import.meta.url);

// Số liệu để đối chiếu, lấy từ nghị quyết chứ không lấy từ bộ dữ liệu.
const EXPECTED = { provinces: 34, municipalities: 9, wards: 3321 };

const TYPES = {
  "Thành phố": "MUNICIPALITY",
  Tỉnh: "PROVINCE",
  Phường: "WARD",
  Xã: "COMMUNE",
  "Đặc khu": "SPECIAL_ZONE",
};

function assert(condition, message) {
  if (!condition) throw new Error(`Dữ liệu không như mong đợi: ${message}`);
}

async function download(url) {
  const response = await fetch(url);
  assert(response.ok, `${url} trả về HTTP ${response.status}`);
  return response.text();
}

/** "xã Bắc Sơn" -> "Xã Bắc Sơn", "Thành Phố Đồng Hới" -> "Thành phố Đồng Hới". */
function cleanName(name) {
  return name
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^(tỉnh|thành phố|phường|xã|đặc khu|quận|huyện|thị xã)(?= )/i, (prefix) => {
      const lower = prefix.toLowerCase();
      return lower[0].toUpperCase() + lower.slice(1);
    });
}

function typeOf(name) {
  const prefix = Object.keys(TYPES).find((key) => name.startsWith(`${key} `));
  assert(prefix, `không rõ loại của "${name}"`);
  return TYPES[prefix];
}

const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const tuples = (rows) => rows.map((row) => `(${row.map(quote).join(",")})`).join(",\n");

const units = JSON.parse(await download(UNITS_URL));
const provinces = units.map((unit) => ({ code: unit.Code, name: cleanName(unit.FullName) }));
const wards = units.flatMap((unit) =>
  unit.Wards.map((ward) => ({
    code: ward.Code,
    provinceCode: unit.Code,
    name: cleanName(ward.FullName),
  })),
);
const wardByCode = new Map(wards.map((ward) => [ward.code, ward]));

assert(provinces.length === EXPECTED.provinces, `${provinces.length} tỉnh/thành`);
assert(
  provinces.filter((p) => typeOf(p.name) === "MUNICIPALITY").length === EXPECTED.municipalities,
  "số thành phố trực thuộc trung ương",
);
assert(wards.length === EXPECTED.wards, `${wards.length} phường/xã`);
assert(wardByCode.size === wards.length, "mã phường/xã bị trùng");
assert(wards.every((ward) => /^\d{5}$/.test(ward.code)), "mã phường/xã phải gồm 5 chữ số");

const [header, ...lines] = (await download(LEGACY_URL))
  .replace(/^\uFEFF/, "")
  .trimEnd()
  .split(/\r?\n/);
const columns = header.split(",");
assert(!lines.some((line) => line.includes('"')), "CSV có ô chứa dấu nháy, cần bộ đọc CSV đầy đủ");

// Gộp theo quận/huyện cũ -> các phường/xã hiện hành có phần đất thuộc quận/huyện đó.
const districts = new Map();
for (const line of lines) {
  const cells = line.split(",");
  assert(cells.length === columns.length, `dòng CSV sai số cột: ${line}`);
  const row = Object.fromEntries(columns.map((column, i) => [column, cells[i]]));
  const ward = wardByCode.get(row.newWardCode);
  assert(ward, `mã ${row.newWardCode} không có trong danh sách hiện hành`);
  assert(ward.provinceCode === row.newProvinceCode, `mã ${row.newWardCode} khác tỉnh`);

  const province = cleanName(row.province);
  const district = cleanName(row.district);
  const key = `${province}|${district}`;
  if (!districts.has(key)) districts.set(key, { province, district, codes: new Set() });
  districts.get(key).codes.add(ward.code);
}
const covered = new Set([...districts.values()].flatMap((d) => [...d.codes]));
assert(covered.size === wards.length, "có phường/xã không gắn với quận/huyện cũ nào");

const typeCase = (names) =>
  `case ${names.map((n) => `when v.name like '${n} %' then '${TYPES[n]}'`).join(" ")} end`;

const sql = `-- FILE TỰ SINH bởi scripts/build-areas.mjs. Không sửa tay.
-- Nguồn, giấy phép và cách đối chiếu: supabase/seed/AREAS_SOURCES.md
-- ${provinces.length} tỉnh/thành, ${wards.length} phường/xã/đặc khu, ${districts.size} quận/huyện cũ.
-- Chạy lại được.

insert into public.provinces (code, name, type)
select v.code, v.name, (${typeCase(["Thành phố", "Tỉnh"])})::public.province_type
from (values
${tuples(provinces.map((p) => [p.code, p.name]))}
) as v (code, name)
on conflict (code) do update set name = excluded.name, type = excluded.type;

insert into public.wards (code, province_code, name, type)
select v.code, v.province_code, v.name,
  (${typeCase(["Phường", "Xã", "Đặc khu"])})::public.ward_type
from (values
${tuples(wards.map((w) => [w.code, w.provinceCode, w.name]))}
) as v (code, province_code, name)
on conflict (code) do update
set province_code = excluded.province_code, name = excluded.name, type = excluded.type;

insert into public.legacy_area_aliases (old_province_name, old_district_name, ward_code)
select v.old_province_name, v.old_district_name, unnest(string_to_array(v.ward_codes, ' '))
from (values
${tuples([...districts.values()].map((d) => [d.province, d.district, [...d.codes].join(" ")]))}
) as v (old_province_name, old_district_name, ward_codes)
on conflict (ward_code, old_province_name, old_district_name) do nothing;
`;

writeFileSync(OUTPUT, sql);
console.log(
  `Đã ghi 03_areas.sql: ${provinces.length} tỉnh, ${wards.length} phường/xã, ` +
    `${districts.size} quận/huyện cũ, ${(Buffer.byteLength(sql) / 1024).toFixed(0)} KB`,
);
