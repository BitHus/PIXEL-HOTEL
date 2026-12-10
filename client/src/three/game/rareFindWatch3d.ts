// RF-2 RARE FINDS DISCOVERY (docs/PLAN-RARE-FINDS-10DEC.md section 4): the first time one of the 12 rare finds enters the bag a toast
// says the workshop can make something of it (or, while the workshop is still locked by staged discovery, to keep it safe), once per find
// (the rule is shared/src/rareFinds.ts newRareFindLines on Player.seen: no flag, no save change); the Workshop Menu tile carries its
// small dot while you hold the star of a piece you never made. No rules here, never opens a panel.
import { newRareFindLines, rareFindsReady, type Player, type SeenMap } from '@pixel-hotel/shared';
import { stageOpen } from './stageStore.ts';

export interface RareFindWatch {
  /** Every bag / wallet refresh (progress3d onPlayer). */
  onPlayer(p: Player): void;
}

export function createRareFindWatch(toast: (text: string) => void, tile: HTMLElement | null): RareFindWatch {
  let seen: SeenMap | null = null;
  return {
    onPlayer(p) {
      // The first refresh only learns what was already seen (an old save never speaks for finds it holds).
      if (seen !== null) for (const l of newRareFindLines(seen, p.seen, stageOpen('workshop'))) toast(l.line);
      seen = p.seen;
      const dot = tile?.querySelector<HTMLElement>('.new-dot');
      if (dot) dot.hidden = !(stageOpen('workshop') && rareFindsReady(p.materials, p.seen).length > 0);
    },
  };
}
