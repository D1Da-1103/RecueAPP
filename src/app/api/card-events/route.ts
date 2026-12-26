import { isCardId } from "@/lib/data/cards";
import { createAdminClient } from "@/lib/supabase/admin";

/** Đếm lượt xem và lượt gọi. Trình duyệt gửi bằng sendBeacon nên không chờ kết quả. */
export async function POST(request: Request) {
  // Chặn trang khác nhúng yêu cầu vào. Không ngăn được script tự gửi, nên các con số
  // này chỉ để tham khảo và không ảnh hưởng tới thứ hạng của thẻ.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new Response(null, { status: 403 });

  const body = (await request.json().catch(() => null)) as {
    cardId?: unknown;
    event?: unknown;
  } | null;
  if (!isCardId(body?.cardId) || (body.event !== "VIEW" && body.event !== "CALL")) {
    return new Response(null, { status: 400 });
  }

  const { error } = await createAdminClient().rpc("record_card_event", {
    p_card_id: body.cardId,
    p_event: body.event,
  });
  if (error) {
    console.error("record_card_event", error.message);
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
