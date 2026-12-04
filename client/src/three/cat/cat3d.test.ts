import { describe, expect, it } from 'vitest';
import { buildCat, catTris } from './catModel.ts';
import { blendTarget, catPose, turnToward } from './catPose.ts';

describe('3D cat pose', () => {
  it('each brain mode blends toward its mood', () => {
    expect(blendTarget('walk', true)).toEqual({ walk: 1, sit: 0, sleep: 0 });
    expect(blendTarget('follow', false)).toEqual({ walk: 0, sit: 1, sleep: 0 });
    expect(blendTarget('sit', false)).toEqual({ walk: 0, sit: 1, sleep: 0 });
    expect(blendTarget('sleep', false)).toEqual({ walk: 0, sit: 0, sleep: 1 });
  });

  it('walking swings the legs, standing still does not', () => {
    const walk = [0.05, 0.1, 0.15].map((t) => catPose({ walk: 1, sit: 0, sleep: 0 }, t, false).frontSwing);
    expect(Math.max(...walk.map(Math.abs))).toBeGreaterThan(0.2);
    expect(catPose({ walk: 0, sit: 0, sleep: 0 }, 0.1, false).frontSwing).toBe(0);
  });

  it('a sit tips the front up and folds the hind legs; sleep is low with the eyes shut', () => {
    const sit = catPose({ walk: 0, sit: 1, sleep: 0 }, 1, false);
    expect(sit.torsoPitch).toBeLessThan(0);
    expect(sit.hindFold).toBeLessThan(0);
    expect(sit.frontScale).toBeGreaterThan(1);
    const sleep = catPose({ walk: 0, sit: 0, sleep: 1 }, 1, false);
    expect(sleep.torsoY).toBeLessThan(0);
    expect(sleep.eyes).toBe(0);
    expect(sleep.torsoPitch).toBeCloseTo(0);
  });

  it('purring shuts the eyes', () => {
    expect(catPose({ walk: 0, sit: 1, sleep: 0 }, 1, true).eyes).toBe(0);
    expect(catPose({ walk: 0, sit: 1, sleep: 0 }, 1, false).eyes).toBe(1);
  });

  it('every pose value stays finite for odd blends and clocks', () => {
    for (const b of [{ walk: 2, sit: -1, sleep: 0.5 }, { walk: 0.5, sit: 0.5, sleep: 0.5 }]) {
      for (const t of [0, 3.69, 1e6]) for (const v of Object.values(catPose(b, t, t > 1))) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('turns the short way round and never past the step', () => {
    expect(turnToward(0, 1, 0.1)).toBeCloseTo(0.1);
    const r = turnToward(3, -3, 10);
    expect(Math.cos(r)).toBeCloseTo(Math.cos(-3));
    expect(Math.sin(r)).toBeCloseTo(Math.sin(-3));
    expect(turnToward(3, -3, 0.1)).toBeGreaterThan(3); // through +pi, not back through 0
    expect(turnToward(-3, 3, 0.1)).toBeLessThan(-3);
  });
});

describe('3D cat model', () => {
  it('is low-poly and has every posed part', () => {
    const p = buildCat();
    expect(catTris(p)).toBeLessThanOrEqual(1200); // CAT R1 brief (RESEARCH-MODELLING-4DEC P1)
    let meshes = 0;
    p.root.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh && o !== p.hit) meshes++; });
    expect(meshes).toBeLessThanOrEqual(9); // one per moving joint (was ~35)
    for (const g of [p.torso, p.head, p.eyes, p.frontL, p.frontR, p.hindL, p.hindR, p.tail, p.tailTip]) expect(g.parent).not.toBeNull();
    expect((p.hit.material as { visible: boolean }).visible).toBe(false);
  });
});
