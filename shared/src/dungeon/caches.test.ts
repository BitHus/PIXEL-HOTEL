import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CACHES_ENABLED } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockCenter } from './grid.ts';
import { cacheLabel, floorCacheTotal, mergeItems, openCache, splitOnDeath, startCacheFloor } from './caches.ts';
import type { Loot } from './loot.ts';
import { newRun, type DungeonRun } from './run.ts';
import { bagLoot } from './runBag.ts';
import { step } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

const ITEMS = ['bone', 'crystal', 'cloth', 'gold', 'gems', 'bone_dust', 'stool'];
const loot = fc.array(fc.record({ item: fc.constantFrom(...ITEMS), qty: fc.integer({ min: 0, max: 15 }) }), { maxLength: 12 });
const total = (ls: readonly Loot[], item: string): number => ls.filter((l) => l.item === item).reduce((a, l) => a + l.qty, 0);

describe('CRYPT COUNTED CACHES: pure rule', () => {
  it('splitOnDeath: keep + lose = pool per item, keep never over kept, never gold or gems (property)', () => {
    fc.assert(
      fc.property(loot, loot, (pool, kept) => {
        const { keep, lose } = splitOnDeath(pool, kept);
        for (const item of ITEMS) {
          expect(total(keep, item) + total(lose, item)).toBe(total(pool, item));
          expect(total(keep, item)).toBeLessThanOrEqual(total(kept, item));
          expect(total(keep, item)).toBeLessThanOrEqual(total(pool, item));
        }
        expect(total(keep, 'gold') + total(keep, 'gems')).toBe(0);
      }),
    );
  });

  it('splitOnDeath keeps all it can: min(pool, kept) of each item (property)', () => {
    fc.assert(
      fc.property(loot, loot, (pool, kept) => {
        const { keep } = splitOnDeath(pool, kept);
        for (const item of ITEMS.filter((i) => i !== 'gold' && i !== 'gems')) expect(total(keep, item)).toBe(Math.min(total(pool, item), total(kept, item)));
      }),
    );
  });

  it('openCache never passes the total and leaves the kept items of an older run alone (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 6 }), fc.integer({ min: 0, max: 9 }), loot, (n, opens, kept) => {
        let s = { ...startCacheFloor(undefined, 1, Array.from({ length: n }, () => ({ opened: false })), null), kept: mergeItems(kept) };
        for (let i = 0; i < opens; i++) s = openCache(s) as typeof s;
        expect(s.opened).toBe(Math.min(n, opens));
        expect(s.kept).toEqual(mergeItems(kept));
      }),
    );
  });

  it('counts unopened chests (mimics too) plus the stash; a new floor keeps the kept items', () => {
    expect(floorCacheTotal([{ opened: false }, { opened: true }, { opened: false }], { breakableId: 1, chestId: 2 })).toBe(3);
    expect(floorCacheTotal([], null)).toBe(0);
    const s = { ...openCache(startCacheFloor(undefined, 1, [{ opened: false }], null)), kept: [{ item: 'bone', qty: 2 }] };
    const next = startCacheFloor(s, 2, [{ opened: false }, { opened: false }], null);
    expect(next).toEqual({ floor: 2, total: 2, opened: 0, kept: [{ item: 'bone', qty: 2 }] });
    expect(cacheLabel(next)).toBe('caches 0/2');
    expect(cacheLabel({ total: 0, opened: 0 })).toBeNull();
    expect(mergeItems([{ item: 'bone', qty: 1 }, { item: 'gold', qty: 9 }], [{ item: 'bone', qty: 3 }])).toEqual([{ item: 'bone', qty: 4 }]);
  });
});

describe('CRYPT COUNTED CACHES: in the run', () => {
  it('a life run counts its caches; a plain run and caches:false have none', () => {
    if (!CACHES_ENABLED) return;
    for (let seed = 1; seed <= 20; seed++) {
      const r = newRun({ seed, xp: 0, gear: [], potions: 0, life: true });
      expect(r.caches).toBeDefined();
      expect(r.caches!.total).toBe(r.chests.length + (r.smash?.stash ? 1 : 0));
      expect(r.caches!.opened).toBe(0);
    }
    expect(newRun({ seed: 3, xp: 0, gear: [], potions: 0 }).caches).toBeUndefined();
    expect(newRun({ seed: 3, xp: 0, gear: [], potions: 0, life: true, caches: false }).caches).toBeUndefined();
  });

  it('the rolls stay the same: the same seeds give the same layout and chests with caches on or off', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const on = newRun({ seed, xp: 0, gear: [], potions: 0, life: true });
      const off = newRun({ seed, xp: 0, gear: [], potions: 0, life: true, caches: false });
      expect({ ...on, caches: undefined }).toEqual({ ...off, caches: undefined });
    }
  });

  const start = blockCenter(3, 3);
  /** A run standing on one golden chest, with caches, one step later. */
  function takenCacheRun(): DungeonRun {
    let r = testRun({ at: start, chests: [{ id: 1, kind: 'golden', mimic: false, opened: false, x: start.x, y: start.y }] });
    r = { ...r, caches: startCacheFloor(undefined, 1, r.chests, null) };
    return step(r, [], 100, seededRng(1));
  }
  const strike = (r: DungeonRun): DungeonRun =>
    step({ ...r, enemies: [enemyAt(9, start.x + 30, start.y, 'skeleton', 99)], player: { ...r.player, hp: 1 } }, [], 1000, seededRng(1));

  it('SAVE 95: taking a chest counts it, and nothing of it ever is in the run bag or on the floor', () => {
    const r = takenCacheRun();
    expect(r.caches).toMatchObject({ opened: 1, total: 1, kept: [] });
    expect(r.events.some((e) => e.t === 'cache' && e.opened === 1 && e.total === 1)).toBe(true);
    const found = r.events.find((e) => e.t === 'chest_found');
    expect(found).toMatchObject({ chest: 'crypt_golden', x: start.x, y: start.y });
    expect(found?.t === 'chest_found' && found.loot.length).toBeGreaterThan(0);
    expect([r.bag.slots, r.bag.gold, r.bag.gems, r.drops ?? [], r.pickups]).toEqual([[], 0, 0, [], []]);
    // Taken once: standing on the spot gives nothing more.
    expect(step(r, [], 1000, seededRng(2)).events.some((e) => e.t === 'chest_found')).toBe(false);
  });

  it('a run from before SAVE 95: a death still keeps what its opened caches had paid into the bag; the rest is lost; gold still halves', () => {
    let r = takenCacheRun();
    r = {
      ...r,
      caches: { ...r.caches!, kept: [{ item: 'crystal', qty: 2 }] },
      bag: { ...r.bag, slots: [{ kind: 'material', id: 'crystal', qty: 3 }, { kind: 'material', id: 'bat_wing', qty: 3 }], gold: 40 },
    };
    r = strike(r);
    expect(r.status).toBe('dead');
    expect(total(bagLoot(r.banked), 'crystal')).toBe(2);
    expect(total(bagLoot(r.lost), 'crystal')).toBe(1);
    expect(total(bagLoot(r.banked), 'bat_wing')).toBe(0);
    expect(total(bagLoot(r.lost), 'bat_wing')).toBe(3);
    expect(r.banked.gold).toBe(20);
    expect(r.bag.slots).toEqual([]);
    expect(r.events.some((e) => e.t === 'caches_kept')).toBe(true);
  });

  it('a sprung mimic counts as opened and pays nothing to keep', () => {
    let r = testRun({ at: start, chests: [{ id: 1, kind: 'wooden', mimic: true, opened: false, x: start.x, y: start.y }] });
    r = { ...r, caches: startCacheFloor(undefined, 1, r.chests, null) };
    r = step(r, [], 100, seededRng(1));
    expect(r.caches).toMatchObject({ opened: 1, total: 1, kept: [] });
  });
});
