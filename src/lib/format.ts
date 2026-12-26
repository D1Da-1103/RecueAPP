const vnd = new Intl.NumberFormat("vi-VN");
const oneDecimal = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const shortDate = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});

export const formatVnd = (amount: number) => `${vnd.format(amount)}đ`;

export function formatPriceRange(from: number | null, to: number | null): string {
  if (from === null) return "Liên hệ báo giá";
  if (to === null) return `Từ ${formatVnd(from)}`;
  if (from === to) return formatVnd(from);
  return `${formatVnd(from)} - ${formatVnd(to)}`;
}

export function formatHours(card: {
  is_24h: boolean;
  opens_at: string | null;
  closes_at: string | null;
}): string {
  return card.is_24h ? "Phục vụ 24/24" : `${card.opens_at} - ${card.closes_at}`;
}

export const formatRating = (rating: number) => oneDecimal.format(rating);

export const formatDate = (iso: string) => shortDate.format(new Date(iso));

/** "0901234567" -> "0901 234 567" cho dễ đọc. */
export function formatPhone(phone: string): string {
  return phone.length === 10 ? phone.replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3") : phone;
}
