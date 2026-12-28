import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { requireEnv } from "@/lib/env";
import { loginUrl, PARTNER_HOME } from "@/lib/login-url";

/**
 * Làm mới phiên đăng nhập và chuyển hướng sớm. Đây không phải lớp bảo vệ chính:
 * từng trang và từng action tự kiểm tra lại, và RLS chặn ở CSDL.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  // Kèm theo cookie phiên mới để CDN không lưu lại và trả cho người khác.
  let sessionHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    requireEnv(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          sessionHeaders = { ...sessionHeaders, ...headers };
        },
      },
    },
  );

  // Không chèn code giữa createServerClient và getClaims: dễ gây đăng xuất ngẫu nhiên.
  const { data } = await supabase.auth.getClaims();

  // Chỉ chuyển hướng khi mở trang; POST là server action và action tự kiểm tra.
  if (request.method === "GET") {
    const { pathname, search } = request.nextUrl;
    const inPartnerArea = pathname.startsWith(PARTNER_HOME);
    const target =
      inPartnerArea && !data?.claims
        ? loginUrl(pathname + search)
        : !inPartnerArea && data?.claims
          ? PARTNER_HOME
          : null;
    if (target) {
      const redirect = NextResponse.redirect(new URL(target, request.url));
      response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
      response = redirect;
    }
  }

  Object.entries(sessionHeaders).forEach(([name, value]) => response.headers.set(name, value));
  return response;
}

export const config = {
  matcher: ["/doi-tac/:path*", "/dang-nhap", "/dang-ky"],
};
