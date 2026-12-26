import { formatHours, formatRating } from "@/lib/format";

export function Rating({ avg, count }: { avg: number; count: number }) {
  if (count === 0) return <span className="text-neutral-600">Chưa có đánh giá</span>;
  return (
    <span>
      <span aria-hidden="true" className="text-amber-600">
        ★
      </span>{" "}
      <span className="font-bold">{formatRating(avg)}</span>
      <span className="sr-only"> trên 5 sao</span>{" "}
      <span className="text-neutral-600">({count} đánh giá)</span>
    </span>
  );
}

export function Hours({
  card,
}: {
  card: {
    is_24h: boolean;
    opens_at: string | null;
    closes_at: string | null;
    is_open: boolean;
  };
}) {
  return (
    <span>
      {formatHours(card)}
      {!card.is_24h && (
        <span className={card.is_open ? "text-green-800" : "font-medium text-red-700"}>
          {card.is_open ? " · Đang trong giờ" : " · Ngoài giờ phục vụ"}
        </span>
      )}
    </span>
  );
}

export function BaseLocation({
  card,
}: {
  card: { base_address: string; base_ward_name: string; province_name: string };
}) {
  return [card.base_address, card.base_ward_name, card.province_name].filter(Boolean).join(", ");
}
