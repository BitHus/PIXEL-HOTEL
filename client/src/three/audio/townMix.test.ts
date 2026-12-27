import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { townTarget } from '../square/hourGrade.ts';
import { townSoundMap } from '../square/townSound3d.ts';
import { anvilTaps, canalPlop, surfWash, tavernSpill, waterDrop } from './townCues.ts';
import {
  distanceGain, TOWN_BED_MAX, TOWN_GAP_MS, TOWN_LOOPS, TOWN_ZONES, TownClock, townCues, townHearing, townLoopTargets, townSurface, ZONE_RANGE,
} from './townMix.ts';
import { cueMs } from './voiceLimiter.ts';

const map = townSoundMap();
const sum = (t: Record<string, number>) => Object.values(t).reduce((s, v) => s + v, 0);

describe('distance fade', () => {
  it('is full near, silent far and never grows with distance', () => {
    expect(distanceGain(0, 2, 10)).toBe(1);
    expect(distanceGain(10, 2, 10)).toBe(0);
    expect(distanceGain(Infinity, 2, 10)).toBe(0);
    fc.assert(fc.property(fc.double({ min: 0, max: 40, noNaN: true }), fc.double({ min: 0, max: 5, noNaN: true }), (d, step) => distanceGain(d + step, 2, 10) <= distanceGain(d, 2, 10)));
  });
});

describe('the town sound map', () => {
  it('has every zone from the data, and each is full at its own spot', () => {
    for (const z of TOWN_ZONES) {
      const p = map.zones[z][0]!;
      expect(p, z).toBeDefined();
      expect(townHearing(map, p.x, p.y).zones[z]).toBe(1);
    }
  });
  it('the zones are local: on the plaza only the fountain is loud', () => {
    const h = townHearing(map, map.plaza.x, map.plaza.y + 4);
    expect(h.zones.fountain).toBeGreaterThan(0.8);
    expect(h.zones.mill).toBe(0);
    expect(h.zones.tavern).toBe(0);
    expect(h.zones.canal).toBe(0);
    expect(h.market).toBe(1);
    expect(ZONE_RANGE.fountain[1]).toBeGreaterThan(ZONE_RANGE.fountain[0]);
  });
});

describe('loops', () => {
  it('stay quiet everywhere and duck under a panel', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 48, noNaN: true }), fc.double({ min: 0, max: 36, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (x, y, dark) => {
        const h = townHearing(map, x, y);
        const open = townLoopTargets(h, dark, false);
        const ducked = townLoopTargets(h, dark, true);
        return TOWN_LOOPS.every((l) => open[l] >= 0) && sum(open) <= TOWN_BED_MAX + 1e-9 && sum(ducked) < sum(open);
      }),
    );
  });
  it('day has the market, night has none of it, dusk is in between', () => {
    const h = townHearing(map, map.plaza.x, map.plaza.y);
    const murmur = [0, 0.3, 0.6, 1].map((dark) => townLoopTargets(h, dark, false).murmur);
    expect(murmur[3]).toBe(0);
    for (let i = 1; i < murmur.length; i++) expect(murmur[i]!).toBeLessThan(murmur[i - 1]!);
  });
});

describe('one-shots', () => {
  it('birds and the smith by day, crickets by night, zone voices only in earshot', () => {
    const at = map.zones.anvil[0]!;
    const h = townHearing(map, at.x, at.y);
    expect(Object.keys(townCues(h, 0))).toEqual(expect.arrayContaining(['bird', 'chatter', 'anvil']));
    expect(townCues(h, 1).anvil).toBeUndefined();
    expect(townCues(h, 1).cricket).toBeDefined();
    expect(townCues(h, 0).creak).toBeUndefined();
  });
  it('the clock waits a first gap and keeps the gaps', () => {
    const c = new TownClock();
    const rng = () => 0;
    expect(c.tick({ drop: 1 }, 100, rng)).toEqual([]);
    expect(c.tick({ drop: 1 }, TOWN_GAP_MS.drop[0], rng)).toEqual([{ cue: 'drop', level: 1 }]);
    expect(c.tick({ drop: 1 }, 100, rng)).toEqual([]);
    expect(c.tick({}, 100000, rng)).toEqual([]);
  });
  it('voices are small and short', () => {
    for (const rng of [() => 0, () => 0.5, () => 0.99]) {
      for (const parts of [waterDrop(rng), canalPlop(rng), anvilTaps(rng), tavernSpill(rng)]) {
        expect(parts.every((p) => p.g > 0 && p.g <= 0.05)).toBe(true);
        expect(cueMs(parts)).toBeLessThanOrEqual(2000);
      }
    }
  });
  it('the beach wave is soft, a little longer, and silent far from the water', () => {
    for (const rng of [() => 0, () => 0.5, () => 0.99]) {
      const parts = surfWash(1, rng);
      expect(parts.every((p) => p.g > 0 && p.g <= 0.05)).toBe(true);
      expect(cueMs(parts)).toBeLessThanOrEqual(3500);
      expect(surfWash(0, rng).every((p) => p.g === 0)).toBe(true);
    }
  });
});

describe('the clock decides, not the stage', () => {
  it('noon sounds like day and midnight like night, whatever the stage toggle says', () => {
    for (const stageNight of [true, false]) {
      expect(townTarget(stageNight, 12).pools).toBe(0);
      expect(townTarget(stageNight, 0).pools).toBe(1);
    }
  });
});

describe('town footsteps', () => {
  it('plank bridge = wood, straw yard = straw, the rest stone', () => {
    expect(townSurface('bridge', 'plank')).toBe('wood');
    expect(townSurface('bridge', 'stone')).toBe('stone');
    expect(townSurface('straw', null)).toBe('straw');
    for (const g of ['cobble', 'plaza', 'street', 'setts', 'quay', 'brick']) expect(townSurface(g, null)).toBe('stone');
  });
});
