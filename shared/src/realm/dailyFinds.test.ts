// LW3 DAILY WILD FINDS: fixed seeded spots, 3 a UTC day apart from each other, fixed bundles as drops, decor shuffle-bag, 0 gems, no SAVE bump.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DAILY_FINDS_DAY_SPACING, DAILY_FINDS_DECOR_EVERY, DAILY_FINDS_PER_DAY, DAILY_FINDS_SPOTS, DAILY_FINDS_SPOTS_MIN } from '../config/realmLife.ts';
import { getFurnitureType } from '../furniture.ts';
import { applyChange } from '../ledger.ts';
import { isMaterialId } from '../materials.ts';
import { readSave, toSaveText } from '../save.ts';
import { repairState } from '../saveRepair.ts';
import type { GameState } from '../gameState.ts';
import { claimDailyFind, dailyFindAt, dailyFinds, dailyFindsView, FIND_DECOR, FIND_KINDS, findBundle, findDecor, findSpots, utcDay } from './dailyFinds.ts';
import { forageSpots } from './forage.ts';
import { world2 } from './gen2/world.ts';
import { newRealm } from './state.ts';
import { realmKit } from './testKit.ts';

const seeds = Array.from({ length: 200 }, (_, i) => i * 7919 + 3);
const DAY = utcDay(Date.UTC(2026, 11, 4, 12));
const atDay = (d: number): number => d * 86_400_000 + 3_600_000;
const inRect = (r: { x0: number; z0: number; w: number; d: number }, x: number, z: number): boolean => x >= r.x0 && x < r.x0 + r.w && z >= r.z0 && z < r.z0 + r.d;

function island(seed: number): GameState {
  const { s } = realmKit(undefined, 2);
  return { ...s, realm: newRealm(seed, undefined, 2) };
}

describe('find spots (fixed per island)', () => {
  it('gen 1 has none; gen 2 has 12..24 deterministic spots on dry wild land, never on the claim, a plot, a path, water, a tree or a forage patch', () => {
    expect(findSpots(1, 5)).toEqual([]);
    expect(dailyFinds(1, 5, DAY)).toEqual([]);
    for (const seed of seeds.slice(0, 40)) {
      const a = findSpots(2, seed);
      expect(a.length, `seed ${seed}`).toBeGreaterThanOrEqual(DAILY_FINDS_SPOTS_MIN);
      expect(a.length).toBeLessThanOrEqual(DAILY_FINDS_SPOTS);
      expect(findSpots(2, seed)).toEqual(a);
      const w = world2(seed);
      const forage = forageSpots(2, seed);
      const trees = new Set(w.trees.map((t) => `${t.x},${t.z}`));
      for (const p of a) {
        const i = p.z * w.w + p.x;
        expect(w.surface[i]).toBe(1);
        expect(w.water[i]).toBe(0);
        expect(w.path[i]).toBe(0);
        expect(p.y).toBe(w.top[i]);
        expect(trees.has(p.id)).toBe(false);
        for (const r of [w.claim, w.tavern, w.pond, w.shaft, w.field, ...w.sites.map((s) => s.plot)]) expect(inRect(r, p.x, p.z), `${seed} ${p.id}`).toBe(false);
        expect(forage.some((f) => Math.max(Math.abs(f.x - p.x), Math.abs(f.z - p.z)) <= 1)).toBe(false);
      }
    }
  });
  it('the three kinds all occur over the islands', () => {
    const kinds = new Set(seeds.slice(0, 20).flatMap((s) => findSpots(2, s).map((p) => p.kind)));
    expect([...kinds].sort()).toEqual(['crate', 'glint', 'nest']);
  });
});

describe('the day picks (seed + UTC day)', () => {
  it(`over 200 seeds: ${DAILY_FINDS_PER_DAY} finds a day, at least ${DAILY_FINDS_DAY_SPACING} columns apart, same in = same out, day N differs from N + 1`, () => {
    for (const seed of seeds) {
      for (const d of [DAY, DAY + 1, DAY + 2]) {
        const a = dailyFinds(2, seed, d);
        expect(a.length, `seed ${seed} day ${d}`).toBe(DAILY_FINDS_PER_DAY);
        expect(dailyFinds(2, seed, d)).toEqual(a);
        for (let i = 0; i < a.length; i++)
          for (let j = i + 1; j < a.length; j++) expect(Math.max(Math.abs(a[i]!.x - a[j]!.x), Math.abs(a[i]!.z - a[j]!.z))).toBeGreaterThanOrEqual(DAILY_FINDS_DAY_SPACING);
        const ids = new Set(findSpots(2, seed).map((p) => p.id));
        expect(a.every((p) => ids.has(p.id))).toBe(true);
      }
    }
  });
  it('day N never gives the same set as day N + 1 (property, any day, a few islands)', () => {
    const few = seeds.slice(0, 6);
    fc.assert(
      fc.property(fc.constantFrom(...few), fc.integer({ min: 0, max: 60_000 }), (seed, d) => {
        const a = dailyFinds(2, seed, d).map((p) => p.id).sort().join('|');
        const b = dailyFinds(2, seed, d + 1).map((p) => p.id).sort().join('|');
        return a !== b;
      }),
      { numRuns: 400 },
    );
  });
  it('every spot of an island comes up within a few weeks (nothing is lost for ever)', () => {
    const seed = seeds[3]!;
    const seen = new Set<string>();
    for (let d = DAY; d < DAY + 60; d++) for (const p of dailyFinds(2, seed, d)) seen.add(p.id);
    expect(seen.size).toBe(findSpots(2, seed).length);
  });
});

describe('bundles and decor', () => {
  it('every bundle item is an existing material; every decor piece is an existing common piece', () => {
    for (const k of FIND_KINDS) {
      expect(k.bundles.length).toBeGreaterThan(0);
      for (const b of k.bundles) for (const [id, n] of Object.entries(b)) expect(isMaterialId(id) && Number.isInteger(n) && n > 0, `${k.id} ${id}`).toBe(true);
    }
    for (const id of FIND_DECOR) expect(getFurnitureType(id).rank).toBe('common');
  });
  it('a bundle is fixed by seed + day + spot', () => {
    const seed = seeds[1]!;
    const p = dailyFinds(2, seed, DAY)[0]!;
    expect(findBundle(seed, DAY, p)).toEqual(findBundle(seed, DAY, p));
    const list = FIND_KINDS.find((k) => k.id === p.kind)!.bundles;
    expect(list).toContainEqual(findBundle(seed, DAY, p));
  });
  it(`decor only on every ${DAILY_FINDS_DECOR_EVERY}th find, and no repeat before the whole list has come (shuffle-bag property)`, () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.integer({ min: 0, max: 20 }), (seed, pass) => {
        const L = FIND_DECOR.length;
        for (let n = 1; n < DAILY_FINDS_DECOR_EVERY; n++) if (findDecor(seed, n) !== null) return false;
        const got: string[] = [];
        for (let j = pass * L; j < (pass + 1) * L; j++) got.push(findDecor(seed, (j + 1) * DAILY_FINDS_DECOR_EVERY)!);
        return new Set(got).size === L;
      }),
      { numRuns: 200 },
    );
  });
});

describe('digging up a find', () => {
  it('one ledger entry, 0 gems / gold, the bundle pops as drops on the spot, taken once a day, open again as new spots tomorrow', () => {
    const s0 = island(seeds[2]!);
    const at = atDay(DAY);
    const [p] = dailyFinds(2, s0.realm.seed, DAY);
    expect(dailyFindAt(s0, at, { x: p!.x, y: p!.y + 1, z: p!.z })?.id).toBe(p!.id);
    const r = claimDailyFind(s0, p!.id, at);
    if (!r.ok) throw new Error(r.problem);
    expect(r.state.player.wallet).toEqual(s0.player.wallet);
    const entries = r.state.ledger.slice(s0.ledger.length);
    expect(entries.map((e) => e.reason)).toEqual(['wild_find']);
    expect(entries[0]!.gemsDelta ?? 0).toBe(0);
    expect(entries[0]!.goldDelta).toBe(0);
    const dropped: Record<string, number> = {};
    for (const d of r.state.realm.drops.slice(s0.realm.drops.length)) {
      dropped[d.item] = (dropped[d.item] ?? 0) + d.qty;
      expect(d.lvl).toBe(p!.y + 1);
      expect(d.from).toBe('wild_find');
    }
    expect(dropped).toEqual(r.items);
    expect(r.state.realm.dailyFinds).toEqual({ day: DAY, taken: [p!.id], count: 1 });
    expect(claimDailyFind(r.state, p!.id, at + 1000)).toEqual({ ok: false, problem: 'taken' });
    expect(dailyFindsView(r.state, at).map((v) => v.spot.id)).not.toContain(p!.id);
    expect(dailyFindsView(r.state, at)).toHaveLength(DAILY_FINDS_PER_DAY - 1);
    // tomorrow: the saved day is old, so all of tomorrow's finds are open
    expect(dailyFindsView(r.state, atDay(DAY + 1))).toHaveLength(DAILY_FINDS_PER_DAY);
    // not one of today's spots
    const other = findSpots(2, s0.realm.seed).find((q) => !dailyFinds(2, s0.realm.seed, DAY).some((t) => t.id === q.id))!;
    expect(claimDailyFind(s0, other.id, at)).toEqual({ ok: false, problem: 'no_find' });
  });
  it(`the ${DAILY_FINDS_DECOR_EVERY}th find ever adds one decor piece through the same entry`, () => {
    let s = island(seeds[4]!);
    let decor: string | null = null;
    let d = DAY;
    for (let n = 1; n <= DAILY_FINDS_DECOR_EVERY; d++) {
      for (const p of dailyFinds(2, s.realm.seed, d)) {
        if (n > DAILY_FINDS_DECOR_EVERY) break;
        const before = s.items.length;
        const r = claimDailyFind(s, p.id, atDay(d));
        if (!r.ok) throw new Error(r.problem);
        expect(r.state.items.length - before).toBe(r.decor ? 1 : 0);
        if (n < DAILY_FINDS_DECOR_EVERY) expect(r.decor).toBeNull();
        decor = r.decor;
        s = r.state;
        n++;
      }
    }
    expect(decor).toBe(findDecor(s.realm.seed, DAILY_FINDS_DECOR_EVERY));
    expect(s.realm.dailyFinds!.count).toBe(DAILY_FINDS_DECOR_EVERY);
  });
  it('a gen 1 land refuses', () => {
    const { s } = realmKit();
    expect(claimDailyFind(s, '1,1', atDay(DAY))).toEqual({ ok: false, problem: 'no_find' });
    expect(dailyFindsView(s, atDay(DAY))).toEqual([]);
  });
});

describe('the save (optional realm.dailyFinds, no SAVE bump)', () => {
  it('round-trips; an old save without it loads; repair keeps a good record', () => {
    const s0 = island(seeds[5]!);
    const p = dailyFinds(2, s0.realm.seed, DAY)[0]!;
    const r = claimDailyFind(s0, p.id, atDay(DAY));
    if (!r.ok) throw new Error(r.problem);
    const back = readSave(toSaveText(r.state, 5));
    if (!back.ok) throw new Error(back.problem);
    expect(back.state.realm.dailyFinds).toEqual(r.state.realm.dailyFinds);
    const old = readSave(toSaveText(s0, 5));
    if (!old.ok) throw new Error(old.problem);
    expect(old.state.realm.dailyFinds).toBeUndefined();
    expect(dailyFindsView(old.state, atDay(DAY))).toHaveLength(DAILY_FINDS_PER_DAY);
    const fixed = repairState(JSON.parse(JSON.stringify(applyChange(r.state, { reason: 'debug' }, 0))), true);
    expect((fixed.state as GameState).realm.dailyFinds).toEqual(r.state.realm.dailyFinds);
  });
  it('repair drops a broken record (then nothing counts as taken today)', () => {
    const s0 = island(seeds[5]!);
    const broken = { ...s0, realm: { ...s0.realm, dailyFinds: { day: 'x', taken: 5 } } };
    const fixed = repairState(JSON.parse(JSON.stringify(broken)), true);
    expect((fixed.state as GameState).realm.dailyFinds).toBeUndefined();
    expect(fixed.dropped).toBeGreaterThanOrEqual(1);
  });
});
