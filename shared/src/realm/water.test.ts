// WG4 WATER: the basin rule (closed basins hold water, a punch that opens one is refused), the codec round trip, the fish tiers (WG5).
import { describe, expect, it } from 'vitest';
import { decodeRealm, encodeChunk } from './codec.ts';
import { getCell, newGrid, R_AIR, R_LAVA, R_STONE, R_WATER, setCell } from './grid.ts';
import { placeRealmBlock, writeRealmCell } from './place.ts';
import { hitRealmBlock } from './punch.ts';
import { newRealm } from './state.ts';
import { flat, realmKit } from './testKit.ts';
import { bankWaterY, basinOf, changeLeaks, fillBucket, holdsWater, pourBucket, runoffAt, scoopTakes, waterBodyAt } from './water.ts';
import { realmWaterFlow } from './waterFlow.ts';
import { world2 } from './gen2/world.ts';
import { pondOf } from './pond.ts';
import { realmKey } from './state.ts';
import { REALM_BUCKET_CAP } from '../config/realmWater.ts';
import type { GameState } from '../gameState.ts';
import { catchValue, waterCatchTable, waterTierOf, WATER_TIERS } from './waterFish.ts';

/** A flat grid with a 2 x 1 hole dug in the grass at (4..5, 3, 4). */
function hole() {
  const g = flat();
  setCell(g, 4, 3, 4, R_AIR);
  setCell(g, 5, 3, 4, R_AIR);
  return g;
}

describe('the basin rule', () => {
  it('a line reaches the top water from the level of the feet to two blocks over it, never through the ground', () => {
    const g = hole();
    setCell(g, 4, 3, 4, R_WATER);
    expect([3, 4, 5, 6, 7].map((y) => bankWaterY(g, 4, 4, y))).toEqual([3, 3, 3, 3, null]);
    expect(bankWaterY(g, 6, 4, 4)).toBeNull();
    setCell(g, 4, 4, 4, R_STONE);
    expect(bankWaterY(g, 4, 4, 5)).toBeNull();
  });

  it('a dug hole is a closed basin; open air above the ground is not', () => {
    const g = hole();
    expect(basinOf(g, { x: 4, y: 3, z: 4 }).ok).toBe(true);
    expect(basinOf(g, { x: 4, y: 4, z: 4 }).ok).toBe(false);
  });

  it('a wall that holds water in cannot be punched; a wall of a dry hole can', () => {
    const g = hole();
    expect(holdsWater(g, { x: 6, y: 3, z: 4 })).toBe(false);
    setCell(g, 4, 3, 4, R_WATER);
    // breaking x 6 only widens the closed hole (x 7 is still grass): allowed
    expect(holdsWater(g, { x: 6, y: 3, z: 4 })).toBe(false);
    expect(holdsWater(g, { x: 3, y: 3, z: 4 })).toBe(false);
    // a hole by the edge of the flat land: its outer wall (x 9) holds the water in (x 10 has nothing under it)
    setCell(g, 8, 3, 4, R_WATER);
    expect(holdsWater(g, { x: 9, y: 3, z: 4 })).toBe(true);
    expect(holdsWater(g, { x: 4, y: 2, z: 4 })).toBe(true);
    expect(holdsWater(g, { x: 8, y: 3, z: 8 })).toBe(false);
  });

  it('scooping the lower cell under a higher level leaks; the top is fine', () => {
    const g = flat();
    setCell(g, 4, 3, 4, R_AIR);
    setCell(g, 4, 2, 4, R_AIR);
    setCell(g, 4, 2, 4, R_WATER);
    setCell(g, 4, 3, 4, R_WATER);
    expect(changeLeaks(g, { x: 4, y: 3, z: 4 }, R_AIR)).toBe(false);
    expect(getCell(g, 4, 3, 4)).toBe(R_WATER); // put back
  });

  it('a water body counts surface columns, depth and natural', () => {
    const g = hole();
    setCell(g, 4, 3, 4, R_WATER);
    setCell(g, 5, 3, 4, R_WATER);
    const b = waterBodyAt({ water: ['4,3,4', '5,3,4'] }, g, { x: 4, y: 3, z: 4 })!;
    expect(b.surface.length).toBe(2);
    expect(b.depth).toBe(1);
    expect(b.natural).toBe(false);
  });
});

/** The cells of a stream without their level / falling marks. */
const at = (f: readonly { x: number; y: number; z: number; step: number }[]) => f.map(({ x, y, z, step }) => ({ x, y, z, step }));

describe('gen 2 runoff', () => {
  const land = newRealm(7, undefined, 2);
  it('runs five steps from natural water, toward the drop-off only, and drains only the disconnected side of a dam', () => {
    const g = newGrid(2, land.seed, land.size);
    for (let x = 0; x <= 12; x++) {
      setCell(g, x, 2, 0, R_STONE);
      setCell(g, x, 3, 1, R_STONE);
    }
    const line = (x: number) => ({ x, y: 3, z: 0, step: x });
    setCell(g, 0, 3, 0, R_WATER);
    expect(at(realmWaterFlow(g, land))).toEqual([1, 2, 3, 4, 5].map(line));
    expect(realmWaterFlow(g, land).map(c => c.level)).toEqual([5, 4, 3, 2, 1]); // thinner every block
    setCell(g, 8, 3, 0, R_WATER);
    setCell(g, 2, 3, 0, R_STONE);
    const streams = realmWaterFlow(g, land);
    // BIG-LAND-1b slope find: x 13 has nothing under it (4 blocks from x 9), so the x 8 spring runs only that way, never back to x 3.
    expect(streams.some(c => c.x >= 3 && c.x <= 7)).toBe(false);
    expect(at(streams.filter(c => c.x > 8))).toEqual([9, 10, 11, 12, 13].map(x => ({ x, y: 3, z: 0, step: x - 8 })));
    expect(streams.some(c => c.x === 2)).toBe(false);
    expect(new Set(streams.map(c => c.x)).size).toBe(streams.length);
    setCell(g, 8, 3, 0, R_AIR);
    expect(at(realmWaterFlow(g, land))).toEqual([line(1)]);
  });

  it('falls before spreading, spends the same budget downhill and avoids lava and planted cells', () => {
    const g = newGrid(2, land.seed, land.size);
    setCell(g, 5, 6, 5, R_WATER);
    setCell(g, 5, 1, 5, R_STONE);
    setCell(g, 6, 2, 5, R_LAVA);
    setCell(g, 4, 1, 5, R_STONE);
    const plants = { '4,1,5': { seed: 'turnip_seed' as const, plantedAt: 0, readyAt: 100 } };
    const stream = realmWaterFlow(g, { plants });
    expect(stream).toHaveLength(6);
    expect(at(stream.slice(0, 4))).toEqual([5, 4, 3, 2].map(y => ({ x: 5, y, z: 5, step: 6 - y })));
    expect(stream.slice(0, 4).every(c => c.falling)).toBe(true);
    expect(at(stream.slice(4))).toEqual(expect.arrayContaining([{ x: 5, y: 2, z: 4, step: 5 }, { x: 5, y: 2, z: 6, step: 5 }]));
  });

  it('breaches a poured basin, restores the stream on decode and lets the player dam it or reclaim the one bucket', () => {
    const { s, g } = realmKit({ stone: 1 }, 2);
    const source = { x: 35, y: g.h - 3, z: 35 };
    const bank = { ...source, x: source.x + 1 };
    let realm = s.realm;
    for (const [dx, dy, dz] of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [1, 0, 1]] as const) {
      realm = writeRealmCell(realm, g, { x: source.x + dx, y: source.y + dy, z: source.z + dz }, 't:dirt');
    }
    const poured = pourBucket({ ...s, player: { ...s.player, gear: [...s.player.gear, 'bucket'] }, realm: { ...realm, bucket: 1 } }, g, source, null, 0);
    if (!poured.ok) throw new Error(poured.problem);
    expect(realmWaterFlow(g, poured.state.realm)).not.toContainEqual(expect.objectContaining(bank));
    let state = poured.state;
    for (let i = 1; i <= 5; i++) {
      const hit = hitRealmBlock(state, g, bank, i * 1000, (i - 1) * 1000, () => 0.5, null);
      if (!hit.ok) throw new Error(hit.problem);
      state = hit.state;
      if (hit.kind === 'broken') break;
    }
    const stream = realmWaterFlow(g, state.realm);
    expect(at(stream)).toContainEqual({ ...bank, step: 1 });
    expect(at(stream)).toContainEqual({ ...bank, y: bank.y - 1, step: 2 });
    expect(getCell(g, bank.x, bank.y, bank.z)).toBe(R_AIR);
    expect(waterBodyAt(state.realm, g, source)?.surface).toEqual([source]);
    // BUCKET 18 DEC: the stream itself (or its bed) is never scooped: only its source.
    expect(fillBucket(state, g, bank, null)).toEqual({ ok: false, problem: 'running_water' });
    expect(fillBucket(state, g, { ...bank, y: bank.y - 1 }, null)).toEqual({ ok: false, problem: 'running_water' });
    const loaded = decodeRealm(state.realm);
    expect(realmWaterFlow(loaded, state.realm)).toEqual(stream);
    const dam = placeRealmBlock(state, g, { ...bank, z: bank.z + 1, n: [0, 0, -1] }, 'stone', 6000, null);
    if (!dam.ok) throw new Error(dam.problem);
    expect(realmWaterFlow(g, dam.state.realm)).not.toContainEqual(expect.objectContaining(bank));
    const scooped = fillBucket(state, loaded, source, null);
    if (!scooped.ok) throw new Error(scooped.problem);
    expect(scooped.state.realm).toMatchObject({ water: [], bucket: 1 });
    expect(realmWaterFlow(loaded, scooped.state.realm)).not.toContainEqual(expect.objectContaining(bank));
  });
});

describe('BUCKET 18 DEC: what a scoop takes', () => {
  /** A gen 2 land with a bucket (empty) and every natural body (one cell each, surface size). */
  function land(seed: number) {
    const { s } = realmKit({ stone: 1 }, 2);
    const realm = newRealm(seed, undefined, 2);
    const state: GameState = { ...s, player: { ...s.player, gear: [...s.player.gear, 'bucket'] }, realm: { ...realm, bucket: 0 } };
    const g = decodeRealm(state.realm);
    const bodies: { at: { x: number; y: number; z: number }; surface: number; capped: boolean }[] = [];
    const seen = new Set<string>();
    for (let i = g.cells.indexOf(R_WATER); i >= 0; i = g.cells.indexOf(R_WATER, i + 1)) {
      const at = { x: i % g.w, z: Math.floor(i / g.w) % g.d, y: Math.floor(i / (g.w * g.d)) };
      if (seen.has(realmKey(at))) continue;
      const b = waterBodyAt(state.realm, g, at)!;
      for (const k of b.cells) seen.add(k);
      bodies.push({ at, surface: b.surface.length, capped: b.capped });
    }
    return { state, g, bodies };
  }

  it('a small natural puddle really goes: the cell is air, saved in the chunk diff, and the bucket is full', () => {
    const { state, g, bodies } = land(123);
    const well = world2(123).sites.find((s) => s.kind === 'well')!.plot;
    const puddle = bodies.find((b) => b.surface === 1 && !(b.at.x >= well.x0 && b.at.x < well.x0 + well.w && b.at.z >= well.z0 && b.at.z < well.z0 + well.d));
    expect(puddle).toBeDefined();
    const at = puddle!.at;
    expect(scoopTakes(state.realm, g, at)).toBe('puddle');
    const res = fillBucket(state, g, at, null);
    if (!res.ok) throw new Error(res.problem);
    expect(res).toMatchObject({ natural: false, puddle: true });
    expect(res.state.realm.bucket).toBe(REALM_BUCKET_CAP);
    expect(res.state.realm.water ?? []).toEqual([]);
    expect(getCell(g, at.x, at.y, at.z)).toBe(R_AIR);
    expect(getCell(decodeRealm(res.state.realm), at.x, at.y, at.z)).toBe(R_AIR); // saved: the reload keeps it gone
    // Poured back it is a made cell like any other, and scooped again.
    const back = pourBucket(res.state, g, at, null, 0);
    if (!back.ok) throw new Error(back.problem);
    expect(scoopTakes(back.state.realm, g, at)).toBe('placed');
  });

  it('the well, the W6 pond and big water (lake, sea) never run out', () => {
    const { state, g, bodies } = land(123);
    const well = world2(123).sites.find((s) => s.kind === 'well')!.plot;
    const wellCell = bodies.find((b) => b.at.x >= well.x0 && b.at.x < well.x0 + well.w && b.at.z >= well.z0 && b.at.z < well.z0 + well.d)!.at;
    const pond = pondOf(state.realm);
    const pondCell = { x: pond.x0, y: pond.level, z: pond.z0 };
    const sea = bodies.find((b) => b.capped)!.at;
    for (const c of [wellCell, pondCell, sea]) {
      expect(getCell(g, c.x, c.y, c.z)).toBe(R_WATER);
      expect(scoopTakes(state.realm, g, c)).toBeNull();
      const res = fillBucket(state, g, c, null);
      if (!res.ok) throw new Error(res.problem);
      expect(res.natural).toBe(true);
      expect(res.state.realm.bucket).toBe(REALM_BUCKET_CAP);
      expect(getCell(g, c.x, c.y, c.z)).toBe(R_WATER);
      expect(res.state.realm.chunks).toEqual(state.realm.chunks);
    }
  });

  it('runoffAt is gen 2 only', () => {
    const g = hole();
    setCell(g, 4, 3, 4, R_WATER);
    expect(runoffAt(g, { water: ['4,3,4'], plants: {} }, { x: 5, y: 3, z: 4 })).toBe(false);
  });
});

describe('codec (placed water saved as keys, never as a palette index)', () => {
  it('round trip: the diff stores air, decode lays the water back', () => {
    const realm = newRealm(7);
    const g = decodeRealm(realm);
    const X = g.x0 + 3;
    const Z = g.z0 + 3;
    let ground = 1;
    while (getCell(g, X, ground + 1, Z) !== R_AIR) ground++;
    setCell(g, X, ground, Z, R_AIR);
    const chunk = encodeChunk(g, Math.floor(X / 16), Math.floor(Z / 16));
    setCell(g, X, ground, Z, R_WATER);
    expect(encodeChunk(g, Math.floor(X / 16), Math.floor(Z / 16))).toBe(chunk);
    const back = decodeRealm({ ...realm, chunks: chunk ? { [`${Math.floor(X / 16)},${Math.floor(Z / 16)}`]: chunk } : {}, water: [`${X},${ground},${Z}`] });
    expect(getCell(back, X, ground, Z)).toBe(R_WATER);
  });
});

describe('WG5 fish tiers', () => {
  it('a puddle holds no fish; legendary only in natural water', () => {
    expect(waterTierOf({ surface: 5, depth: 1, natural: false })).toBeNull();
    expect(waterTierOf({ surface: 6, depth: 1, natural: false })?.id).toBe('small_pond');
    expect(waterTierOf({ surface: 60, depth: 3, natural: false })?.id).toBe('big_pond');
    expect(waterTierOf({ surface: 60, depth: 1, natural: true })?.id).toBe('wild');
    for (const t of WATER_TIERS) if (!t.naturalOnly) expect(t.ranks).not.toContain('legendary');
  });

  it('every table adds up to 1 and made tiers are worth less per catch than wild water', () => {
    const wild = catchValue(waterCatchTable(WATER_TIERS.find((t) => t.id === 'wild')!));
    for (const t of WATER_TIERS) {
      const tab = waterCatchTable(t);
      expect(tab.reduce((a, l) => a + l.chance, 0)).toBeCloseTo(1, 9);
      expect(catchValue(tab)).toBeLessThanOrEqual(wild + 1e-9);
    }
  });
});
