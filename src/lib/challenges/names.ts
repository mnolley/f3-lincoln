import { paxNameOverrides } from "@/content/pax-names";
import { memberFromName } from "./auth";

/** Deduped, sorted F3 names for the name picker. */
export function nameSuggestions(...lists: string[][]): string[] {
  const byKey = new Map<string, string>();
  for (const raw of [...Object.values(paxNameOverrides), ...lists.flat()]) {
    const m = memberFromName(raw);
    if (m && !byKey.has(m.key)) byKey.set(m.key, m.name);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}
