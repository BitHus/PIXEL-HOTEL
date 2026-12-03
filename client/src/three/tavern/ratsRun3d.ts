// F4 CELLAR RATS: starts the round when the player enters the cellar on a tavern night (rules shared/src/cellarRats.ts, overlay cellarRats3d.ts).
import type { GameAPI } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import { startCellarRats3d } from './cellarRats3d.ts';

/** Call after the cellar opened. Safe to call any time: nothing happens unless the API hands out a round. */
export async function maybeStartRats(h: { api: GameAPI; ui: HTMLElement; toast: Toast; bagChanged?(): void }): Promise<void> {
  const round = await h.api.getCellarRatsRound();
  if (!round) return;
  h.toast('Mice in the cellar! Tap them before they reach the kegs.');
  startCellarRats3d(round, {
    parent: h.ui,
    onDone: (final, elapsedMs) => {
      void h.api.finishCellarRats(final, elapsedMs).then((line) => {
        if (line) h.toast(line);
        h.bagChanged?.();
      });
    },
  });
}
