import { beforeEach, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { FREE_LOOK_IDLE_MS } from '../core/freeLook.ts';
import { createRealmCamera, LOOK_MAX } from './realmCamera.ts';

let now = 0;
beforeEach(() => {
  now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
const me = new Vector3(20, 4.8, 20);
/** Where the avatar is on screen; the middle (180, 390) = the view is on it. */
function land(): { cam: ReturnType<typeof createRealmCamera>; run: (ms: number, at?: Vector3, building?: boolean) => void; away: () => number } {
  const cam = createRealmCamera(me);
  cam.setSize(360, 780);
  const run = (ms: number, at = me, building = false): void => {
    for (let t = 0; t < ms; t += 16) {
      now += 16;
      cam.update(0.016, at, building);
    }
  };
  run(100);
  return { cam, run, away: () => Math.abs(cam.toScreen(me).x - 180) };
}
const drag = (cam: ReturnType<typeof createRealmCamera>, dx: number): void => {
  cam.pan(dx, 0);
  now += 200; // the finger rests before it lifts: no glide
  cam.panEnd();
};

it('a drag moves the land with the finger and stays there while a block is in the hand', () => {
  const { cam, run, away } = land();
  drag(cam, -120);
  expect(away()).toBeCloseTo(120, 0);
  run(FREE_LOOK_IDLE_MS * 3, me, true);
  expect(away()).toBeCloseTo(120, 0);
});
it('without a block it eases back after a rest', () => {
  const { cam, run, away } = land();
  drag(cam, -120);
  run(FREE_LOOK_IDLE_MS - 400);
  expect(away()).toBeCloseTo(120, 0);
  run(2000);
  expect(away()).toBeLessThan(2);
});
it('walking brings the view back, also with a block in the hand', () => {
  const { cam, run } = land();
  drag(cam, -120);
  const there = new Vector3(21, 4.8, 20);
  run(1500, there, true);
  expect(cam.toScreen(there).x).toBeCloseTo(180, 0);
});
it('never loses the avatar further than LOOK_MAX', () => {
  const { cam, away } = land();
  for (let i = 0; i < 40; i++) cam.pan(-200, 0);
  const far = away();
  cam.pan(-200, 0);
  expect(away()).toBeCloseTo(far, 0);
  expect(LOOK_MAX).toBeGreaterThan(8);
});
