import { describe, expect, it } from 'vitest';
import { GUIDE_V2_STEPS } from '@pixel-hotel/shared';
import { BAG_WALL_LINE, SERVE_FIRST_LINE, cheerWord, cookTarget, panelMarkSelectors, serveFirstNow } from './guideFocus.ts';

describe('tutorial 10 Dec guide focus', () => {
  it('steps aside for a waiting learning order only in the tavern, only on the later tavern steps', () => {
    expect(serveFirstNow('brew', true, true)).toBe(true);
    expect(serveFirstNow('cook', true, true)).toBe(true);
    expect(serveFirstNow('pour', true, true)).toBe(false); // the pour step points at the card itself
    expect(serveFirstNow('walk', true, true)).toBe(false);
    expect(serveFirstNow('square', true, true)).toBe(false);
    expect(serveFirstNow('brew', false, true)).toBe(false);
    expect(serveFirstNow('brew', true, false)).toBe(false);
    expect(serveFirstNow(null, true, true)).toBe(false);
  });
  it('the cook step points at the serving hatch once a dish is in the bag', () => {
    const own = GUIDE_V2_STEPS.find((s) => s.id === 'cook')!.target;
    expect(cookTarget('cook', own, false)).toBe(own);
    expect(cookTarget('cook', own, true)).toMatchObject({ kind: 'building', object: 'serving_hatch' });
    expect(cookTarget('brew', own, true)).toBe(own);
    expect(cookTarget('cook', null, true)).toBeNull();
  });
  it('every shown tavern step after the first serve has a panel mark; lines stay at most 8 words', () => {
    for (const id of ['brew', 'cook', 'prices', 'decorate']) {
      expect(GUIDE_V2_STEPS.some((s) => s.id === id && s.available !== false && s.movedTo === undefined)).toBe(true);
      expect(panelMarkSelectors(id).length).toBeGreaterThan(0);
    }
    expect(panelMarkSelectors('walk')).toEqual([]);
    expect(panelMarkSelectors('decorate', '.x')).toContain('.x');
    for (const l of [SERVE_FIRST_LINE, BAG_WALL_LINE]) expect(l.split(/\s+/).length).toBeLessThanOrEqual(8);
  });
  it('cheer words vary step to step', () => {
    expect(cheerWord(1)).not.toBe(cheerWord(2));
    expect(cheerWord(-3)).toBe(cheerWord(0));
  });
});
