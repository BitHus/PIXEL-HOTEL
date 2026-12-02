import { describe, expect, it } from 'vitest';
import { REALM_BODY_R, REALM_POND_CAST_REACH, REALM_POND_PLOT, REALM_POND_RIM, REALM_POND_WAIT_MULT, REALM_START_SIZE } from '../config/realm.ts';
import { seededRng } from '../rng.ts';
import { decodeRealm, newRealmTerrain, REALM_CHUNKS_PER_SIDE, encodeChunk, storeChunk } from './codec.ts';
import { getCell, isRealmWater, kindIndex, kindOf, R_AIR, R_WATER, setCell, topSolid } from './grid.ts';
import { realmPlaceProblem } from './place.ts';
import { inPlot, protectedPlot, tavernPlot } from './plots.ts';
import { nearestPondCast, pondBaseChunk, pondBobberCell, pondCastOk, pondCastSpots, pondOf, pondWaterCells } from './pond.ts';
import { newWaterSession } from './pondFish.ts';
import { hitRealmBlock } from './punch.ts';
import { openCellProblem } from './target.ts';
import { groundAt, makeBaseChunk } from './terrain.ts';
import { always, realmKit } from './testKit.ts';
import { findRealmPath, fits, moveStep, standable } from './walk.ts';

const seeds = Array.from({ length: 120 }, (_, i) => i * 7919 + 3);
const rim = (p: { x0: number; z0: number; w: number; d: number }) => ({ x0: p.x0 - REALM_POND_RIM, z0: p.z0 - REALM_POND_RIM, w: p.w + 2 * REALM_POND_RIM, d: p.d + 2 * REALM_POND_RIM });

describe('pond (W6): the water kind on the pond plot', () => {
  it('is pure and sits on the W1 pond plot, one cell of water at the lowest grass top, air above', () => {
    for (const seed of seeds) {
      const g = decodeRealm(newRealmTerrain(seed));
      const p = pondOf(g);
      expect(pondOf(g)).toEqual(p);
      const plot = tavernPlot(g).pond;
      expect([p.x0, p.z0, p.w, p.d]).toEqual([plot.x0, plot.z0, REALM_POND_PLOT, REALM_POND_PLOT]);
      let low = Number.POSITIVE_INFINITY;
      for (let z = p.z0; z < p.z0 + p.d; z++) for (let x = p.x0; x < p.x0 + p.w; x++) low = Math.min(low, groundAt(1, seed, x, z));
      expect(p.level).toBe(low);
      expect(pondWaterCells(g)).toHaveLength(REALM_POND_PLOT * REALM_POND_PLOT);
      for (const c of pondWaterCells(g)) {
        expect(getCell(g, c.x, p.level, c.z)).toBe(R_WATER);
        expect(kindOf(g, c.x, p.level, c.z)).toBe('water');
        for (let y = p.level + 1; y < g.h; y++) expect(getCell(g, c.x, y, c.z)).toBe(R_AIR);
        expect(isRealmWater(g, c.x, p.level, c.z)).toBe(true);
      }
    }
  });
  it('is never stored: an untouched realm encodes to no chunk at all, and the generator chunk itself has no water', () => {
    const t = newRealmTerrain(77);
    const g = decodeRealm(t);
    for (let cz = 0; cz < REALM_CHUNKS_PER_SIDE; cz++)
      for (let cx = 0; cx < REALM_CHUNKS_PER_SIDE; cx++) {
        expect(encodeChunk(g, cx, cz)).toBeNull();
        expect(makeBaseChunk(1, 77, cx, cz).includes(R_WATER)).toBe(false);
      }
    expect(t.palette.includes('water')).toBe(false);
    expect(g.palette.includes('water')).toBe(false);
  });
  it('survives a save round trip next to a placed block (same chunk), and the palette never names it', () => {
    const t = newRealmTerrain(5);
    const g = decodeRealm(t);
    const p = pondOf(g);
    const x = p.x0 - 3;
    const z = p.z0;
    const y = topSolid(g, x, z) + 1;
    setCell(g, x, y, z, kindIndex(g, 'stone'));
    const cx = Math.floor(p.x0 / 16);
    const cz = Math.floor(p.z0 / 16);
    storeChunk(t, g, Math.floor(x / 16), Math.floor(z / 16));
    storeChunk(t, g, cx, cz);
    const back = decodeRealm(t);
    expect(back.cells).toEqual(g.cells);
    expect(t.palette.includes('water')).toBe(false);
    expect(pondBaseChunk(1, 5, REALM_START_SIZE, cx, cz).includes(R_WATER)).toBe(true);
  });
  it('is not walkable: no stand spot, no body fit, the stick stops at the bank and paths go round it', () => {
    for (const seed of seeds.slice(0, 30)) {
      const g = decodeRealm(newRealmTerrain(seed));
      const p = pondOf(g);
      for (const c of pondWaterCells(g)) {
        for (let y = p.level; y < p.level + 3; y++) expect(standable(g, c.x, y, c.z)).toBe(false);
        expect(fits(g, c.x + 0.5, c.z + 0.5, p.level)).toBe(false);
      }
      const spots = pondCastSpots(g);
      // Walk west into the water from a cast cell on the east bank: the body never gets over a water column.
      const east = spots.find((s) => s.x === p.x0 + p.w);
      if (east) {
        let b = { x: east.x + 0.5, y: east.y, z: east.z + 0.5 };
        for (let i = 0; i < 40; i++) b = moveStep(g, b, -0.1, 0);
        // The body may hang over the bank's edge like over any ledge (its middle at most REALM_BODY_R out), never drop in.
        expect(b.x).toBeGreaterThan(p.x0 + p.w - REALM_BODY_R);
        expect(b.y).toBe(east.y);
      }
      // A path across: from the west bank to the east bank never stands on a water column.
      const west = spots.find((s) => s.x === p.x0 - 1);
      if (east && west) {
        const r = findRealmPath(g, west, (c) => c.x === east.x && c.z === east.z, east);
        for (const c of r.path) expect(inPlot(p, c.x, c.z)).toBe(false);
      }
    }
  });
  it('a block never goes into the water, the water and the rim are protected (place and punch, any height)', () => {
    const { s, g } = realmKit();
    const p = pondOf(g);
    const c = pondWaterCells(g)[0]!;
    expect(openCellProblem(g, { x: c.x, y: p.level, z: c.z }, [])).toBe('taken');
    expect(realmPlaceProblem(s.realm, g, { x: c.x, y: p.level, z: c.z }, null)).toBe('protected');
    const r = rim(p);
    for (const [x, z] of [
      [r.x0, r.z0],
      [r.x0 + r.w - 1, r.z0 + 2],
      [p.x0 + 1, r.z0 + r.d - 1],
    ] as const) {
      // The east rim may lie under the tavern plot (also protected); the west rim is always the pond's.
      if (x === r.x0) expect(protectedPlot(g, x, z)).toBe('pond');
      else expect(protectedPlot(g, x, z)).not.toBeNull();
      const top = topSolid(g, x, z);
      expect(realmPlaceProblem(s.realm, g, { x, y: top + 1, z }, null)).toBe('protected');
      expect(hitRealmBlock(s, g, { x, y: top, z }, 10_000, 0, always(0), null)).toEqual({ ok: false, problem: 'protected' });
    }
    // One column past the rim is free land again.
    expect(protectedPlot(g, r.x0 - 1, p.z0)).toBeNull();
  });
});

describe('pond cast cells (W6, the lakeLayout castSpots rule)', () => {
  it('every seed has cast cells; each is a free stand cell on the bank, never water, edge-next to water, inside the protected rim', () => {
    for (const seed of seeds) {
      const g = decodeRealm(newRealmTerrain(seed));
      const p = pondOf(g);
      const spots = pondCastSpots(g);
      expect(spots.length).toBeGreaterThanOrEqual(8);
      for (const s of spots) {
        expect(standable(g, s.x, s.y, s.z)).toBe(true);
        expect(inPlot(p, s.x, s.z)).toBe(false);
        expect(inPlot(rim(p), s.x, s.z)).toBe(true);
        expect(pondWaterCells(g).some((w) => Math.abs(w.x - s.x) + Math.abs(w.z - s.z) === 1)).toBe(true);
        expect(pondCastOk(g, { x: s.x + 0.5, y: s.y, z: s.z + 0.5 })).toBe(true);
      }
    }
  });
  it('a tap on water picks the closest bank cell; the bobber lands on the tapped water', () => {
    const g = decodeRealm(newRealmTerrain(11));
    const p = pondOf(g);
    const w = { x: p.x0, z: p.z0 + 1 };
    const spot = nearestPondCast(g, null, w)!;
    expect(Math.hypot(spot.x - w.x, spot.z - w.z)).toBe(1);
    expect(pondBobberCell(g, spot, w)).toEqual(w);
    // A tap on the bank aims at the water next to the spot.
    const b = pondBobberCell(g, spot, { x: spot.x, z: spot.z })!;
    expect(inPlot(p, b.x, b.z)).toBe(true);
  });
  it('pondCastOk is false away from the bank (the spawn, a cell further out, a body too high)', () => {
    const { g, body } = realmKit();
    const p = pondOf(g);
    expect(pondCastOk(g, body)).toBe(false);
    const s = pondCastSpots(g).find((c) => c.x === p.x0 - 1)!;
    expect(pondCastOk(g, { x: s.x - REALM_POND_CAST_REACH - 0.6, y: s.y, z: s.z + 0.5 })).toBe(false);
    expect(pondCastOk(g, { x: s.x + 0.5, y: s.y + 4, z: s.z + 0.5 })).toBe(false);
  });
});

describe('pond water type (W6): the lake rules with a longer bite wait', () => {
  it('the same catch, rank, size and reel as the lake for the same rolls; only the wait is REALM_POND_WAIT_MULT longer', () => {
    expect(REALM_POND_WAIT_MULT).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 200; i++) {
      const lake = newWaterSession('lake', seededRng(i));
      const pond = newWaterSession('pond', seededRng(i));
      expect({ ...pond, waitMs: 0 }).toEqual({ ...lake, waitMs: 0 });
      expect(pond.waitMs).toBe(Math.round(lake.waitMs * REALM_POND_WAIT_MULT));
    }
  });
});
