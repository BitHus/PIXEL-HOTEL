// DC15 LANTERN HUNT: 5 seeded glimmers, found by walking close, cosmetic only, never on a landmark spot.
import { describe, expect, it } from 'vitest';
import type { GameState } from '../gameState.ts';
import { world2 } from './gen2/world.ts';
import { LANDMARK_FIND_RADIUS, realmLandmarks } from './landmarks.ts';
import { discoverLanterns, LANTERN_FIND_RADIUS, LANTERN_HUNT_COUNT, lanternLine, lanternSpots, lanternsFound } from './lanternHunt.ts';
import { newRealm } from './state.ts';
import { realmKit } from './testKit.ts';

const seeds = Array.from({ length: 20 }, (_, i) => i * 7919 + 3);

function island(seed: number): GameState {
  const { s } = realmKit(undefined, 2);
  return { ...s, realm: newRealm(seed, undefined, 2) };
}

describe('DC15 lantern hunt', () => {
  it('gen 1 has none; gen 2 gives 5 deterministic spots on dry land', () => {
    expect(lanternSpots(1, 5)).toEqual([]);
    for (const seed of seeds) {
      const a = lanternSpots(2, seed);
      expect(a).toHaveLength(LANTERN_HUNT_COUNT);
      expect(lanternSpots(2, seed)).toBe(a);
      const w = world2(seed);
      for (const p of a) expect(w.surface[p.z * w.w + p.x]).toBe(1);
      expect(new Set(a.map((p) => `${p.x},${p.z}`)).size).toBe(LANTERN_HUNT_COUNT);
    }
  });

  it('never within reach of a WG12 landmark spot', () => {
    for (const seed of seeds)
      for (const p of lanternSpots(2, seed))
        for (const l of realmLandmarks(2, seed)) {
          const r = l.plot;
          const d = Math.max(r.x0 - p.x, p.x - (r.x0 + r.w - 1), r.z0 - p.z, p.z - (r.z0 + r.d - 1), 0);
          expect(d).toBeGreaterThan(LANDMARK_FIND_RADIUS + LANTERN_FIND_RADIUS);
        }
  });

  it('finds a glimmer once by standing close; changes only RealmState.lanternHunt (no xp, gems, gold, items)', () => {
    const s = island(seeds[3]!);
    const p = lanternSpots(2, s.realm.seed)[1]!;
    expect(discoverLanterns(s, { x: p.x + 20, z: p.z }).newly).toEqual([]);
    const r = discoverLanterns(s, { x: p.x + 0.5 + LANTERN_FIND_RADIUS, z: p.z + 0.5 });
    expect(r.newly).toEqual([1]);
    expect(r.found).toBe(1);
    expect(lanternsFound(r.state.realm)).toEqual([1]);
    expect({ ...r.state, realm: s.realm }).toEqual(s);
    expect(discoverLanterns(r.state, { x: p.x, z: p.z }).newly).toEqual([]);
    expect(lanternLine()).toBe('A small lantern lights up here.');
    expect(lanternLine()).not.toMatch(/\d/); // BIG-LAND-4: no counter on the land
  });

  it('ignores junk in the saved list', () => {
    expect(lanternsFound({ lanternHunt: [3, 3, 9, -1, 0, 1.5] })).toEqual([0, 3]);
  });
});
