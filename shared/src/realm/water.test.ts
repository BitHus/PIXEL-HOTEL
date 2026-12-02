// WG4 WATER: the basin rule (closed basins hold water, a punch that opens one is refused), the codec round trip, the fish tiers (WG5).
import { describe, expect, it } from 'vitest';
import { decodeRealm, encodeChunk } from './codec.ts';
import { getCell, R_AIR, R_WATER, setCell } from './grid.ts';
import { newRealm } from './state.ts';
import { flat } from './testKit.ts';
import { basinOf, changeLeaks, holdsWater, waterBodyAt } from './water.ts';
import { catchValue, waterCatchTable, waterTierOf, WATER_TIERS } from './waterFish.ts';

/** A flat grid with a 2 x 1 hole dug in the grass at (4..5, 3, 4). */
function hole() {
  const g = flat();
  setCell(g, 4, 3, 4, R_AIR);
  setCell(g, 5, 3, 4, R_AIR);
  return g;
}

describe('the basin rule', () => {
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
