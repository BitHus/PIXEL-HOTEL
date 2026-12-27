import { expect, it } from 'vitest';
import { REST_DRAW_MS, frameDue, panelRest } from './framePace.ts';

/** Frames drawn in one second on a screen of `hz`, and the longest and shortest gap between two of them (beats). */
function second(hz: number): { drawn: number; even: boolean } {
  let last = Number.NEGATIVE_INFINITY;
  const at: number[] = [];
  for (let i = 0; i < hz; i++) {
    const now = (i * 1000) / hz + (i % 2 ? 0.4 : 0); // a little timer noise
    if (!frameDue(now, last)) continue;
    last = now;
    at.push(i);
  }
  const gaps = new Set(at.slice(1).map((b, i) => b - at[i]!));
  return { drawn: at.length, even: gaps.size === 1 };
}

it('caps fast screens near 60 with an even beat, and never skips on a normal one', () => {
  for (const [hz, drawn] of [[60, 60], [75, 75], [90, 90], [120, 60], [144, 72]] as const) expect(second(hz), `${hz} Hz`).toEqual({ drawn, even: true });
});

it('draws a frame that comes late', () => expect(frameDue(140, 100)).toBe(true));

it('rests the world behind a full panel, and draws at once when it closes', () => {
  let size = { width: 340, height: 200 };
  const rest = panelRest(() => size, () => 360 * 780);
  const count = (from: number, open: string | null): number => {
    let drawn = 0;
    for (let t = from; t < from + 1000; t += 16) if (!rest(t, open)) drawn++;
    return drawn;
  };
  expect(count(0, null)).toBe(63);
  expect(count(1000, 'book')).toBe(63); // a small one
  size = { width: 344, height: 700 }; // its list came in
  rest(2000, 'book');
  rest(2000 + REST_DRAW_MS, 'book');
  expect(count(2300, 'book')).toBeLessThanOrEqual(5);
  expect(rest(3300, null)).toBe(false);
  expect(rest(3316, null)).toBe(false);
});
