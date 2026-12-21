import { describe, expect, it } from 'vitest';
import { POUR_MAX_FILL, POUR_PERFECT_RANGE } from '@pixel-hotel/shared';
import { besideStand, clampAnchor, cueRepeatsCard, pourAnchor, pourBand, pourCue, pourGradePop, pourPhase } from './pourLook.ts';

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
      expect(pourCue(p, true).length).toBeLessThanOrEqual(24);
      expect(pourCue(p, false).length).toBeLessThanOrEqual(24);
    }
    expect(pourCue('window', true)).toBe('Let go!');
    expect(pourCue('idle', false)).toContain('Space');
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

  it('clears the stock count above the tap and moves to either side on short screens', () => {
    const at = (x: number, y: number) => pourAnchor({ x, y }, { x, y: y - 18 }, 360, 640, 96, 132, 104);
    expect(at(207, 281)).toEqual({ x: 207, y: 245 });
    expect(at(207, 249)).toEqual({ x: 159, y: 237 });
    expect(at(144, 249)).toEqual({ x: 192, y: 237 });
    expect(pourAnchor({ x: 207, y: 281 }, null, 360, 640, 96, 132, 104)).toEqual({ x: 207, y: 269 });
  });
});

describe('cueRepeatsCard', () => {
  it('hides a cue that a card already says', () => {
    expect(cueRepeatsCard('Hold anywhere to pour', ['Wants Root ale: tap here', 'Hold anywhere to pour'])).toBe(true);
    expect(cueRepeatsCard('Hold anywhere to pour', ['Tap here to carry it'])).toBe(false);
    expect(cueRepeatsCard('', ['x'])).toBe(false);
  });
});

describe('besideStand', () => {
  it('LOOK 21 DEC: the glass stands 28 px beside the stand on the roomier side', () => {
    expect(besideStand({ x: 100, y: 300 }, { x: 100, y: 300 }, 360, 640, 15, 96, 60).x).toBe(143);
    expect(besideStand({ x: 300, y: 300 }, { x: 300, y: 300 }, 360, 640, 15, 96, 60).x).toBe(257);
  });
});
