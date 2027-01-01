import { describe, expect, it } from 'vitest';
import { Z, overlapArea, placeClear, toastMustMove, type Rect } from './layers.ts';

const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });
const view = r(0, 0, 412, 915);
const toast = r(8, 760, 300, 810);

describe('placeClear (NO CLUTTER toast placement)', () => {
  it('a free toast stays where it is', () => {
    expect(placeClear(toast, [r(0, 860, 412, 915)], view)).toEqual({ dx: 0, dy: 0, overlap: 0 });
  });

  it('a toast over a drawer moves up just clear of it, never sideways first', () => {
    const drawer = r(0, 440, 412, 915);
    const p = placeClear(toast, [drawer], view);
    expect(p.overlap).toBe(0);
    expect(p.dx).toBe(0);
    expect(toast.y1 + p.dy).toBeLessThanOrEqual(440 - 4);
    expect(toast.y1 + p.dy).toBeGreaterThan(440 - 4 - 8);
  });

  it('finds the gap between a menu and the hotbar', () => {
    const menu = r(8, 200, 404, 700);
    const hotbar = r(0, 850, 412, 915);
    const p = placeClear(toast, [menu, hotbar], view);
    expect(p.overlap).toBe(0);
    const y0 = toast.y0 + p.dy;
    expect(y0).toBeGreaterThanOrEqual(704);
    expect(y0 + 50).toBeLessThanOrEqual(846);
  });

  it('a desktop toast steps sideways past a centred menu when up and down are full', () => {
    const desk = r(0, 0, 1280, 720);
    const t = r(540, 60, 740, 100);
    const menu = r(440, 0, 840, 720);
    const p = placeClear(t, [menu], desk);
    expect(p.overlap).toBe(0);
    expect(Math.abs(p.dx)).toBeGreaterThan(0);
    expect(overlapArea(r(t.x0 + p.dx, t.y0 + p.dy, t.x1 + p.dx, t.y1 + p.dy), menu)).toBe(0);
  });

  it('no free room: reports the least covered spot (the caller waits or squeezes)', () => {
    const p = placeClear(toast, [r(0, 0, 412, 915)], view);
    expect(p.overlap).toBeGreaterThan(0);
  });

  it('stays inside the view', () => {
    const p = placeClear(r(8, 10, 300, 60), [r(0, 0, 412, 100)], view);
    expect(10 + p.dy).toBeGreaterThanOrEqual(0);
    expect(60 + p.dy).toBeLessThanOrEqual(915);
    expect(p.overlap).toBe(0);
  });

  it('the toast band is over menus and sheets, under full screens', () => {
    expect(Z.toast).toBeGreaterThan(Z.menu);
    expect(Z.toast).toBeGreaterThan(Z.sheet);
    expect(Z.toast).toBeLessThan(Z.screen);
    expect(Z.card).toBeGreaterThan(Z.hotbar);
  });
});

describe('a showing toast looks again', () => {
  const calm = { onPanel: false, covered: false, shifted: false, offView: false };
  it('stays put while nothing changed', () => {
    expect(toastMustMove(calm)).toBe(false);
    expect(toastMustMove({ ...calm, shifted: true })).toBe(false);
  });
  it('moves off a panel, also when it was forced on screen', () => {
    expect(toastMustMove({ ...calm, onPanel: true })).toBe(true);
  });
  it('comes back when the step aside it took now leaves it below the screen (menu closed, Catalog opened)', () => {
    expect(toastMustMove({ ...calm, shifted: true, offView: true })).toBe(true);
  });
});
