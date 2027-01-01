// RF-2 RARE FINDS DISCOVERY (docs/PLAN-RARE-FINDS-10DEC.md section 4): the Workshop Menu tile carries its small dot while you hold the star
// of a piece you never made. The line at the first find itself is game/firstFind3d.ts (every find, not only these 12). No rules here.
import { rareFindsReady, type Player } from '@pixel-hotel/shared';
import { stageOpen } from './stageStore.ts';

export interface RareFindWatch {
  /** Every bag / wallet refresh (progress3d onPlayer). */
  onPlayer(p: Player): void;
}

export function createRareFindWatch(tile: HTMLElement | null): RareFindWatch {
  return {
    onPlayer(p) {
      const dot = tile?.querySelector<HTMLElement>('.new-dot');
      if (dot) dot.hidden = !(stageOpen('workshop') && rareFindsReady(p.materials, p.seen).length > 0);
    },
  };
}
