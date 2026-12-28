/** Bỏ khoảng trắng, dấu chấm, gạch ngang người dùng hay gõ. */
export const normalizePhone = (value: string) => value.replace(/[\s.\-()]/g, "");

/** Cùng quy tắc với CSDL. */
export const isPersonalPhone = (phone: string) => /^(0|\+84)[0-9]{9,10}$/.test(phone);

/** Hotline nhận thêm tổng đài 1800/1900. */
export const isHotline = (phone: string) =>
  isPersonalPhone(phone) || /^1[89]00[0-9]{4,6}$/.test(phone);
