import Link from "next/link";
import type { SelectedArea } from "@/lib/areas/types";
import type { CardSummary } from "@/lib/data/cards";
import { CallButton } from "./call-button";
import { BaseLocation, Hours, Rating } from "./card-meta";

/** CSDL đã xếp thứ tự; ở đây chỉ chia nhóm để khách hiểu vì sao thẻ nằm trên. */
export function CardList({ cards, area }: { cards: CardSummary[]; area: SelectedArea }) {
  const groups = area.wardName
    ? [
        { level: 0, title: `Trực tại ${area.wardName}` },
        { level: 1, title: `Có nhận khách ở ${area.wardName}` },
        { level: 2, title: `Nơi khác trong ${area.provinceName}` },
      ]
    : [{ level: 2, title: null }];

  return groups.map(({ level, title }) => {
    const items = cards.filter((card) => card.match_level === level);
    if (items.length === 0) return null;
    return (
      <section key={level} className="flex flex-col gap-3">
        {title && <h2 className="text-lg font-bold">{title}</h2>}
        <ul className="flex flex-col gap-3">
          {items.map((card) => (
            <li key={card.id} className="rounded-xl border border-neutral-300 p-4">
              <h3 className="text-lg font-bold">
                <Link href={`/the/${card.id}`} className="underline-offset-4 hover:underline">
                  {card.name}
                </Link>
              </h3>
              <p className="mt-1">{card.services.join(", ")}</p>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-neutral-600">Đánh giá</dt>
                <dd>
                  <Rating avg={card.rating_avg} count={card.rating_count} />
                </dd>
                <dt className="text-neutral-600">Điểm trực</dt>
                <dd>
                  <BaseLocation card={card} />
                </dd>
                <dt className="text-neutral-600">Giờ phục vụ</dt>
                <dd>
                  <Hours card={card} />
                </dd>
              </dl>
              <div className="mt-3 flex flex-col gap-1">
                <CallButton cardId={card.id} cardName={card.name} hotline={card.hotline} />
                <Link
                  href={`/the/${card.id}`}
                  aria-label={`Xem giá và đánh giá của ${card.name}`}
                  className="flex min-h-11 items-center justify-center font-medium text-red-700"
                >
                  Xem giá và đánh giá
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  });
}
