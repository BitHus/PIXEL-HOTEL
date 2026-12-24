import { describe, expect, it } from 'vitest';
import { BREW_VIEW } from './brewDraw.ts';
import { closePlace, panelView, type Place, type Seen } from './place.ts';
import { hoursAt } from './sky.ts';
import { STOVE_VIEW } from './stoveDraw.ts';

const shows = (p: Place, v: Seen): void => {
  const [l, r, t, b] = [(v.mid - v.wide / 2 - p.ux) * p.k, (v.mid + v.wide / 2 - p.ux) * p.k, (v.top - p.uy) * p.k, (v.foot - p.uy) * p.k];
  expect(Math.min(l, t)).toBeGreaterThanOrEqual(-0.5);
  expect(r).toBeLessThanOrEqual(p.w + 0.5);
  expect(b).toBeLessThanOrEqual(p.h + 0.5);
};

describe('where a drawn close look lies', () => {
  it.each([[360, 780], [320, 568], [414, 896], [1280, 800], [844, 390]])('shows the whole stove at %i x %i, inside the screen', (w, h) => {
    const p = closePlace(STOVE_VIEW, w, h, h - 150);
    shows(p, STOVE_VIEW);
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.x + p.w).toBeLessThanOrEqual(w);
    expect(p.y + p.h).toBeLessThanOrEqual(h);
    expect(p.full).toBe(w < 700);
  });
  it.each([[314, 359], [270, 261], [380, 368]])('shows the whole stove and brewing corner in a panel of %i x %i', (w, h) => {
    for (const v of [STOVE_VIEW, BREW_VIEW]) shows(panelView(v, w, h), v);
  });
});

it('names every hour of the day once', () => {
  expect([0, 5, 6, 12, 16.9, 18, 21, 23.9, 24, -1].map(hoursAt)).toEqual(['night', 'night', 'dawn', 'day', 'day', 'dusk', 'night', 'night', 'night', 'night']);
});
