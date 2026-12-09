import { describe, expect, it } from 'vitest';
import { PEEK_EASE_MAX_MS, PEEK_IDLE, PEEK_WINDOW_MS, PEEK_ZOOM_MIN, type PeekState, peekEase, peekShift, peekStep, peekZoom } from './guidePeek.ts';

/** Runs frames of 16 ms; `busy(t)` says if the avatar walks / a finger is down at time t. Returns how many frames were allowed to nudge. */
function run(s: PeekState, key: string | null, from: number, to: number, busy: (t: number) => boolean = () => false): { state: PeekState; nudges: number } {
  let state = s;
  let nudges = 0;
  for (let t = from; t < to; t += 16) {
    const r = peekStep(state, key, t, busy(t));
    state = r.state;
    if (r.allow) nudges++;
  }
  return { state, nudges };
}

describe('guide peek once (owner bug: the screen locks on a filled barrel)', () => {
  it('REPRO: a target that stays pointed never pulls the view back after a walk', () => {
    // The barrel is the guide target the whole time. Stand (peek), walk away 2 s, stand 10 s: no nudge after the walk.
    const a = run(PEEK_IDLE, 'barrel', 0, 1000);
    expect(a.nudges).toBeGreaterThan(0);
    const b = run(a.state, 'barrel', 1000, 3000, () => true);
    expect(b.nudges).toBe(0);
    const c = run(b.state, 'barrel', 3000, 13_000);
    expect(c.nudges).toBe(0);
  });

  it('a target peeks only within the window, then stops even while the avatar keeps standing', () => {
    const a = run(PEEK_IDLE, 'stove', 0, 10_000);
    expect(a.nudges * 16).toBeLessThanOrEqual(PEEK_WINDOW_MS + 16);
    expect(a.state.done).toBe(true);
  });

  it('a passive mark (key null: the brew-wait barrel, any ready station) never peeks', () => {
    expect(run(PEEK_IDLE, null, 0, 10_000).nudges).toBe(0);
  });

  it('N stations: switching between ready stations as passive marks never peeks; a NEW explicit step peeks once', () => {
    let s = PEEK_IDLE;
    for (let i = 0; i < 20; i++) s = run(s, null, i * 500, i * 500 + 500).state;
    expect(s).toEqual(PEEK_IDLE);
    const first = run(s, 'step:cook', 10_000, 13_000);
    expect(first.nudges).toBeGreaterThan(0);
    const again = run(first.state, 'step:cook', 13_000, 20_000);
    expect(again.nudges).toBe(0);
    const next = run(again.state, 'step:serve', 20_000, 21_000);
    expect(next.nudges).toBeGreaterThan(0);
  });

  it('a step that opens while the avatar walks waits for the first still frame (new players still get the peek)', () => {
    const walking = run(PEEK_IDLE, 'step:brew', 0, 2000, () => true);
    expect(walking.nudges).toBe(0);
    expect(walking.state.done).toBe(false);
    expect(run(walking.state, 'step:brew', 2000, 3000).nudges).toBeGreaterThan(0);
  });

  it('a press during the peek ends it at once', () => {
    const a = run(PEEK_IDLE, 'tap', 0, 300);
    const b = peekStep(a.state, 'tap', 316, true);
    expect(b.state.done).toBe(true);
    expect(run(b.state, 'tap', 332, 5000).nudges).toBe(0);
  });
});

describe('peekZoom (R2-2: the barrel off screen at 360 after the first serve)', () => {
  const r = { x: 20, y: 120, w: 208, h: 500 };
  it('a pair that fits needs no zoom', () => {
    expect(peekZoom({ x: 150, y: 300 }, { x: 60, y: 400 }, r)).toBe(1);
  });
  it('the 360 case (avatar x 144, barrel x 387) zooms out so both then fit, never below PEEK_ZOOM_MIN', () => {
    const t = { x: 387, y: 234 };
    const a = { x: 144, y: 470 };
    const f = peekZoom(t, a, r);
    expect(f).toBeLessThan(1);
    expect(f).toBeGreaterThanOrEqual(PEEK_ZOOM_MIN);
    // Zoom about the screen middle scales the distances by f: the pair then fits and peekShift moves the view (not 0, 0).
    const mid = { x: 180, y: 390 };
    const z = (p: { x: number; y: number }) => ({ x: mid.x + (p.x - mid.x) * f, y: mid.y + (p.y - mid.y) * f });
    const sh = peekShift(z(t), z(a), r, true);
    expect(Math.abs(sh.dx) + Math.abs(sh.dy)).toBeGreaterThan(0);
    const tx = z(t).x + sh.dx;
    const ax = z(a).x + sh.dx;
    expect(tx).toBeLessThanOrEqual(r.x + r.w);
    expect(ax).toBeGreaterThanOrEqual(r.x);
  });
  it('a target far across the square (would need more than PEEK_ZOOM_MIN) does not zoom: the edge arrow points instead', () => {
    expect(peekZoom({ x: 900, y: 100 }, { x: 60, y: 600 }, r)).toBe(1);
  });
});

describe('peekEase (R3-5)', () => {
  it('is a share 0..1 for normal frames', () => {
    expect(peekEase(16, 8)).toBeCloseTo(1 - Math.exp(-0.128), 6);
    expect(peekEase(0, 8)).toBe(0);
  });
  it('never goes negative or past the long-frame cap (a first frame earlier than the last time)', () => {
    expect(peekEase(-501, 8)).toBe(0);
    expect(peekEase(5000, 8)).toBeCloseTo(peekEase(PEEK_EASE_MAX_MS, 8), 9);
    expect(peekEase(Number.NaN, 8)).toBe(0);
    for (const dt of [-1e6, -1, 0, 1, 50, 99, 100, 1e6]) {
      const k = peekEase(dt, 8);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThan(1);
    }
  });
});
