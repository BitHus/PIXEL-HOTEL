import { describe, expect, it } from 'vitest';
import { bedTargets, BED_LAYERS, ZONE_BEDS } from '../../audio/ambienceMix.ts';
import { areaSoundOf } from './areaSoundFlag.ts';
import { cuesFor, zoneCues } from './ambience3d.ts';
import { frogCroak, gullCry, millCreak, stoneHum } from './cues3d.ts';
import { cueMs } from './voiceLimiter.ts';
import { areaLandOf, soundZoneAt, ZONE_COAST_R, ZONE_HOLD_MS, ZONE_LAKE_R, ZoneHold, type AreaLand } from './soundZone3d.ts';

/** A 40x40 test island: sea ring 3 wide, a lake at (20..22, 20..22), a pine hill at (8..10, 28..30), stones at (30..31, 10..11), mill at (10..11, 10..11). */
function land(): AreaLand {
  const S = (x: number, z: number): number => (x < 3 || z < 3 || x >= 37 || z >= 37 ? 0 : x >= 20 && x <= 22 && z >= 20 && z <= 22 ? 2 : 1);
  return {
    w: 40,
    d: 40,
    surfaceAt: S,
    heightAt: (x, z) => (x >= 8 && x <= 10 && z >= 28 && z <= 30 ? 11 : 8),
    regionAt: () => 'meadow',
    marks: [
      { kind: 'stones', x0: 30, z0: 10, x1: 31, z1: 11 },
      { kind: 'mill', x0: 10, z0: 10, x1: 11, z1: 11 },
    ],
    groundY: 8,
  };
}

describe('soundZoneAt', () => {
  const l = land();
  it('finds each zone', () => {
    expect(soundZoneAt(l, 21.5, 21.5)).toBe('lake');
    expect(soundZoneAt(l, 21.5, 21.5 + ZONE_LAKE_R)).toBe('lake');
    expect(soundZoneAt(l, 4, 20)).toBe('coast');
    expect(soundZoneAt(l, 9, 29)).toBe('pine');
    expect(soundZoneAt(l, 30.5, 10.5)).toBe('stones');
    expect(soundZoneAt(l, 10.5, 10.5)).toBe('mill');
  });
  it('open meadow is the plain bed (null)', () => {
    expect(soundZoneAt(l, 15, 28)).toBeNull();
    expect(soundZoneAt(l, 20, 20 + 6 + ZONE_LAKE_R)).toBeNull();
  });
  it('the coast is heard only within its radius and outside the footprint', () => {
    expect(soundZoneAt(l, 3 + ZONE_COAST_R + 1, 20)).toBeNull();
    expect(soundZoneAt(l, -5, 20)).toBe('coast');
  });
  it('a hill of +2 is not pine, +3 is; the pine region counts anywhere', () => {
    const hill = (h: number): AreaLand => ({ ...l, heightAt: () => h });
    expect(soundZoneAt(hill(10), 15, 28)).toBeNull();
    expect(soundZoneAt(hill(11), 15, 28)).toBe('pine');
    expect(soundZoneAt({ ...l, regionAt: () => 'pine' }, 15, 28)).toBe('pine');
  });
  it('stones win over a lake and the mill over the coast', () => {
    const both: AreaLand = { ...l, marks: [{ kind: 'stones', x0: 20, z0: 20, x1: 21, z1: 21 }] };
    expect(soundZoneAt(both, 21, 21)).toBe('stones');
    expect(soundZoneAt({ ...l, marks: [{ kind: 'mill', x0: 4, z0: 20, x1: 5, z1: 21 }] }, 4, 20)).toBe('mill');
  });
});

describe('ZoneHold', () => {
  it('changes only after the new zone held, and a flicker resets', () => {
    const h = new ZoneHold();
    expect(h.update('lake', 0)).toBeNull();
    expect(h.update('lake', ZONE_HOLD_MS - 1)).toBeNull();
    expect(h.update('lake', ZONE_HOLD_MS)).toBe('lake');
    expect(h.update('coast', 1000)).toBe('lake');
    expect(h.update('lake', 1200)).toBe('lake');
    expect(h.update('coast', 1300)).toBe('lake');
    expect(h.update('coast', 1300 + ZONE_HOLD_MS)).toBe('coast');
  });
});

describe('the beds and cues', () => {
  it('every zone is a quiet bed (one scene, below the old tavern murmur) and differs from the plain outdoor bed', () => {
    const plain = bedTargets('outdoor', 0, false);
    for (const z of Object.keys(ZONE_BEDS) as (keyof typeof ZONE_BEDS)[]) {
      const t = bedTargets('outdoor', 0, false, z);
      expect(BED_LAYERS.reduce((a, k) => a + t[k], 0)).toBeLessThan(0.07);
      expect(t).not.toEqual(plain);
    }
  });
  it('a zone does not touch the tavern bed', () => {
    expect(bedTargets('tavern', 0.5, false, 'lake')).toEqual(bedTargets('tavern', 0.5, false));
  });
  it('frogs only at night, gulls only by day, no zone = the old cues', () => {
    expect(zoneCues('lake', true)).toContain('frog');
    expect(zoneCues('lake', false)).not.toContain('frog');
    expect(zoneCues('coast', false)).toContain('gull');
    expect(zoneCues('coast', true)).not.toContain('gull');
    expect(cuesFor({ scene: 'outdoor', crowd: 0, night: false, zone: null })).toEqual(['wind', 'bird']);
    expect(cuesFor({ scene: 'outdoor', crowd: 0, night: false, zone: 'mill' })).toEqual(['creak', 'wind']);
  });
  it('the new cues are short, quiet and finite', () => {
    let seed = 1;
    const rng = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const c of [frogCroak(rng), gullCry(rng), millCreak(rng), stoneHum(rng)]) {
      expect(c.length).toBeGreaterThan(0);
      expect(cueMs(c)).toBeLessThan(3000);
      for (const p of c) expect(p.g).toBeLessThanOrEqual(0.04);
    }
  });
});

describe('flag and real island', () => {
  it('?life wins over the config', () => {
    expect(areaSoundOf(null, false)).toBe(false);
    expect(areaSoundOf(null, true)).toBe(true);
    expect(areaSoundOf('1', false)).toBe(true);
    expect(areaSoundOf('0', true)).toBe(false);
  });
  it('gen 1 has no zones; a gen 2 island gives the coast, a lake or more and never throws', () => {
    expect(areaLandOf(1, 5)).toBeNull();
    const w = areaLandOf(2, 12345)!;
    expect(w).not.toBeNull();
    const seen = new Set<string | null>();
    for (let z = 0; z < w.d; z += 2) for (let x = 0; x < w.w; x += 2) seen.add(soundZoneAt(w, x, z));
    expect(seen.has('coast')).toBe(true);
    expect(seen.has(null)).toBe(true);
    expect(seen.has('lake')).toBe(true);
  });
});
