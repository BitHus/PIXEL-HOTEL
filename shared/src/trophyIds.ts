// TP1 TROPHIES: the trophy furniture ids, read from shared/data/trophies.json only (no other import), so book.ts can ask isTrophy without an
// import cycle (trophies.ts reads book.ts). The rules are in trophies.ts, which re-exports isTrophy.

import data from '../data/trophies.json';

/** Every trophy furniture id: one per set, the three Pocket Barrels, the showpieces (the kiwi is a pet, not a piece). */
export const TROPHY_IDS: readonly string[] = [...data.sets.map((s) => s.trophy), ...data.barrels.map((b) => b.trophy), ...data.showpieces.map((s) => s.prize).filter((id) => !id.startsWith('pet_'))];
const IDS: ReadonlySet<string> = new Set(TROPHY_IDS);

/** True for a trophy piece (a set's trophy, a Pocket Barrel or a showpiece). */
export function isTrophy(typeId: string): boolean {
  return IDS.has(typeId);
}
