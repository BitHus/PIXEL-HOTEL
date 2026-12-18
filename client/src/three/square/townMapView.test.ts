import { describe, expect, it } from 'vitest';
import { TOWN_ALL_STALLS_T, TOWN_FONT, TOWN_KEEP_PAD, TOWN_OPEN_STALL_SHARE, TOWN_OVERVIEW_T, TOWN_PIN_GROW, labelShift, slideClear, townFillZoom, townLabelH, townOpenScroll, townStallCap, townZoomLook, townZoomT } from './townMapView.ts';

describe('town map opening view (TESTER 4 DEC DAY #1, #4)', () => {
  it('the smallest zoom fills a tall phone board (no empty parchment above and below)', () => {
    // 412 board about 328 x 560; the 48 x 36 town fitted = 328 x 246.
    const z = townFillZoom({ w: 328, h: 246 }, { w: 328, h: 560 });
    expect(246 * z).toBeGreaterThanOrEqual(560);
    expect(328 * z).toBeGreaterThanOrEqual(328);
    expect(townFillZoom({ w: 600, h: 450 }, { w: 600, h: 450 })).toBe(1);
  });

  it("REPRO: 'Your tavern' pin and word at the right are fully inside the opening view, with You", () => {
    const view = { w: 328, h: 560 };
    const stage = { w: 747, h: 560 };
    const me = { x: 373, y: 500 };
    const pin = { x: 560 - 22, y: 60 - 22, w: 44, h: 44 };
    const word = { x: 576, y: 52, w: 84, h: 15 };
    const s = townOpenScroll(view, stage, me, [pin, word]);
    for (const b of [pin, word]) {
      expect(b.x - s.left).toBeGreaterThanOrEqual(TOWN_KEEP_PAD);
      expect(b.x + b.w - s.left).toBeLessThanOrEqual(view.w - TOWN_KEEP_PAD);
    }
    expect(me.x - s.left).toBeGreaterThan(0);
    expect(me.x - s.left).toBeLessThan(view.w);
  });

  it('without keep boxes You is centred, clamped to the stage', () => {
    expect(townOpenScroll({ w: 300, h: 500 }, { w: 700, h: 500 }, { x: 350, y: 250 }, [])).toEqual({ left: 200, top: 0 });
    expect(townOpenScroll({ w: 300, h: 500 }, { w: 700, h: 500 }, { x: 690, y: 250 }, []).left).toBe(400);
    expect(townOpenScroll({ w: 300, h: 500 }, { w: 700, h: 500 }, { x: 10, y: 250 }, []).left).toBe(0);
  });

  it('a keep box too far from You to share the view: You stays centred', () => {
    const s = townOpenScroll({ w: 300, h: 500 }, { w: 1200, h: 500 }, { x: 100, y: 250 }, [{ x: 1100, y: 10, w: 60, h: 20 }]);
    expect(s.left).toBe(0);
  });
});

describe('TOWN MAP ZOOM: words and pins follow the zoom (owner 4 Dec)', () => {
  it('t is 0 at the opening zoom, 1 at the largest, clamped outside, log in between', () => {
    expect(townZoomT(1.5, 1.5, 6)).toBe(0);
    expect(townZoomT(6, 1.5, 6)).toBe(1);
    expect(townZoomT(1, 1.5, 6)).toBe(0);
    expect(townZoomT(9, 1.5, 6)).toBe(1);
    expect(townZoomT(3, 1.5, 6)).toBeCloseTo(0.5, 5);
    expect(townZoomT(2, 1, 1)).toBe(0); // a broken range never throws
  });

  it('the font grows from 12 px at the opening zoom to 18 px at the largest, never outside 12..20, in whole px', () => {
    const open = townZoomLook(1, 1, 4, 11);
    expect(open.font).toBe(TOWN_FONT.min);
    expect(open.bigFont).toBe(TOWN_FONT.bigMin);
    expect(open.pin).toBe(1);
    const max = townZoomLook(4, 1, 4, 11);
    expect(max.font).toBe(TOWN_FONT.max);
    expect(max.bigFont).toBe(TOWN_FONT.bigMax);
    expect(max.pin).toBe(TOWN_PIN_GROW);
    let last = 0;
    for (let z = 0.5; z <= 6; z += 0.05) {
      const l = townZoomLook(z, 1, 4, 11);
      expect(Number.isInteger(l.font) && Number.isInteger(l.bigFont)).toBe(true);
      expect(l.font).toBeGreaterThanOrEqual(12);
      expect(l.bigFont).toBeLessThanOrEqual(20);
      expect(l.font).toBeGreaterThanOrEqual(last); // never shrinks while zooming in
      expect(l.labelH).toBe(townLabelH(l.font));
      last = l.font;
    }
  });

  it('level of detail: the opening zoom already names half the stalls (TESTER 4 DEC DAY 2 #6), more as you zoom in, all well before the largest zoom', () => {
    expect(townStallCap(0, 11)).toBe(6);
    expect(townStallCap(TOWN_OVERVIEW_T, 11)).toBe(Math.ceil(11 * TOWN_OPEN_STALL_SHARE));
    expect(townStallCap(0, 0)).toBe(0);
    expect(townStallCap(TOWN_ALL_STALLS_T, 11)).toBe(11);
    expect(townStallCap(1, 11)).toBe(11);
    let last = 0;
    for (let t = 0; t <= 1; t += 0.02) {
      const c = townStallCap(t, 11);
      expect(c).toBeGreaterThanOrEqual(last);
      last = c;
    }
  });

  it('TESTER 4 DEC DAY 2 #6: a word that crosses the visible edge slides inside it; one inside or wholly out of view stays', () => {
    // 'Grand Hotel' cut on the left: x -10..70 in a window 0..300 slides right by 12 (2 px edge).
    expect(labelShift(-10, 80, 0, 300)).toBe(12);
    expect(labelShift(260, 80, 0, 300)).toBe(298 - 340);
    expect(labelShift(40, 80, 0, 300)).toBe(0);
    expect(labelShift(-200, 80, 0, 300)).toBe(0);
    expect(labelShift(400, 80, 0, 300)).toBe(0);
    // the window scrolled: the same rule in stage px
    expect(labelShift(95, 40, 100, 300)).toBe(7);
  });
});

describe('T19-3 a slid word never lands on a pin', () => {
  const view = { x: 0, y: 0, w: 300, h: 300 };
  const pin = { x: 80, y: 10, w: 26, h: 26 };
  it('keeps the plain slide when it covers nothing', () => {
    expect(slideClear({ x: -10, y: 100, w: 80, h: 16 }, 12, 0, view, [pin])).toEqual({ dx: 12, dy: 0 });
  });
  it('hops to the free side of the pin it would cover', () => {
    const r = slideClear({ x: -30, y: 12, w: 80, h: 16 }, 32, 0, view, [pin]);
    expect(r).not.toBeNull();
    const x = -30 + r!.dx;
    expect(x >= pin.x + pin.w || x + 80 <= pin.x).toBe(true);
  });
  it('null when there is no free place in the window', () => {
    expect(slideClear({ x: 0, y: 0, w: 80, h: 16 }, 4, 0, { x: 0, y: 0, w: 90, h: 20 }, [{ x: 0, y: 0, w: 90, h: 20 }])).toBeNull();
  });
});
