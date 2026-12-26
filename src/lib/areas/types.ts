/** Khu vực khách đã chọn. Không có wardCode nghĩa là chọn cả tỉnh. */
export type SelectedArea = {
  provinceCode: string;
  provinceName: string;
  wardCode?: string;
  wardName?: string;
};

export type Province = { code: string; name: string };
export type Ward = { code: string; name: string };

/** Một dòng trả về từ hàm DB search_areas. */
export type AreaMatch = {
  kind: "PROVINCE" | "WARD" | "OLD_DISTRICT";
  province_code: string;
  province_name: string;
  ward_code: string | null;
  ward_name: string | null;
  old_district_name: string | null;
  old_province_name: string | null;
};

export function areaLabel(area: SelectedArea): string {
  return area.wardName ? `${area.wardName}, ${area.provinceName}` : area.provinceName;
}

export function toSelectedArea(match: AreaMatch): SelectedArea {
  return {
    provinceCode: match.province_code,
    provinceName: match.province_name,
    wardCode: match.ward_code ?? undefined,
    wardName: match.ward_name ?? undefined,
  };
}
