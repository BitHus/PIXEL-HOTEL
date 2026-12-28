import { describe, expect, it } from 'vitest';
import { COMPASS_SHOW_RAD, compassShown, compassStale } from './compassShow.ts';

describe('compassStale (PLAY TEST 28 DEC: the compass was missing in a turned tavern)', () => {
  it('looks again when the place changes its first view while the angle stays the same', () => {
    const square = { yaw: -0.5, home: -0.5 };
    expect(compassStale(square, -0.5, -0.5)).toBe(false);
    expect(compassStale(square, -0.5, 1.13)).toBe(true);
    expect(compassStale(square, -0.4, -0.5)).toBe(true);
    expect(compassStale(null, 0, 0)).toBe(true);
  });
});

describe('compassShown (CALM SCREEN 20 DEC)', () => {
  const home = Math.PI / 4;
  it('hides at the first view and a hair off it', () => {
    expect(compassShown(home, home)).toBe(false);
    expect(compassShown(home + COMPASS_SHOW_RAD * 0.9, home)).toBe(false);
    expect(compassShown(home - COMPASS_SHOW_RAD * 0.9, home)).toBe(false);
  });
  it('shows once the view is turned, either way', () => {
    expect(compassShown(home + 0.3, home)).toBe(true);
    expect(compassShown(home - 0.3, home)).toBe(true);
    expect(compassShown(home + Math.PI, home)).toBe(true);
  });
  it('a whole turn round is the first view again', () => {
    expect(compassShown(home + Math.PI * 2, home)).toBe(false);
    expect(compassShown(home - Math.PI * 4 + 0.05, home)).toBe(false);
    expect(compassShown(home + Math.PI * 2 + 0.5, home)).toBe(true);
  });
});
