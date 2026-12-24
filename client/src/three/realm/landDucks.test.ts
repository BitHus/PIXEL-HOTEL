// D25 ducks in your pond: the pure part (which pond, banks, arrival, paddling over water only, shy, still).
import { farTris } from '../animals/animals3d.ts';
import { newGrid, R_AIR, R_GRASS, R_STONE, R_WATER, REALM_MAX, type RealmGrid, setCell } from '@pixel-hotel/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  builtPond,
  duckCountOf,
  duckPose,
  LAND_DUCK_ARRIVE_MS,
  LAND_DUCK_BANK_MS,
  LAND_DUCK_HOP_MS,
  LAND_DUCK_MIN_SURFACE,
  newDucks,
  paddleClear,
  pondBanks,
  stepDucks,
  LAND_DUCK_TRIS_MAX,
} from './landDucks.ts';

/** A flat land (stone to y 2, grass on y 3), 16 x 16 columns. */
function land(): RealmGrid {
  const g = newGrid(1, 1, REALM_MAX);
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) setCell(g, x, y, z, y === 3 ? R_GRASS : R_STONE);
  return g;
}

/** Digs a w x d pond at y 3 from (x0, z0) and fills it; returns the placed water keys. */
function pond(g: RealmGrid, x0: number, z0: number, w: number, d: number): string[] {
  const keys: string[] = [];
  for (let z = z0; z < z0 + d; z++)
    for (let x = x0; x < x0 + w; x++) {
      setCell(g, x, 3, z, R_WATER);
      keys.push(`${x},3,${z}`);
    }
  return keys;
}

describe('builtPond', () => {
  it('no water or a pond too small = no ducks', () => {
    const g = land();
    expect(builtPond(undefined, g)).toBeNull();
    expect(builtPond([], g)).toBeNull();
    const small = pond(g, 2, 2, LAND_DUCK_MIN_SURFACE - 1, 1);
    expect(builtPond(small, g)).toBeNull();
  });

  it('a big enough built pond is found; of two, the larger one', () => {
    const g = land();
    const a = pond(g, 1, 1, 3, 2);
    const b = pond(g, 8, 8, 4, 3);
    const p = builtPond([...a, ...b], g)!;
    expect(p.surface.length).toBe(12);
    expect(p.id).toBe('8,3,8');
    expect(duckCountOf(p)).toBe(3);
    expect(duckCountOf(builtPond(a, g)!)).toBe(2);
  });

  it('a pond joined to natural (unplaced) water is not yours: no ducks', () => {
    const g = land();
    const keys = pond(g, 2, 2, 3, 2);
    setCell(g, 5, 3, 2, R_WATER); // natural water touching it
    expect(builtPond(keys, g)).toBeNull();
  });
});

describe('the ducks', () => {
  it('banks are dry ground beside the pond with air above', () => {
    const g = land();
    const p = builtPond(pond(g, 4, 4, 3, 2), g)!;
    const banks = pondBanks(g, p);
    expect(banks.length).toBe(10); // 3 + 3 along the long sides, 2 + 2 at the ends
    for (const b of banks) {
      expect(b.y).toBe(4);
      expect(p.surface.some((c) => c.x === Math.floor(b.x) && c.z === Math.floor(b.z))).toBe(false);
    }
  });

  it('come to the bank, hop in, then swim; reduced motion = already on the water', () => {
    const g = land();
    const p = builtPond(pond(g, 4, 4, 3, 2), g)!;
    const ducks = newDucks(p, pondBanks(g, p), 0, false);
    expect(ducks.length).toBe(2);
    expect(ducks.every((d) => d.phase === 'away' && !duckPose(d, 0, false).visible)).toBe(true);
    const t1 = LAND_DUCK_ARRIVE_MS;
    stepDucks(ducks, p, t1, 16, null, false);
    expect(ducks[0]!.phase).toBe('bank');
    expect(duckPose(ducks[0]!, t1, false).y).toBe(4);
    stepDucks(ducks, p, t1 + LAND_DUCK_BANK_MS, 16, null, false);
    expect(ducks[0]!.phase).toBe('hop');
    const mid = duckPose(ducks[0]!, t1 + LAND_DUCK_BANK_MS + LAND_DUCK_HOP_MS / 2, false);
    expect(mid.y).toBeGreaterThan(4);
    stepDucks(ducks, p, t1 + LAND_DUCK_BANK_MS + LAND_DUCK_HOP_MS, 16, null, false);
    expect(ducks[0]!.phase).toBe('swim');
    const still = newDucks(p, pondBanks(g, p), 0, true);
    expect(still.every((d) => d.phase === 'swim' && duckPose(d, 0, true).visible)).toBe(true);
  });

  it('only ever paddle over the pond (property: any avatar path, any time)', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.float({ min: 0, max: 16, noNaN: true }), fc.float({ min: 0, max: 16, noNaN: true })), { minLength: 1, maxLength: 40 }), (walk) => {
        const g = land();
        // An L-shaped pond: the straight line across its corner is land.
        const keys = [...pond(g, 2, 2, 5, 1), ...pond(g, 2, 3, 1, 4)];
        const p = builtPond(keys, g)!;
        const cols = new Set(p.surface.map((c) => `${c.x},${c.z}`));
        const ducks = newDucks(p, pondBanks(g, p), 0, true);
        let t = 0;
        for (const [x, z] of walk) {
          for (let i = 0; i < 20; i++) {
            t += 100;
            stepDucks(ducks, p, t, 100, { x, z }, false);
            for (const d of ducks) if (!cols.has(`${Math.floor(d.x)},${Math.floor(d.z)}`)) return false;
          }
        }
        return true;
      }),
      { numRuns: 40 },
    );
  });

  it('a duck paddles away when you come close', () => {
    const g = land();
    const p = builtPond(pond(g, 2, 2, 8, 2), g)!;
    const ducks = newDucks(p, [], 0, true);
    const d = ducks[0]!;
    d.x = 5.5;
    d.z = 2.5;
    d.to = { x: 5, y: 3, z: 2 };
    d.rest = 1e9; // resting a long time: only the avatar moves it
    stepDucks(ducks, p, 100, 100, { x: 4.6, z: 2.5 }, false);
    expect(d.to.x).toBeGreaterThan(5);
    const before = d.x;
    stepDucks(ducks, p, 600, 500, { x: 4.6, z: 2.5 }, false);
    expect(d.x).toBeGreaterThan(before);
  });

  it('paddleClear refuses a line over land; three ducks fit their triangle budget', () => {
    const cols = new Set(['2,2', '3,2', '2,3']);
    expect(paddleClear(cols, 2.5, 2.5, { x: 3, y: 3, z: 2 })).toBe(true);
    expect(paddleClear(cols, 3.5, 2.5, { x: 2, y: 3, z: 3 })).toBe(false);
    expect(3 * farTris('duck')).toBeLessThanOrEqual(LAND_DUCK_TRIS_MAX);
  });

  it('a dug hole without water is no pond', () => {
    const g = land();
    setCell(g, 4, 3, 4, R_AIR);
    expect(builtPond(['4,3,4'], g)).toBeNull();
  });
});
