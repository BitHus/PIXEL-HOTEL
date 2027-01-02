// The owner's complaint of 2 Jan as a rule: legs follow the distance walked, a standing foot does not slide, and no insect's legs become a blur.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BUG_TYPES } from '@pixel-hotel/shared';
import { bugModel } from '../mine/bugModels.ts';
import { DART_S, fireflyPose, flyerPose, GLOW_S, HOVER_S, OUTING_S, SIT_S } from '../outdoors/flyerMotion.ts';
import { footAt, STEPS_MAX_HZ, stepsAt, Walk } from './insectGait.ts';

const DT = 1 / 60;

describe('insect steps', () => {
  it('a standing foot stays on its spot on the floor at every pace', () => {
    for (const pace of [0.05, 0.4, 1.9, 3.1]) {
      const { stride, duty } = stepsAt(pace, 0.2);
      const at = (u: number): number => u * stride + footAt(u, duty).z * 0.2;
      for (let u = 0; u < duty; u += duty / 9) expect(at(u)).toBeCloseTo(at(0), 6);
      expect(pace / stride).toBeLessThanOrEqual(STEPS_MAX_HZ + 1e-9);
    }
  });

  it('a slow body takes slow steps, and a body that stands takes none, however long the clock runs', () => {
    const w = new Walk(0.2);
    for (let i = 0; i < 600; i++) w.step(0.16 * DT, DT);
    expect(w.phase).toBeCloseTo((0.16 * 10) / (0.2 / 0.6), 1);
    const was = w.phase;
    for (let i = 0; i < 600; i++) w.step(0, DT);
    expect(w.phase).toBe(was);
    expect(w.go).toBeLessThan(0.01);
  });
});

/** The bones of a model that are legs, by what they do: they are the ones that turn when it walks and not when it stands. */
const bonesOf = (root: THREE.Object3D): THREE.Bone[] => {
  const out: THREE.Bone[] = [];
  root.traverse((o) => void (o instanceof THREE.Bone && out.push(o)));
  return out;
};

describe('the insects of the mine', () => {
  const walkers = BUG_TYPES.filter((b) => !['crystal_snail', 'lantern_worm', 'mushroom_caterpillar', 'frost_cricket'].includes(b.id));
  it.each(walkers.map((b) => b.id))('%s: no leg turns faster late in a visit than early (the clock is not in it)', (id) => {
    const quickest = (start: number): number => {
      const m = bugModel(id, 3, true);
      let most = 0;
      let was: number[] | null = null;
      for (let i = 0; i < 240; i++) {
        // An uneven pace, as in the game.
        m.pose({ t: start + i * DT, dist: (0.16 + 0.1 * Math.sin(i * 0.4)) * DT, air: 0 });
        const now = bonesOf(m.root).slice(2).map((b) => b.rotation.y);
        if (was && i > 60) now.forEach((r, k) => (most = Math.max(most, Math.abs(r - was![k]!) / DT)));
        was = now;
      }
      m.free();
      return most;
    };
    const early = quickest(1);
    expect(early).toBeGreaterThan(0.1); // it does walk
    expect(early).toBeLessThan(9);
    expect(quickest(900)).toBeCloseTo(early, 1);
  });

  it('every kind poses without NaN on the floor, in the air, in a leap, in its hole and in the net', () => {
    for (const { id } of BUG_TYPES) {
      const m = bugModel(id, 1);
      for (const [i, p] of [{ air: 0 }, { air: 1 }, { air: 0, leap: 0.4 }, { air: 0, under: 0.6 }, { air: 0, kick: true }].entries()) {
        m.pose({ t: 5 + i * DT, dist: 0.01, ...p });
        m.root.updateMatrixWorld(true);
        m.root.traverse((o) => expect(o.matrixWorld.elements.every(Number.isFinite)).toBe(true));
      }
      m.free();
    }
  });
});

describe('the little flyers', () => {
  const home = { x: 0, y: 0.8, z: 0 };
  it('a butterfly and a dragonfly never jump, stay near home, and look where they go', () => {
    for (const kind of ['butterfly', 'dragonfly'] as const)
      for (const ph of [0, 1.9, 3.8, 5.7]) {
        let was = flyerPose(0, ph, home, 2, kind);
        for (let t = DT; t < OUTING_S * 3; t += DT) {
          const p = flyerPose(t, ph, home, 2, kind);
          expect(Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z)).toBeLessThan(kind === 'butterfly' ? 0.06 : 0.25);
          expect(Math.abs(Math.atan2(Math.sin(p.yaw - was.yaw), Math.cos(p.yaw - was.yaw)))).toBeLessThan(0.35);
          expect(Math.hypot(p.x, p.z)).toBeLessThan(2.9);
          expect(p.y).toBeGreaterThan(0.03);
          was = p;
        }
      }
  });
  it('a butterfly sits by its flower for a while; a dragonfly hangs still most of the time', () => {
    let sits = 0;
    for (let t = 0; t < OUTING_S; t += 0.1) if (flyerPose(t, 0, home, 2).y < 0.2) sits += 0.1;
    expect(sits).toBeGreaterThan(SIT_S * 0.8);
    expect(sits).toBeLessThan(SIT_S * 2);
    let hangs = 0;
    for (let t = 0; t < HOVER_S; t += DT) {
      const [a, b] = [flyerPose(t, 0, home, 2, 'dragonfly'), flyerPose(t + DT, 0, home, 2, 'dragonfly')];
      if (Math.hypot(b.x - a.x, b.z - a.z) / DT < 0.2) hangs += DT;
    }
    expect(hangs).toBeGreaterThan(HOVER_S - DART_S - 0.1);
  });
  it('a firefly is brightest while it rises', () => {
    let best = 0;
    for (let t = 0; t < GLOW_S * 1.2; t += DT) if (fireflyPose(t, 0).glow > fireflyPose(best, 0).glow) best = t;
    expect(fireflyPose(best + 0.1, 0).dy).toBeGreaterThan(fireflyPose(best - 0.1, 0).dy);
  });
});
