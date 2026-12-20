import { afterEach, expect, it, vi } from 'vitest';
import { BREW_STILL_LINE, BREW_WAIT_READY_TEXT, brewClock } from '@pixel-hotel/shared';
import { createGuideFace } from './guideFace.ts';
import { cookLine } from './guideFocus.ts';
import { announceGuideLine, guideSentence } from './guideVoice.ts';
import { audio3d } from '../audio/audio3d.ts';

vi.mock('../audio/audio3d.ts', () => ({ audio3d: { frog: vi.fn() } }));
vi.mock('../audio/uiCues3d.ts', () => ({ watchToasts: vi.fn() }));
vi.mock('../kit.ts', () => ({ reducedMotion: () => false }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('announces one sentence per countdown, then the actual action, preserving other numbers', () => {
  let current = '';
  const spoken: string[] = [];
  const status = {
    get textContent() { return current; },
    set textContent(s: string) { spoken.push(s); current = s; },
  };
  for (let s = 480; s > 0; s--) announceGuideLine(status, BREW_STILL_LINE + ': ' + brewClock(1000 * s));
  announceGuideLine(status, BREW_WAIT_READY_TEXT, BREW_WAIT_READY_TEXT);
  for (let s = 60; s > 0; s--) announceGuideLine(status, cookLine('cooking', [{ readyAt: s * 1000 }], 0).line);
  const ready = cookLine('ready', [], 0).line;
  announceGuideLine(status, ready);
  expect(spoken).toEqual([BREW_STILL_LINE, BREW_WAIT_READY_TEXT, 'It cooks by itself', ready]);
  expect(guideSentence('Guide bonus +20 gems')).toBe('Guide bonus +20 gems');
  expect(guideSentence('Collect 2 mugs')).toBe('Collect 2 mugs');
  announceGuideLine(status, ready, BREW_WAIT_READY_TEXT);
  announceGuideLine(status, ready, BREW_WAIT_READY_TEXT);
  expect(spoken).toHaveLength(5);
  expect(current).toContain(BREW_WAIT_READY_TEXT);
});

it('the real face rests during clock ticks, speaks on the next line, and greets only on demand', () => {
  let now = 0, current = '', talking = false;
  let tick!: () => void, changed!: () => void;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('document', { createElement: () => ({
    isConnected: true, offsetParent: {}, style: { setProperty() {} },
    setAttribute() {}, appendChild() {}, getContext: () => null,
    classList: {
      add() {}, remove() {},
      toggle(name: string, value: boolean) { if (name === 'talking') talking = value; },
    },
  }) });
  vi.stubGlobal('window', { addEventListener() {}, setInterval(cb: () => void) { tick = cb; } });
  vi.stubGlobal('MutationObserver', class {
    constructor(cb: () => void) { changed = cb; }
    observe() {}
  });
  const status = {
    get textContent() { return current; },
    set textContent(s: string) { current = s; changed(); },
  };
  const face = createGuideFace(status as HTMLElement);
  for (let s = 0; s < 10; s++) {
    now = s * 1000;
    announceGuideLine(status, BREW_STILL_LINE + ': ' + brewClock(63000 - now));
    tick();
    if (s === 0) expect(talking).toBe(true);
    if (s >= 2) expect(talking).toBe(false);
  }
  now += 1000;
  announceGuideLine(status, BREW_WAIT_READY_TEXT);
  tick();
  expect(talking).toBe(true);
  expect(audio3d.frog).not.toHaveBeenCalled();
  face.hello();
  expect(audio3d.frog).toHaveBeenCalledExactlyOnceWith('hello');
});
