import { beforeEach, describe, expect, test } from "vitest";
import { readSql, setupTestDb } from "./helpers";

const { sql, as, createUser, createAreas, createCard, createActiveCard } = setupTestDb();

let owner: string;

beforeEach(async () => {
  await createAreas();
  owner = await createUser();
});

describe("process_sepay_transaction", () => {
  let nextId = 1000;

  const createOrder = async (cardId: string) => {
    const [order] = await sql<{ code: string }>(
      "insert into public.payment_orders (card_id) values ($1) returning code",
      [cardId],
    );
    return order.code;
  };

  const pay = async (code: string | null, overrides: Record<string, unknown> = {}) => {
    const payload = {
      id: nextId++,
      gateway: "MBBank",
      transactionDate: "2026-12-26 08:30:00",
      accountNumber: "000",
      subAccount: null,
      code,
      content: `${code} thanh toan`,
      transferType: "in",
      transferAmount: 20000,
      referenceCode: "FT1",
      ...overrides,
    };
    const { rows } = await as<{ result: string }>(
      "service_role",
      null,
      "select public.process_sepay_transaction($1) as result",
      [JSON.stringify(payload)],
    );
    return rows[0].result;
  };

  /** Trạng thái thẻ, hạn tính bằng số ngày kể từ bây giờ. */
  const cardState = async (cardId: string) => {
    const [row] = await sql(
      `select status, (extract(epoch from expired_at - now()) / 86400)::float8 as days
       from public.service_cards where id = $1`,
      [cardId],
    );
    return row;
  };

  const transactions = () =>
    sql(
      "select match_status, unmatched_reason from public.bank_transactions order by sepay_id",
    );

  test("trả tiền lần đầu: thẻ DRAFT thành ACTIVE, hạn 30 ngày", async () => {
    const card = await createCard(owner);
    expect(await pay(await createOrder(card))).toBe("MATCHED");
    expect(await cardState(card)).toEqual({ status: "ACTIVE", days: 30 });
    expect(await sql("select status from public.payment_orders")).toEqual([{ status: "PAID" }]);
    expect(
      await sql("select transaction_date = '2026-12-26T01:30:00Z' as ok from public.bank_transactions"),
    ).toEqual([{ ok: true }]);
  });

  test("webhook gửi trùng: chỉ cộng hạn một lần", async () => {
    const card = await createCard(owner);
    const code = await createOrder(card);
    expect(await pay(code, { id: 77 })).toBe("MATCHED");
    expect(await pay(code, { id: 77 })).toBe("DUPLICATE");
    expect(await cardState(card)).toEqual({ status: "ACTIVE", days: 30 });
    expect(await transactions()).toHaveLength(1);
  });

  test("gia hạn sớm: cộng dồn vào số ngày còn lại", async () => {
    const card = await createCard(owner);
    await sql(
      "update public.service_cards set status = 'ACTIVE', expired_at = now() + interval '10 days' where id = $1",
      [card],
    );
    expect(await pay(await createOrder(card))).toBe("MATCHED");
    expect(await cardState(card)).toEqual({ status: "ACTIVE", days: 40 });
  });

  test("gia hạn muộn: tính từ hiện tại, thẻ EXPIRED thành ACTIVE", async () => {
    const card = await createCard(owner);
    await sql(
      "update public.service_cards set status = 'EXPIRED', expired_at = now() - interval '10 days' where id = $1",
      [card],
    );
    expect(await pay(await createOrder(card))).toBe("MATCHED");
    expect(await cardState(card)).toEqual({ status: "ACTIVE", days: 30 });
  });

  test.each([19999, 20001, 0])("sai số tiền (%i): lưu lại, không kích hoạt", async (amount) => {
    const card = await createCard(owner);
    expect(await pay(await createOrder(card), { transferAmount: amount })).toBe("UNMATCHED");
    expect(await cardState(card)).toEqual({ status: "DRAFT", days: null });
    expect(await transactions()).toEqual([
      { match_status: "UNMATCHED", unmatched_reason: "AMOUNT_MISMATCH" },
    ]);
  });

  test("không có mã hoặc mã lạ: lưu lại để admin đối soát", async () => {
    expect(await pay(null)).toBe("UNMATCHED");
    expect(await pay("CHGT0000000000")).toBe("UNMATCHED");
    expect(await transactions()).toEqual([
      { match_status: "UNMATCHED", unmatched_reason: "NO_CODE" },
      { match_status: "UNMATCHED", unmatched_reason: "ORDER_NOT_FOUND" },
    ]);
  });

  test("trả hai lần cùng mã: lần hai không cộng hạn", async () => {
    const card = await createCard(owner);
    const code = await createOrder(card);
    expect([await pay(code), await pay(code)]).toEqual(["MATCHED", "UNMATCHED"]);
    expect(await cardState(card)).toEqual({ status: "ACTIVE", days: 30 });
    expect((await transactions())[1].unmatched_reason).toBe("ORDER_ALREADY_PAID");
  });

  test("thẻ đã xóa: không kích hoạt", async () => {
    const card = await createCard(owner);
    const code = await createOrder(card);
    await sql("update public.service_cards set deleted_at = now() where id = $1", [card]);
    expect(await pay(code)).toBe("UNMATCHED");
    expect((await transactions())[0].unmatched_reason).toBe("CARD_DELETED");
    expect(await cardState(card)).toEqual({ status: "DRAFT", days: null });
  });

  test("thẻ đang bị khóa: được cộng hạn nhưng vẫn ẩn", async () => {
    const card = await createCard(owner);
    const code = await createOrder(card);
    await sql("update public.service_cards set suspended_at = now() where id = $1", [card]);
    expect(await pay(code)).toBe("MATCHED");
    expect(await cardState(card)).toEqual({ status: "ACTIVE", days: 30 });
    expect((await as("anon", null, "select id from public.public_cards")).rows).toEqual([]);
  });

  test("bỏ qua nút Gửi thử (id = 0) và giao dịch tiền ra", async () => {
    const code = await createOrder(await createCard(owner));
    expect(await pay(code, { id: 0 })).toBe("IGNORED");
    expect(await pay(code, { transferType: "out" })).toBe("IGNORED");
    expect(await transactions()).toEqual([]);
  });

  test("payload thiếu số tiền thì báo lỗi, không lưu gì", async () => {
    await expect(pay("CHGT0000000000", { transferAmount: undefined })).rejects.toThrow(/thiếu/);
    expect(await transactions()).toEqual([]);
  });

  test("mỗi thẻ chỉ có một đơn đang chờ", async () => {
    const card = await createCard(owner);
    await createOrder(card);
    await expect(createOrder(card)).rejects.toThrow(/payment_orders_one_pending/);
  });
});

describe("submit_review", () => {
  let card: string;
  beforeEach(async () => {
    card = await createActiveCard(owner);
  });

  const review = async (device: string, ip: string, rating = 5, cardId = card) => {
    const { rows } = await as<{ result: string }>(
      "service_role",
      null,
      "select public.submit_review($1, $2, '  Tốt  ', $3, $4) as result",
      [cardId, rating, device, ip],
    );
    return rows[0].result;
  };
  const rating = async () =>
    (await sql("select rating_avg, rating_count from public.service_cards where id = $1", [card]))[0];

  test("mỗi thiết bị một lần mỗi thẻ trong 24 giờ", async () => {
    expect(await review("d1", "ip1")).toBe("OK");
    expect(await review("d1", "ip2")).toBe("DEVICE_LIMIT");
    expect(await review("d1", "ip1", 5, await createActiveCard(owner))).toBe("OK");
    await sql("update public.reviews set created_at = now() - interval '24 hours'");
    expect(await review("d1", "ip1")).toBe("OK");
  });

  test("bị ẩn cũng không được đánh giá lại trong 24 giờ", async () => {
    await review("d1", "ip1");
    await sql("update public.reviews set hidden_at = now()");
    expect(await review("d1", "ip1")).toBe("DEVICE_LIMIT");
  });

  test("tối đa 5 đánh giá mỗi IP mỗi thẻ trong 24 giờ", async () => {
    for (let i = 1; i <= 5; i++) expect(await review(`d${i}`, "ip1")).toBe("OK");
    expect(await review("d6", "ip1")).toBe("IP_LIMIT");
    expect(await review("d6", "ip2")).toBe("OK");
  });

  test("điểm trung bình tự cập nhật và bỏ qua đánh giá bị ẩn", async () => {
    await review("d1", "ip1", 5);
    await review("d2", "ip2", 4);
    await review("d3", "ip3", 1);
    expect(await rating()).toEqual({ rating_avg: "3.33", rating_count: 3 });
    await sql("update public.reviews set hidden_at = now() where rating = 1");
    expect(await rating()).toEqual({ rating_avg: "4.50", rating_count: 2 });
    await sql("update public.reviews set hidden_at = now()");
    expect(await rating()).toEqual({ rating_avg: "0.00", rating_count: 0 });
  });

  test("từ chối thẻ không công khai và số sao ngoài 1-5", async () => {
    expect(await review("d1", "ip1", 5, await createCard(owner))).toBe("CARD_NOT_FOUND");
    await expect(review("d1", "ip1", 0)).rejects.toThrow(/reviews_rating_check/);
    await expect(review("d1", "ip1", 6)).rejects.toThrow(/reviews_rating_check/);
  });
});

describe("lượt xem, lượt gọi và cron", () => {
  const record = async (cardId: string, event: string) =>
    (
      await as<{ ok: boolean }>(
        "service_role",
        null,
        "select public.record_card_event($1, $2) as ok",
        [cardId, event],
      )
    ).rows[0].ok;

  test("cộng vào tổng và vào thống kê theo ngày", async () => {
    const card = await createActiveCard(owner);
    for (const event of ["VIEW", "VIEW", "CALL"]) expect(await record(card, event)).toBe(true);
    expect(await sql("select view_count, call_count from public.service_cards")).toEqual([
      { view_count: 2, call_count: 1 },
    ]);
    expect(await sql("select views, calls from public.card_daily_stats")).toEqual([
      { views: 2, calls: 1 },
    ]);
  });

  test("không đếm thẻ nháp, từ chối sự kiện lạ", async () => {
    const draft = await createCard(owner);
    expect(await record(draft, "VIEW")).toBe(false);
    await expect(record(draft, "HACK")).rejects.toThrow(/không hợp lệ/);
  });

  test("cron chỉ chuyển thẻ đã quá hạn sang EXPIRED", async () => {
    const valid = await createActiveCard(owner);
    const overdue = await createActiveCard(owner);
    await sql("update public.service_cards set expired_at = now() - interval '1 hour' where id = $1", [
      overdue,
    ]);
    const { rows } = await as("service_role", null, "select public.expire_overdue_cards() as n");
    expect(rows).toEqual([{ n: 1 }]);
    const states = await sql<{ id: string; status: string }>("select id, status from public.service_cards");
    expect(Object.fromEntries(states.map((s) => [s.id, s.status]))).toEqual({
      [valid]: "ACTIVE",
      [overdue]: "EXPIRED",
    });
  });
});

describe("ràng buộc dữ liệu", () => {
  test("từ chối dữ liệu thẻ không hợp lệ", async () => {
    const bad: [Record<string, unknown>, RegExp][] = [
      [{ hotline: "12345" }, /hotline_check/],
      [{ name: "  " }, /name_check/],
      [{ base_ward_code: "T2-A" }, /foreign key/],
      [{ is_24h: false }, /service_hours_valid/],
      [{ status: "ACTIVE" }, /expiry_matches_status/],
    ];
    for (const [overrides, message] of bad) {
      await sql("savepoint bad");
      await expect(createCard(owner, overrides)).rejects.toThrow(message);
      await sql("rollback to savepoint bad");
    }
  });

  test("phường phục vụ phải thuộc tỉnh của thẻ", async () => {
    const card = await createCard(owner);
    await expect(
      sql("insert into public.card_wards values ($1, 'T1', 'T2-A')", [card]),
    ).rejects.toThrow(/foreign key/);
  });

  test("tìm khu vực không phân biệt dấu", async () => {
    const [row] = await sql("select search_text from public.wards where code = 'T1-A'");
    expect(row.search_text).toBe("phuong dau");
  });
});

describe("dữ liệu mẫu", () => {
  test("báo lỗi rõ khi chưa có đối tác", async () => {
    await sql("delete from auth.users");
    await expect(sql(readSql("supabase/seed/02_demo.sql"))).rejects.toThrow(
      /Chưa có tài khoản đối tác/,
    );
  });

  test("chạy lại được, chỉ 3 trong 6 thẻ hiển thị công khai", async () => {
    await sql(readSql("supabase/seed/02_demo.sql"));
    await sql(readSql("supabase/seed/02_demo.sql"));
    expect(await sql("select count(*)::int as n from public.service_cards")).toEqual([{ n: 6 }]);
    const { rows } = await as("anon", null, "select name from public.public_cards order by name");
    expect(rows.map((r) => r.name).sort()).toEqual(
      ["Cẩu kéo đêm Mẫu", "Cứu hộ Mẫu 24h", "Vá lốp lưu động Mẫu"].sort(),
    );
  });
});
