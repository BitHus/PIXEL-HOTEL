import { expect, it } from 'vitest';
import { woodsBlocked, WOODS } from '@pixel-hotel/shared';
import { ballStart, ballStep } from './parkBall.ts';

it('rolls away from a walker, comes to rest, and never leaves the open ground', () => {
  expect(woodsBlocked(Math.floor(WOODS.ball.x), Math.floor(WOODS.ball.y))).toBe(false);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const b = ballStart();
    const v = { vx: Math.cos(a) * 5, vz: Math.sin(a) * 5 };
    expect(ballStep(b, { x: b.x - Math.cos(a) * 0.45, z: b.z - Math.sin(a) * 0.45, ...v }, 1 / 60)).toBe(true);
    for (let i = 0; i < 600; i++) {
      ballStep(b, { x: -9, z: -9, vx: 0, vz: 0 }, 1 / 60);
      expect(woodsBlocked(Math.floor(b.x), Math.floor(b.z))).toBe(false);
    }
    expect([b.vx, b.vz]).toEqual([0, 0]);
    expect(Math.hypot(b.x - WOODS.ball.x, b.z - WOODS.ball.y)).toBeGreaterThan(0.5);
  }
  const still = ballStart();
  expect(ballStep(still, { x: still.x - 0.3, z: still.z, vx: 0, vz: 0 }, 1 / 60)).toBe(false);
});
