import type { NextRequest } from "next/server";
import { getProvinces, getWards } from "@/lib/data/catalog";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("tinh");
  // Chỉ nhận mã có thật, để mã bừa không làm đầy bộ nhớ cache.
  if (!(await getProvinces()).some((province) => province.code === code)) {
    return Response.json({ error: "Không có tỉnh/thành này" }, { status: 404 });
  }
  return Response.json(await getWards(code!), {
    headers: { "Cache-Control": "public, max-age=300, s-maxage=86400" },
  });
}
