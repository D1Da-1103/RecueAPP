import "server-only";

import { io } from "next/cache";
import { cache } from "react";
import type { CardSearch } from "@/lib/search-url";
import { createPublicClient } from "@/lib/supabase/public";

// Thẻ không được cache: thẻ hết hạn hoặc bị khóa phải biến mất ngay.
// io() để Next.js không chạy truy vấn khi dựng trước trang rồi hủy giữa chừng thành lỗi.

type CardBase = {
  id: string;
  name: string;
  hotline: string;
  province_name: string;
  base_ward_name: string;
  base_address: string;
  is_24h: boolean;
  opens_at: string | null;
  closes_at: string | null;
  is_open: boolean;
  rating_avg: number;
  rating_count: number;
};

export type CardSummary = CardBase & {
  services: string[];
  /** 0: trực tại phường đã chọn, 1: có phục vụ phường đó, 2: nơi khác trong tỉnh. */
  match_level: 0 | 1 | 2;
  total_count: number;
};

export type CardDetail = CardBase & {
  description: string;
  service_wards: string[];
  services: {
    name: string;
    price_from: number | null;
    price_to: number | null;
    note: string;
  }[];
  images: string[];
  reviews: { id: string; rating: number; comment: string | null; created_at: string }[];
};

export async function searchCards(
  search: CardSearch & { provinceCode: string },
): Promise<CardSummary[]> {
  await io();
  const { data, error } = await createPublicClient().rpc("search_cards", {
    p_province_code: search.provinceCode,
    p_ward_code: search.wardCode ?? null,
    p_service_slug: search.service ?? null,
    p_limit: search.limit,
  });
  if (error) throw new Error(`Không tải được danh sách thẻ: ${error.message}`);
  return data;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isCardId = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);

/** Dùng chung cho metadata và nội dung trang trong cùng một request. */
export const getPublicCard = cache(async (id: string): Promise<CardDetail | null> => {
  if (!isCardId(id)) return null;
  await io();
  const { data, error } = await createPublicClient().rpc("get_public_card", { p_card_id: id });
  if (error) throw new Error(`Không tải được thẻ: ${error.message}`);
  return data;
});
