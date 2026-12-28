import Link from "next/link";
import { Rating } from "@/components/cards/card-meta";
import { SECONDARY_BUTTON } from "@/components/ui/form";
import type { PartnerCard } from "@/lib/data/partner";
import { formatDate, formatPhone } from "@/lib/format";
import { type CardState, cardState } from "@/lib/partner/card-state";
import { PayButton } from "./pay-button";

const STATE_LABEL: Record<CardState, { text: string; className: string }> = {
  ACTIVE: { text: "Đang hiển thị", className: "bg-green-100 text-green-900" },
  DRAFT: { text: "Bản nháp", className: "bg-neutral-200 text-neutral-900" },
  EXPIRED: { text: "Hết hạn", className: "bg-amber-100 text-amber-900" },
  SUSPENDED: { text: "Bị khóa", className: "bg-red-100 text-red-900" },
};

export function PartnerCardItem({
  card,
  area,
  accountSuspended,
}: {
  card: PartnerCard;
  area: string;
  accountSuspended: boolean;
}) {
  const state = accountSuspended ? "SUSPENDED" : cardState(card);
  const label = STATE_LABEL[state];
  return (
    <li className="rounded-xl border border-neutral-300 p-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold wrap-anywhere">{card.name}</h2>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${label.className}`}>
          {label.text}
        </span>
      </div>
      <p className="mt-1">{area}</p>
      <p>{formatPhone(card.hotline)}</p>
      <p className="mt-2 text-sm text-neutral-700">{stateNote(card, state)}</p>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <Stat label="Lượt xem" value={card.view_count} />
        <Stat label="Lượt gọi" value={card.call_count} />
        <div>
          <dt className="sr-only">Đánh giá</dt>
          <dd>
            <Rating avg={card.rating_avg} count={card.rating_count} />
          </dd>
        </div>
      </dl>
      {/* Thẻ bị khóa vẫn ẩn dù có trả tiền, nên không mời gia hạn. */}
      {state !== "SUSPENDED" && (
        <div className="mt-3">
          <PayButton cardId={card.id} cardName={card.name} renew={state !== "DRAFT"} />
        </div>
      )}
      <div className="mt-2 flex gap-2">
        <Link
          href={`/doi-tac/the/${card.id}`}
          aria-label={`Sửa thẻ ${card.name}`}
          className={`${SECONDARY_BUTTON} flex-1`}
        >
          Sửa thẻ
        </Link>
        {state === "ACTIVE" && (
          <Link
            href={`/the/${card.id}`}
            aria-label={`Xem trang công khai của ${card.name}`}
            className={`${SECONDARY_BUTTON} flex-1`}
          >
            Xem trang
          </Link>
        )}
      </div>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex gap-1">
      <dt className="text-neutral-600">{label}</dt>
      <dd className="font-bold">{value.toLocaleString("vi-VN")}</dd>
    </div>
  );
}

function stateNote(card: PartnerCard, state: CardState): string {
  switch (state) {
    case "DRAFT":
      return "Khách chưa thấy thẻ này.";
    case "ACTIVE":
      return `Hiển thị tới ${formatDate(card.expired_at!)}.`;
    case "EXPIRED":
      return `Hết hạn từ ${formatDate(card.expired_at!)}, khách không còn thấy thẻ.`;
    case "SUSPENDED":
      return card.suspended_reason
        ? `Khách không thấy thẻ này. Lý do khóa: ${card.suspended_reason}`
        : "Khách không thấy thẻ này.";
  }
}
