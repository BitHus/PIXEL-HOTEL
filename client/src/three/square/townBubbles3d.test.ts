import { SQUARE_BUBBLE_TEXT_PX_MIN, TOWN_LINES } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { BUBBLE_GUIDE_BAND_PX, BUBBLE_LINE_CHARS, bubbleBandAlpha, BUBBLE_TEXT_UNITS, bubbleTextPx, bubbleZoomAlpha, wrapBubble } from './townBubbles3d.ts';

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

describe('FIRST MINUTES: bubbles keep out of the guide band', () => {
  it('full below the band, gone 24 px into it', () => {
    expect(bubbleBandAlpha(BUBBLE_GUIDE_BAND_PX + 50)).toBe(1);
    expect(bubbleBandAlpha(BUBBLE_GUIDE_BAND_PX)).toBe(1);
    expect(bubbleBandAlpha(BUBBLE_GUIDE_BAND_PX - 12)).toBeCloseTo(0.5);
    expect(bubbleBandAlpha(BUBBLE_GUIDE_BAND_PX - 24)).toBe(0);
    expect(bubbleBandAlpha(-100)).toBe(0);
  });
});
