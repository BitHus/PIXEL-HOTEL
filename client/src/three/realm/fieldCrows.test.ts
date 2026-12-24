// FV10 crows on the field: the pure part (spots, scare, flock, return, still).
import type { SeedId } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { farTris } from '../animals/animals3d.ts';
import {
  CROW_FIRST_MS,
  CROW_FLEE_R,
  CROW_FLY_MS,
  CROW_LAND_MS,
  CROW_MAX,
  CROW_SPACING,
  CROW_TRIS_MAX,
  CROW_VISIT_MS,
  CROW_AWAY_MS,
  CROW_AWAY_JITTER_MS,
  type Crow,
  type CrowPlant,
  crowPose,
  crowSpots,
  newCrow,
  stepCrows,
} from './fieldCrows.ts';

/** A w x h field of one seed at y 4, from (x0, z0). */
function field(seed: SeedId, x0: number, z0: number, w: number, h: number): CrowPlant[] {
  const out: CrowPlant[] = [];
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) out.push({ x: x0 + x, y: 4, z: z0 + z, seed });
  return out;
}

/** The first visit with crows for this seed (some visits roll none). */
function visitWithCrows(plants: CrowPlant[], seed: number): number {
  for (let v = 0; v < 50; v++) if (crowSpots(plants, seed, v, 0, 0).length > 0) return v;
  throw new Error('no visit with crows');
}

describe('FV10 crows: where they sit', () => {
  const crops = field('turnip_seed', 0, 0, 5, 4);
  const seed = 77;
  const v = visitWithCrows(crops, seed);

  it('sit only on a field of food crops near the avatar, capped, spaced, same input = same spots', () => {
    const a = crowSpots(crops, seed, v, 0, 0);
    expect(crowSpots(crops, seed, v, 0, 0)).toEqual(a);
    expect(a.length).toBeGreaterThan(0);
    expect(a.length).toBeLessThanOrEqual(CROW_MAX);
    for (const s of a) {
      expect(s.y).toBe(5); // on the soil top, beside the crop
      expect(crops.some((p) => p.x === Math.floor(s.x) && p.z === Math.floor(s.z))).toBe(true);
    }
    for (const s of a)
      for (const o of a) if (s !== o) expect(Math.max(Math.abs(Math.floor(s.x) - Math.floor(o.x)), Math.abs(Math.floor(s.z) - Math.floor(o.z)))).toBeGreaterThanOrEqual(CROW_SPACING);
  });
  it('never on block seeds, a lone crop, far fields, at night or in rain', () => {
    expect(crowSpots(field('dirt_seed', 0, 0, 5, 4), seed, v, 0, 0)).toEqual([]);
    expect(crowSpots([{ x: 0, y: 4, z: 0, seed: 'turnip_seed' }, { x: 9, y: 4, z: 9, seed: 'turnip_seed' }], seed, v, 0, 0)).toEqual([]);
    expect(crowSpots(crops, seed, v, 60, 60)).toEqual([]);
    expect(crowSpots(crops, seed, v, 0, 0, { night: true })).toEqual([]);
    expect(crowSpots(crops, seed, v, 0, 0, { wet: true })).toEqual([]);
  });
  it('fit the triangle budget (their boxes cost at most 300)', () => {
    expect(CROW_MAX * farTris('crow')).toBeLessThanOrEqual(CROW_TRIS_MAX);
    expect(CROW_TRIS_MAX).toBeLessThanOrEqual(300);
  });
  it('some visits bring no crows, the spots change between visits', () => {
    const counts = Array.from({ length: 40 }, (_, i) => crowSpots(crops, seed, i, 0, 0).length);
    expect(counts.some((n) => n === 0)).toBe(true);
    expect(counts.filter((n) => n > 0).length).toBeGreaterThan(10);
    expect(Math.floor(CROW_VISIT_MS / 60_000)).toBe(20);
  });
});

describe('FV10 crows: scare, flock, return', () => {
  const crops = field('carrot_seed', 0, 0, 6, 6);
  const seed = 5;
  const spots = crowSpots(crops, seed, visitWithCrows(crops, seed), 3, 3);
  /** Crows that already landed (the avatar far away). */
  function landed(): Crow[] {
    const cs = spots.map((s) => newCrow(s, 0, false));
    stepCrows(cs, 100, 100, CROW_FIRST_MS + 1, false);
    stepCrows(cs, 100, 100, CROW_FIRST_MS + CROW_LAND_MS + 2, false);
    return cs;
  }

  it('land only while the avatar is far, and are hidden until then', () => {
    const cs = spots.map((s) => newCrow(s, 0, false));
    expect(crowPose(cs[0]!, 0, false).visible).toBe(false);
    stepCrows(cs, spots[0]!.x, spots[0]!.z + CROW_FLEE_R + 1, CROW_FIRST_MS + 1, false); // near the field: they wait
    expect(cs.every((c) => c.phase === 'away')).toBe(true);
    expect(landed().every((c) => c.phase === 'here')).toBe(true);
  });
  it('the whole flock bursts up in the frame the avatar walks up, then stays away and comes back once the avatar left', () => {
    const cs = landed();
    const t0 = 10_000;
    const s = cs[0]!.spot;
    const n = stepCrows(cs, s.x + 1, s.z, t0, false);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(cs[0]!.phase).toBe('flying');
    for (const c of cs) if (Math.hypot(c.spot.x - s.x, c.spot.z - s.z) < 4) expect(c.phase).toBe('flying');
    // Flight climbs and goes away from the avatar.
    const mid = crowPose(cs[0]!, t0 + CROW_FLY_MS * 0.8, false);
    expect(mid.y).toBeGreaterThan(s.y + 1);
    expect(Math.hypot(mid.x - (s.x + 1), mid.z - s.z)).toBeGreaterThan(3);
    stepCrows(cs, s.x + 1, s.z, t0 + CROW_FLY_MS + 1, false);
    expect(cs[0]!.phase).toBe('away');
    // Avatar still on the field after the away time: it waits.
    const back = t0 + CROW_FLY_MS + 2 + CROW_AWAY_MS + CROW_AWAY_JITTER_MS;
    stepCrows(cs, s.x + 1, s.z, back, false);
    expect(cs[0]!.phase).toBe('away');
    // Avatar gone: it glides back in.
    stepCrows(cs, 200, 200, back + 2000, false);
    expect(cs[0]!.phase).toBe('landing');
  });
  it('reduced motion: sitting still, never flying', () => {
    const cs = spots.map((s) => newCrow(s, 0, true));
    expect(cs.every((c) => c.phase === 'here')).toBe(true);
    expect(stepCrows(cs, cs[0]!.spot.x, cs[0]!.spot.z, 5000, true)).toBe(0);
    const p = crowPose(cs[0]!, 5000, true);
    expect(p).toMatchObject({ visible: true, head: 0, flap: 0, y: cs[0]!.spot.y });
  });
});
