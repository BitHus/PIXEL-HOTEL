import { describe, expect, it } from 'vitest';
import { toastCue } from './uiCues3d.ts';

describe('toastCue', () => {
  it('level and rank ups get the fanfare', () => {
    expect(toastCue('Level 5!')).toBe('fanfare');
    expect(toastCue('Level 3! 1 skill point')).toBe('fanfare');
    expect(toastCue('Upgraded to level 2!')).toBe('fanfare');
  });
  it('refusals buzz', () => {
    expect(toastCue('Not enough coins.')).toBe('error');
    expect(toastCue('Nothing to pour.')).toBe('error');
    expect(toastCue('Bag full')).toBe('error');
    expect(toastCue('The mine opens at level 3.')).toBe('error');
  });
  it('good news chimes, the rest is a soft note', () => {
    expect(toastCue('+3 gems')).toBe('good');
    expect(toastCue('Caught: Perch 30 cm')).toBe('good');
    expect(toastCue('Hold to pour.')).toBe('info');
  });
});
