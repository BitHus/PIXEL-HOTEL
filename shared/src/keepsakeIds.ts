// RG2 REGULARS: the keepsake furniture ids (data/regulars.json), without the rules, so the Book can name their source and keep them out of
// the Furniture tab (like trophies: they are shown on the regular's own page).
import data from '../data/regulars.json';

export const KEEPSAKE_IDS: readonly string[] = (data as { regulars: { keepsake?: string }[] }).regulars.flatMap((r) => (r.keepsake ? [r.keepsake] : []));

export function isKeepsake(id: string): boolean {
  return KEEPSAKE_IDS.includes(id);
}
