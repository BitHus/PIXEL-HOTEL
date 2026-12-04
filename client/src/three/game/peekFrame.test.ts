import { describe, expect, it } from 'vitest';
import { freeArea } from '../core/freeArea.ts';
import { PEEK_AVATAR_PAD, PEEK_HUD_GAP, peekSafeRect, peekShift } from './guidePeek.ts';

// TESTER 4 DEC DAY #1: the tavern-door mark sat on the right screen edge under the HUD column, the avatar out of view.
const safe = (w: number, h: number, hudLeft: number | null = w - 64) => peekSafeRect({ free: freeArea(w, h), cardBottom: 0, hudLeft, arrow: 64, side: 24 });

describe('guide peek frame (safe rect)', () => {
  it('the safe rect keeps PEEK_HUD_GAP px left of the right HUD column, below the top bar + arrow room', () => {
    for (const [w, h] of [[412, 915], [360, 780]] as const) {
      const r = safe(w, h);
      expect(r.x + r.w).toBe(w - 64 - PEEK_HUD_GAP);
      expect(r.y).toBeGreaterThanOrEqual(104 + 64);
      expect(r.w).toBeGreaterThan(100);
    }
  });

  it('a guide card over the target pushes the top down', () => {
    const r = peekSafeRect({ free: freeArea(412, 915), cardBottom: 260, hudLeft: 348, arrow: 64, side: 24 });
    expect(r.y).toBe(324);
  });

  it('REPRO 412: the door mark at the right edge (x 400) ends inside the safe rect, with the avatar', () => {
    const r = safe(412, 915);
    const target = { x: 400, y: 335 };
    const avatar = { x: 206, y: 470 };
    const { dx, dy } = peekShift(target, avatar, r);
    const t = { x: target.x + dx, y: target.y + dy };
    const a = { x: avatar.x + dx, y: avatar.y + dy };
    expect(t.x).toBeLessThanOrEqual(348 - PEEK_HUD_GAP);
    for (const p of [t, a]) {
      expect(p.x).toBeGreaterThanOrEqual(r.x);
      expect(p.x).toBeLessThanOrEqual(r.x + r.w);
      expect(p.y).toBeGreaterThanOrEqual(r.y);
      expect(p.y).toBeLessThanOrEqual(r.y + r.h);
    }
    expect(a.x - PEEK_AVATAR_PAD).toBeGreaterThanOrEqual(r.x);
  });

  it('360: target 14 px from the edge ends at least 72 px inside the HUD column', () => {
    const r = safe(360, 780);
    const { dx } = peekShift({ x: 346, y: 330 }, { x: 180, y: 400 }, r);
    expect(346 + dx).toBeLessThanOrEqual(296 - PEEK_HUD_GAP);
  });

  it('a target already inside does not move the view', () => {
    const r = safe(412, 915);
    expect(peekShift({ x: 150, y: 400 }, { x: 180, y: 450 }, r)).toEqual({ dx: 0, dy: 0 });
  });

  it('avatar and target too far apart: only the target is framed (it wins)', () => {
    const r = safe(412, 915);
    const target = { x: 900, y: 400 };
    const { dx, dy } = peekShift(target, { x: -600, y: 400 }, r);
    expect(target.x + dx).toBeLessThanOrEqual(r.x + r.w);
    expect(target.x + dx).toBeGreaterThanOrEqual(r.x);
    expect(dy).toBe(0);
  });

  it('TESTER 4 DEC DAY 2 #1: keepAvatar never moves the view off the avatar; a target that fits with it is still framed', () => {
    const r = safe(412, 915);
    expect(peekShift({ x: 900, y: 400 }, { x: 200, y: 600 }, r, true)).toEqual({ dx: 0, dy: 0 });
    const near = peekShift({ x: 380, y: 400 }, { x: 200, y: 500 }, r, true);
    expect(near.dx).toBeLessThan(0);
  });

  it('a tiny screen still gives a rect of at least 40 px and a shift that lands inside it', () => {
    const r = peekSafeRect({ free: { x: 12, y: 104, w: 120, h: 120 }, cardBottom: 0, hudLeft: 60, arrow: 64, side: 24 });
    expect(r.w).toBeGreaterThanOrEqual(40);
    expect(r.h).toBeGreaterThanOrEqual(40);
    const { dx } = peekShift({ x: 500, y: 200 }, null, r);
    expect(500 + dx).toBeLessThanOrEqual(r.x + r.w);
  });
});
