// BIG-LAND-4 WILD FINDS (3D plan): a model per find, rare ones glow and sparkle, the budget, the nearest pick, the motion, the words.
import { isPaletteName, WILD_FIND_DEFS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import {
  BOX_TRIS,
  nearestFinds,
  pickWildOnScreen,
  RING_MUSHROOM,
  RING_MUSHROOMS_MAX,
  ringGlow,
  SHAPED_FINDS,
  WILD_BUDGET,
  WILD_MODELS,
  WILD_PARTS_MAX,
  wildPose,
  wildTakeLine,
  wildTris,
} from './wildFindsPlan.ts';

describe('wild find models', () => {
  it('every find has a model of palette boxes that sits on the ground and stays inside its cell', () => {
    for (const f of WILD_FIND_DEFS) {
      const m = WILD_MODELS[f.id];
      expect(m, f.id).toBeDefined();
      for (const pt of m!) {
        expect(isPaletteName(pt.pal), `${f.id} ${pt.pal}`).toBe(true);
        expect(pt.y).toBeGreaterThanOrEqual(0);
        expect(Math.abs(pt.x) + pt.sx / 2).toBeLessThanOrEqual(0.5);
        expect(Math.abs(pt.z) + pt.sz / 2).toBeLessThanOrEqual(0.5);
        expect(pt.y + pt.sy).toBeLessThanOrEqual(1);
      }
    }
  });

  it('rare things LOOK rare: every rare find glows and sparkles; no common one does', () => {
    for (const f of WILD_FIND_DEFS) {
      const m = WILD_MODELS[f.id]!;
      const special = m.some((pt) => pt.spark) && (SHAPED_FINDS.has(f.id) || m.some((pt) => pt.glow)); // a shaped one shines by its material (the pearl)
      expect(special, f.id).toBe(f.rank !== 'common');
    }
  });

  it('LAND GROUND 26 DEC: the ice crystal stands in a stone foot and every crystal runs to a point', () => {
    const m = WILD_MODELS['wild:ice_crystal'] ?? WILD_MODELS[WILD_FIND_DEFS.find((f) => f.name === 'Ice crystal')!.id]!;
    expect(m.filter((pt) => pt.y === 0).every((pt) => ['steel', 'silver'].includes(pt.pal))).toBe(true);
    expect(m.filter((pt) => pt.tip === 0)).toHaveLength(3);
  });

  it('the budget: one draw call, the shown finds and the ring under the triangle cap', () => {
    expect(WILD_BUDGET.calls).toBe(1);
    expect(wildTris(999)).toBe((WILD_BUDGET.shown * WILD_PARTS_MAX + RING_MUSHROOMS_MAX * RING_MUSHROOM.length) * BOX_TRIS);
    expect(wildTris(999)).toBeLessThanOrEqual(WILD_BUDGET.tris);
  });
});

describe('what is drawn and how it moves', () => {
  it('the nearest within reach of sight, nearest first, at most the budget', () => {
    const spots = Array.from({ length: 80 }, (_, i) => ({ x: i, z: 0 }));
    const near = nearestFinds(spots, { x: 40.5, z: 0.5 });
    expect(near.length).toBe(WILD_BUDGET.shown);
    expect(near[0]).toEqual({ x: 40, z: 0 });
    expect(nearestFinds(spots, { x: 500, z: 500 })).toEqual([]);
  });

  it('reduced motion is still; the ring glows brighter while you stand in it', () => {
    expect(wildPose(3, 1, true)).toEqual({ sway: 0, spark: 1, spin: 0 });
    expect(Math.abs(wildPose(3, 1, false).sway)).toBeLessThanOrEqual(0.05);
    expect(ringGlow(2, 1, true)).toBeGreaterThan(ringGlow(2, 0, true));
    for (let t = 0; t < 6; t += 0.37) expect(ringGlow(t, 1, false)).toBeGreaterThan(ringGlow(t, 0, false));
  });

  it('a press picks the nearest shown find within the tap radius', () => {
    const pts = [
      { x: 100, y: 100, shown: true },
      { x: 110, y: 100, shown: true },
      { x: 105, y: 100, shown: false },
    ];
    expect(pickWildOnScreen(pts, { x: 108, y: 101 })).toBe(1);
    expect(pickWildOnScreen(pts, { x: 300, y: 300 })).toBe(-1);
  });

  it('words: a plain common says nothing (the gain popup does), a rare or an extra says one calm line, no counter', () => {
    expect(wildTakeLine('Wild bush', false, null)).toBeNull();
    expect(wildTakeLine('Ice crystal', true, null)).toBe('Ice crystal: a rare find.');
    expect(wildTakeLine('Berry bush', false, 'Berry')).toBe('Berry bush, and a Berry.');
    for (const l of [wildTakeLine('Ice crystal', true, null)!, wildTakeLine('Berry bush', false, 'Berry')!]) expect(l).not.toMatch(/\d/);
  });
});
