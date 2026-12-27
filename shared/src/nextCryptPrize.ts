// THE NEXT CRYPT PRIZE (vault 'Crypte - blijven spelen', idea 1): the one wearable the crypt door shows, and what it still asks.
// Reads only what the save already counts (Player.seen); the prizes themselves are given by hats.ts grantEarnedHats.
import { getClothing } from './clothing.ts';
import { BUCKLER_MIMICS, DUSK_WINGS_KINGS, EMBER_TORCH_KINGS, PAULDRONS_KINGS, SKULL_CAP_KILLS } from './hats.ts';
import { enemyKey, isSeen, seenCount } from './seen.ts';
import type { Player } from './types.ts';
import { clothingCount } from './wardrobe.ts';

type Foe = 'skeleton' | 'bone_king' | 'mimic';

/** In the order shown: easy first, then the king's road; the buckler last (a mimic is a matter of luck). */
const PRIZES: readonly { id: string; foe: Foe; need: number }[] = [
  { id: 'skull_cap', foe: 'skeleton', need: SKULL_CAP_KILLS },
  { id: 'knight_helm', foe: 'bone_king', need: 1 },
  { id: 'pauldrons', foe: 'bone_king', need: PAULDRONS_KINGS },
  { id: 'ember_torch', foe: 'bone_king', need: EMBER_TORCH_KINGS },
  { id: 'dusk_wings', foe: 'bone_king', need: DUSK_WINGS_KINGS },
  { id: 'buckler', foe: 'mimic', need: BUCKLER_MIMICS },
];

export interface CryptPrize {
  /** Clothing id. */
  id: string;
  name: string;
  foe: Foe;
  /** How many more to defeat (at least 1). */
  left: number;
}

/** The first prize not earned yet; null when all are (a deed is given once, so one that was traded away does not come back). */
export function nextCryptPrize(p: Pick<Player, 'seen' | 'wardrobe'>): CryptPrize | null {
  for (const { id, foe, need } of PRIZES) {
    const left = need - seenCount(p.seen, enemyKey(foe));
    const item = getClothing(id);
    if (left > 0 && item && !isSeen(p.seen, id) && clothingCount(p, id) === 0) return { id, name: item.name, foe, left };
  }
  return null;
}

/** What it still asks, in one short line. */
export function cryptPrizeLine({ foe, left }: Pick<CryptPrize, 'foe' | 'left'>): string {
  if (foe === 'bone_king') return left === 1 ? 'Defeat the Bone King' : `Bone King: ${left} more wins`;
  return `Defeat ${left} more ${foe}${left === 1 ? '' : 's'}`;
}
