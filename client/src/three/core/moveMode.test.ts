import { describe, expect, it } from 'vitest';
import { defaultMode, groundDir, inStickZone, isMoveKey, keysDir, stickOn, tapWalkOn } from './moveMode.ts';

describe('moveMode (3D STICK IN ROOMS)', () => {
  it('defaults: phone landscape Joystick, phone portrait and PC Both', () => {
    expect(defaultMode(true, 780, 360)).toBe('joystick');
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
