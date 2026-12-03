import { describe, expect, it } from 'vitest';
import { controlsStyle, defaultMode, placeMode, runStickOn, stickScreenPoint, groundDir, inStickZone, isMoveKey, keysDir, stickOn, tapWalkOn, thumbsChoice } from './moveMode.ts';

describe('moveMode (3D STICK IN ROOMS)', () => {
  it('defaults: phone landscape Joystick, phone portrait and PC Both', () => {
    expect(defaultMode(true, 780, 360)).toBe('both');
    expect(defaultMode(true, 360, 780)).toBe('both');
    expect(defaultMode(false, 1280, 800)).toBe('both');
  });

  it('Joystick never walks on a floor tap, Tap has no stick', () => {
    expect(tapWalkOn('joystick')).toBe(false);
    expect(stickOn('joystick')).toBe(true);
    expect(stickOn('tap')).toBe(false);
    expect(tapWalkOn('both') && stickOn('both')).toBe(true);
  });

  it('the stick zone: left 40%, in portrait only the lower part', () => {
    expect(inStickZone(100, 300, 780, 360)).toBe(true);
    expect(inStickZone(400, 300, 780, 360)).toBe(false);
    expect(inStickZone(60, 650, 360, 780)).toBe(true);
    expect(inStickZone(60, 200, 360, 780)).toBe(false);
  });

  it('WASD and the arrows give a unit screen direction; opposite keys cancel', () => {
    expect(isMoveKey('KeyW') && isMoveKey('ArrowLeft')).toBe(true);
    expect(isMoveKey('KeyE')).toBe(false);
    expect(keysDir(['KeyD'])).toEqual({ x: 1, y: 0 });
    const d = keysDir(['KeyW', 'KeyA']);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1, 9);
    expect(d.x).toBeLessThan(0);
    expect(d.y).toBeLessThan(0);
    expect(keysDir(['KeyA', 'KeyD'])).toEqual({ x: 0, y: 0 });
    expect(keysDir([])).toEqual({ x: 0, y: 0 });
  });

  it('screen up walks away from the camera on the ground', () => {
    // Camera to the south-east of the target (+x, +z): screen up = toward -x, -z.
    const g = groundDir(0, -1, 1, 1);
    expect(g.x).toBeLessThan(0);
    expect(g.z).toBeLessThan(0);
  });
});

describe('CONTROLS BY PLACE (trial)', () => {
  it('the style: the flag wins, else the stored choice, else Same everywhere', () => {
    expect(controlsStyle(null, null)).toBe('same');
    expect(controlsStyle('place', null)).toBe('place');
    expect(controlsStyle('same', 'place')).toBe('place');
    expect(controlsStyle('place', 'same')).toBe('same');
    expect(controlsStyle(null, 'junk')).toBe('same');
  });

  it('place x setting -> mode', () => {
    expect(placeMode('room', 'place', 'joystick')).toBe('tap');
    expect(placeMode('room', 'place', 'both')).toBe('tap');
    expect(placeMode('run', 'place', 'tap')).toBe('joystick');
    expect(placeMode('room', 'same', 'both')).toBe('both');
    expect(placeMode('room', 'same', 'joystick')).toBe('joystick');
    expect(placeMode('run', 'same', 'joystick')).toBe('tap');
    expect(runStickOn('place')).toBe(true);
    expect(runStickOn('same')).toBe(false);
  });

  it('TWO THUMBS: the flag and the stored choice, the place modes, the run stick and the Settings migration', () => {
    expect(controlsStyle(null, 'thumbs')).toBe('thumbs');
    expect(controlsStyle('thumbs', null)).toBe('thumbs');
    expect(controlsStyle('thumbs', 'same')).toBe('same');
    expect(placeMode('run', 'thumbs', 'both')).toBe('joystick');
    expect(placeMode('run', 'thumbs', 'joystick')).toBe('joystick');
    expect(placeMode('room', 'thumbs', 'joystick')).toBe('both');
    expect(placeMode('room', 'thumbs', 'tap')).toBe('tap');
    expect(placeMode('run', 'thumbs', 'tap')).toBe('tap');
    // A mouse keeps today's run input (PC unchanged).
    expect(placeMode('run', 'thumbs', 'both', false)).toBe('tap');
    expect(runStickOn('thumbs')).toBe(true);
    expect(thumbsChoice('tap')).toBe('tap');
    expect(thumbsChoice('joystick')).toBe('thumbs');
    expect(thumbsChoice('both')).toBe('thumbs');
    expect(thumbsChoice(null)).toBe('thumbs');
  });

  it('a stick vector becomes a screen point a fixed reach away', () => {
    expect(stickScreenPoint({ x: 100, y: 100 }, { x: 0, y: -0.5 }, 120)).toEqual({ x: 100, y: -20 });
    expect(stickScreenPoint({ x: 0, y: 0 }, { x: 0, y: 0 }, 50)).toEqual({ x: 0, y: 0 });
  });
});
