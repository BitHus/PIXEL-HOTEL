// REALM WATER 3D: the water mesh of a chunk (tops, sides only toward air, winding, wave and shore attributes).
import { describe, expect, it } from 'vitest';
import { chunkOf, decodeRealm, R_AIR, getCell, kindIndex, newGrid, newRealmTerrain, R_BEDROCK, R_WATER, REALM_CHUNK, REALM_MAX, type RealmGrid, setCell, storeChunk } from '@pixel-hotel/shared';
import { gridOf, syncChunks } from './realmSync.ts';
import { streamView } from './streamView.ts';
import { createWater3d, FALL_INSET, WATER_CUT_ALPHA, waterCutAlpha, type FlowAt, flowTop, meshWater, WATER_SIDE_SHADE, WATER_TOP, type WaterMesh } from './water3d.ts';
import { REALM_POUR_DRY_MS, realmWaterFlow } from '@pixel-hotel/shared';

/** An all-air grid whose window is the whole footprint. */
const empty = (): RealmGrid => newGrid(1, 1, REALM_MAX);
const quads = (m: WaterMesh): number => m.idx.length / 6;
/** A hard floor at y 0..ground-1 under the whole chunk (0, 0): no natural ground, so its water keeps straight walls (banks: landBank.test.ts). */
const floor = (g: RealmGrid, ground: number): void => {
  for (let x = 0; x < 2 * REALM_CHUNK; x++) for (let z = 0; z < 2 * REALM_CHUNK; z++) for (let y = 0; y < ground; y++) setCell(g, x, y, z, R_BEDROCK);
};
const tops = (m: WaterMesh): number => m.nrm.filter((v, i) => i % 3 === 1 && v === 1).length / 4;

describe('realm water mesh', () => {
  it('a water cell in a closed hole draws only its top quad, WATER_TOP up, waving', () => {
    const g = empty();
    floor(g, 5);
    setCell(g, 4, 4, 4, R_WATER);
    const m = meshWater(g, 0, 0);
    expect(quads(m)).toBe(1);
    expect(m.pos.filter((_, i) => i % 3 === 1).every((y) => y === 4 + WATER_TOP)).toBe(true);
    expect(m.wave).toEqual([1, 1, 1, 1]);
    // A lone column meets the shore on all four edges (a foam ring).
    expect(m.edges).toEqual(Array(16).fill(1));
  });

  it('a pool of 3 x 3: the middle column has no shore edge, a corner column two', () => {
    const g = empty();
    floor(g, 5);
    for (let x = 3; x < 6; x++) for (let z = 3; z < 6; z++) setCell(g, x, 4, z, R_WATER);
    const m = meshWater(g, 0, 0);
    expect(quads(m)).toBe(9);
    const quadEdges = (q: number) => m.edges.slice(q * 16, q * 16 + 4);
    const sums = Array.from({ length: 9 }, (_, q) => quadEdges(q).reduce((a, b) => a + b, 0)).sort();
    expect(sums).toEqual([0, 1, 1, 1, 1, 2, 2, 2, 2]);
  });

  it('depth tint: a lone puddle is all shallow; a wide pool is shallow at its banks and deeper in the middle; sides are mid', () => {
    const g = empty();
    floor(g, 5);
    setCell(g, 13, 4, 13, R_WATER);
    const lone = meshWater(g, 0, 0);
    expect(lone.deep.length).toBe(16);
    expect(lone.deep.every((v) => v === 0)).toBe(true);
    for (let x = 2; x < 10; x++) for (let z = 2; z < 10; z++) setCell(g, x, 4, z, R_WATER);
    const m = meshWater(g, 0, 0);
    // Corner values of the top quad of a column: the first vertex's 4 values (x0z0, x0z1, x1z1, x1z0).
    const corners = (x: number, z: number): number[] => {
      for (let v = 0; v < m.pos.length / 3; v += 4) if (m.pos[v * 3] === x && m.pos[v * 3 + 2] === z && m.nrm[v * 3 + 1] === 1) return m.deep.slice(v * 4, v * 4 + 4);
      return [];
    };
    const edge = corners(2, 2);
    const middle = corners(5, 5);
    expect(edge[0]).toBe(0); // the bank corner
    expect(Math.min(...middle)).toBeGreaterThan(Math.max(...edge));
    expect(m.deep.every((v) => v >= 0 && v <= 1)).toBe(true);
    // A column 3 deep reads deeper than a 1-deep one at the same bank distance.
    const g2 = empty();
    floor(g2, 2);
    for (let y = 2; y < 5; y++) setCell(g2, 4, y, 4, R_WATER);
    setCell(g2, 4, 4, 5, R_WATER);
    const m2 = meshWater(g2, 0, 0);
    const top = (x: number, z: number): number[] => {
      for (let v = 0; v < m2.pos.length / 3; v += 4) if (m2.pos[v * 3] === x && m2.pos[v * 3 + 2] === z && m2.nrm[v * 3 + 1] === 1) return m2.deep.slice(v * 4, v * 4 + 4);
      return [];
    };
    expect(top(4, 4).reduce((p, c) => p + c, 0)).toBeGreaterThan(top(4, 5).reduce((p, c) => p + c, 0));
    const side = m2.shade.findIndex((s) => s === WATER_SIDE_SHADE);
    expect(m2.deep.slice(side * 4, side * 4 + 4)).toEqual([0.6, 0.6, 0.6, 0.6]);
  });

  it('water on a ledge (air beside it) draws side faces; blocks and water beside it draw none', () => {
    const g = empty();
    floor(g, 4);
    setCell(g, 4, 4, 4, R_WATER); // stands on the floor, air on all four sides at y 4
    const m = meshWater(g, 0, 0);
    expect(quads(m)).toBe(5);
    expect(tops(m)).toBe(1);
    expect(m.shade.filter((s) => s === WATER_SIDE_SHADE).length).toBe(16);
    setCell(g, 5, 4, 4, R_BEDROCK);
    setCell(g, 3, 4, 4, R_WATER);
    expect(quads(meshWater(g, 0, 0))).toBe(2 + 5); // two tops; the pair shows 5 open sides (n, s of each + the far x side)
  });

  it('water at the window edge (the gen 2 sea running off the land) draws its outer side and no foam along the edge', () => {
    const g = empty();
    floor(g, 4);
    setCell(g, 0, 4, 4, R_WATER); // x 0 = the window's west edge
    setCell(g, 1, 4, 4, R_BEDROCK);
    setCell(g, 0, 4, 3, R_BEDROCK);
    setCell(g, 0, 4, 5, R_BEDROCK);
    const m = meshWater(g, 0, 0);
    expect(tops(m)).toBe(1);
    expect(quads(m)).toBe(2); // the top + the outer (-x) side
    expect(m.nrm.slice(12, 15)).toEqual([-1, 0, 0]);
    expect(m.edges.slice(0, 4)).toEqual([1, 0, 1, 1]); // +x shore (stone), -x the edge (no foam), +z / -z stone
  });

  it('a column of 3 water cells: one top, no faces between them; sides of the lower cells do not wave', () => {
    const g = empty();
    floor(g, 2);
    for (let y = 2; y < 5; y++) setCell(g, 4, y, 4, R_WATER);
    const m = meshWater(g, 0, 0);
    expect(tops(m)).toBe(1);
    expect(quads(m)).toBe(1 + 3 * 4);
    // Only the top cell's sides carry wave corners (2 of 4 each), plus the 4 top corners.
    expect(m.wave.filter((w) => w === 1).length).toBe(4 + 4 * 2);
  });

  it('water under a block has no top face', () => {
    const g = empty();
    floor(g, 5);
    setCell(g, 4, 4, 4, R_WATER);
    setCell(g, 4, 5, 4, R_BEDROCK);
    expect(quads(meshWater(g, 0, 0))).toBe(0);
  });

  it('every quad is wound so its face normal points the way of its normal attribute', () => {
    const g = empty();
    floor(g, 3);
    for (let x = 2; x < 6; x++) for (let z = 2; z < 5; z++) setCell(g, x, 3, z, R_WATER);
    setCell(g, 9, 3, 9, R_WATER);
    const m = meshWater(g, 0, 0);
    const v = (i: number) => [m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!];
    for (let q = 0; q < m.idx.length; q += 6) {
      const [a, b, c] = [v(m.idx[q]!), v(m.idx[q + 1]!), v(m.idx[q + 2]!)];
      const e1 = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
      const e2 = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
      const cr = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
      const n = [m.nrm[m.idx[q]! * 3]!, m.nrm[m.idx[q]! * 3 + 1]!, m.nrm[m.idx[q]! * 3 + 2]!];
      expect(cr[0]! * n[0]! + cr[1]! * n[1]! + cr[2]! * n[2]!).toBeGreaterThan(0);
    }
  });

  it('only the chunk asked for: water in the next chunk is not drawn here', () => {
    const g = empty();
    floor(g, 5);
    setCell(g, REALM_CHUNK + 2, 4, 2, R_WATER);
    expect(quads(meshWater(g, 0, 0))).toBe(0);
    expect(quads(meshWater(g, 1, 0))).toBe(1);
  });

  it('the client grid sync lays POURED water back in a re-decoded chunk (the diff stores it as air)', () => {
    const saved = newRealmTerrain(7);
    const client = gridOf(saved);
    const apiGrid = decodeRealm({ ...saved, palette: [...saved.palette] });
    const x = apiGrid.x0 + 3;
    const z = apiGrid.z0 + 3;
    // A block placed in the chunk, while a poured water cell sits there too (saved only as a key).
    setCell(apiGrid, x + 2, 12, z, kindIndex(apiGrid, 'brick'));
    const next = { ...saved, palette: apiGrid.palette, chunks: { ...saved.chunks }, water: [`${x},12,${z}`] };
    const { cx, cz } = chunkOf(x, z);
    storeChunk(next, apiGrid, cx, cz);
    syncChunks(client, next, [{ cx, cz }]);
    expect(getCell(client, x, 12, z)).toBe(R_WATER);
    expect(getCell(client, x + 2, 12, z)).not.toBe(R_WATER);
  });

  it('a gen 2 island (lake, river, sea ring): every water column gets exactly one top or a covered top, fast enough for the main thread', () => {
    const g = decodeRealm(newRealmTerrain(5, 96, 2));
    let tops = 0;
    let open = 0;
    const t0 = performance.now();
    for (let cz = 0; cz < Math.ceil(g.d / REALM_CHUNK); cz++)
      for (let cx = 0; cx < Math.ceil(g.w / REALM_CHUNK); cx++) {
        const m = meshWater(g, cx, cz);
        // a cell beside natural ground has a cut surface (landBank.ts): count columns, not quads
        const cols = new Set<string>();
        for (let i = 0; i < m.idx.length; i += 3) {
          const [p, q, r] = [m.idx[i]!, m.idx[i + 1]!, m.idx[i + 2]!];
          if (m.nrm[p * 3 + 1] !== 1) continue;
          const mid = (k: number): number => Math.floor((m.pos[p * 3 + k]! + m.pos[q * 3 + k]! + m.pos[r * 3 + k]!) / 3);
          cols.add(`${mid(0)},${mid(2)}`);
        }
        tops += cols.size;
      }
    const ms = performance.now() - t0;
    for (let z = g.z0; z < g.z0 + g.size; z++)
      for (let x = g.x0; x < g.x0 + g.size; x++)
        for (let y = g.h - 2; y > 0; y--)
          if (getCell(g, x, y, z) === R_WATER) {
            if (getCell(g, x, y + 1, z) === R_AIR) open++;
            break;
          }
    expect(open).toBeGreaterThan(64); // the lake alone is 64+ columns
    expect(tops).toBe(open);
    expect(ms).toBeLessThan(2000); // a few ms in a browser; generous for a loaded CI box
  });

  describe('BIG-LAND-1b running water look', () => {
    /** A flowAt from a list of running cells. */
    const flowOf = (cells: { x: number; y: number; z: number; level: number; falling?: true }[]): FlowAt => {
      const m = new Map(cells.map((c) => [`${c.x},${c.y},${c.z}`, c]));
      return (x, y, z) => m.get(`${x},${y},${z}`);
    };
    /** Top-quad vertices as [x, y, z] (normal up). */
    const topVerts = (m: WaterMesh): number[][] => {
      const out: number[][] = [];
      for (let v = 0; v < m.pos.length / 3; v++) if (m.nrm[v * 3 + 1] === 1) out.push([m.pos[v * 3]!, m.pos[v * 3 + 1]!, m.pos[v * 3 + 2]!]);
      return out;
    };

    it('a stream thins by level: lower surface per block, never full height away from its source, sloped corners shared (no cracks), ripple downhill', () => {
      const g = empty();
      floor(g, 4);
      for (let x = 3; x <= 7; x++) setCell(g, x, 4, 4, R_WATER); // x 3 = the source (still water), 4..7 running, thinner each block
      const fa = flowOf([4, 3, 2, 1].map((level, i) => ({ x: 4 + i, y: 4, z: 4, level })));
      const m = meshWater(g, 0, 0, fa);
      expect(flowTop(1)).toBeCloseTo(WATER_TOP * 0.15);
      expect(flowTop(9)).toBe(WATER_TOP);
      const tv = topVerts(m);
      // Every surface corner at the same spot has the same height (neighbours share it: the stream never cracks).
      const at = new Map<string, number>();
      for (const [x, y, z] of tv) {
        const k = `${x},${z}`;
        if (at.has(k)) expect(at.get(k)).toBeCloseTo(y!);
        else at.set(k, y!);
      }
      // Downhill: each corner along +x is lower than the one before; the source's far side stays at WATER_TOP; no running corner is full.
      const line = [3, 4, 5, 6, 7, 8].map((x) => at.get(`${x},4`)!);
      expect(line[0]).toBe(4 + WATER_TOP);
      for (let i = 1; i < line.length; i++) expect(line[i]).toBeLessThan(line[i - 1]!);
      for (const [x, y] of tv) if (x! >= 5) expect(y).toBeLessThan(4 + WATER_TOP - 0.1);
      expect(line[5]).toBeCloseTo(4 + flowTop(1));
      // The sloped tops carry the downhill way (+x) for the ripple; the still source's own quad slopes too at its running side.
      const flows = m.flow.filter((_, i) => i % 2 === 0);
      expect(flows.some((f) => f > 0)).toBe(true);
      expect(flows.every((f) => f >= 0)).toBe(true);
      // Sides toward the air (n, s) follow the slope too: no side vertex of a running cell stands above its surface corner.
      for (let v = 0; v < m.pos.length / 3; v++) {
        if (m.nrm[v * 3 + 1] === 1) continue;
        const x = m.pos[v * 3]!;
        const y = m.pos[v * 3 + 1]!;
        if (x >= 5) expect(y).toBeLessThan(4 + WATER_TOP - 0.1);
      }
      // Without flowAt the same grid is still water: every top at WATER_TOP.
      expect(topVerts(meshWater(g, 0, 0)).every(([, y]) => y === 4 + WATER_TOP)).toBe(true);
    });

    it('a fall is a narrow column of drip faces; the cell it lands in has its own pool surface; no full-width block shows in the air', () => {
      const g = empty();
      floor(g, 4);
      for (let y = 4; y <= 6; y++) setCell(g, 4, y, 4, R_WATER);
      setCell(g, 5, 4, 4, R_WATER);
      const fa = flowOf([
        { x: 4, y: 6, z: 4, level: 5, falling: true },
        { x: 4, y: 5, z: 4, level: 5, falling: true },
        { x: 4, y: 4, z: 4, level: 5, falling: true }, // lands here (stone below) and spreads
        { x: 5, y: 4, z: 4, level: 4 },
      ]);
      const m = meshWater(g, 0, 0, fa);
      const kinds = m.kind.filter((_, i) => i % 4 === 0);
      expect(kinds.filter((k) => k === 1).length).toBe(3 * 4); // 4 drip faces per falling cell
      for (let q = 0; q < kinds.length; q++) {
        const xs = [0, 1, 2, 3].map((i) => m.pos[(q * 4 + i) * 3]!);
        const ys = [0, 1, 2, 3].map((i) => m.pos[(q * 4 + i) * 3 + 1]!);
        if (kinds[q] === 1) {
          // Inset: never on a cell border.
          for (const x of xs) expect(x - Math.floor(x)).toBeGreaterThanOrEqual(FALL_INSET - 1e-9);
        } else {
          expect(Math.max(...ys)).toBeLessThanOrEqual(5); // nothing but drip faces above the pool cell
        }
      }
      // The landing cell has a top quad at its own level (full: a fresh fall), the spread cell beside it a lower one.
      const tv = topVerts(m);
      expect(tv.some(([x, y, z]) => x === 4 && z === 4 && y === 4 + WATER_TOP)).toBe(true);
      expect(tv.filter(([x]) => x === 6).every(([, y]) => y! < 4 + WATER_TOP)).toBe(true);
    });

    it('a real poured stream (realmWaterFlow on open gen 2 ground) draws no running cell at full height away from its source', () => {
      const g = newGrid(2, 1, 96);
      const FY = 10;
      for (let x = 30; x <= 60; x++) for (let z = 30; z <= 60; z++) setCell(g, x, FY - 1, z, R_BEDROCK);
      setCell(g, 40, FY, 40, R_WATER);
      const realm = { water: ['40,10,40'], plants: {}, pouredAt: { '40,10,40': 0 } };
      const flow = realmWaterFlow(g, realm, 0);
      expect(flow.length).toBeGreaterThan(8);
      const sv = streamView(g, () => {});
      sv.sync(flow, true);
      let maxRun = 0;
      for (let cz = 1; cz <= 3; cz++)
        for (let cx = 1; cx <= 3; cx++) {
          const m = meshWater(sv.view, cx, cz, sv.flowAt);
          for (const [x, y, z] of topVerts(m)) if (Math.abs(x! - 40.5) + Math.abs(z! - 40.5) > 2.5) maxRun = Math.max(maxRun, y! - FY);
        }
      expect(maxRun).toBeGreaterThan(0);
      expect(maxRun).toBeLessThan(WATER_TOP * 0.75);
    });

    it('tickFlow: the edge of a poured stream dries on screen when its time comes, with no block change', () => {
      const g = newGrid(2, 1, 96);
      for (let x = 30; x <= 60; x++) for (let z = 30; z <= 60; z++) setCell(g, x, 9, z, R_BEDROCK);
      setCell(g, 40, 10, 40, R_WATER);
      let now = 1000;
      const w = createWater3d(g, { calm: true, now: () => now });
      const realm = { water: ['40,10,40'], plants: {}, pouredAt: { '40,10,40': 1000 } } as never;
      w.syncFlow(realm, true);
      const fresh = w.flowCount();
      w.tickFlow();
      expect(w.flowCount()).toBe(fresh);
      now += REALM_POUR_DRY_MS + 1;
      w.tickFlow();
      expect(w.flowCount()).toBeLessThan(fresh);
      w.dispose();
    });
  });
});

// T19B-6: a poured source on flat ground in front of the avatar went over its legs; water between the avatar and the camera fades.
describe('water cut-away (T19B-6)', () => {
  const feet = { x: 10, y: 9, z: 10 };
  const chest = { x: 10, y: 9.9, z: 10 };
  const toCam = (() => {
    const v = { x: 0, y: 1, z: 1 };
    const l = Math.hypot(v.x, v.y, v.z);
    return { x: v.x / l, y: v.y / l, z: v.z / l };
  })();
  const R = 1.35;
  it('the top of a source cell one block toward the camera goes nearly clear', () => {
    expect(waterCutAlpha({ x: 10.5, y: feet.y + WATER_TOP, z: 11.5 }, chest, toCam, feet.y, R)).toBeCloseTo(WATER_CUT_ALPHA, 2);
  });
  it('water behind the avatar keeps its look', () => {
    expect(waterCutAlpha({ x: 10.5, y: feet.y + WATER_TOP, z: 8.5 }, chest, toCam, feet.y, R)).toBe(1);
  });
  it('a pond surface at or below the feet never fades', () => {
    expect(waterCutAlpha({ x: 10.5, y: feet.y - 0.2, z: 11.5 }, chest, toCam, feet.y, R)).toBe(1);
  });
  it('water well off to the side keeps its look, with a soft edge in between', () => {
    expect(waterCutAlpha({ x: 14.5, y: feet.y + WATER_TOP, z: 11.5 }, chest, toCam, feet.y, R)).toBe(1);
    const mid = waterCutAlpha({ x: 11, y: feet.y + WATER_TOP, z: 11.4 }, chest, toCam, feet.y, R);
    expect(mid).toBeGreaterThan(WATER_CUT_ALPHA);
    expect(mid).toBeLessThan(1);
  });
});
