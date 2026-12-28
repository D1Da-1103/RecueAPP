import { beforeEach, describe, expect, test } from "vitest";
import { setupTestDb } from "./helpers";

const { sql, as, createUser, createAreas, createCard, createActiveCard } = setupTestDb();

const DENIED = /permission denied/;
const RLS = /row-level security/;

let owner: string;
let other: string;
let card: string;

beforeEach(async () => {
  await createAreas();
  owner = await createUser();
  other = await createUser();
  card = await createActiveCard(owner);
});

describe("cấu hình chung", () => {
  test("mọi bảng trong schema public đều bật RLS", async () => {
    const tables = await sql<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r'`,
    );
    expect(tables).toHaveLength(15);
    expect(tables.filter((t) => !t.relrowsecurity)).toEqual([]);
  });

  test("khách chỉ gọi được các hàm đọc công khai, đối tác thêm save_card và create_payment_order", async () => {
    const callable = await sql(
      `select p.proname, r.rolname from pg_proc p, pg_roles r
       where p.pronamespace = 'public'::regnamespace
         and r.rolname in ('anon', 'authenticated')
         and has_function_privilege(r.oid, p.oid, 'execute')
       order by p.proname, r.rolname`,
    );
    expect(callable).toEqual([
      { proname: "create_payment_order", rolname: "authenticated" },
      { proname: "get_public_card", rolname: "anon" },
      { proname: "get_public_card", rolname: "authenticated" },
      { proname: "save_card", rolname: "authenticated" },
      { proname: "search_areas", rolname: "anon" },
      { proname: "search_areas", rolname: "authenticated" },
      { proname: "search_cards", rolname: "anon" },
      { proname: "search_cards", rolname: "authenticated" },
    ]);
  });

  test("khách không có quyền ghi vào bất kỳ bảng nào", async () => {
    const writable = await sql(
      `select c.relname, p.priv from pg_class c,
         unnest(array['insert', 'update', 'delete', 'truncate']) as p (priv)
       where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v')
         and has_table_privilege('anon', c.oid, p.priv)`,
    );
    expect(writable).toEqual([]);
  });

  test("đối tác chỉ có đúng các quyền ghi đã liệt kê", async () => {
    const rows = await sql<{ grant: string }>(
      `select c.relname || ':' || p.priv as grant from pg_class c,
         unnest(array['insert', 'update', 'delete', 'truncate']) as p (priv)
       where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v')
         and (has_table_privilege('authenticated', c.oid, p.priv)
           or (p.priv in ('insert', 'update')
             and has_any_column_privilege('authenticated', c.oid, p.priv)))`,
    );
    const full = ["card_wards", "card_services", "card_images"].flatMap((table) =>
      ["insert", "update", "delete"].map((priv) => `${table}:${priv}`),
    );
    expect(rows.map((row) => row.grant).sort()).toEqual(
      [...full, "profiles:update", "service_cards:insert", "service_cards:update"].sort(),
    );
  });

  test.each(["card_secrets", "card_reports", "bank_transactions"])(
    "%s: khách và đối tác đều không đọc được",
    async (table) => {
      await expect(as("anon", null, `select * from public.${table}`)).rejects.toThrow(DENIED);
      await expect(as("authenticated", owner, `select * from public.${table}`)).rejects.toThrow(
        DENIED,
      );
    },
  );
});

describe("tài khoản", () => {
  test("đăng ký luôn thành PARTNER, kể cả khi tự gửi role ADMIN", async () => {
    const id = await createUser({ role: "ADMIN", display_name: "Thợ A" });
    expect(await sql("select role, display_name from public.profiles where id = $1", [id])).toEqual(
      [{ role: "PARTNER", display_name: "Thợ A" }],
    );
  });

  test("đối tác sửa được tên nhưng không sửa được role và trạng thái khóa", async () => {
    const update = (set: string) =>
      as("authenticated", owner, `update public.profiles set ${set} where id = $1`, [owner]);
    expect((await update("display_name = 'Tên mới'")).affected).toBe(1);
    await expect(update("role = 'ADMIN'")).rejects.toThrow(DENIED);
    await expect(update("suspended_at = null")).rejects.toThrow(DENIED);
  });

  test("đối tác chỉ thấy hồ sơ của mình, khách không thấy hồ sơ nào", async () => {
    const { rows } = await as("authenticated", owner, "select id from public.profiles");
    expect(rows).toEqual([{ id: owner }]);
    await expect(as("anon", null, "select id from public.profiles")).rejects.toThrow(DENIED);
  });
});

describe("đối tác và thẻ", () => {
  const insertCard = (ownerId: string, extra = "", value = "") =>
    as(
      "authenticated",
      owner,
      `insert into public.service_cards
         (owner_id, name, hotline, province_code, base_ward_code${extra})
       values ($1, 'Thẻ mới', '0000000001', 'T1', 'T1-A'${value}) returning id, status`,
      [ownerId],
    );

  test("tạo thẻ mới thì ở trạng thái DRAFT và có sẵn qr_secret", async () => {
    const { rows } = await insertCard(owner);
    expect(rows[0].status).toBe("DRAFT");
    const [secret] = await sql<{ qr_secret: string }>(
      "select qr_secret from public.card_secrets where card_id = $1",
      [rows[0].id],
    );
    expect(secret.qr_secret).toMatch(/^[0-9a-f]{64}$/);
  });

  test("không tạo được thẻ cho người khác, cũng không tự đặt ACTIVE", async () => {
    await expect(insertCard(other)).rejects.toThrow(RLS);
    await expect(insertCard(owner, ", status, expired_at", ", 'ACTIVE', now()")).rejects.toThrow(
      DENIED,
    );
  });

  test("sửa được nội dung thẻ của mình", async () => {
    const { affected } = await as(
      "authenticated",
      owner,
      "update public.service_cards set name = 'Tên mới', hotline = '0000000002' where id = $1",
      [card],
    );
    expect(affected).toBe(1);
  });

  test.each([
    "status = 'ACTIVE'",
    "expired_at = now() + interval '99 years'",
    "suspended_at = null",
    "deleted_at = now()",
    "rating_avg = 5",
    "rating_count = 100",
    "view_count = 100",
    "call_count = 100",
    "owner_id = gen_random_uuid()",
  ])("không sửa được cột hệ thống: %s", async (set) => {
    await expect(
      as("authenticated", owner, `update public.service_cards set ${set} where id = $1`, [card]),
    ).rejects.toThrow(DENIED);
  });

  test("không đọc, sửa, xóa được thẻ của người khác", async () => {
    const { rows } = await as("authenticated", other, "select id from public.service_cards");
    expect(rows).toEqual([]);
    const { affected } = await as(
      "authenticated",
      other,
      "update public.service_cards set name = 'Chiếm thẻ' where id = $1",
      [card],
    );
    expect(affected).toBe(0);
    await expect(
      as("authenticated", owner, "delete from public.service_cards where id = $1", [card]),
    ).rejects.toThrow(DENIED);
  });

  test("dịch vụ, phường, ảnh: chỉ chủ thẻ thêm và xóa được", async () => {
    const inserts = [
      `insert into public.card_services (card_id, service_type_id, price_from)
       select $1, id, 50000 from public.service_types where slug = 'va-lop'`,
      "insert into public.card_wards (card_id, province_code, ward_code) values ($1, 'T1', 'T1-B')",
      "insert into public.card_images (card_id, storage_path) values ($1::uuid, $1::uuid::text || '/a.jpg')",
    ];
    for (const statement of inserts) {
      await expect(as("authenticated", other, statement, [card])).rejects.toThrow(RLS);
      expect((await as("authenticated", owner, statement, [card])).affected).toBe(1);
    }
    for (const table of ["card_services", "card_wards", "card_images"]) {
      const remove = `delete from public.${table} where card_id = $1`;
      expect((await as("authenticated", other, remove, [card])).affected).toBe(0);
      expect((await as("authenticated", owner, remove, [card])).affected).toBe(1);
    }
  });

  test("tài khoản bị khóa vẫn xem được thẻ nhưng không tạo hay sửa được", async () => {
    await sql("update public.profiles set suspended_at = now() where id = $1", [owner]);
    const { rows } = await as("authenticated", owner, "select id from public.service_cards");
    expect(rows).toHaveLength(1);
    await expect(insertCard(owner)).rejects.toThrow(RLS);
    const { affected } = await as(
      "authenticated",
      owner,
      "update public.service_cards set name = 'Tên mới' where id = $1",
      [card],
    );
    expect(affected).toBe(0);
  });

  test("đơn thanh toán: chủ thẻ chỉ đọc được đơn của mình", async () => {
    await sql("insert into public.payment_orders (card_id) values ($1)", [card]);
    const read = "select amount, status from public.payment_orders";
    expect((await as("authenticated", owner, read)).rows).toEqual([
      { amount: 20000, status: "PENDING" },
    ]);
    expect((await as("authenticated", other, read)).rows).toEqual([]);
    await expect(
      as("authenticated", owner, "update public.payment_orders set status = 'PAID'"),
    ).rejects.toThrow(DENIED);
    await expect(
      as("authenticated", owner, "insert into public.payment_orders (card_id, amount) values ($1, 1)", [
        card,
      ]),
    ).rejects.toThrow(DENIED);
  });
});

describe("hiển thị công khai", () => {
  const publicIds = async () =>
    (await as<{ id: string }>("anon", null, "select id from public.public_cards")).rows.map(
      (row) => row.id,
    );

  test("thẻ ACTIVE còn hạn thì khách thấy", async () => {
    expect(await publicIds()).toEqual([card]);
  });

  test.each([
    ["quá hạn dù cron chưa chạy", "expired_at = now() - interval '1 second'"],
    ["hết hạn đúng lúc này", "expired_at = now()"],
    ["EXPIRED", "status = 'EXPIRED'"],
    ["DRAFT", "status = 'DRAFT', expired_at = null"],
    ["bị khóa", "suspended_at = now()"],
    ["đã xóa", "deleted_at = now()"],
  ])("ẩn thẻ %s, cùng dịch vụ và đánh giá của thẻ", async (_, set) => {
    await sql(
      `insert into public.card_services (card_id, service_type_id)
       select $1, id from public.service_types where slug = 'va-lop'`,
      [card],
    );
    await sql(
      "insert into public.reviews (card_id, rating, device_hash, ip_hmac) values ($1, 5, 'd', 'i')",
      [card],
    );
    const counts = async () => [
      (await publicIds()).length,
      (await as("anon", null, "select card_id from public.card_services")).rows.length,
      (await as("anon", null, "select id from public.reviews")).rows.length,
    ];
    expect(await counts()).toEqual([1, 1, 1]);
    await sql(`update public.service_cards set ${set} where id = $1`, [card]);
    expect(await counts()).toEqual([0, 0, 0]);
  });

  test("khóa tài khoản thì ẩn mọi thẻ của người đó", async () => {
    await sql("update public.profiles set suspended_at = now() where id = $1", [owner]);
    expect(await publicIds()).toEqual([]);
  });

  test("khách không đọc được bảng gốc, view không lộ cột nội bộ", async () => {
    await expect(as("anon", null, "select id from public.service_cards")).rejects.toThrow(DENIED);
    const { rows } = await as("anon", null, "select * from public.public_cards");
    for (const column of ["owner_id", "qr_secret", "status", "expired_at", "suspended_reason"]) {
      expect(rows[0]).not.toHaveProperty(column);
    }
  });

  test("đánh giá: ẩn thì không ai thấy, không lộ mã thiết bị và IP", async () => {
    await sql(
      `insert into public.reviews (card_id, rating, device_hash, ip_hmac, hidden_at)
       values ($1, 5, 'd1', 'i1', null), ($1, 1, 'd2', 'i2', now())`,
      [card],
    );
    const read = "select rating from public.reviews";
    expect((await as("anon", null, read)).rows).toEqual([{ rating: 5 }]);
    expect((await as("authenticated", owner, read)).rows).toEqual([{ rating: 5 }]);
    for (const column of ["device_hash", "ip_hmac", "hidden_at"]) {
      await expect(
        as("authenticated", owner, `select ${column} from public.reviews`),
      ).rejects.toThrow(DENIED);
    }
  });

  test("khách đọc được danh mục nhưng không sửa được", async () => {
    const { rows } = await as("anon", null, "select slug from public.service_types");
    expect(rows).toHaveLength(6);
    await expect(
      as("authenticated", owner, "update public.service_types set name = 'Khác'"),
    ).rejects.toThrow(DENIED);
  });

  test("thẻ nháp: chủ thẻ vẫn đọc được, người khác thì không", async () => {
    const draft = await createCard(owner);
    const read = "select id from public.service_cards where id = $1";
    expect((await as("authenticated", owner, read, [draft])).rows).toHaveLength(1);
    expect((await as("authenticated", other, read, [draft])).rows).toHaveLength(0);
  });
});
