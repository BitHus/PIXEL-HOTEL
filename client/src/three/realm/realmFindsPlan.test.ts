// LW3 DAILY WILD FINDS look (pure): models per kind, budget, motion, tap pick, found line, poll.
import { describe, expect, it } from 'vitest';
import { FIND_KINDS, PALETTE_NAMES } from '@pixel-hotel/shared';
import { BOX_TRIS, FIND_MODELS, FIND_PARTS_MAX, FINDS_BUDGET, FINDS_POLL_MS, findPhase, findPose, findRefusal, findsDue, findsTris, foundLine, pickFindOnScreen } from './realmFindsPlan.ts';

describe('LW3 finds look (pure)', () => {
  it('every rule kind has a model with one sparkle look, Endesga colours only, small enough for one block', () => {
    for (const k of FIND_KINDS) {
      const m = FIND_MODELS[k.id];
      expect(m.length).toBeGreaterThan(2);
      expect(m.filter((p) => p.spark).length).toBe(2);
      for (const p of m) {
        expect(PALETTE_NAMES).toContain(p.pal);
        expect(Math.abs(p.x) + p.sx / 2).toBeLessThanOrEqual(0.5);
        expect(Math.abs(p.z) + p.sz / 2).toBeLessThanOrEqual(0.5);
        expect(p.y + p.sy).toBeLessThan(1.1);
      }
    }
  });

  it('the kinds look different (no two models the same)', () => {
    const sig = (k: keyof typeof FIND_MODELS) => FIND_MODELS[k].map((p) => `${p.pal}${p.sx}${p.sy}`).join('|');
    expect(new Set([sig('glint'), sig('crate'), sig('nest')]).size).toBe(3);
  });

  it('stays inside its share of the life budget (1 call, <= 700 tris)', () => {
    expect(FINDS_BUDGET.calls).toBe(1);
    expect(findsTris(99)).toBe(FINDS_BUDGET.finds * FIND_PARTS_MAX * BOX_TRIS);
    expect(findsTris(99)).toBeLessThanOrEqual(FINDS_BUDGET.tris);
  });

  it('reduced motion = no bob, no twinkle, no spin; else a small bob and a twinkle', () => {
    expect(findPose(3.3, 1, true)).toEqual({ bob: 0, spark: 1, spin: 0 });
    for (let t = 0; t < 10; t += 0.37) {
      const p = findPose(t, 0.5, false);
      expect(p.bob).toBeGreaterThanOrEqual(0);
      expect(p.bob).toBeLessThanOrEqual(0.03);
      expect(p.spark).toBeGreaterThanOrEqual(0.75);
      expect(p.spark).toBeLessThanOrEqual(1.1);
    }
  });

  it('phase is stable per id and differs between neighbours', () => {
    expect(findPhase('10,12')).toBe(findPhase('10,12'));
    expect(findPhase('10,12')).not.toBe(findPhase('11,12'));
    expect(findPhase('3,4')).toBeGreaterThanOrEqual(0);
    expect(findPhase('3,4')).toBeLessThan(Math.PI * 2);
  });

  it('tap pick: the nearest shown find within the radius, hidden ones never', () => {
    const pts = [
      { x: 100, y: 100, shown: true },
      { x: 120, y: 100, shown: true },
      { x: 112, y: 100, shown: false },
    ];
    expect(pickFindOnScreen(pts, { x: 113, y: 100 })).toBe(1);
    expect(pickFindOnScreen(pts, { x: 104, y: 98 })).toBe(0);
    expect(pickFindOnScreen(pts, { x: 300, y: 100 })).toBe(-1);
    expect(pickFindOnScreen([], { x: 0, y: 0 })).toBe(-1);
  });

  it('found line: name, haul, decor', () => {
    const nm = (id: string) => ({ wood: 'Wood', cloth: 'Cloth' })[id] ?? id;
    expect(foundLine('Washed-up crate', { wood: 2, cloth: 1 }, nm, null)).toBe('Washed-up crate: +2 Wood, +1 Cloth.');
    expect(foundLine('Nest', { wood: 1, cloth: 0 }, nm, 'Lantern')).toBe('Nest: +1 Wood, and a Lantern to show!');
    expect(foundLine('Glint', {}, nm, null)).toBe('Glint.');
  });

  it('asks again after the poll time or at the UTC day change', () => {
    expect(findsDue(0, FINDS_POLL_MS - 1, 5, 5)).toBe(false);
    expect(findsDue(0, FINDS_POLL_MS, 5, 5)).toBe(true);
    expect(findsDue(0, 10, 5, 6)).toBe(true);
    expect(findsDue(-Infinity, 0, -1, 5)).toBe(true);
  });

  it('refusal words', () => {
    expect(findRefusal('reach')).toMatch(/Walk up/);
    expect(findRefusal('no_plant')).toMatch(/Nothing/);
    expect(findRefusal('outside')).toBeNull();
  });
});
