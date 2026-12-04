import { describe, expect, it } from 'vitest';
import { TOWN_KEEP_PAD, townFillZoom, townOpenScroll } from './townMapView.ts';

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
