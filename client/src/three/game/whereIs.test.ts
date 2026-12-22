import { expect, it } from 'vitest';
import { FURNITURE_TYPES, type PlacedPlace } from '@pixel-hotel/shared';
import { WHERE_MAX, whereIs, whereMore } from './whereIs.ts';

const at = (roomId: number, kind: PlacedPlace['kind'], count: number): PlacedPlace => ({ roomId, kind, count });

it('names the rooms, the one you are in first, and only offers Show me there', () => {
  const placed = { bar_stool: [at(1, 'hotel', 3), at(2, 'shop', 2)], stone: [at(1, 'hotel', 4)] };
  const [stool] = whereIs('stool', placed, 2).hits;
  expect(stool).toMatchObject({ id: 'bar_stool', kind: 'furniture', here: true, line: '2 in your tavern, 3 in your hotel room' });
  expect(whereIs('stool', placed, null).hits[0]).toMatchObject({ here: false, line: '3 in your hotel room, 2 in your tavern' });
  expect(whereIs(' STONE ', placed, 2).hits).toMatchObject([{ id: 'stone', kind: 'material', here: false, line: '4 in your hotel room' }]);
});

it('says nothing for an empty search or an unknown name', () => {
  const placed = { bar_stool: [at(2, 'shop', 2)] };
  expect(whereIs('  ', placed, 2)).toEqual({ hits: [], more: 0 });
  expect(whereIs('zzz', placed, 2)).toEqual({ hits: [], more: 0 });
});

it('keeps a wide search short', () => {
  const placed = Object.fromEntries(FURNITURE_TYPES.map((f) => [f.id, [at(2, 'shop', 1)]]));
  const a = whereIs('a', placed, 2);
  expect(a.hits).toHaveLength(WHERE_MAX);
  expect(a.more).toBeGreaterThan(0);
  expect(whereMore(a.more)).toContain(String(a.more));
  expect(whereMore(0)).toBeNull();
});
