import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import type { AreaMatch, Province, SelectedArea, Ward } from "@/lib/areas/types";
import { createPublicClient } from "@/lib/supabase/public";

export type ServiceType = { id: number; slug: string; name: string };

/** Admin sửa danh mục thì gọi revalidateTag("service-types"). */
export async function getServiceTypes(): Promise<ServiceType[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("service-types");

  const { data, error } = await createPublicClient()
    .from("service_types")
    .select("id, slug, name")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw new Error(`Không đọc được danh mục dịch vụ: ${error.message}`);
  return data;
}

export async function getProvinces(): Promise<Province[]> {
  "use cache";
  cacheLife("days");
  cacheTag("areas");

  const { data, error } = await createPublicClient().from("provinces").select("code, name");
  if (error) throw new Error(`Không đọc được danh sách tỉnh: ${error.message}`);
  return sortByBareName(data);
}

export async function getWards(provinceCode: string): Promise<Ward[]> {
  "use cache";
  cacheLife("days");
  cacheTag("areas");

  const { data, error } = await createPublicClient()
    .from("wards")
    .select("code, name")
    .eq("province_code", provinceCode);
  if (error) throw new Error(`Không đọc được danh sách phường/xã: ${error.message}`);
  return sortByBareName(data);
}

/** Tên của khu vực trên URL, hoặc null nếu mã tỉnh không tồn tại. */
export async function resolveArea(
  provinceCode: string | undefined,
  wardCode: string | undefined,
): Promise<SelectedArea | null> {
  if (!provinceCode) return null;
  const province = (await getProvinces()).find((item) => item.code === provinceCode);
  if (!province) return null;
  const ward = wardCode
    ? (await getWards(provinceCode)).find((item) => item.code === wardCode)
    : undefined;
  return {
    provinceCode,
    provinceName: province.name,
    wardCode: ward?.code,
    wardName: ward?.name,
  };
}

export async function searchAreas(query: string): Promise<AreaMatch[]> {
  const { data, error } = await createPublicClient().rpc("search_areas", { p_query: query });
  if (error) throw new Error(`Không tìm được khu vực: ${error.message}`);
  return data;
}

/** Xếp theo tên riêng, bỏ qua "Tỉnh", "Thành phố", "Phường"... ở đầu. */
function sortByBareName<T extends { name: string }>(items: T[]): T[] {
  const bare = (name: string) => name.replace(/^(Tỉnh|Thành phố|Phường|Xã|Đặc khu) /, "");
  return items.toSorted((a, b) => bare(a.name).localeCompare(bare(b.name), "vi", { numeric: true }));
}
