import { createBrowserClient } from "@supabase/ssr";
import { requireEnv } from "@/lib/env";

/** Dùng trong Client Component. Mọi truy vấn chịu sự kiểm soát của RLS. */
export function createClient() {
  return createBrowserClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  );
}
