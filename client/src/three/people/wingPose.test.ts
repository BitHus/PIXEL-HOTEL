// WINGS 10 DEC: the wing bones' pose (pose3d.ts wingPose) and the blade geometry (blocky/wings.ts).
import { describe, expect, it } from 'vitest';
import { poseFor, WING_SWEEP, type PoseIn } from './pose3d.ts';
import { plateGeo } from './blocky/wings.ts';

const base: PoseIn = { state: 'idle', gesture: null, carry: false, phase: 0, t: 0, seed: 1, walkMix: 0 };
const sweepRange = (p: Partial<PoseIn>, vary: (i: number) => Partial<PoseIn>): [number, number] => {
  const v = Array.from({ length: 200 }, (_, i) => poseFor({ ...base, ...p, ...vary(i) }).rot.wingR.y);
  return [Math.min(...v), Math.max(...v)];
};

describe('wing pose', () => {
  it('mirrors the two wings and stays finite in every state', () => {
    for (const state of ['idle', 'walk', 'sit', 'lie'] as const) {
      for (const gesture of [null, 'cheer', 'jump', 'death', 'dance2'] as const) {
        for (let i = 0; i < 40; i++) {
          const r = poseFor({ ...base, state, gesture, t: i * 0.13, phase: i * 0.7, walkMix: state === 'walk' ? 1 : 0, air: i % 3 === 0 ? 1 : 0 }).rot;
          for (const n of ['', '2', '3'] as const) {
            const R = r[`wingR${n}`];
            const L = r[`wingL${n}`];
            expect(Number.isFinite(R.x + R.y + R.z)).toBe(true);
            expect(L.y).toBeCloseTo(-R.y, 9);
            expect(L.z).toBeCloseTo(-R.z, 9);
          }
        }
      }
    }
  });
  it('idle breathes round the rest sweep, walking beats wider, the air wider still, and it never opens past flat', () => {
    const idle = sweepRange({}, (i) => ({ t: i * 0.05 }));
    const walk = sweepRange({ walkMix: 1 }, (i) => ({ phase: i * 0.1 }));
    const air = sweepRange({ air: 1 }, (i) => ({ t: i * 0.02 }));
    expect(idle[0]).toBeLessThan(WING_SWEEP);
    expect(idle[1]).toBeGreaterThan(WING_SWEEP);
    expect(walk[1] - walk[0]).toBeGreaterThan((idle[1] - idle[0]) * 1.5);
    expect(air[1] - air[0]).toBeGreaterThan(walk[1] - walk[0]);
    for (const r of [idle, walk, air]) expect(r[0]).toBeGreaterThanOrEqual(0);
  });
  it('seated: folded back, the upper fan gathered and the lower fan lifted off the seat; lying: gathered down', () => {
    const sit = poseFor({ ...base, state: 'sit' }).rot;
    expect(sit.wingR.y).toBeGreaterThan(WING_SWEEP + 0.4);
    expect(sit.wingR2.z).toBeLessThan(-0.2);
    expect(sit.wingR3.z).toBeGreaterThan(0.5);
    const lie = poseFor({ ...base, state: 'lie' }).rot;
    expect(lie.wingR.z).toBeLessThan(-0.3);
    expect(lie.wingR2.z).toBeLessThan(-0.5);
  });
});

describe('wing plate', () => {
  it('is a closed solid: 4 margin triangles and one front + one back field triangle per outline edge, thick in the middle, unit normals', () => {
    const outline = [[0, 0], [0.4, -0.1], [0.6, 0.2], [0.3, 0.4]] as const;
    const g = plateGeo({ outline, mid: [0.32, 0.12], edge: 0.02, rise: 0.04, top: 0.06, inset: 0.2 });
    expect(g.margin.getAttribute('position').count / 3).toBe(outline.length * 6);
    expect(g.field.length).toBe(outline.length);
    for (const f of [g.margin, ...g.field]) {
      const n = f.getAttribute('normal');
      for (let i = 0; i < n.count; i++) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 5);
    }
    const p = g.field[0]!.getAttribute('position');
    const zs = Array.from({ length: p.count }, (_, i) => p.getZ(i));
    expect(Math.max(...zs)).toBeCloseTo(0.06, 6);
    expect(Math.min(...zs)).toBeCloseTo(-0.06, 6);
  });
});
