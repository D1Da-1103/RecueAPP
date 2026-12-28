import { beforeEach, describe, expect, test } from "vitest";
import { setupTestDb } from "./helpers";

const { sql, as, createUser, createAreas, createCard, createActiveCard } = setupTestDb();

let owner: string;
let other: string;

beforeEach(async () => {
  await createAreas();
  owner = await createUser();
  other = await createUser();
});

const content = {
  name: "Thẻ của tôi",
  description: "",
  hotline: "0000000001",
  province_code: "T1",
  base_ward_code: "T1-A",
  base_address: "",
  is_24h: true,
  opens_at: null,
  closes_at: null,
};
const vaLop = { slug: "va-lop", price_from: 50000, price_to: 90000, note: "Xe máy" };

async function save(
  user: string,
  { id = null as string | null, card = {}, wards = [] as string[], services = [vaLop] as object[] } = {},
) {
  const { rows } = await as<{ id: string }>(
    "authenticated",
    user,
    "select public.save_card($1::uuid, $2::jsonb, $3::text[], $4::jsonb) as id",
    [id, JSON.stringify({ ...content, ...card }), wards, JSON.stringify(services)],
  );
  return rows[0].id;
}

const wardsOf = async (id: string) =>
  (
    await sql<{ ward_code: string }>(
      "select ward_code from public.card_wards where card_id = $1 order by ward_code",
      [id],
    )
  ).map((row) => row.ward_code);

describe("save_card", () => {
  test("tạo thẻ nháp của chính người gọi, tự thêm phường đặt điểm trực", async () => {
    const id = await save(owner, { wards: ["T1-B"] });
    const [card] = await sql(
      "select owner_id, name, status, expired_at from public.service_cards where id = $1",
      [id],
    );
    expect(card).toEqual({
      owner_id: owner,
      name: "Thẻ của tôi",
      status: "DRAFT",
      expired_at: null,
    });
    expect(await wardsOf(id)).toEqual(["T1-A", "T1-B"]);
    expect(
      await sql("select price_from, price_to, note from public.card_services where card_id = $1", [
        id,
      ]),
    ).toEqual([{ price_from: 50000, price_to: 90000, note: "Xe máy" }]);
  });

  test("sửa thẻ: đổi cả tỉnh, thay phường và dịch vụ, giữ nguyên trạng thái và hạn", async () => {
    const id = await createActiveCard(owner);
    const read = "select status, expired_at from public.service_cards where id = $1";
    const before = await sql(read, [id]);
    await save(owner, { id, wards: ["T1-B"] });
    await save(owner, {
      id,
      card: { province_code: "T2", base_ward_code: "T2-A" },
      services: [{ slug: "kich-binh", price_from: null, price_to: null, note: "" }],
    });
    expect(await sql(read, [id])).toEqual(before);
    expect(await wardsOf(id)).toEqual(["T2-A"]);
    expect(
      await sql(
        `select st.slug from public.card_services cs
         join public.service_types st on st.id = cs.service_type_id where cs.card_id = $1`,
        [id],
      ),
    ).toEqual([{ slug: "kich-binh" }]);
  });

  test("bỏ qua các cột hệ thống gửi kèm", async () => {
    const id = await save(owner, {
      card: { status: "ACTIVE", expired_at: "2099-01-01", owner_id: other, rating_avg: 5 },
    });
    const [card] = await sql(
      "select owner_id, status, expired_at, rating_count from public.service_cards where id = $1",
      [id],
    );
    expect(card).toEqual({ owner_id: owner, status: "DRAFT", expired_at: null, rating_count: 0 });
  });

  test("không sửa được thẻ của người khác, thẻ đã xóa; dữ liệu giữ nguyên", async () => {
    const id = await save(owner, { wards: ["T1-B"] });
    await expect(save(other, { id, card: { name: "Chiếm thẻ" } })).rejects.toThrow(/CARD_NOT_FOUND/);
    expect(await wardsOf(id)).toEqual(["T1-A", "T1-B"]);
    await sql("update public.service_cards set deleted_at = now() where id = $1", [id]);
    await expect(save(owner, { id })).rejects.toThrow(/CARD_NOT_FOUND/);
  });

  test("tài khoản bị khóa không tạo và không sửa được", async () => {
    const id = await save(owner);
    await sql("update public.profiles set suspended_at = now() where id = $1", [owner]);
    await expect(save(owner)).rejects.toThrow(/row-level security/);
    await expect(save(owner, { id })).rejects.toThrow(/CARD_NOT_FOUND/);
  });

  test.each([
    ["không có dịch vụ", { services: [] }, /INVALID_SERVICES/],
    ["dịch vụ không tồn tại", { services: [vaLop, { slug: "khong-co" }] }, /INVALID_SERVICES/],
    ["phường khác tỉnh", { wards: ["T2-A"] }, /foreign key/],
    ["giá đảo ngược", { services: [{ ...vaLop, price_to: 1 }] }, /price_range_valid/],
    ["thiếu giờ phục vụ", { card: { is_24h: false } }, /service_hours_valid/],
  ])("từ chối %s và không để lại thẻ dở dang", async (_, input, error) => {
    await expect(save(owner, input)).rejects.toThrow(error);
    expect(await sql("select id from public.service_cards")).toEqual([]);
  });

  test("khách không gọi được", async () => {
    await expect(
      as("anon", null, "select public.save_card(null, '{}', '{}', '[]')"),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("ảnh", () => {
  const file = "0123456789abcdef0123456789abcdef.jpg";
  const upload = (user: string, name: string, bucket = "card-images") =>
    as("authenticated", user, "insert into storage.objects (bucket_id, name) values ($1, $2)", [
      bucket,
      name,
    ]);

  test("bucket công khai, giới hạn dung lượng và loại tệp", async () => {
    expect(await sql("select public, file_size_limit, allowed_mime_types from storage.buckets")).toEqual(
      [{ public: true, file_size_limit: 2097152, allowed_mime_types: ["image/jpeg"] }],
    );
  });

  test("chỉ chủ thẻ tải lên, liệt kê và xóa được", async () => {
    const card = await createCard(owner);
    await expect(upload(other, `${card}/${file}`)).rejects.toThrow(/row-level security/);
    expect((await upload(owner, `${card}/${file}`)).affected).toBe(1);

    const list = "select name from storage.objects";
    expect((await as("anon", null, list)).rows).toEqual([]);
    expect((await as("authenticated", other, list)).rows).toEqual([]);
    expect((await as("authenticated", owner, list)).rows).toHaveLength(1);

    const remove = "delete from storage.objects";
    expect((await as("authenticated", other, remove)).affected).toBe(0);
    expect((await as("authenticated", owner, remove)).affected).toBe(1);
  });

  test("từ chối đường dẫn sai dạng và tài khoản bị khóa", async () => {
    const card = await createCard(owner);
    for (const name of [file, `${card}/a.jpg`, `${card}/x/${file}`, `${card}/${file}.html`, `abc/${file}`]) {
      await expect(upload(owner, name)).rejects.toThrow(/row-level security/);
    }
    await sql("update public.profiles set suspended_at = now() where id = $1", [owner]);
    await expect(upload(owner, `${card}/${file}`)).rejects.toThrow(/row-level security/);
  });

  test("tối đa 8 ảnh mỗi thẻ", async () => {
    const card = await createCard(owner);
    const add = (n: number) =>
      as(
        "authenticated",
        owner,
        "insert into public.card_images (card_id, storage_path) values ($1::uuid, $1::uuid::text || '/' || $2)",
        [card, `${n}.jpg`],
      );
    for (let n = 1; n <= 8; n++) await add(n);
    await expect(add(9)).rejects.toThrow(/IMAGE_LIMIT/);
  });
});
