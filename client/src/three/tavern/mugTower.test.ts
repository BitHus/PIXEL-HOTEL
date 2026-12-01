import { describe, expect, it } from 'vitest';
import {
  BASE_W, FIELD, MIN_OVERLAP, PERFECT_TOL, REGROW_AFTER, bestLine, dropMug, endLine, heightOf, newTower, recordBest, slideSpeed, sliderX, swayAt,
} from './mugTower.ts';

describe('mug tower maths', () => {
  it('starts with the base mug and height 0', () => {
    const s = newTower();
    expect(heightOf(s)).toBe(0);
    expect(s.mugs[0]).toEqual({ x: FIELD / 2, w: BASE_W });
  });

  it('a dead-centre drop is perfect and keeps the width', () => {
    const r = dropMug(newTower(), FIELD / 2 + PERFECT_TOL - 0.1, 0);
    expect(r.kind).toBe('perfect');
    expect(r.state.mugs[1]!.w).toBe(BASE_W);
    expect(r.cut).toBeNull();
    expect(heightOf(r.state)).toBe(1);
  });

  it('an offset drop keeps only the overlap and cuts the overhang', () => {
    const r = dropMug(newTower(), FIELD / 2 + 10, 0);
    expect(r.kind).toBe('good');
    expect(r.state.mugs[1]!.w).toBeCloseTo(BASE_W - 10);
    expect(r.state.mugs[1]!.x).toBeCloseTo(FIELD / 2 + 5);
    expect(r.cut).toEqual({ side: 1, w: 10 });
    const l = dropMug(newTower(), FIELD / 2 - 10, 0);
    expect(l.cut?.side).toBe(-1);
  });

  it('a miss ends the game and later drops do nothing', () => {
    const r = dropMug(newTower(), FIELD / 2 + BASE_W - MIN_OVERLAP + 0.5, 0);
    expect(r.kind).toBe('miss');
    expect(r.state.over).toBe(true);
    expect(dropMug(r.state, FIELD / 2, 0).state).toBe(r.state);
  });

  it('perfect streaks regrow a narrowed mug up to the base width', () => {
    let s = dropMug(newTower(), FIELD / 2 + 8, 0).state; // width 22
    for (let i = 0; i < REGROW_AFTER; i++) s = dropMug(s, s.mugs[s.mugs.length - 1]!.x, 0).state;
    expect(s.mugs[s.mugs.length - 1]!.w).toBe(BASE_W - 8 + 2);
    expect(s.streak).toBe(REGROW_AFTER);
  });

  it('sway is zero low down, grows with the level, is capped and can be switched off', () => {
    expect(swayAt(2, 1234)).toBe(0);
    const big = Math.max(...Array.from({ length: 200 }, (_, i) => Math.abs(swayAt(40, i * 50))));
    expect(big).toBeLessThanOrEqual(5);
    expect(big).toBeGreaterThan(4);
    expect(swayAt(40, 500, true)).toBe(0);
  });

  it('the landing is judged against the swayed top mug', () => {
    let s = newTower();
    for (let i = 0; i < 6; i++) s = dropMug(s, s.mugs[s.mugs.length - 1]!.x, 0).state;
    const level = s.mugs.length - 1;
    const t = 900;
    const seen = s.mugs[level]!.x + swayAt(level, t);
    expect(dropMug(s, seen, t).kind).toBe('perfect');
  });

  it('the slider bounces inside the field and speeds up', () => {
    for (let ms = 0; ms < 5000; ms += 37) {
      const x = sliderX(ms, 20, 90);
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x).toBeLessThanOrEqual(FIELD - 10);
    }
    expect(sliderX(0, 20, 90)).toBe(10);
    expect(slideSpeed(30)).toBeGreaterThan(slideSpeed(1));
    expect(slideSpeed(500)).toBe(125);
  });

  it('chalk lines and best records', () => {
    expect(bestLine(0)).toMatch(/No tower/);
    expect(bestLine(1)).toBe('Best tower: 1 mug');
    expect(bestLine(7)).toBe('Best tower: 7 mugs');
    expect(recordBest(5, 6)).toEqual({ best: 6, isNewBest: true });
    expect(recordBest(5, 5)).toEqual({ best: 5, isNewBest: false });
    expect(recordBest(0, 0).isNewBest).toBe(false);
    expect(endLine(0, 3, false)).toMatch(/missed/);
    expect(endLine(4, 4, true)).toMatch(/New best/);
  });
});
