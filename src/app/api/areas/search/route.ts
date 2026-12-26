import type { NextRequest } from "next/server";
import { searchAreas } from "@/lib/data/catalog";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.slice(0, 100) ?? "";
  return Response.json(await searchAreas(query), {
    headers: { "Cache-Control": "public, max-age=300, s-maxage=86400" },
  });
}
