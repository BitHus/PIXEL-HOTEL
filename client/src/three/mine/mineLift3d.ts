// THE MINE DOOR (owner 24 Dec: no second yes): one open start depth = straight in, no card. Two or more (depth 4 or 7 was reached) = only
// the choice: one button per depth, a tap on it goes in (free). startMine checks the depth again.
// RT3 TODAY'S SEAM and R21-TR-7 WHERE A FIND WAITS (shared mineSeam.ts, liftFinds.ts): a button carries the seam's ore mark and a small
// pouch or chest sign when its stretch of depths can give a tier you never opened.
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { liftStops, seamAt, type LiftStop, type SeenMap } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { pixelIconUrl, type IconName } from '../../ui/pixelIcons.ts';

/** The start depth, the same at the Worlds map and the way down: null = closed without choosing. */
export async function askMineEntry(ui: HTMLElement, p: { mineDeepest?: number; seen: SeenMap }, now: number = Date.now()): Promise<number | null> {
  const open = liftStops(p).filter((s) => s.open);
  if (open.length < 2) return 1;
  const seam = seamAt(now);
  let pick = 1;
  let yes = (): void => {};
  const row = el('div', 'mine-lift-row');
  for (const stop of open) {
    const d = stop.depth;
    const b = textButton(`Start at depth ${d}`, () => {
      pick = d;
      yes();
    }, 'mine-lift-btn');
    b.dataset.depth = String(d);
    const marks = signs(stop);
    if (marks) b.append(marks);
    if (seam && seam.depth >= d && seam.depth <= stop.to) {
      // The day's seam is down there: an ore mark and the word, in the corner of that row.
      b.classList.add('seam', `seam-${seam.kind}`);
      const mark = el('span', 'mine-lift-mark');
      mark.append(el('span', 'mine-lift-gem'), el('span', '', `Rich ${seam.kind} today${seam.depth === d ? '' : ` at ${seam.depth}`}`));
      b.append(mark);
    }
    row.append(b);
  }
  const body = el('div', 'mine-lift');
  body.append(row);
  const ok = await confirmBuy(ui, { title: 'The mine', name: '', detail: '', price: null, noPrice: true, cls: 'mine-entry', extra: body, pick: (go) => (yes = go) });
  return ok ? pick : null;
}

function signs(stop: LiftStop): HTMLElement | null {
  if (stop.signs.length === 0) return null;
  const box = el('span', 'mine-lift-signs');
  for (const s of stop.signs) {
    const img = document.createElement('img');
    img.className = `mine-lift-sign${s.first ? ' first' : ''}`;
    img.src = pixelIconUrl(`surprise_${s.carrier}_${s.tier}` as IconName);
    img.alt = s.first ? 'First pouch' : `${s.tier} ${s.carrier}`;
    img.draggable = false;
    box.append(img);
  }
  return box;
}
