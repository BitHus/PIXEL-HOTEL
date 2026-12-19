// LR1 PRECIOUS BLOCKS (CLAUDE.md 5): the ONE clear question before an ultra rare or legendary block goes down, the same in a room
// (blockPlay3d.ts) and on the land (realm/realm3d.ts, TESTER 19 DEC R3 M8). A precious place never joins an undo line (R3 L1).
import { getBlockType } from '@pixel-hotel/shared';
import { confirmBuy } from '../../ui/confirmBuy.ts';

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
