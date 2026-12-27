import { describe, expect, it } from 'vitest';
import { REALM_GEN, REALM_GROUND_Y as GY, REALM_H, REALM_ISLAND_H, REALM_ISLAND_SEA, REALM_ISLAND_W, REALM_POND_PLOT, REALM_TREE_DOOR_GAP } from '../../config/realm.ts';
import { realmStartYield } from '../../balanceRealm.ts';
import { decodeRealm, encodeChunk, newRealmTerrain, storeChunk, chunksOf } from '../codec.ts';
import { getCell, kindIndex, R_AIR, R_LAVA, R_WATER, REALM_BASE_PALETTE, REALM_BASE_PALETTE_2, setCell, topSolid } from '../grid.ts';
import { realmBlockId, realmSoilHost } from '../kinds.ts';
import { inPlot, protectedPlot, tavernPlot } from '../plots.ts';
import { pondOf, pondWaterCells } from '../pond.ts';
import { newRealm } from '../state.ts';
import { createNewPlayer } from '../../newPlayer.ts';
import { baseCell, findSpawn, groundAt } from '../terrain.ts';
import { findRealmPath } from '../walk.ts';
import { DOOR, LAYOUT_TEMPLATES, pickLayout } from './layout.ts';
import { ihash, inoise, isqrt } from './imath.ts';
import { cell2, type World2, world2 } from './world.ts';

const seeds = Array.from({ length: 200 }, (_, i) => i * 7919 + 3);
/** The world of a seed, made once for all tests here (world2 itself keeps only the last few). Read only. */
const kept = new Map<number, World2>();
const worldAt = (s: number): World2 => {
  const w = kept.get(s) ?? world2(s);
  kept.set(s, w);
  return w;
};
const W = REALM_ISLAND_W;
const D = REALM_ISLAND_H;

/** FNV-1a over every base cell of the whole island (pins one template's generator). */
function islandHash(seed: number): string {
  const w = world2(seed);
  let h = 0x811c9dc5;
  for (let y = 0; y < REALM_H; y++)
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        h ^= cell2(w, x, y, z);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
  return h.toString(16).padStart(8, '0');
}
const firstSeedOf = (id: string): number => {
  for (let s = 1; ; s++) if (pickLayout(s).template.id === id) return s;
};

describe('gen 2: the designed island', () => {
  it('GOLDEN HASH per template: gen 2 never changes (a change needs gen 3; worlds made with gen 2 keep it)', () => {
    const got = Object.fromEntries(LAYOUT_TEMPLATES.map((t) => [t.id, islandHash(firstSeedOf(t.id))]));
    expect(got).toEqual({ river_bend: 'c73e0f1f', lake_shore: '7e203bf9', hill_terrace: 'e0991dc6', forest_clearing: '2d6a0e92', cove: 'c2f4d7b5' });
  });
  it('uses integer maths only: hash, noise and root give exact whole numbers (bit-identical on every engine; no float trig in gen2/)', () => {
    for (let k = 0; k < 200; k++) {
      const n = inoise(k * 7, k * 13 - 50, 16, k);
      expect(Number.isInteger(n) && n >= 0 && n <= 1023).toBe(true);
      expect(isqrt(k * k + k)).toBe(k);
      expect(Number.isInteger(ihash(k, -k, 9))).toBe(true);
    }
    expect([ihash(1, 2, 3), inoise(5, 9, 16, 7), inoise(-3, 40, 40, 11)]).toEqual([1631111411, 363, 217]);
  });
  it('is deterministic: the same seed gives the same world, another seed another one', () => {
    const a = world2(4242);
    expect(cell2(a, 50, GY, 60)).toBe(cell2(world2(4242), 50, GY, 60));
    expect(islandHash(4242)).not.toBe(islandHash(4243));
  });
  it('picks one of the 5 templates and only mirrors it (the tavern always stands north of its door at the centre)', () => {
    const ids = new Set(seeds.map((s) => worldAt(s).template));
    expect(ids.size).toBe(LAYOUT_TEMPLATES.length);
    for (const s of seeds.slice(0, 40)) {
      const w = worldAt(s);
      expect(w.door).toEqual(DOOR);
      expect(w.tavern).toEqual({ x0: DOOR.x - 4, z0: DOOR.z - 5, w: 9, d: 5 });
      // The homestead is the same stamp, mirrored: the pond sits west of the door or east of it.
      expect(w.pond.z0).toBe(DOOR.z + 1);
      expect(w.pond.x0).toBe(w.mirror === 1 ? DOOR.x - 9 : DOOR.x + 6);
    }
  });
});

describe('gen 2 property tests over 200 seeds', () => {
  it('the check pass holds: every place reachable on foot with 1-block steps, no lava within 16 of the door', () => {
    for (const s of seeds) {
      const w = worldAt(s);
      expect(w.check, `seed ${s}`).toEqual({ unreachable: [], lavaNearHome: false });
    }
  });
  it('an island: a sea ring at the edge, about two thirds land, a lake of 60-120 water columns, a river', () => {
    for (const s of seeds) {
      const w = worldAt(s);
      let land = 0;
      let lake = 0;
      let river = 0;
      for (let z = 0; z < D; z++)
        for (let x = 0; x < W; x++) {
          const k = w.surface[z * W + x]!;
          if (x < REALM_ISLAND_SEA || z < REALM_ISLAND_SEA || x >= W - REALM_ISLAND_SEA || z >= D - REALM_ISLAND_SEA) if (k !== 0) expect(k, `seed ${s} at ${x},${z}`).toBe(0); // an expect only for a wrong cell: a million of them take seconds
          if (k !== 0) land++;
          if (k === 2) lake++;
          if (k === 3) river++;
        }
      expect(land / (W * D)).toBeGreaterThan(0.58);
      expect(land / (W * D)).toBeLessThan(0.75);
      expect(lake).toBeGreaterThanOrEqual(60);
      expect(lake).toBeLessThanOrEqual(120);
      expect(river).toBeGreaterThan(20);
    }
  });
  it('nothing on the tavern plot: flat ground, no water, no tree, no block, no path; the pond plot is flat too', () => {
    for (const s of seeds) {
      const w = worldAt(s);
      for (const p of [w.tavern, w.pond, w.shaft])
        for (let z = p.z0; z < p.z0 + p.d; z++)
          for (let x = p.x0; x < p.x0 + p.w; x++) {
            const i = z * W + x;
            expect(w.surface[i]).toBe(1);
            if (p === w.tavern || p === w.pond) expect(w.top[i]).toBe(GY);
            expect(w.path[i]).toBe(0);
            for (let y = w.top[i]! + 1; y < REALM_H; y++) if (cell2(w, x, y, z) !== R_AIR) expect(cell2(w, x, y, z), `seed ${s} at ${x},${y},${z}`).toBe(R_AIR);
          }
      expect(w.trees.some((t) => inPlot(w.tavern, t.x, t.z) || inPlot(w.pond, t.x, t.z) || inPlot(w.shaft, t.x, t.z))).toBe(false);
    }
  });
  it('trees are spots in groves: 30-160, none within the door gap or on a path or water, never side by side, two old giants', () => {
    for (const s of seeds) {
      const w = worldAt(s);
      expect(w.trees.length).toBeGreaterThanOrEqual(30);
      expect(w.trees.length).toBeLessThanOrEqual(160);
      expect(w.trees.filter((t) => t.giant).length).toBe(2);
      const groves = new Set(w.trees.filter((t) => t.grove >= 0).map((t) => t.grove));
      expect(groves.size).toBeGreaterThanOrEqual(5);
      for (const t of w.trees) {
        const i = t.z * W + t.x;
        expect(w.surface[i]).toBe(1);
        expect(w.path[i]).toBe(0);
        expect(t.y).toBe(w.top[i]);
        if (t.grove !== -2) expect((t.x - DOOR.x) ** 2 + (t.z - DOOR.z) ** 2).toBeGreaterThanOrEqual(REALM_TREE_DOOR_GAP ** 2);
        // Keep all pairs in the distance check, but report only the nearest neighbour per tree.
        let nearest = Infinity;
        for (const u of w.trees) if (u !== t) {
          nearest = Math.min(nearest, Math.max(Math.abs(u.x - t.x), Math.abs(u.z - t.z)));
        }
        expect(nearest, `seed ${s}, tree at ${t.x},${t.z}`).toBeGreaterThanOrEqual(2);
        if (t.kind === 'willow') expect(w.region[i]).toBeGreaterThan(0);
      }
    }
  });
  it('one landmark per region (3), spaced at least 10 apart and 20 from the door; way down, gate, dock, well and the far lava vent', () => {
    for (const s of seeds) {
      const w = worldAt(s);
      const marks = w.sites.filter((x) => x.theme);
      expect(marks.length).toBe(3);
      expect(new Set(marks.map((m) => m.theme)).size).toBe(3);
      const mid = (p: { x0: number; z0: number; w: number; d: number }): [number, number] => [p.x0 + (p.w >> 1), p.z0 + (p.d >> 1)];
      for (const a of marks) {
        const [ax, az] = mid(a.plot);
        expect((ax - DOOR.x) ** 2 + (az - DOOR.z) ** 2).toBeGreaterThanOrEqual(400);
        for (const b of marks) if (a !== b) expect((ax - mid(b.plot)[0]) ** 2 + (az - mid(b.plot)[1]) ** 2).toBeGreaterThanOrEqual(100);
      }
      for (const k of ['shaft', 'gate', 'dock', 'well', 'lava_vent', 'signpost']) expect(w.sites.some((x) => x.kind === k), `${s} ${k}`).toBe(true);
      const vent = w.sites.find((x) => x.kind === 'lava_vent')!;
      expect((vent.plot.x0 + 1 - DOOR.x) ** 2 + (vent.plot.z0 + 1 - DOOR.z) ** 2).toBeGreaterThanOrEqual(900);
    }
  });
  it('the start claim (40 x 40 round the door) holds at least 500 flat buildable columns', () => {
    for (const s of seeds) {
      const w = worldAt(s);
      const trees = new Set(w.trees.map((t) => t.z * W + t.x));
      let flat = 0;
      for (let z = DOOR.z - 20; z < DOOR.z + 20; z++)
        for (let x = DOOR.x - 20; x < DOOR.x + 20; x++) {
          const i = z * W + x;
          if (w.surface[i] !== 1 || w.path[i] || trees.has(i)) continue;
          const t = w.top[i]!;
          const same = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].every(([a, b]) => w.surface[i + a! + b! * W] === 1 && w.top[i + a! + b! * W] === t);
          if (same && cell2(w, x, t + 1, z) === R_AIR) flat++;
        }
      expect(flat, `seed ${s}`).toBeGreaterThanOrEqual(500);
    }
  });
  it('every land step is at most 1 block (terraces with walkable ramps), hills at most +2 within 16 of the door', () => {
    for (const s of seeds.slice(0, 60)) {
      const w = worldAt(s);
      for (let z = 1; z < D - 1; z++)
        for (let x = 1; x < W - 1; x++) {
          const i = z * W + x;
          if (w.surface[i] !== 1) continue;
          if ((x - DOOR.x) ** 2 + (z - DOOR.z) ** 2 <= 256 && !(w.top[i]! - GY <= 2)) expect(w.top[i]! - GY, `seed ${s} at ${x},${z}`).toBeLessThanOrEqual(2);
          for (const j of [i + 1, i + W]) if (w.surface[j] === 1 && !(Math.abs(w.top[i]! - w.top[j]!) <= 1)) expect(Math.abs(w.top[i]! - w.top[j]!), `seed ${s} at ${x},${z}`).toBeLessThanOrEqual(1);
        }
    }
  });
});

describe('gen 2 in the realm rules', () => {
  it('newRealm defaults to gen 1 (new games pass REALM_GEN); a gen 2 realm has its island window and palette', () => {
    expect(newRealm(1).gen).toBe(1);
    expect(createNewPlayer(undefined, 0).realm.gen).toBe(REALM_GEN);
    expect(newRealm(1, undefined, 1).palette).toEqual([...REALM_BASE_PALETTE]);
    const r = newRealm(77, undefined, 2);
    expect([r.gen, r.size]).toEqual([2, W]);
    expect(r.palette).toEqual([...REALM_BASE_PALETTE_2]);
    expect(chunksOf(2)).toEqual({ nx: 6, nz: 6 });
  });
  it('decodes into a 96 x 96 grid equal to the base; an untouched island stores nothing; a placed block round-trips', () => {
    const realm = newRealmTerrain(5150, undefined, 2);
    const g = decodeRealm(realm);
    expect([g.w, g.d, g.x0, g.z0, g.size]).toEqual([W, D, 0, 0, W]);
    const { nx, nz } = chunksOf(2);
    for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) expect(encodeChunk(g, cx, cz)).toBeNull();
    const sp = findSpawn(g);
    expect([sp.x, sp.z, sp.y]).toEqual([DOOR.x, DOOR.z, GY + 1]);
    setCell(g, sp.x + 3, sp.y, sp.z + 3, kindIndex(g, 'brick'));
    storeChunk(realm, g, Math.floor((sp.x + 3) / 16), Math.floor((sp.z + 3) / 16));
    expect(getCell(decodeRealm(realm), sp.x + 3, sp.y, sp.z + 3)).toBe(kindIndex(g, 'brick'));
  });
  it('preserves seeded plot coordinates and pond water without locking their columns', () => {
    const g = decodeRealm(newRealmTerrain(31337, undefined, 2));
    const w = world2(31337);
    expect(tavernPlot(g)).toEqual({ tavern: w.tavern, door: w.door, shaft: w.shaft, pond: w.pond });
    for (const p of [w.tavern, w.shaft, w.pond]) expect(protectedPlot(g, p.x0, p.z0)).toBeNull();
    expect(protectedPlot(g, w.pond.x0 - 1, w.pond.z0)).toBeNull();
    expect(protectedPlot(g, w.door.x, w.door.z)).toBeNull();
    expect(pondOf(g).level).toBe(GY);
    expect(pondWaterCells(g)).toHaveLength(REALM_POND_PLOT * REALM_POND_PLOT);
    expect(groundAt(2, 31337, w.door.x, w.door.z)).toBe(GY);
  });
  it('the real walker reaches the gate, the dock, the way down and every landmark from the spawn', () => {
    for (const s of [3, 7922, 15841]) {
      const g = decodeRealm(newRealmTerrain(s, undefined, 2));
      const from = findSpawn(g);
      for (const site of world2(s).sites.filter((x) => x.kind !== 'lava_vent' && x.kind !== 'signpost')) {
        const r = findRealmPath(g, from, (c) => c.x === site.door.x && c.z === site.door.z, { x: site.door.x, y: topSolid(g, site.door.x, site.door.z) + 1, z: site.door.z });
        expect(r.reached, `${s} ${site.kind}`).toBe(true);
      }
    }
  });
  it('lava only at the far vent; water is the realm water kind; base kinds come from the gen 2 palette', () => {
    for (const s of seeds.slice(0, 6)) {
      const w = worldAt(s);
      for (let z = 0; z < D; z++)
        for (let x = 0; x < W; x++)
          for (let y = 0; y < REALM_H; y++) {
            const k = cell2(w, x, y, z);
            // Scan every voxel without allocating an assertion object for each one.
            if (!(k === R_WATER || k < REALM_BASE_PALETTE_2.length)) {
              throw new Error(`Invalid kind ${k} in seed ${s} at ${x},${y},${z}`);
            }
            if (k === R_LAVA) expect((x - DOOR.x) ** 2 + (z - DOOR.z) ** 2).toBeGreaterThanOrEqual(900);
          }
    }
    expect(baseCell(2, 9, -1, 9, 9)).toBe(R_AIR);
    expect(baseCell(2, 9, 9, 0, 9)).toBe(1);
  });
  it('gen 2 terrain kinds break as cheap common blocks (never a splice-only one) and the bed and paths are soil', () => {
    expect(['t:sand', 't:path', 't:tilled', 't:moss', 't:heath'].map(realmBlockId)).toEqual(['dirt', 'dirt', 'dirt', 'dirt', 'dirt']);
    expect(realmBlockId('t:fence')).toBe('planks');
    expect(realmBlockId('t:cobble')).toBe('stone');
    expect(realmBlockId('t:clay')).toBe('clay');
    expect(realmSoilHost('t:tilled')).toBe(true);
    expect(realmBlockId('t:dirt')).toBe('dirt');
  });
  it('digging the island pays no gems (terrain, decision e)', () => {
    expect(realmStartYield(12345, undefined, 2).gems).toBe(0);
  });
});

describe('gen 2 in the save (no SAVE bump: RealmTerrain.gen is already saved since SAVE 52)', () => {
  it('a gen 2 realm survives the save round trip; a gen 1 realm stays gen 1; an unknown generator or a wrong palette resets (counted)', async () => {
    const { createNewPlayer } = await import('../../newPlayer.ts');
    const { readSave, toSaveText } = await import('../../save.ts');
    const s = createNewPlayer(undefined, 0);
    const two = { ...s, realm: newRealm(s.realm.seed, undefined, 2) };
    const r2 = readSave(toSaveText(two, 1));
    if (!r2.ok) throw new Error(r2.problem);
    expect(r2.dropped).toBe(0);
    expect(r2.state.realm).toEqual(two.realm);
    const r1 = readSave(toSaveText({ ...s, realm: newRealm(s.realm.seed, undefined, 1) }, 1));
    if (!r1.ok) throw new Error(r1.problem);
    expect(r1.state.realm.gen).toBe(1);
    for (const bad of [{ ...two.realm, gen: 3 }, { ...two.realm, palette: [...REALM_BASE_PALETTE] }, { ...two.realm, chunks: { '6,0': '.' } }]) {
      const r = readSave(toSaveText({ ...s, realm: bad }, 1));
      if (!r.ok) throw new Error(r.problem);
      expect(r.dropped).toBe(1);
      expect(r.state.realm.seed).toBe(s.realm.seed);
      expect(r.state.realm.chunks).toEqual({});
    }
  });
});
