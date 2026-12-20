import { describe, expect, it } from 'vitest';
import { COMPASS_SHOW_RAD, compassShown } from './compassShow.ts';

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
