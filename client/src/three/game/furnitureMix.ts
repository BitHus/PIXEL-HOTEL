import { getMaterialType, seedGrows, type MaterialId, type SeedId } from '@pixel-hotel/shared';
import { knownMixes } from '../../ui/bookMixes.ts';

/** Only journal discoveries qualify. A gifted furnishing alone never discloses a mix. */
export function furnitureMix(id: string, found: readonly string[], bag: Partial<Record<MaterialId, number>>): string | null {
  const name = (seed: SeedId) => getMaterialType(seed).name;
  let best: string | null = null;
  let score = -1;
  for (const { a, b, result } of knownMixes(found)) {
    const grown = seedGrows(result);
    if (grown.kind !== 'furniture' || grown.id !== id) continue;
    if ((bag[result] ?? 0) > 0) return `Plant: ${name(result)}`;
    const hasA = (bag[a] ?? 0) > 0;
    const hasB = (bag[b] ?? 0) > (a === b ? 1 : 0);
    const available = Number(hasA) + Number(hasB);
    if (available <= score) continue;
    score = available;
    best = available === 1 ? `To grow another: Need ${name(hasA ? b : a)}`
      : `${available === 2 ? 'Ready to mix' : 'Mix'}: ${name(a)} + ${name(b)}`;
  }
  return best;
}
