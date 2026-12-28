import Link from "next/link";
import { notFound } from "next/navigation";
import { CardForm } from "@/components/partner/card-form";
import { ImageManager } from "@/components/partner/image-manager";
import { PartnerPage } from "@/components/partner/partner-page";
import { getProvinces, getServiceTypes, resolveArea } from "@/lib/data/catalog";
import { getMyCard } from "@/lib/data/partner";
import { cardImageUrl } from "@/lib/images";

export default function EditCardPage(props: PageProps<"/doi-tac/the/[id]">) {
  return (
    <PartnerPage>
      <EditCardContent {...props} />
    </PartnerPage>
  );
}

async function EditCardContent({
  params,
  searchParams,
}: PageProps<"/doi-tac/the/[id]">) {
  const [{ id }, { moi }] = await Promise.all([params, searchParams]);
  const card = await getMyCard(id);
  if (!card) notFound();
  const [provinces, services, area] = await Promise.all([
    getProvinces(),
    getServiceTypes(),
    resolveArea(card.province_code, card.base_ward_code),
  ]);

  return (
    <>
      <Link
        href="/doi-tac"
        className="inline-flex min-h-11 items-center self-start font-medium text-red-700"
      >
        ← Kho dịch vụ
      </Link>
      <h1 className="text-2xl font-bold wrap-anywhere">{card.name}</h1>
      {moi && (
        <p role="status" className="rounded-lg bg-green-100 p-3 text-green-900">
          Đã lưu bản nháp. Thêm ảnh để khách tin tưởng hơn.
        </p>
      )}
      <ImageManager
        cardId={card.id}
        images={card.images.map((image) => ({
          id: image.id,
          url: cardImageUrl(image.storage_path),
        }))}
      />
      <hr className="border-neutral-200" />
      <CardForm
        cardId={card.id}
        card={card}
        area={area}
        provinces={provinces}
        serviceTypes={services}
      />
    </>
  );
}
