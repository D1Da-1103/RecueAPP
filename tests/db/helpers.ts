import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";

const ROOT = join(import.meta.dirname, "../..");

export const readSql = (path: string) => readFileSync(join(ROOT, path), "utf8");

export type Role = "anon" | "authenticated" | "service_role";
type Row = Record<string, unknown>;

/**
 * Một CSDL chạy đúng các migration trong supabase/migrations. Mỗi test nằm trong
 * một transaction rồi rollback, nên now() đứng yên trong suốt một test.
 */
export function setupTestDb() {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(readSql("tests/db/supabase-stub.sql"));
    await db.exec("set role migrator");
    for (const file of readdirSync(join(ROOT, "supabase/migrations")).sort()) {
      await db.exec(
        readSql(`supabase/migrations/${file}`).replace("create schema private;", ""),
      );
    }
    await db.exec(readSql("supabase/seed/01_service_types.sql"));
    await db.exec("reset role");
  }, 60_000);
  afterAll(() => db.close());
  beforeEach(() => db.exec("begin"));
  afterEach(() => db.exec("rollback"));

  async function sql<T extends Row = Row>(text: string, params: unknown[] = []) {
    return (await db.query<T>(text, params)).rows;
  }

  /** Chạy câu lệnh với đúng quyền của một role. Lỗi không làm hỏng transaction của test. */
  async function as<T extends Row = Row>(
    role: Role,
    userId: string | null,
    text: string,
    params: unknown[] = [],
  ) {
    await db.exec("savepoint as_role");
    try {
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        userId ? JSON.stringify({ sub: userId, role }) : "",
      ]);
      await db.exec(`set local role ${role}`);
      const result = await db.query<T>(text, params);
      await db.exec("set local role none");
      return { rows: result.rows, affected: result.affectedRows ?? 0 };
    } catch (error) {
      await db.exec("rollback to savepoint as_role");
      throw error;
    }
  }

  async function createUser(metadata: Row = {}) {
    const [user] = await sql<{ id: string }>(
      "insert into auth.users (raw_user_meta_data) values ($1) returning id",
      [JSON.stringify(metadata)],
    );
    return user.id;
  }

  /** Khu vực giả dùng cho test, không phải đơn vị hành chính thật. */
  async function createAreas() {
    await db.exec(`
      insert into public.provinces (code, name, type) values
        ('T1', 'Tỉnh Thử Một', 'PROVINCE'), ('T2', 'Tỉnh Thử Hai', 'PROVINCE');
      insert into public.wards (code, province_code, name, type) values
        ('T1-A', 'T1', 'Phường Đầu', 'WARD'), ('T1-B', 'T1', 'Xã Giữa', 'COMMUNE'),
        ('T2-A', 'T2', 'Phường Cuối', 'WARD');
    `);
  }

  async function createCard(ownerId: string, overrides: Row = {}) {
    const values: Row = {
      owner_id: ownerId,
      name: "Cứu hộ thử",
      hotline: "0000000009",
      province_code: "T1",
      base_ward_code: "T1-A",
      ...overrides,
    };
    const columns = Object.keys(values);
    const [card] = await sql<{ id: string }>(
      `insert into public.service_cards (${columns.join(", ")})
       values (${columns.map((_, i) => `$${i + 1}`).join(", ")}) returning id`,
      Object.values(values),
    );
    return card.id;
  }

  const createActiveCard = async (ownerId: string, overrides: Row = {}) => {
    const [{ at }] = await sql<{ at: Date }>("select now() + interval '30 days' as at");
    return createCard(ownerId, { status: "ACTIVE", expired_at: at, ...overrides });
  };

  return { sql, as, createUser, createAreas, createCard, createActiveCard };
}
