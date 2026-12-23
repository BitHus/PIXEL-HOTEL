import { describe, expect, it } from 'vitest';
import type { Plant } from '@pixel-hotel/shared';
import { GROW_RING_CALM_Y, GROW_RING_MAX, GROW_RING_REACH_CELLS, growMark, growMarks, ripened, type GrowSpot } from './growRing.ts';

const plant = (plantedAt = 0, readyAt = 1000): Plant => ({ seed: 'turnip_seed', plantedAt, readyAt }) as Plant;
const spot = (key: string, x: number, z: number, p = plant()): GrowSpot => ({ key, x, y: 0, z, plant: p });

describe('growMark', () => {
  it('a growing plant shows a filling ring, not tappable', () => {
    const m = growMark('1,1', plant(), 250);
    expect(m).toMatchObject({ thing: 'plant:1,1', tier: 'busy', look: 'ring', tappable: false });
    expect(m.fill).toBeCloseTo(0.25);
  });
  it('a ripe plant shows the ready tick', () => {
    expect(growMark('1,1', plant(), 1000)).toMatchObject({ tier: 'ready', look: 'tick', tappable: false });
  });
});

describe('growMarks', () => {
  it('leaves out plants beyond the reach', () => {
    const out = growMarks([spot('a', 2, 0), spot('b', GROW_RING_REACH_CELLS + 1, 0)], { x: 0, z: 0 }, 100);
    expect(out.map((o) => o.mark.thing)).toEqual(['plant:a']);
  });
  it('keeps only the nearest GROW_RING_MAX', () => {
    const spots = Array.from({ length: GROW_RING_MAX + 5 }, (_, i) => spot(`p${i}`, (i % 5) * 0.5, Math.floor(i / 5) * 0.5));
    const out = growMarks(spots, { x: 0, z: 0 }, 100);
    expect(out).toHaveLength(GROW_RING_MAX);
    expect(out[0]!.distPx).toBeLessThanOrEqual(out[out.length - 1]!.distPx);
  });
  it('floats the mark above the plant and reports the distance in px', () => {
    const [o] = growMarks([spot('a', 3, 4)], { x: 0, z: 0 }, 100, 32);
    expect(o!.top.y).toBeGreaterThan(0.28);
    expect(o!.distPx).toBe(5 * 32);
  });
});

describe('growMarks, calm (the cellar beds)', () => {
  it('marks only ripe plants, low over them', () => {
    const spots = [spot('young', 1, 0, plant(0, 5000)), spot('ripe', 2, 0)];
    const out = growMarks(spots, { x: 0, z: 0 }, 1500, 32, true);
    expect(out.map((o) => [o.mark.thing, o.mark.look])).toEqual([['plant:ripe', 'tick']]);
    expect(out[0]!.top.y).toBe(GROW_RING_CALM_Y);
  });
});

describe('ripened', () => {
  it('reports a plant that was growing and is ripe now, once', () => {
    const a = growMarks([spot('a', 1, 0)], { x: 0, z: 0 }, 900);
    const r1 = ripened(new Set(), a);
    expect(r1.ripe).toEqual([]);
    const b = growMarks([spot('a', 1, 0)], { x: 0, z: 0 }, 1000);
    const r2 = ripened(r1.growing, b);
    expect(r2.ripe).toEqual(['a']);
    expect(ripened(r2.growing, b).ripe).toEqual([]);
  });
  it('a plant that comes into view already ripe makes no chime', () => {
    const b = growMarks([spot('a', 1, 0)], { x: 0, z: 0 }, 2000);
    expect(ripened(new Set(), b).ripe).toEqual([]);
  });
});
