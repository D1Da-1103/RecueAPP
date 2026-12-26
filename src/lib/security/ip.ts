import "server-only";

import { createHmac } from "node:crypto";
import { requireEnv } from "@/lib/env";

/** Vercel tự ghi đè hai header này nên người dùng không giả được khi chạy trên Vercel. */
export function getClientIp(headers: Headers): string {
  return (
    headers.get("x-real-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
}

/** Không lưu IP gốc, chỉ lưu giá trị này để đếm giới hạn. */
export function hashIp(ip: string): string {
  const secret = requireEnv("IP_HASH_SECRET", process.env.IP_HASH_SECRET);
  return createHmac("sha256", secret).update(ip).digest("hex");
}
