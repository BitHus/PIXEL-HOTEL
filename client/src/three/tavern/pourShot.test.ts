import { describe, expect, it } from 'vitest';
import { BOARD_Z, CASK, drinkY, eyeGroundOf, foamT, INNER_H, MUG, NOZZLE_Y, overOf, STEP, type Sway, swayStep, viewOf } from './pourShot.ts';

describe('the pouring view', () => {
  it('the drink rises evenly from the foot to under the rim; the green of the rules is where the drink is', () => {
    expect(drinkY(0)).toBe(MUG.foot);
    expect(drinkY(1)).toBeCloseTo(MUG.foot + INNER_H, 9);
    expect(drinkY(1)).toBeLessThan(MUG.h);
    expect(drinkY(0.5) - drinkY(0.25)).toBeCloseTo(drinkY(0.75) - drinkY(0.5), 9);
    expect(drinkY(2)).toBe(drinkY(1));
  });
  it('foam comes at once, grows, and swells past the green only', () => {
    expect(foamT(0, 0)).toBe(0);
    expect(foamT(0.05, 0)).toBeGreaterThan(0);
    expect(foamT(0.8, 0)).toBeGreaterThan(foamT(0.4, 0));
    expect(foamT(0.9, 1)).toBeGreaterThan(foamT(0.9, 0));
    expect(overOf(0.8, 0.82)).toBe(0);
    expect(overOf(1, 0.82)).toBeCloseTo(1, 9);
  });
  it('the drink sways and comes to rest, also after a long frame', () => {
    const s: Sway = { a: 0, v: 4 };
    let top = 0;
    for (let i = 0; i < 20; i++) top = Math.max(top, Math.abs((swayStep(s, 0.016), s.a)));
    expect(top).toBeGreaterThan(0.05);
    for (let i = 0; i < 30; i++) swayStep(s, 0.1);
    expect(Math.abs(s.a)).toBeLessThan(0.01);
  });
  it('the set makes sense: the mug under the tap on the board, the cask at a chin and over the tap stand, the doll behind the board', () => {
    expect(NOZZLE_Y).toBeGreaterThan(MUG.h);
    expect(MUG.z + MUG.r).toBeLessThan(BOARD_Z);
    expect(MUG.z - MUG.r).toBeGreaterThan(CASK.front);
    expect(CASK.r * 2).toBeGreaterThan(1);
    expect(CASK.r * 2).toBeLessThan(1.1);
    expect(CASK.front).toBeGreaterThan(0.25); // the tap stand reaches z 0.25
    expect(1 + STEP.z).toBeGreaterThan(BOARD_Z);
    const [phone, wide] = [viewOf(360, 780), viewOf(1280, 800)];
    for (const v of [phone, wide]) expect(v.eye[2]).toBeGreaterThan(1 + STEP.z + 0.5); // behind the doll
    expect(wide.look[0]).toBeLessThan(phone.look[0]);
  });
});
describe('which walls come down in the pour view', () => {
  it('a phone: square to the bar; a wide screen: the wall on the lens side too', () => {
    expect(eyeGroundOf(Math.PI, 360, 780)).toEqual({ x: Math.sin(Math.PI), z: Math.cos(Math.PI) });
    const wide = eyeGroundOf(Math.PI, 1280, 800);
    // A wall facing this way (normal -x) lowers when the dot is over 0.18 (world.ts cutaway).
    expect(-wide.x).toBeGreaterThan(0.18);
    expect(-wide.z).toBeGreaterThan(0.18);
  });
});
