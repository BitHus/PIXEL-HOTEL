// O20 tool strike: the timing fits the cooldown, the hit lands after the wind-up and strike, the loop has no pop back to idle.
import { describe, expect, it } from 'vitest';
import { STRIKE_FULL, strikeEase, strikeHitFraction, strikePhase, strikeTiming } from './strike.ts';
import { JOINTS, poseFor, TOOL_HOLD, type PoseIn } from './pose3d.ts';

const sum = (t: ReturnType<typeof strikeTiming>): number => t.windup + t.strike + t.impact + t.back;

describe('strike timing', () => {
  it('plays the full 120 / 80 / 60 / 150 ms when there is time', () => {
    const t = strikeTiming(1000);
    expect([t.windup, t.strike, t.impact, t.back]).toEqual([STRIKE_FULL.windup, STRIKE_FULL.strike, STRIKE_FULL.impact, STRIKE_FULL.back]);
    expect(t.hitMs).toBe(200);
  });

  it('fits inside the tool cooldown (blocks 250, rock and tree 400), the strike stays fast', () => {
    for (const cd of [250, 260, 400, 410]) {
      const t = strikeTiming(cd);
      expect(sum(t)).toBe(t.total);
      expect(t.total).toBeLessThanOrEqual(cd);
      expect(t.strike).toBeGreaterThanOrEqual(60);
      expect(t.strike).toBeLessThanOrEqual(80);
      expect(t.windup).toBeGreaterThan(t.strike * 0.6);
    }
    expect(strikeTiming(250).total).toBe(250);
  });

  it('the hit lands after the wind-up and the strike (fraction 0.4 to 0.6)', () => {
    for (const cd of [160, 250, 400]) {
      const t = strikeTiming(cd);
      expect(t.hitMs).toBe(t.windup + t.strike);
      const f = strikeHitFraction(t);
      expect(f).toBeGreaterThan(0.4);
      expect(f).toBeLessThan(0.6);
      expect(strikePhase(t.hitMs - 1, t).phase).toBe('strike');
      expect(strikePhase(t.hitMs, t).phase).toBe('impact');
    }
  });

  it('walks the phases in order and ends done', () => {
    const t = strikeTiming(400);
    const seen: string[] = [];
    for (let ms = 0; ms <= 420; ms += 5) {
      const p = strikePhase(ms, t).phase;
      if (seen[seen.length - 1] !== p) seen.push(p);
    }
    expect(seen).toEqual(['windup', 'strike', 'impact', 'back', 'done']);
  });

  it('eases: the strike accelerates (ease-in), the wind-up settles (ease-out)', () => {
    expect(strikeEase('strike', 0.5)).toBeLessThan(0.25);
    expect(strikeEase('windup', 0.5)).toBeGreaterThan(0.7);
    for (const ph of ['windup', 'strike', 'impact', 'back'] as const) {
      expect(strikeEase(ph, 0)).toBeCloseTo(0, 5);
      expect(strikeEase(ph, 1)).toBeCloseTo(1, 5);
    }
  });
});

describe('strike pose', () => {
  const base: PoseIn = { state: 'idle', gesture: null, carry: false, phase: 0, t: 0, seed: 2, walkMix: 0, tool: true };
  const at = (ms: number, dur = 250, extra: Partial<PoseIn> = {}) => poseFor({ ...base, gesture: 'chop', gt: ms / 1000, gdur: dur / 1000, ...extra });

  it('a held tool rests in TOOL_HOLD, upright (no sideways tilt of the arm chain beyond the hold)', () => {
    const p = poseFor(base);
    expect([p.rot.armR.x, p.rot.armR.y, p.rot.armR.z]).toEqual([...TOOL_HOLD.armR]);
    expect([p.rot.handR.x, p.rot.handR.y, p.rot.handR.z]).toEqual([...TOOL_HOLD.handR]);
  });

  it('starts and ends in the hold pose, so hold-to-repeat loops with no pop', () => {
    const idle = poseFor(base);
    for (const ms of [0, 249.9]) {
      const p = at(ms);
      for (const n of ['armR', 'foreR', 'handR'] as const) {
        expect(p.rot[n].x).toBeCloseTo(idle.rot[n].x, 2);
        expect(p.rot[n].z).toBeCloseTo(idle.rot[n].z, 2);
      }
    }
  });

  it('raises the arm over the shoulder, then strikes down past the hold, the body leans into it and the free arm balances', () => {
    const T = strikeTiming(250);
    const top = at(T.windup);
    const hit = at(T.hitMs);
    expect(top.rot.armR.x).toBeLessThan(-2.4); // arm up overhead
    expect(top.rot.chest.x).toBeLessThan(0); // leans back on the wind-up
    expect(hit.rot.armR.x).toBeGreaterThan(-1.1); // came down
    expect(hit.rot.chest.x).toBeGreaterThan(0.2); // leans into the hit
    expect(hit.hip.y).toBeLessThan(top.hip.y); // knees dip
    expect(Math.sign(hit.rot.armL.x)).toBe(-Math.sign(top.rot.armL.x)); // free arm swings opposite
  });

  it('reduced motion is a small nudge (a fraction of the swing)', () => {
    const T = strikeTiming(160);
    const full = at(T.windup, 160);
    const small = at(T.windup, 160, { amp: 0.22 });
    expect(Math.abs(small.rot.armR.x - TOOL_HOLD.armR[0])).toBeLessThan(Math.abs(full.rot.armR.x - TOOL_HOLD.armR[0]) * 0.3);
  });

  it('every joint stays finite through a whole strike (fist too)', () => {
    for (const g of ['chop', 'punch'] as const) {
      for (let ms = 0; ms < 400; ms += 10) {
        const p = poseFor({ ...base, tool: g === 'chop', gesture: g, gt: ms / 1000, gdur: 0.4 });
        for (const n of JOINTS) expect(Number.isFinite(p.rot[n].x + p.rot[n].y + p.rot[n].z)).toBe(true);
      }
    }
  });
});
