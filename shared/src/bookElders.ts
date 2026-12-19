// BOOK ELDERS (19 Dec): the Book's Enemies tab remembers the crypt's elders in calm lines, one per elder kind the player has MET
// ('Grave Elder: felled 3 times.', 'Moss Elder: met in the crypt.'). Pure, read only: it reads the Player.seen keys finishRun writes
// ('elder:<kind>', count = felled, 0 = met only); an elder never met shows nothing (no list of what is missing). No reward, no SAVE field.

import { ELDER_ENABLED } from './config.ts';
import { ELDERS } from './dungeon/elders.ts';
import { elderKey } from './seen.ts';
import type { SeenMap } from './types.ts';

export interface ElderRecord {
  kind: string;
  name: string;
  felled: number;
}

/** The elders met so far, in the data's order (missing = never met). */
export function elderRecords(seen: SeenMap): ElderRecord[] {
  const out: ElderRecord[] = [];
  for (const t of ELDERS) {
    const s = seen[elderKey(t.kind)];
    if (s) out.push({ kind: t.kind, name: t.name, felled: Math.max(0, s.count) });
  }
  return out;
}

/** One line per elder met; empty before the first elder or while elders are off. */
export function elderBookLines(seen: SeenMap): string[] {
  if (!ELDER_ENABLED) return [];
  return elderRecords(seen).map((r) => (r.felled === 0 ? `${r.name}: met in the crypt.` : `${r.name}: felled ${r.felled === 1 ? 'once' : `${r.felled} times`}.`));
}
