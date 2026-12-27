// WHAT IS IT FOR (R21-LOOP-3): the first time a thing is found, one short line says its first use ('Copper ore: for Copper bar'; the words
// are ui/findUse.ts). It listens to the gain chips, so every place counts (land, mine, crypt, beach, woods). One text at a time: a line
// waits until the chips are gone and no toast, banner, panel, catch card or hands-on lesson is up; one that waited too long is dropped
// (the item card's 'Used in' keeps the answer). Draw only.
import { GEMS_GAIN_ID, GOLD_GAIN_ID, POPUP_MS, RANKS, type GainList, type Player, type Rank } from '@pixel-hotel/shared';
import { findUse, isFirstFind, tellOnce } from '../../ui/findUse.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import { gainIconUrl } from '../../ui/itemIcon.ts';
import { itemName } from '../../ui/itemLinks.ts';
import type { Toast } from '../../ui/toast.ts';
import { toastsHeld } from '../../ui/toastHold.ts';

/** A line that found no quiet moment in this time (ms) is dropped. */
export const USE_WAIT_MS = 20_000;
export const USE_MAX = 4;
const LOOK_MS = 300;
const BUSY = '.toast:not([hidden]), .big-find, .panel:not([hidden]) > .panel-frame, .confirm-shade, .pour3d:not([hidden])';

interface Line {
  id: string;
  rank: Rank;
  use: string;
  at: number;
}

export function wireFindUse3d(ui: HTMLElement, popups: GainPopups, toast: Toast, player: () => Promise<Player>): void {
  let queue: Line[] = [];
  let timer = 0;
  const step = (): void => {
    timer = 0;
    const now = performance.now();
    queue = queue.filter((l) => now - l.at < USE_WAIT_MS);
    const next = queue[0];
    if (!next) return;
    if (now - next.at >= POPUP_MS && !toastsHeld() && !ui.classList.contains('g2-teach') && !ui.querySelector(BUSY)) {
      queue.shift();
      toast([{ name: itemName(next.id), rank: next.rank, icon: gainIconUrl(next.id, next.rank) }, `: ${next.use}.`], undefined, 'chatter');
    }
    timer = window.setTimeout(step, LOOK_MS);
  };
  const say = async (gains: GainList): Promise<void> => {
    const fresh = gains.filter((g) => g.count > 0 && g.itemId !== GEMS_GAIN_ID && g.itemId !== GOLD_GAIN_ID && tellOnce(g.itemId));
    if (fresh.length === 0) return;
    const p = await player();
    const at = performance.now();
    for (const g of fresh.sort((a, b) => RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank))) {
      const use = isFirstFind(p.seen[g.itemId], Date.now()) ? findUse(g.itemId, p) : null;
      if (use && queue.length < USE_MAX) queue.push({ id: g.itemId, rank: g.rank, use, at });
    }
    if (!timer && queue.length > 0) timer = window.setTimeout(step, LOOK_MS);
  };
  const show = popups.show.bind(popups);
  popups.show = (gains, note) => {
    show(gains, note);
    void say(gains);
  };
}
