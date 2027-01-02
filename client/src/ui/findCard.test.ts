import { type ClosedFind, containerSheet, findStacks, type GrantedSurprise, type Inventory } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { inventoryEntries } from '../three/game/inventoryModel3d.ts';
import { findIconUrl, findOdds, hadBefore, openable } from './findCard.ts';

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

  it('a plain chest shows its own table, its money as gems; a lantern chest is sure; both have a picture', () => {
    const [gold, hollow] = findStacks([
      { id: 1, source: 'crypt_golden', tier: 'gold', roll: 0, loot: [{ item: 'bone', qty: 1 }] },
      { id: 2, source: 'mine_hollow', tier: 'gold', roll: 0, loot: [{ item: 'obsidian', qty: 1 }] },
    ]) as [ReturnType<typeof findStacks>[0], ReturnType<typeof findStacks>[0]];
    const rows = findOdds(gold, new Set(), (id) => id);
    expect(rows.map((r) => r.id)).toContain('gems');
    expect(rows.map((r) => r.id)).not.toContain('gold');
    expect(new Set(findOdds(hollow, new Set(), (id) => id).map((r) => r.chance))).toEqual(new Set(['Always']));
    for (const s of [gold, hollow]) expect(findIconUrl(s)).toMatch(/png/);
  });

  it('a row of openings calls a thing new when the first that held it was new', () => {
    const o = (seenBefore: string[]): GrantedSurprise => ({ loot: [{ item: 'coal', qty: 1, kind: 'floor' }], seenBefore, ownedBefore: [] }) as unknown as GrantedSurprise;
    expect(hadBefore([o([]), o(['coal'])]).seen('coal')).toBe(false);
    expect(hadBefore([o(['coal'])]).seen('coal')).toBe(true);
  });

  it('a run holds only its own finds of a stack', () => {
    expect(openable(pouches, new Set([6]))).toEqual([4]);
    expect(openable(pouches, new Set([4, 6]))).toEqual([]);
  });

  it('closed finds are stacks in the bag that never stand on the hotbar', () => {
    const inv: Inventory = { materials: {}, furniture: [], hotbar: [], bag: { furniture: [], materials: [] } };
    const got = inventoryEntries(inv, {}, [], 0, finds).filter((e) => e.kind === 'find');
    expect(got.map((e) => [e.id, e.count, e.hotbar])).toEqual([['find:mine_pouch:bronze', 2, null], ['find:run_chest:bronze:first', 1, null]]);
    expect(got.every((e) => e.tab === 'other')).toBe(true);
  });
});
