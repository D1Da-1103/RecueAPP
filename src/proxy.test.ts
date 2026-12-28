import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";

type SetAll = (
  cookies: { name: string; value: string; options: object }[],
  headers: Record<string, string>,
) => void;
const auth = vi.hoisted(() => ({ signedIn: false, refresh: false }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (_: string, __: string, options: { cookies: { setAll: SetAll } }) => ({
    auth: {
      async getClaims() {
        if (auth.refresh) {
          options.cookies.setAll([{ name: "sb", value: "moi", options: { path: "/" } }], {
            "Cache-Control": "private, no-store",
          });
        }
        return { data: auth.signedIn ? { claims: { sub: "u1" } } : null };
      },
    },
  }),
}));

import { proxy } from "./proxy";

const visit = (path: string, method = "GET") =>
  proxy(new NextRequest(`http://localhost${path}`, { method }));
const location = (response: Response) => response.headers.get("location");

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "khoa");
  Object.assign(auth, { signedIn: false, refresh: false });
});

test("chưa đăng nhập thì chuyển sang trang đăng nhập, nhớ trang đang mở", async () => {
  expect(location(await visit("/doi-tac/ho-so"))).toBe(
    "http://localhost/dang-nhap?next=%2Fdoi-tac%2Fho-so",
  );
  expect(location(await visit("/dang-nhap"))).toBeNull();
});

test("đã đăng nhập thì vào thẳng, và không ở lại trang đăng nhập", async () => {
  auth.signedIn = true;
  expect(location(await visit("/doi-tac"))).toBeNull();
  expect(location(await visit("/dang-nhap"))).toBe("http://localhost/doi-tac");
});

test("không chuyển hướng yêu cầu POST của server action", async () => {
  expect(location(await visit("/doi-tac", "POST"))).toBeNull();
});

test("phiên vừa làm mới: giữ cookie và chặn cache, kể cả khi chuyển hướng", async () => {
  Object.assign(auth, { signedIn: true, refresh: true });
  for (const path of ["/doi-tac", "/dang-nhap"]) {
    const response = await visit(path);
    expect(response.cookies.get("sb")?.value).toBe("moi");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  }
});
