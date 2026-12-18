// BIG-LAND-4 SLICE 1 WILD FINDS: seeded spots by biome, a punch takes one as a block drop, regrow, the mushroom ring. Never gems or gold.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { getBlockType, isBlockId } from '../blockTypes.ts';
import { WILD_FINDS_DOOR_GAP, WILD_FINDS_REGROW_MS, WILD_FINDS_SPACING, WILD_RING_R } from '../config/realmWild.ts';
import type { GameState } from '../gameState.ts';
import { isMaterialId } from '../materials.ts';
import { packPool } from '../packs.ts';
import { repairState } from '../saveRepair.ts';
import { isWildFindId, WILD_FIND_BLOCKS, WILD_FIND_DEFS, WILD_RING } from '../wildFindTypes.ts';
import { decodeRealm } from './codec.ts';
import { findSpots } from './dailyFinds.ts';
import { world2 } from './gen2/world.ts';
import { R_AIR, setCell } from './grid.ts';
import { lanternSpots } from './lanternHunt.ts';
import { newRealm } from './state.ts';
import { always, realmKit } from './testKit.ts';
import {
  inMushroomRing,
  mushroomRing,
  takeWildFind,
  visitMushroomRing,
  wildBiomeAt,
  wildFindAt,
  wildFindSpots,
  wildFindsView,
  wildLeftMs,
} from './wildFinds.ts';

const seeds = Array.from({ length: 12 }, (_, i) => i * 7919 + 3);
const T = 1_800_000_000_000;

function island(seed: number): GameState {
  const { s } = realmKit(undefined, 2);
  return { ...s, realm: newRealm(seed, undefined, 2) };
}

describe('BIG-LAND-4 wild finds: data', () => {
  it('every find is a block: not in the catalog, not in a pack, no seed (no splice pool moves), placeable in rooms', () => {
    for (const b of WILD_FIND_BLOCKS) {
      expect(isBlockId(b.id)).toBe(true);
      expect(isMaterialId(b.id)).toBe(true);
      const t = getBlockType(b.id);
      expect(t.inCatalog).toBe(false);
      expect(t.seedId).toBeNull();
      expect(t.placeIn).toContain('hotel');
    }
    const pack = new Set(packPool('blocks').map((e) => e.id));
    for (const b of WILD_FIND_BLOCKS) expect(pack.has(b.id)).toBe(false);
  });

  it('three biomes of 4 to 5 finds, mostly common, each with a rare one; the ring gift is a rare find', () => {
    for (const biome of ['meadow', 'shore', 'highland'] as const) {
      const list = WILD_FIND_DEFS.filter((f) => f.biome === biome);
      expect(list.length).toBeGreaterThanOrEqual(4);
      expect(list.filter((f) => f.rank === 'rare').length).toBe(1);
      const total = list.reduce((s, f) => s + f.weight, 0);
      const rare = list.filter((f) => f.rank === 'rare').reduce((s, f) => s + f.weight, 0);
      expect(rare / total).toBeLessThan(0.1);
    }
    expect(isWildFindId(WILD_RING.gift)).toBe(true);
    expect(getBlockType(WILD_RING.gift).rank).toBe('rare');
    for (const f of WILD_FIND_DEFS) if (f.extra) expect(isMaterialId(f.extra.item), f.extra.item).toBe(true);
  });
});

describe('BIG-LAND-4 wild finds: spots', () => {
  it('gen 1 has none; gen 2 gives the same sorted spots every time, on dry land of their biome, apart, away from home', () => {
    expect(wildFindSpots(1, 5)).toEqual([]);
    expect(mushroomRing(1, 5)).toBeNull();
    for (const seed of seeds) {
      const a = wildFindSpots(2, seed);
      expect(a).toBe(wildFindSpots(2, seed));
      expect(a.length).toBeGreaterThan(30);
      const w = world2(seed);
      for (const p of a) {
        expect(w.surface[p.z * w.w + p.x]).toBe(1);
        expect(w.path[p.z * w.w + p.x]).toBe(0);
        expect(wildBiomeAt(w, p.x, p.z)).toBe(p.biome);
        expect(WILD_FIND_DEFS.find((f) => f.id === p.kind)?.biome).toBe(p.biome);
        expect(Math.hypot(p.x - w.door.x, p.z - w.door.z)).toBeGreaterThanOrEqual(WILD_FINDS_DOOR_GAP);
        expect(w.trees.some((t) => t.x === p.x && t.z === p.z)).toBe(false);
      }
      for (let i = 0; i < a.length; i++)
        for (let j = i + 1; j < a.length; j++) expect(Math.max(Math.abs(a[i]!.x - a[j]!.x), Math.abs(a[i]!.z - a[j]!.z))).toBeGreaterThanOrEqual(WILD_FINDS_SPACING);
      const busy = [...findSpots(2, seed), ...lanternSpots(2, seed)];
      for (const p of a) for (const b of busy) expect(Math.max(Math.abs(p.x - b.x), Math.abs(p.z - b.z))).toBeGreaterThan(1);
    }
  });

  it('over 12 islands every biome grows, and some rare finds stand somewhere', () => {
    const all = seeds.flatMap((s) => wildFindSpots(2, s));
    for (const b of ['meadow', 'shore', 'highland']) expect(all.some((p) => p.biome === b), b).toBe(true);
    const rares = all.filter((p) => getBlockType(p.kind).rank === 'rare').length;
    expect(rares).toBeGreaterThan(0);
    expect(rares / all.length).toBeLessThan(0.12);
  });

  it('the mushroom ring is a flat grass circle away from home, and no find grows in or next to it', () => {
    let rings = 0;
    for (const seed of seeds) {
      const ring = mushroomRing(2, seed);
      if (!ring) continue;
      rings++;
      const w = world2(seed);
      expect(ring.cells.length).toBeGreaterThanOrEqual(8);
      for (const c of ring.cells) expect(w.top[c.z * w.w + c.x]).toBe(ring.y);
      for (const p of wildFindSpots(2, seed)) expect(Math.max(Math.abs(p.x - ring.x), Math.abs(p.z - ring.z))).toBeGreaterThan(WILD_RING_R + 1);
    }
    expect(rings).toBeGreaterThanOrEqual(seeds.length - 1);
  });
});

describe('BIG-LAND-4 wild finds: taking one', () => {
  const seed = seeds[2]!;

  it('a punch takes it: one block drop (+ the extra by chance), one wild_find entry, no gems or gold; it grows back later', () => {
    const s = island(seed);
    const g = decodeRealm(s.realm);
    const view = wildFindsView(s, g, T);
    expect(view.length).toBe(wildFindSpots(2, seed).length);
    const spot = view[0]!.spot;
    expect(wildFindAt(s, g, T, { x: spot.x, y: spot.y + 1, z: spot.z })?.id).toBe(spot.id);
    const r = takeWildFind(s, g, spot.id, T, always(0));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.items[spot.kind as never]).toBe(1);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.ledger.length).toBe(s.ledger.length + 1);
    expect(r.state.ledger.at(-1)!.reason).toBe('wild_find');
    const dropped = r.state.realm.drops.map((d) => d.item);
    expect(dropped).toContain(spot.kind);
    expect(r.state.realm.wild?.[spot.id]).toBe(T);
    expect(takeWildFind(r.state, g, spot.id, T + 1, always(0))).toEqual({ ok: false, problem: 'taken' });
    expect(wildFindsView(r.state, g, T + 1).some((v) => v.spot.id === spot.id)).toBe(false);
    expect(wildLeftMs(r.state.realm, spot.id, T + WILD_FINDS_REGROW_MS)).toBe(0);
    expect(wildFindsView(r.state, g, T + WILD_FINDS_REGROW_MS).some((v) => v.spot.id === spot.id)).toBe(true);
  });

  it('the extra item only comes with a low roll', () => {
    const s = island(seed);
    const g = decodeRealm(s.realm);
    const withExtra = wildFindSpots(2, seed).find((p) => WILD_FIND_DEFS.find((f) => f.id === p.kind)?.extra);
    if (!withExtra) return;
    const extra = WILD_FIND_DEFS.find((f) => f.id === withExtra.kind)!.extra!;
    const low = takeWildFind(s, g, withExtra.id, T, always(0));
    const high = takeWildFind(s, g, withExtra.id, T, always(0.99));
    expect(low.ok && low.items[extra.item as never]).toBe(1);
    expect(high.ok && high.items[extra.item as never]).toBeUndefined();
  });

  it('a dug ground block or a block built on top hides the find (it cannot be taken)', () => {
    const s = island(seed);
    const g = decodeRealm(s.realm);
    const spot = wildFindSpots(2, seed)[1]!;
    setCell(g, spot.x, spot.y, spot.z, R_AIR);
    expect(wildFindsView(s, g, T).some((v) => v.spot.id === spot.id)).toBe(false);
    expect(takeWildFind(s, g, spot.id, T, always(0))).toEqual({ ok: false, problem: 'no_find' });
  });

  it('the taken record keeps only spots still growing back; repair drops a broken record', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 3 }), (k) => {
        let s = island(seed);
        const g = decodeRealm(s.realm);
        const spots = wildFindSpots(2, seed);
        for (let i = 0; i <= k; i++) {
          const r = takeWildFind(s, g, spots[i]!.id, T + i * WILD_FINDS_REGROW_MS, always(0.5));
          if (r.ok) s = r.state;
        }
        expect(Object.keys(s.realm.wild ?? {})).toEqual([spots[k]!.id]);
      }),
      { numRuns: 4 },
    );
    const bad = island(seed);
    const broken = { ...bad, realm: { ...bad.realm, wild: { a: 'x' } as never, ringDay: 1.5 } };
    const fixed = repairState(JSON.parse(JSON.stringify(broken)), true);
    expect((fixed.state as GameState).realm.wild).toBeUndefined();
    expect((fixed.state as GameState).realm.ringDay).toBeUndefined();
    expect(fixed.dropped).toBeGreaterThanOrEqual(2);
  });
});

describe('BIG-LAND-4 the mushroom ring', () => {
  const seed = seeds.find((s) => mushroomRing(2, s) !== null)!;

  it('standing in the middle asks once a UTC day; a low roll leaves the fairy cap as a drop, never gems or gold', () => {
    const s = island(seed);
    const ring = mushroomRing(2, seed)!;
    const body = { x: ring.x + 0.5, y: ring.y + 1, z: ring.z + 0.5 };
    expect(inMushroomRing(ring, body)).toBe(true);
    expect(inMushroomRing(ring, { ...body, x: ring.x + WILD_RING_R + 0.5 })).toBe(false);
    const out = visitMushroomRing(s, { ...body, x: body.x + 10 }, T, always(0));
    expect(out).toEqual({ state: s, inRing: false, gift: null });
    const r = visitMushroomRing(s, body, T, always(0));
    expect(r.gift).toBe(WILD_RING.gift);
    expect(r.state.realm.drops.some((d) => d.item === WILD_RING.gift)).toBe(true);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    const again = visitMushroomRing(r.state, body, T + 60_000, always(0));
    expect(again.gift).toBeNull();
    expect(again.state).toBe(r.state);
    const miss = visitMushroomRing(s, body, T, always(0.99));
    expect(miss.gift).toBeNull();
    expect(miss.inRing).toBe(true);
    expect(miss.state.realm.ringDay).toBe(Math.floor(T / 86_400_000));
    expect(visitMushroomRing(r.state, body, T + 86_400_000, always(0)).gift).toBe(WILD_RING.gift);
  });
});
