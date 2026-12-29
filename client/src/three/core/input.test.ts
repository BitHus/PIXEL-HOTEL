import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachInput, type InputHooks } from './input.ts';
import { loadCalmControls, tapLimits, toggleCalmControls } from './calmControls.ts';
import { PAIR_FOLLOW_MS, PAIR_WAIT_MS, pairVerdict, PRESS_WAIT_MS } from './gestures.ts';

/** Fingers on a canvas without a browser: the left half is the stick's (core/stick3d.ts), the right half presses. */
function rig(over: Partial<InputHooks> = {}) {
  const canvas = Object.assign(new EventTarget(), { style: { cursor: '' } });
  const log: string[] = [];
  const hooks: InputHooks = {
    press: () => (log.push('press'), true),
    move: () => log.push('move'),
    release: (_at, tap) => log.push(tap ? 'release tap' : 'release'),
    tap: () => log.push('tap'),
    hold: () => log.push('hold'),
    turn: () => {},
    twist: () => log.push('twist'),
    drag: () => {},
    dragEnd: () => {},
    pan: () => log.push('pan'),
    zoom: () => {},
    blocked: () => false,
    own: (e) => e.clientX < 144,
    disown: () => log.push('stick off'),
    pressWait: () => PRESS_WAIT_MS,
    pairWait: () => PAIR_WAIT_MS,
    undecided: (on) => log.push(on ? 'undecided' : 'decided'),
    ...over,
  };
  attachInput(canvas as unknown as HTMLElement, hooks);
  const send = (type: string, pointerId: number, x: number, y: number): void => {
    const e = Object.assign(new Event(type), { pointerId, clientX: x, clientY: y, button: 0, buttons: 1, pointerType: 'touch', width: 20 });
    canvas.dispatchEvent(Object.defineProperty(e, 'timeStamp', { value: performance.now() }));
  };
  return { log, down: (id: number, x: number, y: number) => send('pointerdown', id, x, y), move: (id: number, x: number, y: number) => send('pointermove', id, x, y), up: (id: number, x: number, y: number) => send('pointerup', id, x, y) };
}
/** Both fingers a quarter round their middle (180, 500). */
function turn(r: ReturnType<typeof rig>, left: number, right: number): void {
  for (let i = 1; i <= 25; i++) {
    const a = (Math.PI / 2) * (i / 25);
    r.move(left, 180 - 80 * Math.cos(a), 500 - 80 * Math.sin(a));
    r.move(right, 180 + 80 * Math.cos(a), 500 + 80 * Math.sin(a));
    vi.advanceTimersByTime(16);
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setTimeout, clearTimeout, setInterval, clearInterval }));
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('HTMLInputElement', class {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('calm touch controls', () => {
  const storage = { get: () => null, set: () => true, remove: () => {} };
  beforeEach(() => toggleCalmControls(storage));
  afterEach(() => loadCalmControls(storage));

  it('defaults to normal taps on a new device and remembers the choice locally', () => {
    const data = new Map<string, string>();
    const device = { ...storage, get: (key: string) => data.get(key) ?? null,
      set: (key: string, value: string) => !!data.set(key, value) };
    loadCalmControls(device);
    expect(tapLimits('touch')).toEqual({ px: 8, ms: 300 });
    toggleCalmControls(device);
    loadCalmControls(storage);
    expect(tapLimits('touch').ms).toBe(300);
    loadCalmControls(device);
    expect(tapLimits('touch')).toEqual({ px: 12, ms: 450 });
  });

  it('lets a slow tap drift 11 px without starting a pan or walk', () => {
    const r = rig({ press: () => false });
    r.down(1, 260, 500);
    vi.advanceTimersByTime(449);
    r.move(1, 271, 500);
    r.up(1, 271, 500);
    expect(r.log).toEqual(['tap']);
    expect(tapLimits('mouse')).toEqual({ px: 8, ms: 300 });
  });
  it('walks at 450 ms and pans at 12 px', () => {
    const r = rig({ press: () => false });
    r.down(1, 260, 500);
    vi.advanceTimersByTime(450);
    r.up(1, 260, 500);
    r.down(2, 260, 500);
    r.move(2, 272, 500);
    r.up(2, 272, 500);
    expect(r.log).toEqual(['hold', 'pan']);
  });
  it('uses the same limits for a claimed press', () => {
    const r = rig();
    r.down(1, 260, 500);
    vi.advanceTimersByTime(400);
    r.up(1, 270, 500);
    expect(r.log).toEqual(['press', 'release tap']);
  });
});

describe('a twist never digs or walks (play test 3, 25 Dec 2026)', () => {
  for (const gap of [0, 40, 80]) {
    it(`right finger first, left ${gap} ms later`, () => {
      const r = rig();
      r.down(1, 260, 500);
      vi.advanceTimersByTime(gap);
      r.down(2, 100, 500);
      turn(r, 2, 1);
      expect(r.log).toContain('twist');
      expect(r.log).toContain('stick off');
      expect(r.log).not.toContain('press');
    });
    it(`left finger first, right ${gap} ms later`, () => {
      const r = rig();
      r.down(1, 100, 500);
      vi.advanceTimersByTime(gap);
      r.down(2, 260, 500);
      turn(r, 1, 2);
      expect(r.log).toContain('twist');
      expect(r.log).not.toContain('press');
    });
  }
  it('fingers that land far apart in time: the one hit that was out ends, then it turns', () => {
    const r = rig();
    r.down(1, 260, 500);
    vi.advanceTimersByTime(250);
    r.down(2, 100, 500);
    turn(r, 2, 1);
    expect(r.log.filter((l) => l === 'press')).toHaveLength(1);
    expect(r.log.indexOf('release')).toBeLessThan(r.log.indexOf('twist'));
  });
  it('left first and a slow right one (over the old 180 ms)', () => {
    const r = rig();
    r.down(1, 100, 500);
    vi.advanceTimersByTime(250);
    r.down(2, 260, 500);
    turn(r, 1, 2);
    expect(r.log).toContain('twist');
    expect(r.log).not.toContain('press');
  });
});

describe('walking and acting stay quick', () => {
  it('a quick tap acts at the lift', () => {
    const r = rig();
    r.down(1, 260, 500);
    vi.advanceTimersByTime(50);
    r.up(1, 260, 500);
    expect(r.log).toEqual(['press', 'release tap']);
  });
  it('a press that stays acts within 100 ms', () => {
    const r = rig();
    r.down(1, 260, 500);
    vi.advanceTimersByTime(99);
    expect(r.log).toEqual(['press']);
  });
  it('a slide acts at once, from where the finger went down', () => {
    const r = rig();
    r.down(1, 260, 500);
    r.move(1, 275, 500);
    expect(r.log).toEqual(['press', 'move']);
  });
  it('no wait asked (a pour, the reel, a fight): it acts at the press', () => {
    const r = rig({ pressWait: () => 0 });
    r.down(1, 260, 500);
    expect(r.log).toEqual(['press']);
  });
  it('a left thumb that walks and a right one that rests: the stick goes on and the right one hits', () => {
    const r = rig();
    r.down(1, 100, 600);
    vi.advanceTimersByTime(250);
    r.down(2, 260, 500);
    r.move(1, 100, 580);
    vi.advanceTimersByTime(PAIR_FOLLOW_MS + 20);
    expect(r.log).toEqual(['undecided', 'decided', 'press']);
  });
  it('a thumb that is walking already never waits', () => {
    const r = rig();
    r.down(1, 100, 600);
    r.move(1, 100, 560);
    r.down(2, 260, 500);
    vi.advanceTimersByTime(PRESS_WAIT_MS);
    expect(r.log).toEqual(['press']);
  });
  it('a tap beside a resting left thumb acts at the lift', () => {
    const r = rig();
    r.down(1, 100, 600);
    r.down(2, 260, 200);
    r.up(2, 260, 200);
    expect(r.log).toContain('press');
    expect(r.log).toContain('release tap');
  });
});

describe('pairVerdict', () => {
  const p = { stickPx: 0, otherPx: 0, ageMs: 0, movedMs: 0, wait: PAIR_WAIT_MS };
  it('waits while both rest, then splits', () => {
    expect(pairVerdict(p)).toBe('wait');
    expect(pairVerdict({ ...p, ageMs: PAIR_WAIT_MS })).toBe('apart');
  });
  it('a slow twist: both crept a little by then', () => expect(pairVerdict({ ...p, stickPx: 5, otherPx: 5, ageMs: PAIR_WAIT_MS })).toBe('twist'));
  it('one finger circling the other, resting one is a twist too', () => expect(pairVerdict({ ...p, otherPx: 12, movedMs: PAIR_FOLLOW_MS })).toBe('twist'));
});
