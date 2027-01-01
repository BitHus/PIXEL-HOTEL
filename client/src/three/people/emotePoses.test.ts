import { describe, expect, it } from 'vitest';
import { ARM_OUT, EMOTE_GESTURES, EMOTE_PERIOD_S, LEG, emoteJoints, kneeFor, type EmoteGesture, type EmoteSpec } from './emotePoses.ts';
import { EAT_CYCLE_S, poseFor, JOINTS, type JointName } from './pose3d.ts';

const LOOPS: readonly EmoteGesture[] = ['laugh', 'dance1', 'dance2', 'dance3', 'dance4', 'jump'];
const DT = 1 / 120;
const AX = [0, 1, 2] as const;
/** Every frame of two plays at 120 fps. */
function frames(g: EmoteGesture): { t: number; s: EmoteSpec }[] {
  const out: { t: number; s: EmoteSpec }[] = [];
  const P = EMOTE_PERIOD_S[g];
  for (let t = 0; t <= P * 2; t += DT) out.push({ t, s: emoteJoints(g, t) });
  return out;
}
const v = (s: EmoteSpec, n: JointName): [number, number, number] => s.rot[n] ?? [0, 0, 0];

/** Foot of a two-part leg (thigh then shin, relative angles about x) under the hip joint: forward offset and drop. */
function foot(thigh: number, shin: number): { fwd: number; down: number } {
  const h = LEG / 2;
  return { fwd: -h * Math.sin(thigh) - h * Math.sin(thigh + shin), down: h * Math.cos(thigh) + h * Math.cos(thigh + shin) };
}

describe('emote poses', () => {
  it('loops repeat exactly after their period', () => {
    for (const g of LOOPS) {
      const P = EMOTE_PERIOD_S[g];
      for (const t of [0.05, 0.37, 0.81, 1.3]) {
        const a = emoteJoints(g, t);
        const b = emoteJoints(g, t + P);
        expect(b.hipY).toBeCloseTo(a.hipY, 6);
        for (const n of Object.keys(a.rot) as JointName[]) for (const i of AX) expect(v(b, n)[i]).toBeCloseTo(v(a, n)[i], 6);
      }
    }
  });

  it('moves smoothly (a knee leaving the floor is the fastest, < 0.2 rad a frame at 120 fps): no jumps, also across the loop seam (twirl spins back, never snaps)', () => {
    for (const g of EMOTE_GESTURES) {
      const f = frames(g);
      for (let i = 1; i < f.length; i++) {
        const a = f[i - 1]!.s;
        const b = f[i]!.s;
        expect(Math.abs(b.hipY - a.hipY), `${g} hip at ${f[i]!.t}`).toBeLessThan(0.03);
        for (const n of JOINTS) for (const k of AX) expect(Math.abs(v(b, n)[k] - v(a, n)[k]), `${g} ${n} at ${f[i]!.t.toFixed(3)}`).toBeLessThan(0.2);
      }
    }
  });

  it('keeps joints in range: hands clear the big doll head and the body, knees and elbows only bend their way', () => {
    for (const g of EMOTE_GESTURES) {
      for (const { s } of frames(g)) {
        // Arms: out to the side at most 2.7 (straight up would sink into the head), never more than 0.2 across the body.
        expect(v(s, 'armR')[2]).toBeLessThanOrEqual(2.7);
        expect(v(s, 'armR')[2]).toBeGreaterThanOrEqual(-0.2);
        expect(v(s, 'armL')[2]).toBeGreaterThanOrEqual(-2.7);
        expect(v(s, 'armL')[2]).toBeLessThanOrEqual(0.2);
        for (const a of ['armL', 'armR'] as const) {
          // Forward no higher than 1.6 rad: a fist raised further in front would go into the face.
          expect(v(s, a)[0]).toBeGreaterThanOrEqual(-1.6);
          expect(v(s, a)[0]).toBeLessThanOrEqual(0.8);
        }
        for (const fo of ['foreL', 'foreR'] as const) {
          expect(v(s, fo)[0]).toBeLessThanOrEqual(0.001);
          expect(v(s, fo)[0]).toBeGreaterThanOrEqual(-2.1);
        }
        // A forearm only turns up and out on its own side (goal posts), never in across the face.
        expect(v(s, 'foreR')[2]).toBeGreaterThanOrEqual(-0.1);
        expect(v(s, 'foreR')[2]).toBeLessThanOrEqual(1.4);
        expect(v(s, 'foreL')[2]).toBeLessThanOrEqual(0.1);
        expect(v(s, 'foreL')[2]).toBeGreaterThanOrEqual(-1.4);
        for (const sh of ['shinL', 'shinR'] as const) {
          expect(v(s, sh)[0]).toBeGreaterThanOrEqual(-0.001);
          expect(v(s, sh)[0]).toBeLessThanOrEqual(1.6);
        }
        expect(Math.abs(v(s, 'head')[0])).toBeLessThanOrEqual(0.45);
        expect(Math.abs(v(s, 'head')[1])).toBeLessThanOrEqual(0.5);
        expect(Math.abs(v(s, 'head')[2])).toBeLessThanOrEqual(0.3);
        expect(Math.abs(v(s, 'chest')[0])).toBeLessThanOrEqual(0.3);
        expect(s.hipY).toBeGreaterThanOrEqual(-0.08);
        expect(s.hipY).toBeLessThanOrEqual(0.21);
      }
    }
  });

  it('no foot sliding: while the hip is down the feet stay straight under it on the floor', () => {
    for (const k of [0, 0.01, 0.03, 0.07]) {
      const b = kneeFor(k);
      const f = foot(b.thigh, b.shin);
      expect(Math.abs(f.fwd)).toBeLessThan(1e-9);
      expect(f.down).toBeCloseTo(LEG - k, 9);
    }
    for (const g of EMOTE_GESTURES) {
      for (const { t, s } of frames(g)) {
        if (s.hipY > 0 || !s.rot.thighL) continue;
        for (const [th, sh] of [['thighL', 'shinL'], ['thighR', 'shinR']] as const) {
          const f = foot(v(s, th)[0], v(s, sh)[0]);
          // A foot may lift in place (step, hop) but never moves forward or back more than a hair.
          expect(Math.abs(f.fwd), `${g} ${th} at ${t.toFixed(3)}`).toBeLessThan(0.002);
          expect(f.down).toBeLessThanOrEqual(LEG + 1e-9);
        }
      }
    }
  });

  it('a seated figure moves only the upper body and keeps its seat', () => {
    for (const g of EMOTE_GESTURES) {
      const s = emoteJoints(g, 0.7, true);
      expect(s.hipY).toBe(0);
      for (const n of ['hips', 'thighL', 'thighR', 'shinL', 'shinR', 'skirt'] as const) expect(s.rot[n]).toBeUndefined();
    }
    const sit = poseFor({ state: 'sit', gesture: 'dance2', carry: false, phase: 0, t: 3, gt: 1.2, seed: 1, walkMix: 0 });
    const plain = poseFor({ state: 'sit', gesture: null, carry: false, phase: 0, t: 3, gt: 1.2, seed: 1, walkMix: 0 });
    expect(sit.rot.thighL).toEqual(plain.rot.thighL);
    expect(sit.hip.y).toBe(plain.hip.y);
    expect(sit.rot.armL).not.toEqual(plain.rot.armL);
  });

  it('the kiss starts and ends at rest; loops ease in from the pose underneath', () => {
    const a = emoteJoints('kiss', 0);
    const b = emoteJoints('kiss', EMOTE_PERIOD_S.kiss);
    expect(a.rot.armR).toEqual([0, 0, ARM_OUT]);
    for (let i = 0; i < 3; i++) expect(b.rot.armR![i]).toBeCloseTo([0, 0, ARM_OUT][i]!, 9);
    const idle = poseFor({ state: 'idle', gesture: null, carry: false, phase: 0, t: 2, seed: 1, walkMix: 0 });
    const start = poseFor({ state: 'idle', gesture: 'dance2', carry: false, phase: 0, t: 2, gt: 0, seed: 1, walkMix: 0 });
    expect(start.rot.armL).toEqual(idle.rot.armL);
  });

  it('OWNER 4 DEC: laugh and every dance read differently (mean pose over a loop far apart)', () => {
    const mean = (g: EmoteGesture): Record<string, number> => {
      const f = frames(g);
      const m: Record<string, number> = {};
      for (const { s } of f) {
        for (const n of JOINTS) for (const k of AX) m[`${n}${k}`] = (m[`${n}${k}`] ?? 0) + v(s, n)[k] / f.length;
        m.hip = (m.hip ?? 0) + s.hipY / f.length;
      }
      return m;
    };
    /** Mean and swing (how far joints travel) both count: two motions differ if either does. */
    const travel = (g: EmoteGesture): Record<string, number> => {
      const f = frames(g);
      const m: Record<string, number> = {};
      for (let i = 1; i < f.length; i++) for (const n of JOINTS) for (const k of AX) m[`${n}${k}`] = (m[`${n}${k}`] ?? 0) + Math.abs(v(f[i]!.s, n)[k] - v(f[i - 1]!.s, n)[k]);
      return m;
    };
    const dist = (a: EmoteGesture, b: EmoteGesture): number => {
      const [ma, mb, ta, tb] = [mean(a), mean(b), travel(a), travel(b)];
      let d = 0;
      for (const key of Object.keys(ma)) d += Math.abs(ma[key]! - (mb[key] ?? 0));
      for (const key of Object.keys(ta)) d += 0.1 * Math.abs(ta[key]! - (tb[key] ?? 0));
      return d;
    };
    for (let i = 0; i < EMOTE_GESTURES.length; i++)
      for (let j = i + 1; j < EMOTE_GESTURES.length; j++) expect(dist(EMOTE_GESTURES[i]!, EMOTE_GESTURES[j]!), `${EMOTE_GESTURES[i]} vs ${EMOTE_GESTURES[j]}`).toBeGreaterThan(1.5);
    // The laugh leans back with the head up; no dance does.
    for (const t of [0.5, 1, 2]) {
      expect(v(emoteJoints('laugh', t), 'head')[0]).toBeLessThan(-0.2);
      expect(v(emoteJoints('laugh', t), 'chest')[0]).toBeLessThan(-0.08);
    }
  });
});

describe('a bite or sip', () => {
  it('starts and ends with the hand low and reaches the mouth once, whatever the clock says', () => {
    for (const t of [0, 0.4, 7.3]) for (const gesture of ['eat', 'drink'] as const) {
      const arm = (gt: number): number => poseFor({ state: 'sit', gesture, carry: false, phase: 0, t: t + gt, gt, seed: t, walkMix: 0 }).rot.armR.x;
      expect(arm(0)).toBeCloseTo(-0.45);
      expect(arm(EAT_CYCLE_S / 4)).toBeCloseTo(-1.4);
      expect(arm(EAT_CYCLE_S)).toBeCloseTo(-0.45);
    }
  });
});
