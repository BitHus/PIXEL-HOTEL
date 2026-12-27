// GEN 4, THE WILD WORLDS: five kinds by seed; a safe arrival, a landmark you see from it, a find you can walk to, water that stays put;
// nothing of the home land on it. The golden hashes pin the generator: a change of the terrain needs a new generator number.
import { describe, expect, it } from 'vitest';
import { REALM_GROUND_Y as GY, REALM_H } from '../../config/realm.ts';
import { withBasicTools } from '../../toolNeed.ts';
import { getMaterialType } from '../../materials.ts';
import { starterSeeds } from '../../balance.ts';
import { chunksOf, decodeRealm, encodeChunk, newRealmTerrain, startSizeOf } from '../codec.ts';
import { dailyFinds } from '../dailyFinds.ts';
import { forageSpots } from '../forage.ts';
import { gardenGateColumn, shaftEntrance } from '../landEntrance.ts';
import { realmPiecesStanding } from '../gen2/land.ts';
import { cell2 } from '../gen2/world.ts';
import { needsGraniteVeins } from '../granite.ts';
import { basePaletteOf, getCell, islandGen, isSolid, kindOf, R_AIR, R_LAVA, R_WATER, REALM_BASE_PALETTE_2, topSolid } from '../grid.ts';
import { realmLandmarks } from '../landmarks.ts';
import { lanternSpots } from '../lanternHunt.ts';
import { naturalLand } from '../naturalLand.ts';
import { placeRealmBlock } from '../place.ts';
import { inWilds, protectedPlot, tavernPlot } from '../plots.ts';
import { pondOf } from '../pond.ts';
import { hitRealmBlock } from '../punch.ts';
import { newRealm } from '../state.ts';
import { baseCell, findSpawn } from '../terrain.ts';
import { always, realmKit } from '../testKit.ts';
import { chopRealmTree, realmTrees, realmTreeTrunkCells } from '../trees.ts';
import { giveBasicTools } from '../../toolNeed.ts';
import { findRealmPath, setRealmTrunks, standable, steps } from '../walk.ts';
import { regionAt } from '../water.ts';
import { realmWaterFlow } from '../waterFlow.ts';
import { mushroomRing, wildFindSpots } from '../wildFinds.ts';
import { GEN4_FIND, GEN4_FIND_MIN, WORLD_KINDS, type WorldKind } from './config.ts';
import { type World4, world4, worldFindOf, worldKindOf } from './world.ts';

const SEEDS = Array.from({ length: 250 }, (_, i) => (i * 7919 + 3) >>> 0);
/** The world of a seed and the blocks at and round its find (baseCell), made once for all tests here (world4 itself keeps only the last few). Read only. */
interface Kept {
  w: World4;
  find: number;
  cap: number;
  ring: number[];
}
const kept = new Map<number, Kept>();
const keptAt = (s: number): Kept => {
  let k = kept.get(s);
  if (!k) {
    const w = world4(s);
    const f = w.find;
    k = { w, find: baseCell(4, s, f.x, f.y, f.z), cap: baseCell(4, s, f.x, f.y + 1, f.z), ring: ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([dx, dz]) => baseCell(4, s, f.x + dx, f.y, f.z + dz)) };
    kept.set(s, k);
  }
  return k;
};
const firstOf = (k: WorldKind): number => {
  for (let s = 1; ; s++) if (worldKindOf(s) === k) return s;
};

/** FNV-1a over every cell, then the trees and the find. */
function worldHash(seed: number): string {
  const w = world4(seed);
  let h = 0x811c9dc5;
  const eat = (v: number): void => {
    h = Math.imul(h ^ v, 0x01000193) >>> 0;
  };
  for (let y = 0; y < REALM_H; y++) for (let z = 0; z < w.d; z++) for (let x = 0; x < w.w; x++) eat(cell2(w, x, y, z));
  for (const t of w.trees) for (const v of [t.x, t.y, t.z, t.kind.length]) eat(v);
  for (const v of [w.find.x, w.find.y, w.find.z, w.door.x, w.door.z]) eat(v);
  return h.toString(16).padStart(8, '0');
}

/** Landmark blocks in a 360 x 780 picture round the arrival at zoom 1 in the first camera view, with nothing between them and the camera. */
function seenFromArrival(w: World4): number {
  const y0 = w.top[w.door.z * w.w + w.door.x]! + 1.8;
  const trees = new Set(w.trees.map((t) => `${t.x},${t.z}`));
  let n = 0;
  for (const c of w.landmark.cells) {
    const dx = c.x - w.door.x;
    const dz = c.z - w.door.z;
    const right = (dx - dz) * Math.SQRT1_2;
    const up = (c.y + 0.5 - y0) * 0.866 - (dx + dz) * Math.SQRT1_2 * 0.5;
    if (Math.abs(right) > (7 * 360) / 780 || Math.abs(up) > 7) continue;
    let clear = true;
    for (let t = 1; t < 40 && clear; t += 0.5) {
      const x = Math.floor(c.x + 0.5 + t * 0.612);
      const y = Math.floor(c.y + 0.5 + t * 0.5);
      const z = Math.floor(c.z + 0.5 + t * 0.612);
      if (y >= REALM_H) break;
      const g = x < w.w && z < w.d ? w.top[z * w.w + x]! : 0;
      if (cell2(w, x, y, z) !== R_AIR || (trees.has(`${x},${z}`) && y > g && y <= g + 4)) clear = false;
    }
    if (clear) n++;
  }
  return n;
}

describe('gen 4: the wild worlds', { timeout: 240_000 }, () => {
  it('GOLDEN HASH per kind: gen 4 never changes once worlds are saved with it', () => {
    expect(Object.fromEntries(WORLD_KINDS.map((k) => [k, worldHash(firstOf(k))]))).toEqual({ island: '697708de', valley: 'bba147b7', marsh: 'f205f5e6', heights: '9a4f9684', dunes: '26bbb121' });
  });

  it('the seed alone picks the kind (seed % 5: worlds.ts offerSeeds counts on it) and all five are about as common', () => {
    expect([0, 1, 2, 3, 4, 5, 0xffffffff].map(worldKindOf)).toEqual([...WORLD_KINDS, 'island', 'island']);
    const n = new Map<WorldKind, number>();
    for (let s = 0; s < 5000; s++) n.set(worldKindOf(s), (n.get(worldKindOf(s)) ?? 0) + 1);
    for (const k of WORLD_KINDS) expect(n.get(k) ?? 0, k).toBeGreaterThan(850);
    expect(world4(77).kind).toBe(worldKindOf(77));
    expect(worldHash(4242)).toBe(worldHash(4242));
  });

  it('250 seeds: the check pass holds, a safe arrival, the landmark in the first view, no lava, every bank closed', () => {
    const least = new Map<WorldKind, number>();
    for (const s of SEEDS) {
      const { w } = keptAt(s);
      const name = `${w.kind} ${s}`;
      expect(w.check, name).toEqual({ unreachable: [], lavaNearHome: false });
      const y = w.top[w.door.z * w.w + w.door.x]!;
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++) {
          if (dx * dx + dz * dz > 9) continue;
          const x = w.door.x + dx;
          const z = w.door.z + dz;
          if (w.top[z * w.w + x] !== y || w.water[z * w.w + x] !== 0 || cell2(w, x, y + 1, z) !== R_AIR || cell2(w, x, y + 2, z) !== R_AIR) expect.fail(`${name}: arrival not flat and open at ${x},${z}`);
        }
      const seen = seenFromArrival(w);
      least.set(w.kind, Math.min(least.get(w.kind) ?? 999, seen));
      expect(w.topKind.includes(R_LAVA) || [...w.over.values()].includes(R_LAVA), name).toBe(false);
      for (let i = 0; i < w.top.length; i++) if (w.top[i]! < 1 || w.top[i]! + w.water[i]! > REALM_H - 4) expect.fail(`${name}: column ${i} out of range`);
    }
    for (const k of WORLD_KINDS) expect(least.get(k), `${k}: landmark blocks seen`).toBeGreaterThanOrEqual(8);
  });

  it('250 seeds: the find is far, hidden, and you can walk there and back; the landmark too', () => {
    for (const s of SEEDS) {
      const { w, find, cap, ring } = keptAt(s);
      const name = `${w.kind} ${s}`;
      const f = w.find;
      expect(Math.hypot(f.x - w.door.x, f.z - w.door.z), name).toBeGreaterThanOrEqual(GEN4_FIND_MIN);
      expect(basePaletteOf(4)[find], name).toBe(GEN4_FIND[w.kind].kind);
      // Hidden: a loose block on top and ground of another kind on every side.
      expect(basePaletteOf(4)[cap], name).toBe(GEN4_FIND[w.kind].cap);
      expect(ring).toHaveLength(4);
      for (const side of ring) expect(basePaletteOf(4)[side], name).toBe(GEN4_FIND[w.kind].ring);
    }
  });

  it('60 seeds in the real grid: the walk finds the way to find and landmark and back, spawn = arrival, no water runs', () => {
    for (const s of SEEDS.slice(0, 60)) {
      const realm = newRealm(s, undefined, 4);
      const g = decodeRealm(realm);
      const w = world4(s);
      const name = `${w.kind} ${s}`;
      expect(realmWaterFlow(g, realm), name).toEqual([]);
      const sp = findSpawn(g);
      expect({ x: sp.x, z: sp.z }, name).toEqual(w.door);
      setRealmTrunks(g, realmTreeTrunkCells(realm, g, 0));
      expect(standable(g, sp.x, sp.y, sp.z), name).toBe(true);
      const by = (c: { x: number; z: number }, r: number) => (p: { x: number; z: number }) => Math.max(Math.abs(p.x - c.x), Math.abs(p.z - c.z)) <= r;
      const there = findRealmPath(g, sp, by(w.find, 1), { ...w.find, y: w.find.y + 1 });
      expect(there.reached, `${name} find`).toBe(true);
      expect(findRealmPath(g, there.path[there.path.length - 1]!, by(w.door, 1), sp).reached, `${name} back`).toBe(true);
      expect(findRealmPath(g, sp, by(w.landmark, 4), { ...w.landmark, y: sp.y }).reached, `${name} landmark`).toBe(true);
      expect(steps(g, sp).length, name).toBe(8);
    }
  });

  it('the kinds differ in shape and water, not only in colour', () => {
    const of = (k: WorldKind): World4[] => SEEDS.filter((s) => worldKindOf(s) === k).slice(0, 20).map((s) => keptAt(s).w);
    const share = (w: World4, f: (i: number) => boolean): number => w.top.reduce((a, _, i) => a + (f(i) ? 1 : 0), 0) / w.top.length;
    const land = (w: World4): number => share(w, (i) => w.surface[i] === 1);
    const fresh = (w: World4): number => share(w, (i) => w.surface[i]! >= 2);
    for (const w of of('island')) {
      expect(land(w)).toBeLessThan(0.42);
      expect(fresh(w)).toBe(0);
    }
    for (const w of of('valley')) {
      expect(land(w)).toBeGreaterThan(0.6);
      // A river from coast to coast: every row (or column, when turned) in the middle holds river or a ford.
      let rows = 0;
      for (let b = 12; b < 84; b++) for (let a = 0; a < 96; a++) if (w.surface[w.mirror === 1 ? b * 96 + a : a * 96 + b] === 3) { rows++; break; }
      expect(rows).toBeGreaterThan(62);
    }
    for (const w of of('marsh')) {
      expect(fresh(w)).toBeGreaterThan(0.07);
      expect(Math.max(...w.top)).toBeLessThanOrEqual(GY + 1);
    }
    for (const w of of('heights')) {
      expect(Math.max(...w.top)).toBeGreaterThanOrEqual(GY + 7);
      // The lake lies high above the sea.
      expect(Math.max(...w.top.map((t, i) => (w.surface[i] === 2 ? t + w.water[i]! : 0)))).toBeGreaterThanOrEqual(GY + 4);
      // Cliffs: steps of 3 between neighbours.
      expect(share(w, (i) => i % 96 < 95 && w.surface[i] === 1 && w.surface[i + 1] === 1 && Math.abs(w.top[i]! - w.top[i + 1]!) >= 3)).toBeGreaterThan(0.004);
    }
    for (const w of of('dunes')) {
      expect(fresh(w)).toBeGreaterThan(0.004);
      expect(fresh(w)).toBeLessThan(0.02);
      expect(share(w, (i) => w.surface[i] === 1 && w.topKind[i] === 6) / land(w)).toBeGreaterThan(0.85);
    }
  });

  it('nothing of the home land: no plots, no houses, no home finds; the claim, natural land and granite stay gen 2', () => {
    for (const k of WORLD_KINDS) {
      const s = firstOf(k);
      const realm = newRealm(s, undefined, 4);
      const p = tavernPlot(realm);
      for (const r of [p.tavern, p.shaft, p.pond]) expect(r.w * r.d).toBe(0);
      expect(p.door).toEqual(world4(s).door);
      expect(Number.isFinite(pondOf(realm).level)).toBe(true);
      for (let z = 0; z < 96; z += 5) for (let x = 0; x < 96; x += 5) expect(protectedPlot(realm, x, z)).toBeNull();
      expect(inWilds(realm, 5, 5)).toBe(false);
      expect(world4(s).sites).toEqual([]);
      expect(realmLandmarks(4, s)).toEqual([]);
      expect(lanternSpots(4, s)).toEqual([]);
      expect(forageSpots(4, s)).toEqual([]);
      expect(dailyFinds(4, s, 1, true)).toEqual([]);
      expect(wildFindSpots(4, s)).toEqual([]);
      expect(mushroomRing(4, s)).toBeNull();
      expect(naturalLand(realm)).toBe(realm);
      expect(needsGraniteVeins(realm)).toBe(false);
    }
    expect([undefined, 1, 2, 3, 4, 5].map(islandGen)).toEqual([false, false, true, false, true, false]);
  });

  it('saves like the island: its own palette on top of gen 2, an untouched world has no diff, trees stand on their seeded ground', () => {
    expect(basePaletteOf(4).slice(0, REALM_BASE_PALETTE_2.length)).toEqual(REALM_BASE_PALETTE_2);
    expect(startSizeOf(4)).toBe(96);
    for (const k of WORLD_KINDS) {
      const s = firstOf(k);
      const g = decodeRealm(newRealmTerrain(s, undefined, 4));
      const { nx, nz } = chunksOf(4);
      for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) expect(encodeChunk(g, cx, cz)).toBeNull();
      const w = world4(s);
      expect(g.cells.includes(R_WATER)).toBe(true);
      expect(realmTrees(newRealm(s, undefined, 4), g, 0).length).toBe(w.trees.length);
      expect(w.trees.length).toBeGreaterThan(2);
      expect(realmPiecesStanding(g), k).toEqual(w.pieces);
      expect(gardenGateColumn(g), k).toBeNull();
      expect(shaftEntrance(g), k).toBeNull();
      expect(topSolid(g, w.door.x, w.door.z)).toBe(w.top[w.door.z * w.w + w.door.x]);
      expect(regionAt(g, w.door.x, w.door.z)).toBe(w.regions[0]!.theme);
    }
  });
});

describe('gen 4: the find and the trees', { timeout: 60_000 }, () => {
  const game = (k: WorldKind) => {
    const kit = realmKit({ dirt: 3, stone: 3, clay: 3, oak_log: 3, cobblestone: 3 }, 4);
    const s = { ...kit.s, realm: newRealm(firstOf(k), undefined, 4) };
    return { s, g: decodeRealm(s.realm) };
  };

  it('breaking it gives its seed once; a block put back there gives nothing', () => {
    for (const k of WORLD_KINDS) {
      let { s, g } = game(k);
      const f = worldFindOf(s.realm)!;
      const seed = GEN4_FIND[k].seed;
      expect(getMaterialType(seed).rank, seed).toBe('common');
      expect(starterSeeds().has(seed), seed).toBe(true);
      let at = 0;
      const smash = (y: number): Partial<Record<string, number>> => {
        for (let i = 0; i < 30; i++) {
          at += 5000;
          const r = hitRealmBlock(s, g, { x: f.x, y, z: f.z }, at, 0, always(0.999), null);
          if (!r.ok) throw new Error(r.problem);
          s = r.state;
          if (r.kind === 'broken') {
            expect(r.drops.gems).toBe(0);
            return r.drops.materials;
          }
        }
        throw new Error('still whole');
      };
      const gems = s.player.wallet.gems;
      expect(smash(f.y + 1)[seed], `${k} loose stone`).toBeUndefined();
      expect(smash(f.y)[seed], k).toBe(1);
      expect(s.realm.drops.filter((d) => d.item === seed).length).toBe(1);
      expect(getCell(g, f.x, f.y, f.z)).toBe(R_AIR);
      for (const id of ['dirt', 'clay', 'oak_log', 'cobblestone']) {
        const placed = placeRealmBlock(s, g, { x: f.x, y: f.y - 1, z: f.z, n: [0, 1, 0] }, id, at, null);
        if (!placed.ok) throw new Error(`${id}: ${placed.problem}`);
        s = placed.state;
        expect(isSolid(g, f.x, f.y, f.z), kindOf(g, f.x, f.y, f.z)).toBe(true);
        expect(smash(f.y)[seed], `${k} ${id}`).toBeUndefined();
      }
      expect(s.player.wallet.gems).toBe(gems);
    }
  });

  it('only gen 4 has a find, and felling a wild tree pays no gems', () => {
    expect(worldFindOf({ gen: 2, seed: 5 })).toBeNull();
    let { s, g } = game('valley');
    const t = world4(s.realm.seed).trees[0]!;
    const before = s.player.wallet.gems;
    s = { ...s, player: { ...s.player, gear: withBasicTools(s.player.gear) } };
    let felled = false;
    for (let i = 1; i < 40 && !felled; i++) {
      const r = chopRealmTree(giveBasicTools(s, 'axe'), g, t, i * 5000, 0, always(0.5), null);
      if (!r.ok) throw new Error(r.problem);
      s = r.state;
      felled = r.kind === 'felled';
    }
    expect(felled).toBe(true);
    expect(s.player.wallet.gems).toBe(before);
  });
});
