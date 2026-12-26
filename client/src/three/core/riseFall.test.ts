import { describe, expect, it } from 'vitest';
import { inView, RISE_S, RiseFall, viewHalf } from './riseFall.ts';

describe('rise and fall', () => {
  it('never jumps: every frame a small step, all the way in RISE_S, also when the turn goes back halfway', () => {
    const r = new RiseFall();
    let was = r.step(7, true, 0);
    expect(was).toBe(1); // what is there on arrival is simply there
    let goals = 0;
    for (let i = 0; i < 60; i++) {
      r.begin();
      const now = r.step(7, i > 9 && i < 15, 1 / 60); // down, up again for a moment, down
      expect(Math.abs(now - was)).toBeLessThan(0.1);
      was = now;
      if (!r.moving) goals++;
    }
    expect(was).toBe(0);
    expect(goals).toBeGreaterThan(20); // and it rests
    let s = 0;
    for (let t = 0; t < RISE_S + 1e-9; t += RISE_S / 8) s = r.step(7, true, RISE_S / 8);
    expect(s).toBe(1);
  });
  it('a new thing may start low; a new floor forgets', () => {
    const r = new RiseFall();
    expect(r.step(1, true, 0, 0)).toBe(0);
    r.clear();
    expect(r.step(1, true, 0)).toBe(1);
  });
  it('leaves out only what lies outside the picture, at every angle', () => {
    const half = viewHalf({ left: -3.2, right: 3.2, top: 7, bottom: -7, zoom: 1 });
    expect(half).toEqual({ across: 3.2, along: 14 });
    for (let a = 0; a < 6.3; a += 0.2) {
      const g = { x: Math.sin(a), z: Math.cos(a) };
      expect(inView(g.x * 14, g.z * 14, g, half, 1)).toBe(true);
      expect(inView(g.z * 3, -g.x * 3, g, half, 1)).toBe(true);
      expect(inView(g.z * 6, -g.x * 6, g, half, 1)).toBe(false);
    }
  });
});
