import { isAreaCode } from "@/lib/search-url";
import { isHotline, normalizePhone } from "@/lib/phone";
import { text } from "@/lib/form-state";

export const MAX_NAME = 100;
export const MAX_DESCRIPTION = 2000;
export const MAX_ADDRESS = 200;
export const MAX_NOTE = 200;
const MAX_PRICE = 100_000_000;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Khớp tham số của hàm DB save_card. */
export type CardInput = {
  card: {
    name: string;
    description: string;
    hotline: string;
    province_code: string;
    base_ward_code: string;
    base_address: string;
    is_24h: boolean;
    opens_at: string | null;
    closes_at: string | null;
  };
  wardCodes: string[];
  services: { slug: string; price_from: number | null; price_to: number | null; note: string }[];
};

/** "50.000" hoặc "50 000đ" -> 50000. Trống là null, sai dạng là NaN. */
export function parsePrice(value: string): number | null {
  const digits = value.replace(/[\s.,đ]/g, "");
  if (!digits) return null;
  return /^\d+$/.test(digits) && Number(digits) <= MAX_PRICE ? Number(digits) : NaN;
}

export function parseCardForm(
  formData: FormData,
): { value: CardInput } | { errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  const name = text(formData, "name");
  if (name.length < 3 || name.length > MAX_NAME) errors.name = `Tên từ 3 đến ${MAX_NAME} ký tự.`;

  // Trình duyệt gửi xuống dòng là \r\n, trong khi maxLength đếm là một ký tự.
  const description = text(formData, "description").replaceAll("\r\n", "\n");
  if (description.length > MAX_DESCRIPTION) {
    errors.description = `Giới thiệu tối đa ${MAX_DESCRIPTION} ký tự.`;
  }

  const hotline = normalizePhone(text(formData, "hotline"));
  if (!isHotline(hotline)) errors.hotline = "Số điện thoại không hợp lệ, ví dụ 0901 234 567.";

  const provinceCode = text(formData, "province_code");
  const baseWardCode = text(formData, "base_ward_code");
  if (!isAreaCode(provinceCode) || !isAreaCode(baseWardCode)) {
    errors.base = "Hãy chọn phường/xã đặt điểm trực.";
  }

  const baseAddress = text(formData, "base_address");
  if (baseAddress.length > MAX_ADDRESS) {
    errors.base_address = `Địa chỉ tối đa ${MAX_ADDRESS} ký tự.`;
  }

  const is24h = text(formData, "hours") !== "custom";
  const opensAt = text(formData, "opens_at");
  const closesAt = text(formData, "closes_at");
  if (!is24h) {
    if (!TIME.test(opensAt) || !TIME.test(closesAt)) errors.hours = "Hãy nhập giờ mở và giờ đóng cửa.";
    else if (opensAt === closesAt) errors.hours = "Giờ mở và giờ đóng cửa phải khác nhau.";
  }

  const services = [...new Set(formData.getAll("service").map(String))].map((slug) => {
    const from = parsePrice(text(formData, `price_from:${slug}`));
    const to = parsePrice(text(formData, `price_to:${slug}`));
    const note = text(formData, `note:${slug}`);
    if (Number.isNaN(from) || Number.isNaN(to)) {
      errors[`service:${slug}`] = "Giá phải là số, tối đa 100.000.000đ.";
    } else if (to !== null && from === null) {
      errors[`service:${slug}`] = "Hãy nhập cả giá thấp nhất.";
    } else if (to !== null && from !== null && to < from) {
      errors[`service:${slug}`] = "Giá cao nhất phải lớn hơn giá thấp nhất.";
    } else if (note.length > MAX_NOTE) {
      errors[`service:${slug}`] = `Ghi chú tối đa ${MAX_NOTE} ký tự.`;
    }
    return { slug, price_from: from, price_to: to, note };
  });
  if (services.length === 0) errors.services = "Hãy chọn ít nhất một dịch vụ.";

  if (Object.keys(errors).length > 0) return { errors };
  return {
    value: {
      card: {
        name,
        description,
        hotline,
        province_code: provinceCode,
        base_ward_code: baseWardCode,
        base_address: baseAddress,
        is_24h: is24h,
        opens_at: is24h ? null : opensAt,
        closes_at: is24h ? null : closesAt,
      },
      wardCodes: formData.getAll("ward").map(String).filter(isAreaCode),
      services,
    },
  };
}
