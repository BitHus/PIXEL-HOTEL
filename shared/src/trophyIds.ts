// TP1 TROPHIES: the trophy furniture ids, read from shared/data/trophies.json only (no other import), so book.ts can ask isTrophy without an
// import cycle (trophies.ts reads book.ts). The rules are in trophies.ts, which re-exports isTrophy.

import data from '../data/trophies.json';

/** Every trophy furniture id: one per set, then the three Pocket Barrels. */
export const TROPHY_IDS: readonly string[] = [...data.sets.map((s) => s.trophy), ...data.barrels.map((b) => b.trophy)];
const IDS: ReadonlySet<string> = new Set(TROPHY_IDS);

/** True for a trophy piece (a set's trophy or a Pocket Barrel). */
export function isTrophy(typeId: string): boolean {
  return IDS.has(typeId);
}
