import { describe, expect, it } from 'vitest';
import { freeArea } from '../core/freeArea.ts';
import { hudColumnLeft, PEEK_EASE_MAX_MS, PEEK_IDLE, PEEK_WINDOW_MS, PEEK_ZOOM_MIN, PEEK_ZOOM_MIN_DOOR, peekZoomDoor, type PeekState, peekEase, peekSafeRect, peekShift, peekStep, peekZoom } from './guidePeek.ts';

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

  it('CAM 13 DEC REPRO (412x915 trace r7): a target already in view keeps its peek for when a walk carries it off screen', () => {
    // The cook step opened beside the barrel: the stove was in view (needed false) for 2.5 s, then the serve walk took the avatar to the
    // table (stove x 485 of 412). Before: the still moment used the one peek and the stove stayed off screen. Now the peek waits.
    let s = PEEK_IDLE;
    for (let t = 0; t < 2500; t += 16) s = peekStep(s, 'step:cook', t, false, false).state;
    expect(s.since).toBeNull();
    s = run(s, 'step:cook', 2500, 6000, () => true).state;
    expect(s.done).toBe(false);
    let nudges = 0;
    for (let t = 6000; t < 9000; t += 16) {
      const r = peekStep(s, 'step:cook', t, false, true);
      s = r.state;
      if (r.allow) nudges++;
    }
    expect(nudges).toBeGreaterThan(0);
    expect(s.done).toBe(true);
  });

  it('CAM 13 DEC (trace h17): a target carried fully off screen by a walk gets ONE more peek, never a third', () => {
    let s = run(PEEK_IDLE, 'step:cook', 0, 1000).state; // peeked beside the barrel
    s = run(s, 'step:cook', 1000, 3000, () => true).state; // the serve walk
    expect(s.done).toBe(true);
    // standing at the table, the stove off the edge: one more peek
    let nudges = 0;
    for (let t = 3000; t < 6000; t += 16) {
      const r = peekStep(s, 'step:cook', t, false, true, true);
      s = r.state;
      if (r.allow) nudges++;
    }
    expect(nudges).toBeGreaterThan(0);
    expect(s).toMatchObject({ done: true, again: true });
    // walk away again: never a third peek, even fully off screen (the 4 Dec lock stays fixed)
    s = run(s, 'step:cook', 6000, 7000, () => true).state;
    for (let t = 7000; t < 12000; t += 16) {
      const r = peekStep(s, 'step:cook', t, false, true, true);
      s = r.state;
      expect(r.allow).toBe(false);
    }
    // a target only outside the safe rect (on screen) never re-arms
    const t2 = run(PEEK_IDLE, 'k', 0, 2000).state;
    expect(peekStep(t2, 'k', 3000, false, true, false).allow).toBe(false);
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

describe('CAM 13 DEC: the cook-step stove off the right edge at 412 x 915 (probe trace f8 / r7)', () => {
  // Measured in the browser (probe g11-g13): avatar (mid body) at x 141 y 418, stove at x 485 y 337 (screen 412 wide); the HUD column
  // box 352..404 with ALL its buttons (Worlds, Catalog, Build) hidden by HUD REVEAL (visibility: hidden); the guide card pinned (cardBottom 0).
  const rect = (hudLeft: number | null) => peekSafeRect({ free: freeArea(412, 915), cardBottom: 0, hudLeft, arrow: 64, side: 24 });
  const avatar = { x: 141, y: 418 };
  const stove = { x: 485, y: 337 };
  it('REPRO: with the hidden column counted the safe rect ends at x 280 and the stove needs the zoom floor (or cannot peek at all)', () => {
    const r = rect(352);
    expect(r.x + r.w).toBe(280);
    expect(peekShift(stove, avatar, r, true)).toEqual({ dx: 0, dy: 0 });
    const f = peekZoom(stove, avatar, r);
    expect(f === 1 || f < PEEK_ZOOM_MIN + 0.02).toBe(true);
  });
  it('the hidden buttons do not count; the stove then zooms out once and both end inside the safe rect', () => {
    const hidden = [352, 352, 352].map((left) => ({ left, width: 44, height: 44, visible: false }));
    expect(hudColumnLeft(hidden)).toBeNull();
    expect(hudColumnLeft([...hidden, { left: 360, width: 44, height: 44, visible: true }])).toBe(360);
    expect(hudColumnLeft([{ left: 0, width: 0, height: 0, visible: true }])).toBeNull();
    const r = rect(hudColumnLeft(hidden));
    const f = peekZoom(stove, avatar, r);
    expect(f).toBeLessThan(1);
    expect(f).toBeGreaterThan(0.8); // a gentle zoom-out, far from the floor
    const mid = { x: 206, y: 457 };
    const z = (p: { x: number; y: number }) => ({ x: mid.x + (p.x - mid.x) * f, y: mid.y + (p.y - mid.y) * f });
    const sh = peekShift(z(stove), z(avatar), r, true);
    for (const p of [z(stove), z(avatar)]) {
      expect(p.x + sh.dx).toBeLessThanOrEqual(r.x + r.w + 0.01);
      expect(p.x + sh.dx).toBeGreaterThanOrEqual(r.x - 0.01);
      expect(p.x + sh.dx).toBeLessThan(412);
    }
  });
});

describe('peekZoomDoor (serve 17 Dec: the garden door across the hall at 412)', () => {
  it('a door too far for the station zoom zooms out further, never below its own floor; near = no zoom', () => {
    const r = { x: 36, y: 168, w: 244, h: 495 };
    const me = { x: 72, y: 521 };
    expect(peekZoom({ x: 480, y: 430 }, me, r)).toBe(1); // a station would not zoom (below PEEK_ZOOM_MIN)
    const f = peekZoomDoor({ x: 480, y: 430 }, me, r);
    expect(f).toBeLessThan(PEEK_ZOOM_MIN);
    expect(f).toBeGreaterThanOrEqual(PEEK_ZOOM_MIN_DOOR);
    expect(peekZoomDoor({ x: 848, y: 430 }, me, r)).toBe(PEEK_ZOOM_MIN_DOOR);
    expect(peekZoomDoor({ x: 150, y: 430 }, me, r)).toBe(1);
  });
});

describe('TAVERN VIEW 22 DEC: the framed first view stays put', () => {
  const r = { x: 36, y: 168, w: 288, h: 360 };
  it('a target well inside the rect with the avatar just past its side moves nothing; an avatar further out still does', () => {
    expect(peekShift({ x: 90, y: 480 }, { x: 32, y: 500 }, r, true)).toEqual({ dx: 0, dy: 0 });
    expect(peekShift({ x: 90, y: 480 }, { x: 10, y: 500 }, r, true).dx).toBeGreaterThan(0);
  });
});
