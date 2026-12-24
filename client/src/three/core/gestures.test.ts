import { describe, expect, it } from 'vitest';
import { joinsTwist, secondFingerOnClaim, stickTapRoute, turnKeyDir, TWIST_JOIN_MS } from './gestures.ts';
import { TAP_MOVE_PX } from './mouseFeel.ts';
import { inStickZone } from './moveMode.ts';

describe('REVIEW 2 DEC M1: a short stick tap in a run acts', () => {
  it('crypt / mine: the tap acts whatever the move mode (Same forces Both, By place Joystick)', () => {
    expect(stickTapRoute('run', true)).toBe('act');
    expect(stickTapRoute('run', false)).toBe('act');
  });
  it('AUDIT 2 DEC: in a room a quick stick tap is a normal room tap (a guest in the zone is served)', () => {
    expect(stickTapRoute('room', true)).toBe('act');
    expect(stickTapRoute('room', false)).toBe('act');
  });
  it('the realm keeps its rule: walk with Tap / Both, nothing with Joystick', () => {
    expect(stickTapRoute('realm', true)).toBe('walk');
    expect(stickTapRoute('realm', false)).toBe('none');
  });
  it('landscape 780x360: a slime at the left edge is inside the stick zone (the scenario of the review)', () => {
    expect(inStickZone(100, 180, 780, 360)).toBe(true);
  });
});

describe('REVIEW M4: two thumbs that land together twist', () => {
  it('a second finger right after an unmoved stick finger joins it', () => expect(joinsTwist(60, 2)).toBe(true));
  it('up to TWIST_JOIN_MS', () => expect(joinsTwist(TWIST_JOIN_MS, 0)).toBe(true));
  it('later, the stick keeps its finger and the second finger acts alone (serve while walking)', () => expect(joinsTwist(TWIST_JOIN_MS + 1, 0)).toBe(false));
  it('a stick finger that already walks never joins a pinch', () => expect(joinsTwist(50, TAP_MOVE_PX)).toBe(false));
  it('TWO THUMBS: fingers from different zones never join (move + act at once)', () => {
    expect(joinsTwist(50, 0, false)).toBe(false);
    expect(joinsTwist(50, 0, true)).toBe(true);
  });
});

describe('TWO THUMBS: the stick thumb tap route', () => {
  it('in a run and the realm it acts on a thing only (the run pings the floor)', () => {
    expect(stickTapRoute('run', false, true)).toBe('thing');
    expect(stickTapRoute('realm', false, true)).toBe('thing');
  });
  it('rooms keep the normal room tap', () => expect(stickTapRoute('room', true, true)).toBe('act'));
});

describe('REVIEW M5: a second finger on a claimed press', () => {
  it('a build drag keeps its press (never placed at the half-way cell)', () => expect(secondFingerOnClaim('build')).toBe('keep'));
  it('a build press that moves no piece yet makes way for two fingers', () => expect(secondFingerOnClaim('build', false)).toBe('release'));
  it('a held pour keeps its press', () => expect(secondFingerOnClaim('pour')).toBe('keep'));
  it('blocks, paint, the lake and no owner end it (two fingers never hit)', () => {
    for (const o of ['blocks', 'paint', 'lake', null]) expect(secondFingerOnClaim(o)).toBe('release');
  });
});

describe('REVIEW L4: Z / C with modifiers', () => {
  const none = { ctrl: false, meta: false, alt: false };
  it('plain Z / C turn', () => {
    expect(turnKeyDir('z', none, false)).toBe(-1);
    expect(turnKeyDir('C', none, false)).toBe(1);
  });
  it('Ctrl+C, Ctrl+Z, Cmd+Z and Alt+C never turn', () => {
    expect(turnKeyDir('c', { ...none, ctrl: true }, false)).toBe(0);
    expect(turnKeyDir('z', { ...none, ctrl: true }, false)).toBe(0);
    expect(turnKeyDir('z', { ...none, meta: true }, false)).toBe(0);
    expect(turnKeyDir('c', { ...none, alt: true }, false)).toBe(0);
  });
  it('typing in a field never turns; other keys never turn', () => {
    expect(turnKeyDir('z', none, true)).toBe(0);
    expect(turnKeyDir('x', none, false)).toBe(0);
  });
});
