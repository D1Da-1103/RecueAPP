import { beforeEach, describe, expect, test } from "vitest";
import { setupTestDb } from "./helpers";

const { sql, as, createUser, createAreas, createCard, createActiveCard } = setupTestDb();

let owner: string;
beforeEach(async () => {
  await createAreas();
  owner = await createUser();
});

const addService = (card: string, slug: string) =>
  sql(
    `insert into public.card_services (card_id, service_type_id, price_from, price_to)
     select $1, id, 50000, 100000 from public.service_types where slug = $2`,
    [card, slug],
  );

describe("search_cards", () => {
  const search = async (province: string, ward: string | null = null, service: string | null = null) =>
    (
      await as("anon", null, "select * from public.search_cards($1, $2, $3)", [
        province,
        ward,
        service,
      ])
    ).rows;

  test("xếp: trực tại phường, rồi có phục vụ phường, rồi nơi khác trong tỉnh", async () => {
    const elsewhere = await createActiveCard(owner, { base_ward_code: "T1-B" });
    const serves = await createActiveCard(owner, { base_ward_code: "T1-B" });
    await sql("insert into public.card_wards values ($1, 'T1', 'T1-A')", [serves]);
    const based = await createActiveCard(owner, { base_ward_code: "T1-A" });
    await createActiveCard(owner, { province_code: "T2", base_ward_code: "T2-A" });
    // Điểm cao hơn cũng không được vượt nhóm.
    await sql("update public.service_cards set rating_avg = 5, rating_count = 9 where id = $1", [
      elsewhere,
    ]);

    const rows = await search("T1", "T1-A");
    expect(rows.map((row) => [row.id, row.match_level])).toEqual([
      [based, 0],
      [serves, 1],
      [elsewhere, 2],
    ]);
    expect(rows[0].total_count).toBe(3);
  });

  test("cùng nhóm: đang mở trước, rồi tới điểm cao", async () => {
    const [{ now }] = await sql<{ now: string }>(
      "select to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') as now",
    );
    const shift = async (hours: number) =>
      (await sql<{ t: string }>("select ($1::time + make_interval(hours => $2::int))::text as t", [now, hours]))[0].t;
    const closed = await createActiveCard(owner, {
      is_24h: false,
      opens_at: await shift(2),
      closes_at: await shift(4),
    });
    const low = await createActiveCard(owner);
    const high = await createActiveCard(owner);
    await sql("update public.service_cards set rating_avg = 4 where id = $1", [high]);
    await sql("update public.service_cards set rating_avg = 5 where id = $1", [closed]);

    const rows = await search("T1");
    expect(rows.map((row) => [row.id, row.is_open])).toEqual([
      [high, true],
      [low, true],
      [closed, false],
    ]);
  });

  test("lọc theo dịch vụ, bỏ dịch vụ admin đã tắt", async () => {
    const tyre = await createActiveCard(owner);
    await addService(tyre, "va-lop");
    await addService(tyre, "sua-khoa");
    await addService(await createActiveCard(owner), "kich-binh");

    const rows = await search("T1", null, "va-lop");
    expect(rows.map((row) => row.id)).toEqual([tyre]);
    expect(rows[0].services).toEqual(["Vá lốp", "Sửa khóa"]);

    await sql("update public.service_types set is_active = false where slug = 'va-lop'");
    expect(await search("T1", null, "va-lop")).toEqual([]);
    expect((await search("T1", null, "sua-khoa"))[0].services).toEqual(["Sửa khóa"]);
  });

  test("không trả thẻ nháp, quá hạn hay bị khóa", async () => {
    await createCard(owner);
    const overdue = await createActiveCard(owner);
    const suspended = await createActiveCard(owner);
    await sql("update public.service_cards set expired_at = now() where id = $1", [overdue]);
    await sql("update public.service_cards set suspended_at = now() where id = $1", [suspended]);
    expect(await search("T1")).toEqual([]);
  });

  test.each([
    ["08:00", "17:00", "07:59", false],
    ["08:00", "17:00", "08:00", true],
    ["08:00", "17:00", "17:00", false],
    ["20:00", "06:00", "23:30", true],
    ["20:00", "06:00", "05:59", true],
    ["20:00", "06:00", "06:00", false],
  ])("giờ %s-%s lúc %s: mở = %s", async (opens, closes, at, open) => {
    const [row] = await sql(
      "select private.is_open_at(false, $1::time, $2::time, $3::time) as open",
      [opens, closes, at],
    );
    expect(row.open).toBe(open);
  });
});

describe("get_public_card", () => {
  const get = async (id: string) =>
    (
      await as<{ card: Record<string, unknown> | null }>(
        "anon",
        null,
        "select public.get_public_card($1) as card",
        [id],
      )
    ).rows[0].card;

  test("đủ bảng giá, phường phục vụ, ảnh, đánh giá chưa bị ẩn", async () => {
    const id = await createActiveCard(owner);
    await addService(id, "va-lop");
    await sql("insert into public.card_wards values ($1, 'T1', 'T1-B')", [id]);
    await sql("insert into public.card_images (card_id, storage_path) values ($1::uuid, $1::uuid::text || '/a.jpg')", [id]);
    await sql(
      `insert into public.reviews (card_id, rating, comment, device_hash, ip_hmac, hidden_at)
       values ($1, 5, 'Tốt', 'd1', 'i1', null), ($1, 1, 'Bị ẩn', 'd2', 'i2', now())`,
      [id],
    );
    const card = await get(id);
    expect(card).toMatchObject({
      id,
      base_ward_name: "Phường Đầu",
      rating_avg: 5,
      rating_count: 1,
      service_wards: ["Xã Giữa"],
      services: [{ name: "Vá lốp", price_from: 50000, price_to: 100000, note: "" }],
      images: [`${id}/a.jpg`],
      reviews: [{ rating: 5, comment: "Tốt" }],
    });
    const text = JSON.stringify(card);
    for (const hidden of ["qr_secret", "owner_id", "device_hash", "ip_hmac", "Bị ẩn"]) {
      expect(text).not.toContain(hidden);
    }
  });

  test("thẻ không công khai trả về null", async () => {
    expect(await get(await createCard(owner))).toBeNull();
    expect(await get("00000000-0000-0000-0000-000000000000")).toBeNull();
  });
});

describe("submit_card_report", () => {
  const report = async (card: string, ip: string, reason = "FRAUD") =>
    (
      await as(
        "service_role",
        null,
        "select public.submit_card_report($1, $2::public.report_reason, '  ', $3) as result",
        [card, reason, ip],
      )
    ).rows[0].result;

  test("lưu báo cáo, tối đa 3 lần mỗi IP mỗi thẻ trong 24 giờ", async () => {
    const card = await createActiveCard(owner);
    for (let i = 0; i < 3; i++) expect(await report(card, "ip1")).toBe("OK");
    expect(await report(card, "ip1")).toBe("IP_LIMIT");
    expect(await report(card, "ip2")).toBe("OK");
    expect(await sql("select distinct status, detail from public.card_reports")).toEqual([
      { status: "OPEN", detail: null },
    ]);
  });

  test("từ chối thẻ không công khai và lý do lạ", async () => {
    expect(await report(await createCard(owner), "ip1")).toBe("CARD_NOT_FOUND");
    await expect(report(await createActiveCard(owner), "ip1", "HACK")).rejects.toThrow(/invalid input/);
  });
});
