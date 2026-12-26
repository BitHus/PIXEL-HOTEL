import { SQUARE_BUBBLE_TEXT_PX_MIN, TOWN_LINES } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { bubbleGrow, BUBBLE_READ_PX, bubbleTurns, BUBBLE_GUIDE_BAND_PX, BUBBLE_LINE_CHARS, BUBBLE_TOP_BAR_PX, bubbleAnchorX, bubbleBandAlpha, bubbleOnScreen, bubbleTailX, bubbleDrop, BUBBLE_TEXT_UNITS, bubbleTextPx, bubbleZoomAlpha, wrapBubble, lineOutUntil } from './townBubbles3d.ts';

describe('NB5 a bubble at the screen edge slides inward', () => {
  it('stays centred in the open and slides in at both edges', () => {
    expect(bubbleAnchorX(200, 160, 400)).toBe(0.5);
    for (const x of [30, 380]) {
      const left = x - bubbleAnchorX(x, 160, 400) * 160;
      expect(left).toBeGreaterThanOrEqual(6);
      expect(left + 160).toBeLessThanOrEqual(394);
    }
    expect(bubbleAnchorX(-20, 160, 400)).toBe(0.5); // the figure is off the screen
    expect(bubbleOnScreen(-20, 400)).toBe(false);
    expect(bubbleOnScreen(399, 400)).toBe(true);
  });

  it('tester 19 Dec D: the tail stays under the speaker and the bubble keeps clear of the right column', () => {
    // A speaker at x 385 on a 412 px phone, a 252 px bubble, the HUD column taking the right 60 px.
    const a = bubbleAnchorX(385, 252, 412, 6, 60);
    const left = 385 - a * 252;
    expect(left + 252).toBeLessThanOrEqual(412 - 60);
    expect(left).toBeGreaterThanOrEqual(6);
    // The tail is drawn at the speaker's x (kept on the straight edge), not in the middle.
    expect(left + bubbleTailX(a) * 252).toBeGreaterThan(330);
    expect(bubbleTailX(-0.2)).toBeCloseTo(0.08);
    expect(bubbleTailX(1.3)).toBeCloseTo(0.92);
    // Too wide to keep the column free: the plain margin, still inside the screen.
    const b = bubbleAnchorX(380, 380, 412, 6, 60);
    expect(380 - b * 380).toBeGreaterThanOrEqual(6);
    expect(380 - b * 380 + 380).toBeLessThanOrEqual(406);
  });
});

describe('town bubble wrap', () => {
  it('keeps every word, in order, lines within the width', () => {
    expect(wrapBubble('Hello there!')).toEqual(['Hello there!']);
    expect(wrapBubble('a b', 1)).toEqual(['a', 'b']);
    expect(wrapBubble('')).toEqual([]);
  });

  it('every town line fits in at most 3 lines', () => {
    const all = [...TOWN_LINES.idle, ...TOWN_LINES.pairs.flat(), ...Object.values(TOWN_LINES.barks).flat()];
    for (const l of all) {
      const w = wrapBubble(l);
      expect(w.join(' '), l).toBe(l.split(/\s+/).join(' '));
      expect(w.length, l).toBeLessThanOrEqual(3);
      for (const x of w) expect(x.length, l).toBeLessThanOrEqual(BUBBLE_LINE_CHARS);
    }
  });
});

describe('SQ2 bubbles hide when zoomed far out (S-21)', () => {
  it('full from the readable text size up, gone a band below it, never outside 0..1, rising with the size', () => {
    expect(bubbleZoomAlpha(SQUARE_BUBBLE_TEXT_PX_MIN)).toBe(1);
    expect(bubbleZoomAlpha(20)).toBe(1);
    expect(bubbleZoomAlpha(2)).toBe(0);
    let last = -1;
    for (let px = 0; px <= 12; px += 0.1) {
      const a = bubbleZoomAlpha(px);
      expect(a).toBeGreaterThanOrEqual(last);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(1);
      last = a;
    }
  });

  it('the text size follows the zoom and the screen: at the old far zoom (0.35) on a phone it is hidden, close in it shows', () => {
    // The room view is ISO_VIEW_H = 14 units tall.
    expect(bubbleZoomAlpha(bubbleTextPx(0.35, 14, 915))).toBe(0);
    expect(bubbleZoomAlpha(bubbleTextPx(1, 14, 915))).toBe(1);
    expect(bubbleTextPx(1, 14, 915)).toBeCloseTo(BUBBLE_TEXT_UNITS * 915 / 14);
    expect(bubbleTextPx(1, 0, 915)).toBe(0);
  });
});

describe('P24-3 bubble words are big enough to read', () => {
  it('grow to the reading size when they would draw smaller, else stay as they are', () => {
    expect(7 * bubbleGrow(7)).toBeCloseTo(BUBBLE_READ_PX);
    expect(bubbleGrow(20)).toBe(1);
    expect(bubbleGrow(0)).toBe(1);
  });
  it('the longest line at that size still fits a 360 px phone', () => {
    // 6 px a letter at a 10 px font, 5 px of edge on both sides (draw()).
    expect(((BUBBLE_LINE_CHARS * 6 + 10) / 10) * BUBBLE_READ_PX).toBeLessThan(360 - 12);
  });
});

describe('FIRST MINUTES: bubbles keep out of the guide band', () => {
  it('full below the band, gone 24 px into it', () => {
    expect(bubbleBandAlpha(BUBBLE_GUIDE_BAND_PX + 50)).toBe(1);
    expect(bubbleBandAlpha(BUBBLE_GUIDE_BAND_PX)).toBe(1);
    expect(bubbleBandAlpha(BUBBLE_GUIDE_BAND_PX - 12)).toBeCloseTo(0.5);
    expect(bubbleBandAlpha(BUBBLE_GUIDE_BAND_PX - 24)).toBe(0);
    expect(bubbleBandAlpha(-100)).toBe(0);
  });
});

describe('DB-5: a bubble never hides under the top bar', () => {
  it('stays over the head when it clears the bar; drops just enough when it does not; never more than its own height', () => {
    expect(bubbleDrop(200, 60)).toBe(0);
    expect(bubbleDrop(BUBBLE_TOP_BAR_PX, 60)).toBe(0);
    // Top 30 px under the bar's edge: drop 30 of 60 px = half.
    expect(bubbleDrop(BUBBLE_TOP_BAR_PX - 30, 60)).toBeCloseTo(0.5);
    expect(bubbleDrop(-500, 60)).toBe(1);
    expect(bubbleDrop(10, 0)).toBe(0);
  });
});

describe('CALM PLACES 20 DEC one bubble at a time', () => {
  const line = (said: number, direct = false) => ({ from: said, until: said + 3000, said, read: 3000, direct });
  it('on a phone a second line waits until the first is read, then gets its full time', () => {
    const [a, b] = bubbleTurns([line(0), line(500)], 600, false, true);
    expect(a).toEqual(line(0));
    expect(b!.from).toBeGreaterThan(600);
    expect(b!.until - b!.from).toBe(3000);
    // Wider than a phone: both show.
    expect(bubbleTurns([line(0), line(500)], 600, false, false)[1]).toEqual(line(500));
  });
  it('a toast or the open guide card hushes every line but a direct one; a line kept too long is dropped', () => {
    const [a, d] = bubbleTurns([line(0), line(100, true)], 200, true, false);
    expect(a!.from).toBeGreaterThan(200);
    expect(d).toEqual(line(100, true));
    expect(bubbleTurns([line(0)], 13_000, true, true)[0]).toBeNull();
  });
  it('a direct line (a tap) takes the stage from a line already up', () => {
    const [a, d] = bubbleTurns([line(0), line(800, true)], 900, false, true);
    expect(d).toEqual(line(800, true));
    expect(a!.from).toBeGreaterThan(900);
  });
});

it('FISHING 26 DEC: with a line out a bubble that is up fades at once, a waiting one never shows, an ending one is not kept longer', () => {
  expect(lineOutUntil({ from: 0, until: 5000 }, 1000)).toBe(1180);
  expect(lineOutUntil({ from: 1001, until: 5000 }, 1000)).toBe(1000);
  expect(lineOutUntil({ from: 0, until: 1050 }, 1000)).toBe(1050);
});
