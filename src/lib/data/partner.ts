import "server-only";

import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { getServiceTypes } from "@/lib/data/catalog";
import { isCardId } from "@/lib/data/cards";
import type { CardStatus } from "@/lib/partner/card-state";
import { createClient } from "@/lib/supabase/server";

// Mọi truy vấn ở đây chạy bằng quyền của người đăng nhập; RLS chỉ trả thẻ của chính họ.

export type PartnerProfile = {
  display_name: string;
  phone: string | null;
  suspended_at: string | null;
  suspended_reason: string | null;
};

export type PartnerCard = {
  id: string;
  name: string;
  description: string;
  hotline: string;
  province_code: string;
  base_ward_code: string;
  base_address: string;
  is_24h: boolean;
  opens_at: string | null;
  closes_at: string | null;
  status: CardStatus;
  expired_at: string | null;
  suspended_at: string | null;
  suspended_reason: string | null;
  rating_avg: number;
  rating_count: number;
  view_count: number;
  call_count: number;
};

export type CardImage = { id: string; storage_path: string };
export type CardServicePrice = {
  slug: string;
  price_from: number | null;
  price_to: number | null;
  note: string;
};

const CARD_COLUMNS =
  "id,name,description,hotline,province_code,base_ward_code,base_address,is_24h,opens_at,closes_at," +
  "status,expired_at,suspended_at,suspended_reason,rating_avg,rating_count,view_count,call_count";

function check<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error || data === null) throw new Error(`Không tải được dữ liệu: ${error?.message}`);
  return data as NonNullable<T>;
}

export const getMyProfile = cache(async (): Promise<PartnerProfile> => {
  const user = await requireUser();
  const supabase = await createClient();
  const [profile] = check(
    await supabase
      .from("profiles")
      .select("display_name,phone,suspended_at,suspended_reason")
      .eq("id", user.id)
      .returns<PartnerProfile[]>(),
  );
  if (!profile) throw new Error("Tài khoản không có hồ sơ");
  return profile;
});

export async function getMyCards(): Promise<PartnerCard[]> {
  await requireUser();
  const supabase = await createClient();
  return check(
    await supabase
      .from("service_cards")
      .select(CARD_COLUMNS)
      .order("created_at", { ascending: false })
      .returns<PartnerCard[]>(),
  );
}

export type PaymentOrder = {
  id: string;
  card_id: string;
  code: string;
  amount: number;
  status: "PENDING" | "PAID";
  new_expired_at: string | null;
};

/** Đơn thanh toán cùng thẻ của đơn, hoặc null nếu không thuộc người đang đăng nhập. */
export async function getMyOrder(
  id: string,
): Promise<{ order: PaymentOrder; card: PartnerCard } | null> {
  await requireUser();
  if (!isCardId(id)) return null;
  const supabase = await createClient();
  const [order] = check(
    await supabase
      .from("payment_orders")
      .select("id,card_id,code,amount,status,new_expired_at")
      .eq("id", id)
      .returns<PaymentOrder[]>(),
  );
  if (!order) return null;
  const card = (await getMyCards()).find((item) => item.id === order.card_id);
  return card ? { order, card } : null;
}

export async function getMyCard(id: string) {
  await requireUser();
  if (!isCardId(id)) return null;
  const supabase = await createClient();
  const [card] = check(
    await supabase
      .from("service_cards")
      .select(CARD_COLUMNS)
      .eq("id", id)
      .returns<PartnerCard[]>(),
  );
  if (!card) return null;

  const [wards, services, images, types] = await Promise.all([
    supabase.from("card_wards").select("ward_code").eq("card_id", id).then(check),
    supabase
      .from("card_services")
      .select("service_type_id,price_from,price_to,note")
      .eq("card_id", id)
      .then(check),
    supabase
      .from("card_images")
      .select("id,storage_path")
      .eq("card_id", id)
      .order("created_at")
      .returns<CardImage[]>()
      .then(check),
    getServiceTypes(),
  ]);

  return {
    ...card,
    // Postgres trả "20:00:00", ô nhập giờ cần "20:00".
    opens_at: card.opens_at?.slice(0, 5) ?? null,
    closes_at: card.closes_at?.slice(0, 5) ?? null,
    wardCodes: wards.map((row) => row.ward_code as string),
    images,
    // Dịch vụ admin đã ngừng thì không còn trong danh mục nên bị bỏ qua.
    services: services.flatMap((row): CardServicePrice[] => {
      const type = types.find((item) => item.id === row.service_type_id);
      if (!type) return [];
      return [
        { slug: type.slug, price_from: row.price_from, price_to: row.price_to, note: row.note },
      ];
    }),
  };
}

export type EditableCard = NonNullable<Awaited<ReturnType<typeof getMyCard>>>;
