import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CallButton } from "@/components/cards/call-button";
import { BaseLocation, Hours, Rating } from "@/components/cards/card-meta";
import { ReportButton } from "@/components/cards/report-button";
import { ViewTracker } from "@/components/cards/view-tracker";
import { type CardDetail, getPublicCard } from "@/lib/data/cards";
import { formatDate, formatPriceRange } from "@/lib/format";
import { cardImageUrl } from "@/lib/images";

export async function generateMetadata({ params }: PageProps<"/the/[id]">): Promise<Metadata> {
  const card = await getPublicCard((await params).id);
  if (!card) return { title: "Không tìm thấy thẻ" };
  return {
    title: `${card.name} - Cứu hộ giao thông`,
    description: `${card.services.map((service) => service.name).join(", ")} tại ${card.base_ward_name}, ${card.province_name}.`,
  };
}

export default function CardPage({ params }: PageProps<"/the/[id]">) {
  return (
    <Suspense
      fallback={
        <p role="status" className="mx-auto w-full max-w-md px-4 py-8 text-neutral-600">
          Đang tải...
        </p>
      }
    >
      <CardContent params={params} />
    </Suspense>
  );
}

async function CardContent({ params }: { params: PageProps<"/the/[id]">["params"] }) {
  const card = await getPublicCard((await params).id);
  if (!card) notFound();

  return (
    <>
      <ViewTracker cardId={card.id} />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-4">
        <div>
          <h1 className="text-2xl font-bold">{card.name}</h1>
          <p className="mt-1">
            <Rating avg={card.rating_avg} count={card.rating_count} />
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2">
            <dt className="text-neutral-600">Điểm trực</dt>
            <dd>
              <BaseLocation card={card} />
            </dd>
            <dt className="text-neutral-600">Giờ phục vụ</dt>
            <dd>
              <Hours card={card} />
            </dd>
            {card.service_wards.length > 0 && (
              <>
                <dt className="text-neutral-600">Nhận khách ở</dt>
                <dd>{card.service_wards.join(", ")}</dd>
              </>
            )}
          </dl>
          {card.description && (
            <p className="mt-3 whitespace-pre-line wrap-anywhere">{card.description}</p>
          )}
        </div>

        <PriceTable services={card.services} />
        <Gallery card={card} />
        <Reviews reviews={card.reviews} />
        <ReportButton cardId={card.id} />
      </main>

      <div className="sticky bottom-0 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto w-full max-w-md px-4 py-3">
          <CallButton cardId={card.id} cardName={card.name} hotline={card.hotline} showNumber />
        </div>
      </div>
    </>
  );
}

function PriceTable({ services }: { services: CardDetail["services"] }) {
  if (services.length === 0) return null;
  return (
    <section>
      <h2 className="text-lg font-bold">Bảng giá tham khảo</h2>
      <ul className="mt-2 divide-y divide-neutral-200 border-y border-neutral-200">
        {services.map((service) => (
          <li key={service.name} className="py-3">
            <div className="flex flex-wrap justify-between gap-x-4">
              <span className="font-medium">{service.name}</span>
              <span>{formatPriceRange(service.price_from, service.price_to)}</span>
            </div>
            {service.note && <p className="text-sm text-neutral-600">{service.note}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-neutral-600">
        Hỏi rõ giá qua điện thoại trước khi thợ tới.
      </p>
    </section>
  );
}

function Gallery({ card }: { card: CardDetail }) {
  if (card.images.length === 0) return null;
  return (
    <section>
      <h2 className="text-lg font-bold">Hình ảnh</h2>
      <ul className="mt-2 grid grid-cols-2 gap-2">
        {card.images.map((path, index) => (
          <li key={path} className="relative aspect-4/3 overflow-hidden rounded-lg bg-neutral-100">
            <Image
              src={cardImageUrl(path)}
              alt={`Ảnh ${index + 1} của ${card.name}`}
              fill
              unoptimized
              className="object-cover"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Reviews({ reviews }: { reviews: CardDetail["reviews"] }) {
  return (
    <section>
      <h2 className="text-lg font-bold">Đánh giá của khách</h2>
      {reviews.length === 0 ? (
        <p className="mt-2 text-neutral-600">Chưa có đánh giá.</p>
      ) : (
        <ul className="mt-2 divide-y divide-neutral-200">
          {reviews.map((review) => (
            <li key={review.id} className="py-3">
              <div className="flex justify-between text-sm">
                <span role="img" aria-label={`${review.rating} trên 5 sao`}>
                  <span className="text-amber-600">{"★".repeat(review.rating)}</span>
                  <span className="text-neutral-300">{"★".repeat(5 - review.rating)}</span>
                </span>
                <span className="text-neutral-600">{formatDate(review.created_at)}</span>
              </div>
              {review.comment && <p className="mt-1 wrap-anywhere">{review.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
