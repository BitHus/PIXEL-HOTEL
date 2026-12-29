import { expect, it } from 'vitest';
import { servingView } from './servingView.ts';

it('keeps the first tie, matches every mug and reuses the list through movement and phase changes', () => {
  const view = servingView();
  const list = view.orders;
  const a = { id: 1, x: -3, y: 4, phase: 'order', order: { item: 'ale' } };
  const b = { ...a, id: 2, x: 5, y: 0 };
  const c = { ...b, id: 3, x: 0, order: { item: 'soup' } };
  const guests = [a, b, c, { ...a, order: null }];
  const tray = [{ item: 'tea' }, { item: 'ale' }];
  const at = { x: 0, y: 0 };
  expect(view.update(guests, tray, at)).toBe(a);
  expect(list).toEqual([a, b, c]);
  b.x = 2;
  expect(view.update(guests, tray, at)).toBe(b);
  b.phase = 'eat';
  expect(view.update(guests, tray, null)).toBeNull();
  expect(list).toEqual([a, c]);
  expect(view.update(guests, [], at)).toBeNull();
  view.update([], tray, at);
  expect(view.orders).toBe(list);
  expect(list).toEqual([]);
});
