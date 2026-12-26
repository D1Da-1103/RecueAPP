import type { AreaMatch } from "./types";

export type AreaGroup = { heading: string | null; matches: AreaMatch[] };

/**
 * Gom các phường thuộc cùng một quận/huyện cũ dưới một tiêu đề, giữ nguyên thứ tự
 * xếp hạng của CSDL.
 */
export function groupAreaMatches(matches: AreaMatch[]): AreaGroup[] {
  const groups: AreaGroup[] = [];
  const byHeading = new Map<string, AreaGroup>();

  for (const match of matches) {
    if (match.kind !== "OLD_DISTRICT") {
      const last = groups.at(-1);
      if (last?.heading === null) last.matches.push(match);
      else groups.push({ heading: null, matches: [match] });
      continue;
    }
    const heading = `${match.old_district_name} cũ (${match.old_province_name})`;
    let group = byHeading.get(heading);
    if (!group) {
      group = { heading, matches: [] };
      byHeading.set(heading, group);
      groups.push(group);
    }
    group.matches.push(match);
  }
  return groups;
}
