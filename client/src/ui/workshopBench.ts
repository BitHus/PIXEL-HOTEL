// SH7 WORKBENCH DISCOVERY + GP3-3 BENCH HINTS: the Workshop's Bench tab (rules in shared/src/bench.ts, NOTES SH7 WORKBENCH).
// Top: the bench grid (BENCH_SLOTS slots; tap a filled slot = take one back), Try and Clear. Under it the answer: a right set shows the
// recipe card(s) with Craft / Max (the normal craft hook); a wrong one says how close it came, in words. Then the bag (tap = put one on
// the bench) and the bench notes: recipes found here (tap = set the bench up again) and the silhouettes the hint ladder has given.
// The bench never takes anything: it only shows what is in the bag. The bench and the last answer live here (device memory only).

import {
  BENCH_SLOT_MAX,
  BENCH_SLOTS,
  RECIPES,
  benchFoundRecipes,
  benchSilhouettes,
  benchSlotsFor,
  getMaterialType,
  isMaterialId,
  type BenchSlot,
  type BenchTryResult,
  type MaterialId,
  type Player,
  type Recipe,
} from '@pixel-hotel/shared';
import { el, textButton } from './dom.ts';
import { materialIconUrl } from './itemIcon.ts';
import './workshopBench.css';

export interface BenchHooks {
  tryBench(slots: readonly BenchSlot[]): Promise<BenchTryResult | null>;
  /** The recipe card of the other tabs (icon, needs, Craft, Max). */
  recipeRow(r: Recipe, p: Player): HTMLElement;
  /** The picture of what a recipe makes. */
  recipeIcon(r: Recipe): string;
  recipeName(r: Recipe): string;
  /** The panel should draw again (after a try answers). */
  redraw(): void;
}

export interface WorkshopBench {
  draw(list: HTMLElement, p: Player): void;
}

export function createWorkshopBench(hooks: BenchHooks): WorkshopBench {
  let slots: BenchSlot[] = [];
  let answer: BenchTryResult | null = null;
  let busy = false;

  const onBench = (id: MaterialId): number => slots.reduce((n, s) => (s.id === id ? n + s.n : n), 0);
  const changed = (): void => {
    answer = null;
    hooks.redraw();
  };
  const add = (id: MaterialId, have: number): void => {
    if (onBench(id) >= Math.min(have, BENCH_SLOT_MAX)) return;
    const s = slots.find((x) => x.id === id);
    if (s) s.n++;
    else if (slots.length < BENCH_SLOTS) slots.push({ id, n: 1 });
    else return;
    changed();
  };
  const takeOne = (i: number): void => {
    const s = slots[i];
    if (!s) return;
    s.n--;
    if (s.n <= 0) slots.splice(i, 1);
    changed();
  };
  /** The bench never shows more than the bag holds (after a craft used some). */
  const clamp = (p: Player): void => {
    slots = slots.map((s) => ({ ...s, n: Math.min(s.n, p.materials[s.id] ?? 0) })).filter((s) => s.n > 0);
  };

  const icon = (src: string, cls = 'slot-icon'): HTMLImageElement => {
    const i = el('img', cls);
    i.src = src;
    i.alt = '';
    return i;
  };

  const grid = (): HTMLElement => {
    const g = el('div', 'bench-grid');
    for (let i = 0; i < BENCH_SLOTS; i++) {
      const s = slots[i];
      const b = el('button', s ? 'slot bench-slot' : 'slot empty bench-slot');
      b.type = 'button';
      if (s) {
        const name = getMaterialType(s.id).name;
        b.title = `${name}: tap to take one back`;
        b.setAttribute('aria-label', `${name} ${s.n}, take one back`);
        b.append(icon(materialIconUrl(s.id)), el('span', 'slot-n', String(s.n)));
        b.addEventListener('click', () => takeOne(i));
      } else {
        b.disabled = true;
        b.setAttribute('aria-label', 'Empty bench slot');
      }
      g.append(b);
    }
    return g;
  };

  const tryNow = (): void => {
    if (busy || slots.length === 0) return;
    busy = true;
    void hooks.tryBench(slots.map((s) => ({ ...s }))).then((r) => {
      busy = false;
      answer = r ?? { hint: 'none', words: 'Your bag does not hold all of that.', matches: [], near: null, fresh: [] };
      hooks.redraw();
    });
  };

  const answerBox = (p: Player): HTMLElement | null => {
    if (!answer) return null;
    const box = el('div', `bench-answer hint-${answer.hint}`);
    const fresh = answer.fresh.length > 0 ? ' New in your bench notes!' : '';
    box.append(el('div', 'bench-words', answer.words + fresh));
    if (answer.hint === 'match') {
      for (const id of answer.matches) {
        const r = RECIPES.find((x) => x.id === id);
        if (r) box.append(hooks.recipeRow(r, p));
      }
    }
    return box;
  };

  const bag = (p: Player): HTMLElement => {
    const wrap = el('div', 'bench-bag');
    const ids = (Object.entries(p.materials) as [string, number][]).filter(([id, n]) => n > 0 && isMaterialId(id)).map(([id]) => id as MaterialId);
    if (ids.length === 0) {
      wrap.append(el('div', 'panel-info', 'Your bag is empty. Bring materials back from your trips.'));
      return wrap;
    }
    for (const id of ids) {
      const have = p.materials[id] ?? 0;
      const left = have - onBench(id);
      const full = left <= 0 || (onBench(id) === 0 && slots.length >= BENCH_SLOTS);
      const b = el('button', full ? 'slot dim bench-item' : 'slot bench-item');
      b.type = 'button';
      const name = getMaterialType(id).name;
      b.title = `${name}: put one on the bench`;
      b.setAttribute('aria-label', `${name} ${left}, put one on the bench`);
      b.append(icon(materialIconUrl(id)), el('span', 'slot-n', String(left)));
      b.disabled = full;
      b.addEventListener('click', () => add(id, have));
      wrap.append(b);
    }
    return wrap;
  };

  const notes = (p: Player): HTMLElement => {
    const box = el('div', 'bench-notes');
    const found = benchFoundRecipes(p);
    box.append(el('h3', '', `Bench notes: ${found.length} of ${RECIPES.length} found`));
    if (found.length === 0) box.append(el('div', 'panel-info', 'A right set on the bench is written down here.'));
    const row = el('div', 'bench-found');
    for (const r of found) {
      const b = el('button', 'bench-note');
      b.type = 'button';
      b.title = `${hooks.recipeName(r)}: set the bench up again`;
      b.append(icon(hooks.recipeIcon(r), 'bench-note-icon'), el('span', 'bench-note-name', hooks.recipeName(r)));
      b.addEventListener('click', () => {
        slots = benchSlotsFor(r);
        clamp(p);
        changed();
      });
      row.append(b);
    }
    for (const r of benchSilhouettes(p)) {
      const d = el('div', 'bench-note bench-sil');
      d.title = 'You came close to this one a few times.';
      d.append(icon(hooks.recipeIcon(r), 'bench-note-icon'), el('span', 'bench-note-name', '???'));
      row.append(d);
    }
    box.append(row);
    return box;
  };

  return {
    draw(list, p) {
      clamp(p);
      list.append(el('div', 'panel-info', `Put up to ${BENCH_SLOTS} things from your bag on the bench and press Try. A right set shows what it makes; a wrong one tells you how close you are. Nothing is used until you craft.`));
      const tools = el('div', 'bench-tools');
      const go = textButton('Try', tryNow, 'bench-try');
      go.disabled = busy || slots.length === 0;
      const clear = textButton('Clear', () => {
        slots = [];
        changed();
      }, 'bench-clear');
      clear.disabled = slots.length === 0;
      tools.append(go, clear);
      const top = el('div', 'bench-top');
      top.append(grid(), tools);
      list.append(top);
      const a = answerBox(p);
      if (a) list.append(a);
      list.append(el('h3', 'bench-head', 'From your bag'), bag(p), notes(p));
    },
  };
}
