export const PAGE_SIZE = 20;
const MAX_LIMIT = 200;
const AREA_CODE = /^[A-Z0-9-]{1,10}$/;
const SLUG = /^[a-z0-9-]{1,50}$/;

export type CardSearch = {
  service?: string;
  provinceCode?: string;
  wardCode?: string;
  limit: number;
};

type RawParams = Record<string, string | string[] | undefined>;

export const isAreaCode = (value: string | null | undefined): value is string =>
  !!value && AREA_CODE.test(value);

/** Đọc tham số trên URL. Giá trị sai dạng bị bỏ qua, không báo lỗi. */
export function parseCardSearch(params: RawParams): CardSearch {
  const one = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const service = one("loai");
  const province = one("tinh");
  const ward = one("phuong");
  const limit = Number(one("sl"));

  const provinceCode = isAreaCode(province) ? province : undefined;
  return {
    service: service && SLUG.test(service) ? service : undefined,
    provinceCode,
    wardCode: provinceCode && isAreaCode(ward) ? ward : undefined,
    limit: Number.isInteger(limit) ? Math.min(Math.max(limit, PAGE_SIZE), MAX_LIMIT) : PAGE_SIZE,
  };
}

export function buildSearchUrl(search: Partial<CardSearch>): string {
  const params = new URLSearchParams();
  if (search.service) params.set("loai", search.service);
  if (search.provinceCode) params.set("tinh", search.provinceCode);
  if (search.wardCode) params.set("phuong", search.wardCode);
  if (search.limit && search.limit > PAGE_SIZE) params.set("sl", String(search.limit));
  const query = params.toString();
  return query ? `/tim-tho?${query}` : "/tim-tho";
}
