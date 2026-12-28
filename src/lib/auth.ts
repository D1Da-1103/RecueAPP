import "server-only";

import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = { id: string; email: string };

/** Người đang đăng nhập, đã kiểm tra chữ ký token. Gọi nhiều lần trong một request chỉ tốn một lần. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // getClaims so hạn của token với giờ hiện tại nên không được chạy lúc dựng sẵn trang.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;
  return { id: data.claims.sub, email: data.claims.email ?? "" };
});

/** Dùng ở đầu mọi trang và action của đối tác. */
export async function requireUser(): Promise<CurrentUser> {
  return (await getCurrentUser()) ?? redirect("/dang-nhap");
}
