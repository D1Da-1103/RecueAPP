"use client";

/** Gửi ở chế độ nền: không chặn cuộc gọi và không báo lỗi cho người dùng. */
export function trackCardEvent(cardId: string, event: "VIEW" | "CALL") {
  const body = new Blob([JSON.stringify({ cardId, event })], { type: "application/json" });
  navigator.sendBeacon?.("/api/card-events", body);
}
