export type CardStatus = "DRAFT" | "ACTIVE" | "EXPIRED";
export type CardState = "SUSPENDED" | CardStatus;

/** Trạng thái để hiển thị. Thẻ quá hạn là hết hạn ngay, không đợi cron đổi status. */
export function cardState(
  card: { status: CardStatus; expired_at: string | null; suspended_at: string | null },
  now = Date.now(),
): CardState {
  if (card.suspended_at) return "SUSPENDED";
  if (card.status === "ACTIVE" && Date.parse(card.expired_at!) <= now) return "EXPIRED";
  return card.status;
}
