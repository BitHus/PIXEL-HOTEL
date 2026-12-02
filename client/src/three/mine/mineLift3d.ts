// MINE LIFT (docs/PLAN-MINE-CAVES.md slice 4): the row under the mine entry question: "Deepest: N" and, once depth 4 or 7 was reached,
// one button per open start depth (free). Only the choice lives here; startMine checks the depth again.
import { el, textButton } from '../../ui/dom.ts';

export function liftPicker(depths: readonly number[], deepest: number): { el: HTMLElement; depth(): number } {
  const box = el('div', 'mine-lift');
  box.append(el('div', 'mine-lift-deepest', `Deepest: ${deepest}`));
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
      b.setAttribute('aria-pressed', String(d === 1));
      if (d === 1) b.classList.add('on');
      buttons.push(b);
    }
    row.append(...buttons);
    box.append(row);
  }
  return { el: box, depth: () => pick };
}
