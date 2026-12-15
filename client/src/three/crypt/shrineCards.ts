// D23 CRYPT SHRINE: pure helpers of the boon picker (no DOM, no three): the card picture per boon icon key, the text of a pick, and the
// key that says when the card must be rebuilt. The rules are in shared/src/dungeon/shrine.ts.
import { boonInfo, type BoonId, type ShrineState } from '@pixel-hotel/shared';
import type { IconName } from '../../ui/pixelIcons.ts';

/** shrineBoons.json icon key -> the game's own icon (an unknown key shows the star). */
const PICTURES: Record<string, IconName> = {
  roll: 'dodge',
  torch: 'lantern',
  stairs: 'dungeon',
  shield: 'armor',
  sword: 'sword',
  heart: 'heart',
};

export function boonPicture(id: BoonId): IconName {
  return PICTURES[boonInfo(id).icon] ?? 'star';
}

/** The toast after a pick: "Swift Roll: Roll ready sooner". */
export function boonToast(id: BoonId): string {
  const b = boonInfo(id);
  return `${b.name}: ${b.note}`;
}

/** The card's content key: a new floor or a new offer rebuilds the buttons. */
export function shrineCardKey(s: ShrineState | undefined): string {
  return s ? `${s.floor}:${s.offer.join(',')}` : '';
}
