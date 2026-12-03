import { describe, expect, it } from 'vitest';
import { GUIDE_V2_STEPS } from './guideV2.ts';
import { squareGuideTarget, startsOnSquare, WORLDS_TARGET } from './squareStart.ts';

describe('START IN THE TOWN (square start)', () => {
  it('only a new classic game starts on the square, and only while the square is on', () => {
    expect(startsOnSquare('classic', true)).toBe(true);
    expect(startsOnSquare('classic', false)).toBe(false);
    expect(startsOnSquare(null, true)).toBe(false); // an older save opens where it was
    expect(startsOnSquare('bar', true)).toBe(false); // the bar trial keeps the bar
  });

  it('the walk step and HUD buttons stay as they are on the square', () => {
    expect(squareGuideTarget({ kind: 'cell', where: 'near_avatar' }, false)).toEqual({ target: { kind: 'cell', where: 'near_avatar' }, pin: null });
    expect(squareGuideTarget({ kind: 'hudButton', button: 'menu' }, false).target).toEqual({ kind: 'hudButton', button: 'menu' });
  });

  it('tavern steps point at Worlds and the tavern pin; land steps at the land pin; the water at the lake', () => {
    expect(squareGuideTarget({ kind: 'building', building: 'tavern', object: 'tap_stand' }, false)).toEqual({ target: WORLDS_TARGET, pin: 'tavern' });
    expect(squareGuideTarget({ kind: 'block', block: 'dirt' }, false)).toEqual({ target: WORLDS_TARGET, pin: 'realm' });
    expect(squareGuideTarget({ kind: 'block', block: 'dirt' }, true)).toEqual({ target: WORLDS_TARGET, pin: 'tavern' });
    expect(squareGuideTarget({ kind: 'cell', where: 'water_edge' }, false).pin).toBe('lakeside');
    expect(squareGuideTarget({ kind: 'plot', plot: 'tavern_front' }, false).pin).toBe('realm');
  });

  it('every guide step has a target the square can show (a HUD button or the walk cell): no dead end', () => {
    for (const st of GUIDE_V2_STEPS) {
      const t = squareGuideTarget(st.target, false).target;
      const ok = t.kind === 'hudButton' || (t.kind === 'cell' && t.where === 'near_avatar');
      expect(ok, st.id).toBe(true);
    }
  });
});
