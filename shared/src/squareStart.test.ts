import { describe, expect, it } from 'vitest';
import { CASTLE_SQUARE_ENABLED } from './config.ts';
import { currentStep as guideV2Current, GUIDE_V2_NEW, GUIDE_V2_STEPS, guideV2Step, tickGuideV2 } from './guideV2.ts';
import { SQUARE_TRAVEL, squareGuide, squareGuideTarget, squarePointerAt, startsOnSquare, validateSquareTravel, WORLDS_TARGET } from './squareStart.ts';

describe('START IN THE TOWN (square start)', () => {
  it('every game except the bar trial starts on the square, and only while the square is on', () => {
    expect(startsOnSquare('classic', true)).toBe(true);
    expect(startsOnSquare('classic', false)).toBe(false);
    expect(startsOnSquare(null, true)).toBe(true); // an older save opens on the square too (owner 3 Dec late)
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

  it('every guide step has a target the square can show (a HUD button or the walk cell): no dead end, also in one-world mode', () => {
    for (const oneWorld of [false, true]) {
      for (const st of GUIDE_V2_STEPS) {
        const { target: t, pin } = squareGuideTarget(st.target, oneWorld);
        const ok = t.kind === 'hudButton' || (t.kind === 'cell' && t.where === 'near_avatar');
        expect(ok, st.id).toBe(true);
        // a step sent to the Worlds button always names the pin to tap there; one-world mode never needs the realm pin
        if (t === WORLDS_TARGET) expect(pin, st.id).not.toBeNull();
        if (oneWorld) expect(pin, st.id).not.toBe('realm');
      }
    }
  });

  it('F7a: the squareTravel data is valid (one line per pin, short texts) and a bad file is caught', () => {
    expect(validateSquareTravel(SQUARE_TRAVEL)).toEqual([]);
    expect(validateSquareTravel(null)).not.toEqual([]);
    expect(validateSquareTravel({ tavern: { text: 'one two three four five six seven eight nine', hint: 'x' } }).length).toBeGreaterThan(0);
  });

  it('F7a: a fresh save after the first walk, standing on the square, is led to Worlds and the tavern pin (no "Hold to pour")', () => {
    const afterWalk = tickGuideV2(GUIDE_V2_NEW, 'walk').state;
    const step = guideV2Current(afterWalk);
    expect(step?.id).toBe('pour'); // the thirsty traveller step: its own line says "Hold to pour", useless on the square
    const g = squareGuide(step, true, false);
    expect(g).toEqual({ target: WORLDS_TARGET, pin: 'tavern', line: SQUARE_TRAVEL.tavern });
    expect(g?.line?.text).toMatch(/Worlds/);
    expect(g?.line?.hint).toMatch(/Your tavern/);
    // the pointer: the Worlds button first, the pin once the Travel map is open, nothing over another panel
    expect(squarePointerAt(g, null)).toBe('worlds');
    expect(squarePointerAt(g, 'travel')).toBe('pin');
    expect(squarePointerAt(g, 'townMap')).toBe('leave');
    expect(squarePointerAt(g, 'bag')).toBeNull();
    // in the tavern (not on the square) the step is as it was
    expect(squareGuide(step, false, false)).toBeNull();
  });

  it('F7a: the first forced walk step stays on the square (its own mark, no pointer); land and lake steps name their pin', () => {
    const walk = guideV2Current(GUIDE_V2_NEW);
    expect(walk?.id).toBe('walk');
    const g = squareGuide(walk, true, false);
    expect(g).toEqual({ target: walk?.target, pin: null, line: null });
    expect(squarePointerAt(g, null)).toBeNull();
    expect(squareGuide(guideV2Step('fishing') ?? null, true, false)?.line).toEqual(SQUARE_TRAVEL.lakeside);
    expect(squareGuide(guideV2Step('stone_seed') ?? null, true, false)?.line).toEqual(SQUARE_TRAVEL.realm);
    expect(squareGuide(guideV2Step('stone_seed') ?? null, true, true)?.line).toEqual(SQUARE_TRAVEL.tavern); // one world: the land is behind the tavern
    expect(squareGuide(null, true, false)).toBeNull();
  });

  it('F7a: every step the guide can pick on the square either works there or names a pin, a line and the Worlds pointer', () => {
    for (const st of GUIDE_V2_STEPS) {
      const g = squareGuide(st, true, false)!;
      if (g.pin === null) expect(g.line, st.id).toBeNull();
      else {
        expect(g.line, st.id).not.toBeNull();
        expect(squarePointerAt(g, null), st.id).toBe('worlds');
      }
    }
  });

  it('flag ON (F7 fixed); with the flag on a NEW game starts on the square, OWNER 3 Dec late: older saves open on the square too', () => {
    expect(CASTLE_SQUARE_ENABLED).toBe(true);
    expect(startsOnSquare('classic', true)).toBe(true);
    expect(startsOnSquare(null, CASTLE_SQUARE_ENABLED)).toBe(true);
    expect(startsOnSquare('bar', true)).toBe(false);
  });
});
