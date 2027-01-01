// GUIDE V2 event bus (C2): game code calls guideEvent('block_punched', cell) with a name from shared/data/guideV2.json; game/progress3d.ts listens and ticks the
// step. A hook in a game module is one line and a missing listener changes nothing.
import { guideV2Resolved, isDrinkId, type GuideV2State } from '@pixel-hotel/shared';

/** The walk step, looked at every frame: a short walk can begin and end between two polls. */
export function guideWalkFrame(state: GuideV2State, walking: () => boolean, v2Event: (name: string) => void): void {
  if (!guideV2Resolved(state, 'walk') && walking()) v2Event('walk');
}

/** A served order: only a drink is the pour lesson (and its thirsty traveller, whose bonus must come before the step closes). */
export function guideServe(item: string, v2Event: (name: string) => void): void {
  if (!isDrinkId(item)) return;
  v2Event('traveller_served');
  v2Event('guest_served');
}

/** Does the guide's step hold back a New card? Not while it only waits for the ale and no order leads. */
export const guideBlocksNews = (hasStep: boolean, stillBrewing: boolean, orderLeads: boolean): boolean => hasStep && (!stillBrewing || orderLeads);

export const GUIDE_EVENT = 'guide-v2';

export interface GuideEventDetail {
  name: string;
  /** The block cell the event happened at (a punched block, a planted cell), when it has one. */
  cell?: { c: number; r: number };
  /** block_punched on the land: the blocks.json id the block broke as (the first-seed pity counts dirt). */
  block?: string;
}

export function guideEvent(name: string, cell?: { c: number; r: number }, block?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<GuideEventDetail>(GUIDE_EVENT, { detail: { name, cell, ...(block ? { block } : {}) } }));
}

/** What a block result (BlockResult kind + gains) means for the guide: the event names of guideV2.json. `placedId` = the item put down (a block or a seed); `brokeAs` (realm only) = the block id a broken block broke as. */
export function guideBlockEvents(kind: string, gains: readonly { itemId: string }[] | undefined, cell: { c: number; r: number }, placedId: string | null, brokeAs?: string | null): void {
  if (kind === 'broken') guideEvent('block_punched', cell, brokeAs ?? undefined);
  else if (kind === 'placed') guideEvent('block_placed', cell);
  else if (kind === 'planted') {
    guideEvent('plant_planted', cell);
    if (placedId === 'turnip_seed') guideEvent('turnip_planted', cell);
  } else if (kind === 'spliced') guideEvent('splice_done', cell);
  else if (kind === 'harvested') guideEvent('plant_harvested', cell); // W8 "Your land": the chapter's last step
  for (const g of gains ?? []) {
    if (g.itemId.endsWith('_seed')) guideEvent('seed_gained', cell);
    if (g.itemId === 'stone_seed') guideEvent('stone_seed_gained', cell);
    if (kind === 'harvested' && g.itemId === 'clay') guideEvent('clay_harvested', cell);
    if (g.itemId === 'planks') guideEvent('planks_gained', cell);
  }
}
