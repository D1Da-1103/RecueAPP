/** "Thủ Đức" -> "thu duc". Cùng quy tắc với private.normalize_search trong CSDL. */
export function foldVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[Đđ]/g, "d")
    .toLowerCase();
}
