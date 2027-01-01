// THE FIRST FIND: the first time a thing is found, one short line shows its picture and name ('Copper ore'). Until 31 Dec it also said what the thing
// makes; the owner took that out (it is in the Book). It listens to the gain chips, so every place counts (land, mine, crypt, beach, woods). One text at a time: a line
// waits until the chips are gone and no toast, banner, panel, catch card or hands-on lesson is up; one that waited too long is dropped.
// Draw only.
import { GEMS_GAIN_ID, GOLD_GAIN_ID, POPUP_MS, RANKS, type GainList, type Player, type Rank } from '@pixel-hotel/shared';
import { isFind, isFirstFind, tellOnce } from '../../ui/firstFind.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import { gainIconUrl } from '../../ui/itemIcon.ts';
import { itemName } from '../../ui/itemLinks.ts';
import type { Toast } from '../../ui/toast.ts';
import { toastsHeld } from '../../ui/toastHold.ts';

/** A line that found no quiet moment in this time (ms) is dropped. */
export const FIND_WAIT_MS = 20_000;
export const FIND_MAX = 4;
const LOOK_MS = 300;
const BUSY = '.toast:not([hidden]), .big-find, .panel:not([hidden]) > .panel-frame, .confirm-shade, .pour3d:not([hidden])';

interface Line {
  id: string;
  rank: Rank;
  at: number;
}

export function wireFirstFind3d(ui: HTMLElement, popups: GainPopups, toast: Toast, player: () => Promise<Player>): void {
  let queue: Line[] = [];
  let timer = 0;
  const step = (): void => {
    timer = 0;
    const now = performance.now();
    queue = queue.filter((l) => now - l.at < FIND_WAIT_MS);
    const next = queue[0];
    if (!next) return;
    if (now - next.at >= POPUP_MS && !toastsHeld() && !ui.classList.contains('g2-teach') && !ui.querySelector(BUSY)) {
      queue.shift();
      toast([{ name: itemName(next.id), rank: next.rank, icon: gainIconUrl(next.id, next.rank) }], undefined, 'chatter');
    }
    timer = window.setTimeout(step, LOOK_MS);
  };
  const say = async (gains: GainList): Promise<void> => {
    const fresh = gains.filter((g) => g.count > 0 && g.itemId !== GEMS_GAIN_ID && g.itemId !== GOLD_GAIN_ID && tellOnce(g.itemId));
    if (fresh.length === 0) return;
    const p = await player();
    const at = performance.now();
    for (const g of fresh.sort((a, b) => RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank))) {
      if (isFind(g.itemId) && isFirstFind(p.seen[g.itemId], Date.now()) && queue.length < FIND_MAX) queue.push({ id: g.itemId, rank: g.rank, at });
    }
    if (!timer && queue.length > 0) timer = window.setTimeout(step, LOOK_MS);
  };
  const show = popups.show.bind(popups);
  popups.show = (gains, note) => {
    show(gains, note);
    void say(gains);
  };
}
