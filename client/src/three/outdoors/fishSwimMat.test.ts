import { FISH_TYPES } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { TANK_BOX, tankFishScale } from './fishShowTank3d.ts';
import { swimStyle, tailBeat, TURN_BEND, turnBend } from './fishSwimMat.ts';

it('every fish beats its tail, and the widest swing in a turn stays inside the glass (0.46 deep)', () => {
  const scale = tankFishScale({ size: 1, rank: 'legendary' });
  for (const { id } of FISH_TYPES) {
    const s = swimStyle(id);
    const wide = Array.from({ length: 200 }, (_, i) => tailBeat(s, i / 20).wide);
    expect(Math.max(...wide), id).toBeGreaterThan(0.1);
    expect(TANK_BOX.hz + (Math.max(...wide) + TURN_BEND) * scale, id).toBeLessThan(0.23);
  }
});
it('an eel waves through its whole body, a pike glides between its beats, a turn over the full circle is no jump', () => {
  expect(swimStyle('moonscale_eel').lag).toBeGreaterThan(3);
  expect(tailBeat(swimStyle('stripe_pike'), 1.5 / 0.7).wide).toBeLessThan(0.02);
  expect(turnBend(Math.PI * 2 + 0.01)).toBeCloseTo(turnBend(0.01));
  expect(Math.abs(turnBend(3))).toBeLessThanOrEqual(TURN_BEND);
});
