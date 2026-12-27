import { STIR_GOOD, STIR_TURN_MS, stirGrade, stirTurn } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { COOK, FIST, fistAt, PAN, panDeg, panPoint, panView, SPOON_LONG, SPOON_R, spoonHome } from './panShot.ts';
import { STIR_GREEN, stirDeg } from './stirPlan.ts';

describe('the pan over the shoulder', () => {
  it('the spoon stands in the painted green exactly while the rule says good', () => {
    const [from, to] = [panDeg(STIR_GREEN[0]), panDeg(STIR_GREEN[1])];
    for (let ms = 0; ms <= 2200; ms += 7) {
      const at = panDeg(stirDeg(stirTurn(ms)));
      expect(at >= from - 1e-9 && at <= to + 1e-9).toBe(stirGrade(ms) === 'good');
    }
    expect(panDeg(stirDeg(STIR_GOOD[1]))).toBeCloseTo(to, 9);
  });
  it('a stir begins outside the green and never comes round to it twice', () => {
    const start = panDeg(0);
    expect(panDeg(STIR_GREEN[0]) - start).toBeGreaterThan(180);
    expect(start + 360 - panDeg(STIR_GREEN[1])).toBeGreaterThan(45);
    expect(panDeg(stirDeg(stirTurn(STIR_TURN_MS * 9)))).toBeCloseTo(start + 360, 9);
  });
  it('the spoon runs home after a stir and stays there', () => {
    let d = 200;
    for (let i = 0; i < 60; i++) d = spoonHome(d, 1 / 60);
    expect(d).toBe(0);
    expect(spoonHome(0, 1)).toBe(0);
  });
  it('the set makes sense: food under the rim, the spoon inside it, the doll behind the range and the fist over the near rim', () => {
    expect(PAN.stew).toBeLessThan(PAN.rim);
    expect(PAN.dry).toBeGreaterThan(PAN.foot);
    expect(SPOON_R).toBeLessThan(PAN.in - 0.05);
    expect(COOK.z).toBeGreaterThan(0.485 + 0.16);
    expect(FIST.y - FIST.lift).toBeGreaterThan(PAN.rim + 0.05);
    expect(panPoint(90, PAN.r).z).toBeLessThan(0.485); // it stands on the plate
    for (const [w, h] of [[360, 780], [1280, 800]] as const) expect(panView(w, h).eye[2]).toBeGreaterThan(COOK.z + 0.5);
  });
  it('the handle is long enough for the fist all the way round', () => {
    for (let d = 0; d < 360; d += 5) {
      const [p, [x, y, z]] = [panPoint(d, SPOON_R), fistAt(d)];
      expect(Math.hypot(p.x - x, PAN.dry - y, p.z - z)).toBeLessThan(SPOON_LONG - 0.03);
    }
  });
});
