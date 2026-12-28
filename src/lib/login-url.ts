export const PARTNER_HOME = "/doi-tac";

/** Chỉ nhận đường dẫn bên trong trang đối tác, tránh bị lợi dụng để chuyển sang trang khác. */
export function safeNext(value: unknown): string {
  if (typeof value !== "string") return PARTNER_HOME;
  const url = URL.parse(value, "http://internal");
  const inside =
    url?.origin === "http://internal" &&
    (url.pathname === PARTNER_HOME || url.pathname.startsWith(`${PARTNER_HOME}/`));
  return inside ? url.pathname + url.search : PARTNER_HOME;
}

export function loginUrl(next: string): string {
  return next === PARTNER_HOME ? "/dang-nhap" : `/dang-nhap?next=${encodeURIComponent(next)}`;
}
