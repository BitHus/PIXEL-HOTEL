// LW6 critters + LW10 fish jumps + LW8 landmark dressing: the pure parts (spots, flee, budgets).
import { decodeRealm, findSpawn, newRealm, realmLandmarks } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { BOX_TRIS } from './boxBatch.ts';
import { CRITTER_BUDGET, CRITTER_FLEE_R, CRITTER_MAX, CRITTER_NEAR_R, CRITTER_REACT_MS, CRITTER_TRIS_MAX, type CritterLand, critterLandOf, critterPose, crittersOf, newCritter, stepCritter } from './critterPlan.ts';
import { JUMP_BUDGET, jumpPick, jumpPose, jumpsAllowed, openWater } from './fishJumpPlan.ts';
import { dressingTris, LANDMARK_TRIS, landmarkDressing, markerParts, markerSpot } from './landmarkPlan.ts';

const flat: CritterLand = () => ({ stand: 5, top: 'grass' });

describe('LW6 critters', () => {
  it('stay inside the budget', () => {
    expect(CRITTER_TRIS_MAX).toBeLessThanOrEqual(CRITTER_BUDGET.tris);
  });
  it('spots: same input = same spots, near the avatar, capped per kind, never in water', () => {
    for (const seed of [1, 42, 4242]) {
      const g = decodeRealm(newRealm(seed, undefined, 2));
      const s = findSpawn(g);
      const land = critterLandOf(g);
      const a = crittersOf(land, g.seed, 100, s.x, s.z);
      expect(crittersOf(land, g.seed, 100, s.x, s.z)).toEqual(a);
      for (const c of a) {
        expect(Math.hypot(c.x + 0.5 - s.x, c.z + 0.5 - s.z)).toBeLessThanOrEqual(CRITTER_NEAR_R + 1);
        expect(land(c.x, c.z).stand).toBeGreaterThan(0);
        if (c.kind === 'rabbit') expect(land(c.x, c.z).top).toBe('grass');
      }
      for (const k of Object.keys(CRITTER_MAX) as (keyof typeof CRITTER_MAX)[]) expect(a.filter((c) => c.kind === k).length).toBeLessThanOrEqual(CRITTER_MAX[k]);
    }
  });
  it('reacts in the frame the avatar enters the radius and has moved within 300 ms; still = never', () => {
    const c = newCritter({ id: 'r', kind: 'rabbit', x: 10, y: 5, z: 10, k: 0.3 });
    expect(stepCritter(c, 10.5, 10.5 + CRITTER_FLEE_R + 0.5, 0, flat, false)).toBe(false);
    expect(stepCritter(c, 10.5, 10.5 + CRITTER_FLEE_R - 0.2, 16, flat, false)).toBe(true);
    const p = critterPose(c, 16 + CRITTER_REACT_MS, false);
    expect(p.z).toBeLessThan(10.5); // away from the avatar (south of it)
    const s = newCritter({ id: 's', kind: 'rabbit', x: 10, y: 5, z: 10, k: 0.3 });
    expect(stepCritter(s, 10.5, 10.5, 0, flat, true)).toBe(false);
    expect(critterPose(s, 500, true)).toMatchObject({ x: 10.5, z: 10.5, visible: true });
  });
  it('a bird flies off, is away, and comes back once the avatar left', () => {
    const c = newCritter({ id: 'b', kind: 'bird', x: 0, y: 5, z: 0, k: 0.1 });
    stepCritter(c, 0.5, 1, 0, flat, false);
    stepCritter(c, 0.5, 1, 2000, flat, false);
    expect(critterPose(c, 2100, false).visible).toBe(false);
    stepCritter(c, 30, 30, 20000, flat, false);
    expect(critterPose(c, 20000, false).visible).toBe(true);
  });
});

describe('LW10 fish jumps', () => {
  it('look only: day, motion, not Low; one jump fits its budget; poses end', () => {
    expect(jumpsAllowed(true, true, false, false)).toBe(false);
    expect(jumpsAllowed(true, false, true, false)).toBe(false);
    expect(jumpsAllowed(true, false, false, true)).toBe(false);
    expect(jumpsAllowed(true, false, false, false)).toBe(true);
    expect(JUMP_BUDGET.calls).toBe(1);
    expect(jumpPick(7, 3, 10)).toEqual(jumpPick(7, 3, 10));
    expect(jumpPick(7, 3, 0).spot).toBe(-1);
    const at = { x: 0, z: 0, y: 1 };
    expect(jumpPose(350, at, 0).fish!.y).toBeGreaterThan(1);
    expect(jumpPose(5000, at, 0).done).toBe(true);
  });
  it('open water is real water away from the avatar', () => {
    const g = decodeRealm(newRealm(4242, undefined, 2));
    const s = findSpawn(g);
    for (const w of openWater(g, s.x, s.z)) expect(Math.hypot(w.x + 0.5 - s.x, w.z + 0.5 - s.z)).toBeGreaterThanOrEqual(2.5);
  });
});

describe('LW8 landmark dressing (pure, not drawn yet)', () => {
  it('each dressing and marker keeps to the art doc budget; markers stand on free ground', () => {
    for (const seed of [1, 42, 4242, 777]) {
      const g = decodeRealm(newRealm(seed, undefined, 2));
      for (const s of realmLandmarks(g.gen, g.seed)) {
        const d = landmarkDressing(g, s);
        if (d) expect(dressingTris(d)).toBeLessThanOrEqual(LANDMARK_TRIS[s.def.spot]!);
        const m = markerSpot(g, s.plot, s.def.spot === 'hollow_oak' ? 2 : 1);
        if (m) for (const f of [true, false]) expect(markerParts(m, f).length * BOX_TRIS).toBeLessThanOrEqual(LANDMARK_TRIS.marker!);
      }
    }
  });
});
