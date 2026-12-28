import Link from "next/link";
import { PartnerCardItem } from "@/components/partner/partner-card-item";
import { PartnerPage } from "@/components/partner/partner-page";
import { PRIMARY_BUTTON } from "@/components/ui/form";
import { areaLabel } from "@/lib/areas/types";
import { resolveArea } from "@/lib/data/catalog";
import { getMyCards, getMyProfile } from "@/lib/data/partner";

export default function PartnerHomePage() {
  return (
    <PartnerPage>
      <PartnerHomeContent />
    </PartnerPage>
  );
}

async function PartnerHomeContent() {
  const [cards, profile] = await Promise.all([getMyCards(), getMyProfile()]);
  const areas = await Promise.all(
    cards.map((card) => resolveArea(card.province_code, card.base_ward_code)),
  );

  return (
    <>
      <h1 className="text-2xl font-bold">Kho dịch vụ của tôi</h1>
      {cards.length === 0 && (
        <p>
          Bạn chưa có thẻ nào. Mỗi thẻ là một điểm trực với số điện thoại, dịch vụ và bảng giá riêng để
          khách tìm thấy bạn.
        </p>
      )}
      {!profile.suspended_at && (
        <Link href="/doi-tac/the/moi" className={PRIMARY_BUTTON}>
          Tạo thẻ mới
        </Link>
      )}
      <ul className="flex flex-col gap-3">
        {cards.map((card, index) => (
          <PartnerCardItem
            key={card.id}
            card={card}
            area={areas[index] ? areaLabel(areas[index]) : ""}
            accountSuspended={profile.suspended_at !== null}
          />
        ))}
      </ul>
    </>
  );
}
