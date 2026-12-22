// MINE LIFT (docs/PLAN-MINE-CAVES.md slice 4): the list under the mine entry question: "Deepest: N" and, once depth 4 or 7 was reached,
// one row per open start depth (free). Only the choice lives here; startMine checks the depth again.
// RT3 TODAY'S SEAM: one line names today's seam ("Today: an iron seam at depth 4", shared mineSeam.ts); a lift row at that depth says so.
// R21-TR-7 WHERE A FIND WAITS (shared dungeon/liftFinds.ts, Player.seen only): a row carries a small pouch or chest sign when its
// stretch of depths can give a tier you never opened (the first pouch: a sure one); ONE line under the list says it in words for the
// picked row. The next stop you have not reached is one dim locked row.
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { liftLockedLine, liftStopLine, liftStops, seamAt, seamLine, type LiftStop, type SeenMap } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { pixelIconUrl, type IconName } from '../../ui/pixelIcons.ts';

/** MINE M2 22 DEC: the mine in three short lines with a picture each. Everything else (gas, cracks, the cart, timed taps, finds) is said in
 *  the mine at the moment it happens. */
export const MINE_ENTRY_LINES: readonly { icon: 'dig' | 'down' | 'out'; text: string }[] = [
  { icon: 'dig', text: 'Break rocks for ore.' },
  { icon: 'down', text: 'A ladder hides under a rock.' },
  { icon: 'out', text: 'Climb out any time, keep it all.' },
];

/** The entry question, the same at the Worlds map and the shaft house: the start depth, or null (not now). */
export async function askMineEntry(ui: HTMLElement, p: { mineDeepest?: number; seen: SeenMap }): Promise<number | null> {
  const lift = liftPicker(p);
  const body = el('div', 'mine-entry-body');
  const lines = el('div', 'mine-entry-lines');
  for (const l of MINE_ENTRY_LINES) {
    const row = el('div', 'mine-entry-line');
    row.append(el('span', `mine-entry-icon mine-entry-${l.icon}`), el('span', '', l.text));
    lines.append(row);
  }
  body.append(lines, lift.el);
  const ok = await confirmBuy(ui, { title: 'The mine', name: '', detail: '', price: null, noPrice: true, yes: 'Enter', cls: 'mine-entry', extra: body });
  return ok ? lift.depth() : null;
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

export function liftPicker(p: { mineDeepest?: number; seen: SeenMap }, now: number = Date.now()): { el: HTMLElement; depth(): number } {
  const deepest = p.mineDeepest ?? 1;
  const box = el('div', 'mine-lift');
  if (deepest > 1) box.append(el('div', 'mine-lift-deepest', `Your deepest: ${deepest}`));
  const seam = seamAt(now);
  const line = seamLine(seam);
  const stops = liftStops(p);
  const open = stops.filter((s) => s.open);
  // M2: today's seam is said once: on the row of its stretch, else (no such row) in its own card.
  const onRow = open.length > 1 && !!seam && open.some((s) => seam.depth >= s.depth && seam.depth <= s.to);
  if (line && !onRow) {
    const today = el('div', `mine-lift-today seam-${seam!.kind}`);
    today.append(el('span', 'mine-lift-gem'), el('span', '', line));
    box.append(today);
  }
  let pick = 1;
  const waits = el('div', 'mine-lift-waits');
  const foot = el('div', 'mine-lift-foot');
  const say = (): void => {
    const stop = open.find((s) => s.depth === pick) ?? open[0];
    const text = stop ? liftStopLine(stop) : null;
    waits.textContent = text ?? '';
    foot.hidden = !text;
  };
  if (open.length > 1) {
    const row = el('div', 'mine-lift-row');
    const buttons: HTMLButtonElement[] = [];
    for (const stop of open) {
      const d = stop.depth;
      const b = textButton(`Start at depth ${d}`, () => {
        pick = d;
        for (const o of buttons) {
          o.classList.toggle('on', o === b);
          o.setAttribute('aria-pressed', String(o === b));
        }
        say();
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
      b.setAttribute('aria-pressed', String(d === 1));
      if (d === 1) b.classList.add('on');
      buttons.push(b);
    }
    row.append(...buttons);
    const locked = stops.find((s) => !s.open);
    if (locked) row.append(el('div', 'mine-lift-locked', liftLockedLine(locked)));
    box.append(row);
  }
  // One stop only: no choice to make, so no row; its sign sits beside the line that says what waits.
  const solo = open.length === 1 ? signs(open[0]!) : null;
  if (solo) foot.append(solo);
  foot.append(waits);
  box.append(foot);
  say();
  return { el: box, depth: () => pick };
}
