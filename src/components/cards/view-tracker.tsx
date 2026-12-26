"use client";

import { useEffect } from "react";
import { trackCardEvent } from "./track";

/** Mỗi thẻ chỉ đếm một lượt xem trong một phiên, tải lại trang không tăng thêm. */
export function ViewTracker({ cardId }: { cardId: string }) {
  useEffect(() => {
    const key = `rescue.viewed.${cardId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Không có sessionStorage thì vẫn đếm.
    }
    trackCardEvent(cardId, "VIEW");
  }, [cardId]);
  return null;
}
