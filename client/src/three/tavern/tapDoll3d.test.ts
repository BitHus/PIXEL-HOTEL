import { describe, expect, it } from 'vitest';
import { guestLook } from '@pixel-hotel/shared';
import { lookOf } from '../people/look3d.ts';
import { gripAt, type DollMood } from './pourDraw.ts';
import { TapPose } from './tapDoll3d.ts';

const run = (pose: TapPose, turn: number, mood: DollMood = 'calm'): number => {
  let far = 0;
  for (let i = 0; i < 60; i++) {
    const gap = pose.step(1 / 60, { grip: gripAt(turn), pull: turn / 0.5, mood, still: false });
    if (i > 20) far = Math.max(far, ...gap);
  }
  return far;
};
describe('your own doll at the drawn tap', () => {
  // The hand is 0.155 wide: closer than 0.06 its palm is on the thing.
  it('keeps one hand on the lever and one on the bar, up, over and while it hops', () => {
    const pose = new TapPose(lookOf(guestLook(3), true));
    for (const [turn, mood] of [[0, 'calm'], [0.25, 'calm'], [0.5, 'calm'], [0.5, 'shock'], [0, 'glad']] as const) expect(run(pose, turn, mood), `${turn} ${mood}`).toBeLessThan(0.06);
  });
  it('wears what you wear, but puts down what is in its hand', () => {
    const look = { ...lookOf(guestLook(3)), hat: 'straw_hat', hand: 'tankard' };
    const worn = TapPose.dress(look);
    expect(worn).toMatchObject({ hat: 'straw_hat', top: look.top, skin: look.skin });
    expect(worn.hand).toBeUndefined();
  });
});
