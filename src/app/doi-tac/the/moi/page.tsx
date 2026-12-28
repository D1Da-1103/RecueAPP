import { CardForm } from "@/components/partner/card-form";
import { PartnerPage } from "@/components/partner/partner-page";
import { getProvinces, getServiceTypes } from "@/lib/data/catalog";
import { getMyProfile } from "@/lib/data/partner";

export default function NewCardPage() {
  return (
    <PartnerPage>
      <NewCardContent />
    </PartnerPage>
  );
}

async function NewCardContent() {
  const [profile, provinces, services] = await Promise.all([
    getMyProfile(),
    getProvinces(),
    getServiceTypes(),
  ]);
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Tạo thẻ mới</h1>
        <p className="mt-1 text-neutral-700">
          Thẻ được lưu thành bản nháp. Bạn thêm ảnh ở bước sau.
        </p>
      </div>
      <CardForm
        cardId={null}
        provinces={provinces}
        serviceTypes={services}
        defaultHotline={profile.phone ?? ""}
      />
    </>
  );
}
