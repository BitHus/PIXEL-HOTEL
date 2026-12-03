// D-TR2 + D-TR15: what the client shows of the house cheer and the packed house marks (TavernView.house). Pure.

import { HOUSE_CHEER_ENABLED, PACKED_HOUSE_ENABLED } from './config/houseCheer.ts';
import { cheerOf, cheerText, cheerTier, type CheerMark, type CheerTier } from './houseCheer.ts';
import { packedMarksView, packedOf, type PackedMarkId, type PackedState } from './packedHouse.ts';

export interface HouseView {
  /** The gauge 0..100 (never under the floor), or null when the gauge is switched off. */
  cheer: number | null;
  tier: CheerTier;
  /** The gauge's words ("House cheer 64 / 100: the room is warm."). */
  text: string;
  /** Every mark, earned or not (empty when the marks are switched off). */
  marks: { id: PackedMarkId; name: string; text: string; earned: boolean }[];
  /** The most guests ever seated at once. */
  best: number;
}

export function houseView(t: { cheer?: CheerMark[]; packed?: PackedState }): HouseView {
  const value = cheerOf(t.cheer);
  return {
    cheer: HOUSE_CHEER_ENABLED ? value : null,
    tier: cheerTier(value),
    text: HOUSE_CHEER_ENABLED ? cheerText(value) : '',
    marks: PACKED_HOUSE_ENABLED ? packedMarksView(t) : [],
    best: packedOf(t).best,
  };
}
