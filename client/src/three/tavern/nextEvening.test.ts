import { createNewPlayer, regularRows, type Guest, type SeenMap } from '@pixel-hotel/shared';
import { afterEach, expect, it, vi } from 'vitest';
import { createTonightList, nextRegularEvening, tonightRows, type PrepareFavourite } from './tonight.ts';
import { favouriteStop } from './prepareFavourite.ts';

const monday = Date.UTC(2026, 11, 21, 19);
const one = { count: 1, firstSeenAt: 1 };
const seen = { 'regular:tam_rook': one, 'regular:maudie_fenn': one, 'regular:old_gorran': one, 'regular:nell_brackwater': one };
const next = (at: number, memory: SeenMap, guests: Pick<Guest, 'regular' | 'phase'>[] = []) => {
  const { others } = tonightRows(at, memory, regularRows(memory, []), [], undefined, guests);
  return nextRegularEvening(at, memory, others, guests);
};

it('uses the nearest evening of known guests outside Tonight, and rolls over at midnight UTC', () => {
  expect(next(monday, {})).toBeUndefined();
  expect(next(monday, { 'regular:tam_rook': one })).toBeUndefined();
  const midnight = Date.UTC(2026, 11, 22);
  expect(next(midnight - 1, seen)?.day).toBe('Tuesday');
  expect(next(midnight - 1, seen)?.entries.map(t => [t.row.id, t.item])).toEqual([
    ['maudie_fenn', 'carrot_soup'], ['old_gorran', 'root_ale'],
  ]);
  expect(next(midnight, seen)?.day).toBe('Wednesday');
  expect(next(midnight, seen)?.entries.map(t => t.row.id)).toEqual(['tam_rook', 'nell_brackwater']);
});

it('skips guests still at the table, and keeps an absent guest’s later wish separate', () => {
  const memory = { 'regular:maudie_fenn': { ...one, count: 2 } };
  for (const phase of ['enter', 'order', 'eat'] as const) {
    expect(next(monday, memory, [{ regular: 'maudie_fenn', phase }])).toBeUndefined();
  }
  const entry = next(monday, memory)?.entries[0];
  expect(entry?.row).toMatchObject({ request: null, later: 'carrot_soup' });
  expect(entry?.item).toBe(entry?.row.favourite);
  expect(next(monday, { 'regular:nell_brackwater': one })?.day).toBe('Wednesday');
});

// Minimal adapter for the actual Regulars list. No layout or input emulation.
class Part extends EventTarget {
  className = '';
  textContent = '';
  dataset = {};
  style = {};
  children: Part[] = [];
  attrs = new Map<string, string>();
  setAttribute(name: string, value: string) { this.attrs.set(name, value); }
  append(...children: Part[]) { this.children.push(...children); }
  appendChild(child: Part) { this.append(child); }
  replaceChildren(...children: Part[]) { this.children = children; }
  all(): Part[] { return this.children.flatMap(n => [n, ...n.all()]); }
  contains(child: Part) { return this.all().includes(child); }
  closest() { return null; }
  getContext() { return null; }
  toDataURL() { return 'data:,'; }
  querySelector(q: string) { return this.all().find(n => n.className.split(' ').includes(q.slice(1))); }
  focus() {}
  scrollIntoView() {}
  click() { this.dispatchEvent(new Event('click')); }
}
afterEach(() => vi.unstubAllGlobals());
it('opens real station routes only on demand and refreshes the same button without spending', () => {
  vi.stubGlobal('document', { createElement: () => new Part() });
  const draw = createTonightList();
  const list = new Part();
  const state = createNewPlayer();
  const original = structuredClone(state.player);
  const { roomId, brews } = state.tavern;
  const room = state.items.filter(i => i.roomId === roomId);
  const calls: string[] = [];
  const update = (token: number, menu: string[] = ['root_ale'], bag = {}) => {
    const prepare: PrepareFavourite = item => {
      const stop = favouriteStop(item, room, { roomId, brews, cooks: [] }, bag, monday, room[0]!);
      return stop ? { label: stop.label, run: () => calls.push([item, stop.kind, token].join(':')) } : undefined;
    };
    draw(list as unknown as HTMLElement, monday, seen, regularRows(seen, menu), menu, prepare, bag, []);
  };
  const ahead = () => list.querySelector('.regulars-ahead');
  const toggle = () => list.querySelector('.regulars-plan-day')!;
  const action = () => ahead()?.querySelector('.tonight-prepare');
  update(1);
  expect(ahead()).toBeUndefined();
  expect(toggle().textContent).toBe('Prepare for Tuesday');
  toggle().click();
  expect(calls).toEqual([]);
  const recipe = action()!;
  expect(recipe.textContent).toBe('Recipe');
  expect(recipe.attrs.get('aria-label')).toContain('Carrot soup, Maudie');
  update(2);
  expect(action()).toBe(recipe);
  recipe.click();
  expect(calls).toEqual(['carrot_soup:stove:2']);
  update(3, ['root_ale'], { carrot_soup: 1 });
  recipe.click();
  expect(action()?.textContent).toBe('To counter');
  action()!.click();
  expect(calls).toEqual(['carrot_soup:stove:2', 'carrot_soup:stash:3']);
  update(4, ['root_ale','carrot_soup']);
  expect(action()).toBeUndefined();
  update(5, ['carrot_soup']);
  expect(action()?.attrs.get('aria-label')).toContain('Root ale, Old Gorran');
  action()!.click();
  expect(calls[2]).toBe('root_ale:barrel:5');
  toggle().click();
  expect(ahead()).toBeUndefined();
  expect(state.player).toEqual(original);
});
