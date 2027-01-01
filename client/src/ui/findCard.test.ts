import { type ClosedFind, containerSheet, findStacks, type GrantedSurprise, type Inventory } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { inventoryEntries } from '../three/game/inventoryModel3d.ts';
import { findOdds, hadBefore } from './findCard.ts';

const finds: ClosedFind[] = [
  { id: 4, source: 'mine_pouch', tier: 'bronze', roll: 1 },
  { id: 5, source: 'run_chest', tier: 'bronze', roll: 0, first: true },
  { id: 6, source: 'mine_pouch', tier: 'bronze', roll: 2 },
];
const [first, pouches] = [findStacks(finds).find((s) => s.first)!, findStacks(finds).find((s) => !s.first)!];

describe('the card of a closed find', () => {
  it('shows every line of the real odds; the first ever shows its fixed gift as sure', () => {
    const rows = findOdds(pouches, new Set(), (id) => id);
    expect(rows.map((r) => r.id).sort()).toEqual(containerSheet('mine', 'bronze', { owned: new Set() }).map((l) => l.item).sort());
    const sure = findOdds(first, new Set(), (id) => id);
    expect(sure.map((r) => r.id)).toContain('tallow_lantern');
    expect(new Set(sure.map((r) => r.chance))).toEqual(new Set(['Always']));
  });

  it('a row of openings calls a thing new when the first that held it was new', () => {
    const o = (seenBefore: string[]): GrantedSurprise => ({ loot: [{ item: 'coal', qty: 1, kind: 'floor' }], seenBefore, ownedBefore: [] }) as unknown as GrantedSurprise;
    expect(hadBefore([o([]), o(['coal'])]).seen('coal')).toBe(false);
    expect(hadBefore([o(['coal'])]).seen('coal')).toBe(true);
  });

  it('closed finds are stacks in the bag that never stand on the hotbar', () => {
    const inv: Inventory = { materials: {}, furniture: [], hotbar: [], bag: { furniture: [], materials: [] } };
    const got = inventoryEntries(inv, {}, [], 0, finds).filter((e) => e.kind === 'find');
    expect(got.map((e) => [e.id, e.count, e.hotbar])).toEqual([['find:mine_pouch:bronze', 2, null], ['find:run_chest:bronze:first', 1, null]]);
    expect(got.every((e) => e.tab === 'other')).toBe(true);
  });
});
