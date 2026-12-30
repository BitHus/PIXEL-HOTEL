import { describe, expect, it } from 'vitest';
import { REALM_POND_PLOT, REALM_SHAFT_PLOT, REALM_START_SIZE, REALM_TAVERN_PLOT } from '../config/realm.ts';
import { decodeRealm, newRealmTerrain } from './codec.ts';
import { getCell, R_LAVA, realmWindow, topSolid } from './grid.ts';
import { realmPlaceProblem } from './place.ts';
import { gardenFence, gardenGateColumn } from './landEntrance.ts';
import { inPlot, protectedPlot, type RealmPlot, seededPlot, tavernPlot } from './plots.ts';
import { hitRealmBlock } from './punch.ts';
import { findSpawn, surfacePoolOf } from './terrain.ts';
import { always, realmKit } from './testKit.ts';

const seeds = Array.from({ length: 300 }, (_, i) => i * 7919 + 3);
const cols = (p: RealmPlot): [number, number][] => {
  const out: [number, number][] = [];
  for (let z = p.z0; z < p.z0 + p.d; z++) for (let x = p.x0; x < p.x0 + p.w; x++) out.push([x, z]);
  return out;
};
const overlap = (a: RealmPlot, b: RealmPlot): boolean => cols(a).some(([x, z]) => inPlot(b, x, z));

describe('tavernPlot (W1)', () => {
  it('has the proposal sizes and the doorstep at the window centre', () => {
    const p = tavernPlot({ seed: 1, size: REALM_START_SIZE });
    expect([p.tavern.w, p.tavern.d]).toEqual([REALM_TAVERN_PLOT.w, REALM_TAVERN_PLOT.d]);
    expect([p.shaft.w, p.shaft.d]).toEqual([REALM_SHAFT_PLOT, REALM_SHAFT_PLOT]);
    expect([p.pond.w, p.pond.d]).toEqual([REALM_POND_PLOT, REALM_POND_PLOT]);
    const win = realmWindow(REALM_START_SIZE);
    expect(p.door).toEqual({ x: win.x0 + 12, z: win.z0 + 12 });
  });
  it('is pure: the same land gives the same plots', () => {
    expect(tavernPlot({ seed: 9, size: 24 })).toEqual(tavernPlot({ seed: 9, size: 24 }));
  });
  it('every plot lies inside the window, none touch each other, the doorstep is free and touches the tavern', () => {
    const win = realmWindow(REALM_START_SIZE);
    for (const seed of seeds) {
      const land = { seed, size: REALM_START_SIZE };
      const p = tavernPlot(land);
      for (const pl of [p.tavern, p.shaft, p.pond]) {
        expect(pl.x0).toBeGreaterThanOrEqual(win.x0);
        expect(pl.z0).toBeGreaterThanOrEqual(win.z0);
        expect(pl.x0 + pl.w).toBeLessThanOrEqual(win.x1);
        expect(pl.z0 + pl.d).toBeLessThanOrEqual(win.z1);
      }
      expect(overlap(p.tavern, p.shaft)).toBe(false);
      expect(overlap(p.tavern, p.pond)).toBe(false);
      expect(overlap(p.shaft, p.pond)).toBe(false);
      expect(protectedPlot(land, p.door.x, p.door.z)).toBeNull();
      expect(inPlot(p.tavern, p.door.x, p.door.z - 1) || inPlot(p.tavern, p.door.x, p.door.z + 1)).toBe(true);
    }
  });
  it('never on or next to the surface lava pool, for many seeds', () => {
    for (const seed of seeds) {
      const g = decodeRealm(newRealmTerrain(seed));
      const p = tavernPlot(g);
      const pool = surfacePoolOf(seed);
      for (const pl of [p.tavern, p.shaft, p.pond])
        for (const [x, z] of cols(pl)) {
          expect(Math.hypot(x + 0.5 - pool.x, z + 0.5 - pool.z)).toBeGreaterThan(pool.r + 1);
          for (let y = 6; y < g.h; y++) expect(getCell(g, x, y, z)).not.toBe(R_LAVA);
        }
    }
  });
  it('the tavern stays near the middle (within 7 columns of the doorstep) and the doorstep is the spawn', () => {
    for (const seed of seeds) {
      const g = decodeRealm(newRealmTerrain(seed));
      const p = tavernPlot(g);
      for (const [x, z] of cols(p.tavern)) expect(Math.max(Math.abs(x - p.door.x), Math.abs(z - p.door.z))).toBeLessThanOrEqual(7);
      const s = findSpawn(g);
      expect([s.x, s.z]).toEqual([p.door.x, p.door.z]);
      expect(s.y).toBe(topSolid(g, s.x, s.z) + 1);
    }
  });
});

describe('protected (W1)', () => {
  it('refuses placing and punching at the gate and the pond at any height, and allows the doorstep', () => {
    const { s, g, sp } = realmKit();
    const p = tavernPlot(g);
    const gate = gardenGateColumn(g)!;
    for (const [x, z] of [[gate.x, gate.z], [p.pond.x0 + 1, p.pond.z0 + 1]] as const) {
      const top = topSolid(g, x, z);
      expect(realmPlaceProblem(s.realm, g, { x, y: top + 1, z }, null)).toBe('protected');
      expect(realmPlaceProblem(s.realm, g, { x, y: top + 3, z }, null)).toBe('protected');
      expect(hitRealmBlock(s, g, { x, y: top, z }, 10_000, 0, always(0), null)).toEqual({ ok: false, problem: 'protected' });
    }
    expect(protectedPlot(g, sp.x, sp.z)).toBeNull();
    expect(hitRealmBlock(s, g, { x: sp.x, y: sp.y - 1, z: sp.z }, 10_000, 0, always(0), null).ok).toBe(true);
  });

  it('where the mine and the crypt used to be is the player\'s own ground now (owner 30 Dec); seeded things still keep off it', () => {
    for (const seed of seeds.slice(0, 80)) {
      const g = decodeRealm(newRealmTerrain(seed));
      const p = tavernPlot(g);
      for (const [x, z] of cols(p.shaft)) {
        expect(protectedPlot(g, x, z)).not.toBe('shaft');
        expect(seededPlot(g, x, z)).toBe('shaft');
      }
      expect(protectedPlot(g, p.shaft.x0 + 1, p.shaft.z0 + 1)).toBeNull();
    }
    const { s, g } = realmKit();
    const p = tavernPlot(g).shaft;
    const [x, z] = [p.x0 + 1, p.z0 + 1];
    const top = topSolid(g, x, z);
    expect(realmPlaceProblem(s.realm, g, { x, y: top + 1, z }, null)).toBeNull();
    expect(hitRealmBlock(s, g, { x, y: top, z }, 10_000, 0, always(0), null).ok).toBe(true);
  });

  it('the ground behind the garden gate is free to build on; only the gate and its fence are kept (every land)', () => {
    for (const seed of seeds.slice(0, 80)) {
      const g = decodeRealm(newRealmTerrain(seed));
      const p = tavernPlot(g);
      const gate = gardenGateColumn(g)!;
      const kept = cols(p.tavern).filter(([x, z]) => protectedPlot(g, x, z) === 'tavern');
      expect(kept.length).toBe(5);
      expect(kept).toContainEqual([gate.x, gate.z]);
      for (const f of gardenFence(g)) expect(protectedPlot(g, f.x, f.z)).toBe('tavern');
      for (const [x, z] of cols(p.tavern)) expect(seededPlot(g, x, z)).toBe('tavern');
    }
    const { s, g } = realmKit();
    const p = tavernPlot(g);
    const free = cols(p.tavern).find(([x, z]) => protectedPlot(g, x, z) === null)!;
    const top = topSolid(g, free[0], free[1]);
    expect(realmPlaceProblem(s.realm, g, { x: free[0], y: top + 1, z: free[1] }, null)).toBeNull();
    expect(hitRealmBlock(s, g, { x: free[0], y: top, z: free[1] }, 10_000, 0, always(0), null).ok).toBe(true);
  });
});
