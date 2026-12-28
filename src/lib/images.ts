import { requireEnv } from "@/lib/env";

export const CARD_IMAGE_BUCKET = "card-images";
/** Giới hạn thật nằm ở trigger limit_card_images trong CSDL. */
export const MAX_CARD_IMAGES = 8;

/** Bucket công khai trên Supabase Storage. */
export function cardImageUrl(storagePath: string): string {
  const base = requireEnv("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  return `${base}/storage/v1/object/public/${CARD_IMAGE_BUCKET}/${storagePath}`;
}
