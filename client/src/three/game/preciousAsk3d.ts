// LR1 PRECIOUS BLOCKS (CLAUDE.md 5): the ONE clear question before an ultra rare or legendary block goes down, the same in a room
// (blockPlay3d.ts) and on the land (realm/realm3d.ts, TESTER 19 DEC R3 M8). A precious place never joins an undo line (R3 L1).
import { getBlockType, type MaterialId, WORLD_LOCK_ID } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';

export const PRECIOUS_LINE_TOAST = 'Precious: one at a time. Tap to place.';

export async function askPrecious(ui: HTMLElement, id: string): Promise<boolean> {
  return (
    (await confirmBuy(ui, {
      title: 'Place a precious block?',
      name: getBlockType(id).name,
      detail: 'Once placed you can only break it, and you will probably lose it. Precious blocks cannot be picked up again.',
      price: null,
      noPrice: true,
      yes: 'Place it',
    })) === true
  );
}

/** OWN WORLDS: the question before the world lock goes down. Good news, so not a warning: what it does, that it stays, what comes next. */
export async function askWorldLock(ui: HTMLElement, world: string): Promise<boolean> {
  return (
    (await confirmBuy(ui, {
      title: 'Keep this world?',
      name: world,
      detail: 'The lock makes this world yours for good, with everything you build in it. It stays where you put it and never comes loose.',
      image: materialIconUrl(WORLD_LOCK_ID as MaterialId),
      price: null,
      noPrice: true,
      yes: 'Lock it',
      no: 'Not yet',
    })) === true
  );
}
