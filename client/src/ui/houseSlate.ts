// THE HOUSE SLATE (THE TAVERN LOOP, 23 Dec): the chalk slate at the top of the Bar panel: what is ripe, what runs out, what is wanted, in one
// look. A column with nothing to say is not there; a quiet house shows no slate. Which things: shared/src/houseGlance.ts (pure, tested).
// THE COUNTER SLATE (23 Dec): under the columns a few empty slots, each with what to make or what is missing; a tap goes there (slotNeeds.ts).
import { getMaterialType, type GlanceItem, type HouseGlance } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import { materialIconUrl } from './itemIcon.ts';
import type { EmptySlot } from './slotNeedText.ts';
import './houseSlate.css';

export type SlateColumn = keyof HouseGlance;
/** At most this many pictures in a column; the rest is '+2'. */
export const SLATE_MAX = 3;

const HEAD: Record<SlateColumn, string> = { ripe: 'Ripe', low: 'Running out', wanted: 'Wanted' };

/** The words of one column for a screen reader and the hover title. */
export function slateWords(col: SlateColumn, items: readonly GlanceItem[]): string {
  const one = (g: GlanceItem): string => {
    const name = getMaterialType(g.item).name;
    if (col === 'ripe') return `${g.count} ${name}${g.best ? ', at its best' : ', can still get better'}`;
    if (col === 'low') return g.count === 0 ? `${name}, all gone` : `${name}, ${g.count} left`;
    return g.count === 0 ? `${name}, asked for this week` : `${name}, ${g.count} waiting`;
  };
  return `${HEAD[col]}: ${items.map(one).join('; ')}`;
}

export function createHouseSlate(open: (col: SlateColumn, first: GlanceItem) => void): { readonly el: HTMLElement; update(g: HouseGlance, slots?: readonly EmptySlot[], empty?: number): void } {
  const root = el('div', 'house-slate');
  let key = '';
  let rows: readonly EmptySlot[] = [];
  const update = (g: HouseGlance, slots: readonly EmptySlot[] = [], empty = slots.length): void => {
    rows = slots; // the press always runs the newest route, also when the words stay the same
    const next = JSON.stringify([g, slots, empty]);
    if (next === key) return; // the panel redraws with every guest tick: a press must not lose its button
    key = next;
    const cols = (['wanted', 'low', 'ripe'] as const).filter((c) => g[c].length > 0);
    root.hidden = cols.length === 0 && slots.length === 0;
    const top = el('div', 'slate-cols');
    top.hidden = cols.length === 0;
    top.append(...cols.map((c) => {
      const items = g[c];
      const b = el('button', `slate-col slate-${c}`);
      b.type = 'button';
      b.title = slateWords(c, items);
      b.setAttribute('aria-label', b.title);
      b.append(el('span', 'slate-head', HEAD[c]));
      const row = el('span', 'slate-row');
      for (const it of items.slice(0, SLATE_MAX)) {
        const cell = el('span', `slate-item${it.best ? ' best' : ''}${c === 'low' && it.count === 0 ? ' gone' : ''}`);
        const img = el('img');
        img.src = materialIconUrl(it.item);
        img.alt = '';
        cell.append(img);
        if (it.count > 0 || c === 'low') cell.append(el('b', '', String(it.count)));
        row.append(cell);
      }
      if (items.length > SLATE_MAX) row.append(el('span', 'slate-more', `+${items.length - SLATE_MAX}`));
      b.append(row);
      b.addEventListener('click', () => open(c, items[0]!));
      return b;
    }));
    root.replaceChildren(top);
    if (slots.length === 0) return;
    root.append(el('div', 'slate-empty', empty === 1 ? '1 empty place on the bar and counter' : `${empty} empty places on the bar and counter`));
    slots.forEach((s, i) => {
      const b = el('button', 'slate-slot');
      b.type = 'button';
      const img = el('img');
      img.src = materialIconUrl(s.item);
      img.alt = '';
      const text = el('span', 'slate-slot-text');
      text.append(el('span', '', s.name), el('span', 'slate-slot-line', s.line));
      b.append(img, text, el('span', 'slate-go', s.label));
      b.addEventListener('click', () => rows[i]?.run());
      root.append(b);
    });
  };
  update({ ripe: [], low: [], wanted: [] });
  return { el: root, update };
}
