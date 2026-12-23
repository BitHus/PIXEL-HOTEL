import { describe, expect, it } from 'vitest';
import { POUR_MAX_FILL, POUR_PERFECT_RANGE } from '@pixel-hotel/shared';
import { besideStand, cardSaysHold, clampAnchor, kegLook, POUR_GAP, pourBand, pourCue, pourGradePop, pourPhase } from './pourLook.ts';

const R = POUR_PERFECT_RANGE;

describe('pourLook', () => {
  it('names the phase from the fill and the window', () => {
    expect(pourPhase(1, false, R)).toBe('idle');
    expect(pourPhase(0.2, true, R)).toBe('filling');
    expect(pourPhase(R[0], true, R)).toBe('window');
    expect(pourPhase(R[1], true, R)).toBe('window');
    expect(pourPhase(R[1] + 0.01, true, R)).toBe('over');
    // a skill that widens the window moves the edges
    expect(pourPhase(R[0] - 0.05, true, [R[0] - 0.1, R[1] + 0.1])).toBe('window');
  });

  it('cue words are short and tell what to do', () => {
    for (const p of ['idle', 'filling', 'window', 'over'] as const) {
      expect(pourCue(p).length).toBeLessThanOrEqual(24);
      expect(pourCue(p)).not.toMatch(/space|key/i); // no keyboard words: a phone shows the same pill
    }
    expect(pourCue('window')).toBe('Let go!');
  });

  it('the band matches the perfect window on the glass', () => {
    const b = pourBand(R);
    expect(b.bottom).toBeCloseTo((R[0] / POUR_MAX_FILL) * 100);
    expect(b.bottom + b.height).toBeCloseTo((R[1] / POUR_MAX_FILL) * 100);
    const wide = pourBand([-1, 9]);
    expect(wide.bottom).toBe(0);
    expect(wide.bottom + wide.height).toBe(100);
  });

  it('the grade pop praises a perfect pour and says the tip', () => {
    expect(pourGradePop('perfect').tone).toBe('perfect');
    expect(pourGradePop('perfect').sub).toMatch(/tip/);
    expect(pourGradePop('under').tone).toBe('plain');
    expect(pourGradePop('under').word).toBe('Hold longer');
    expect(pourGradePop('over').word).toBe('Release sooner');
  });

  it('keeps the gauge on screen and under the top HUD', () => {
    expect(clampAnchor(2, 50, 360, 780, 60, 140, 104)).toEqual({ x: 68, y: 244 });
    expect(clampAnchor(400, 400, 360, 780, 60, 140, 104)).toEqual({ x: 292, y: 400 });
    expect(clampAnchor(180, 900, 360, 780, 60, 140, 104)).toEqual({ x: 180, y: 772 });
  });
});

describe('cardSaysHold', () => {
  it('one text only: every wording of the order card silences the pill', () => {
    for (const line of ['Hold anywhere to pour', 'Hold to pour', 'x2 Wants Root ale: tap here Hold to pour']) expect(cardSaysHold(line)).toBe(true);
    expect(cardSaysHold('Tap here to carry it over')).toBe(false);
    expect(cardSaysHold('')).toBe(false);
  });
});

describe('besideStand', () => {
  it('the glass stands on the tap foot, a spout away from it, on the roomier side', () => {
    expect(besideStand({ x: 100, foot: 300 }, 360, 640, 15, 96, 60)).toEqual({ x: 100 + POUR_GAP + 15, y: 300, side: 1 });
    expect(besideStand({ x: 300, foot: 300 }, 360, 640, 15, 96, 60)).toEqual({ x: 300 - POUR_GAP - 15, y: 300, side: -1 });
  });
  it('stays under the HUD', () => expect(besideStand({ x: 100, foot: 120 }, 360, 640, 15, 96, 104).y).toBe(200));
});

describe('what is left in the tap', () => {
  const taps = [{ standUid: 4, slot: 0, drink: 'root_ale', mugs: 6 }, { standUid: 4, slot: 1, drink: 'cider', mugs: 2 }];
  it('shows the tap of the drink you pour, and the last two mugs sputter', () => {
    expect(kegLook(taps, 4, 'root_ale', 12)).toEqual({ slot: 0, mugs: 6, frac: 0.5, low: false });
    expect(kegLook(taps, 4, 'cider', 12)).toMatchObject({ slot: 1, mugs: 2, low: true });
  });
  it('a dry tap is dry, not low', () => {
    expect(kegLook(taps, 5, 'cider', 12)).toEqual({ slot: 0, mugs: 0, frac: 0, low: false });
  });
});
