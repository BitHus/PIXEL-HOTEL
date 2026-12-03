import { describe, expect, it } from 'vitest';
import { POUR_MAX_FILL, POUR_PERFECT_RANGE } from '@pixel-hotel/shared';
import { clampAnchor, pourBand, pourCue, pourGradePop, pourPhase } from './pourLook.ts';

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
    expect(pourGradePop('over').word).not.toBe(pourGradePop('under').word);
  });

  it('keeps the gauge on screen and under the top HUD', () => {
    expect(clampAnchor(2, 50, 360, 780, 60, 140, 104)).toEqual({ x: 68, y: 244 });
    expect(clampAnchor(400, 400, 360, 780, 60, 140, 104)).toEqual({ x: 292, y: 400 });
    expect(clampAnchor(180, 900, 360, 780, 60, 140, 104)).toEqual({ x: 180, y: 772 });
  });
});
