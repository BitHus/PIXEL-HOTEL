// MINE LIFT (docs/PLAN-MINE-CAVES.md slice 4): the row under the mine entry question: "Deepest: N" and, once depth 4 or 7 was reached,
// one button per open start depth (free). Only the choice lives here; startMine checks the depth again.
// RT3 TODAY'S SEAM: one line names today's seam ("Today: an iron seam at depth 4", shared mineSeam.ts); a lift button at that depth says so.
import { seamAt, seamLine } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';

export function liftPicker(depths: readonly number[], deepest: number, now: number = Date.now()): { el: HTMLElement; depth(): number } {
  const box = el('div', 'mine-lift');
  box.append(el('div', 'mine-lift-deepest', `Deepest: ${deepest}`));
  const seam = seamAt(now);
  const line = seamLine(seam);
  if (line) {
    const today = el('div', `mine-lift-today seam-${seam!.kind}`);
    today.append(el('span', 'mine-lift-gem'), el('span', '', line));
    box.append(today);
  }
  let pick = 1;
  if (depths.length > 1) {
    const row = el('div', 'mine-lift-row');
    const buttons: HTMLButtonElement[] = [];
    for (const d of depths) {
      const b = textButton(`Start at depth ${d}`, () => {
        pick = d;
        for (const o of buttons) {
          o.classList.toggle('on', o === b);
          o.setAttribute('aria-pressed', String(o === b));
        }
      }, 'mine-lift-btn');
      b.dataset.depth = String(d);
      if (seam && seam.depth === d) {
        // The day's seam is down there: an ore mark and the word, in the corner of that button.
        b.classList.add('seam', `seam-${seam.kind}`);
        const mark = el('span', 'mine-lift-mark');
        mark.append(el('span', 'mine-lift-gem'), el('span', '', 'Seam'));
        b.append(mark);
      }
      b.setAttribute('aria-pressed', String(d === 1));
      if (d === 1) b.classList.add('on');
      buttons.push(b);
    }
    row.append(...buttons);
    box.append(row);
  }
  return { el: box, depth: () => pick };
}
