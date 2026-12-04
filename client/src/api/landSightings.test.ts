import { describe, expect, it } from 'vitest';
import { LAND_SIGHTINGS_KEY, loadSightings, noteSightings } from './landSightings.ts';

const mem = () => {
  const m = new Map<string, string>();
  let writes = 0;
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => (writes++, void m.set(k, v)), writes: () => writes, raw: () => m.get(LAND_SIGHTINGS_KEY) };
};

describe('land sightings on the device', () => {
  it('starts empty, keeps the first time, writes only on a new sighting', () => {
    const s = mem();
    expect(loadSightings(s)).toEqual({});
    expect(noteSightings(['critter:frog', null], 100, s)).toBe(true);
    expect(noteSightings(['critter:frog'], 200, s)).toBe(false);
    expect(noteSightings([], 200, s)).toBe(false);
    expect(noteSightings(['critter:dragon', 'landmark:old_well'], 200, s)).toBe(false);
    expect(s.writes()).toBe(1);
    expect(noteSightings(['weather:rain'], 300, s)).toBe(true);
    expect(loadSightings(s)).toEqual({ 'critter:frog': 100, 'weather:rain': 300 });
  });
  it('a broken entry or no storage reads as empty and never throws', () => {
    const s = mem();
    s.setItem(LAND_SIGHTINGS_KEY, '{nope');
    expect(loadSightings(s)).toEqual({});
    expect(loadSightings(null)).toEqual({});
    expect(noteSightings(['critter:frog'], 1, null)).toBe(false);
    const full = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(noteSightings(['critter:frog'], 1, full)).toBe(false);
  });
});
