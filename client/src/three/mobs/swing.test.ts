// MOBS 24 DEC: a blow is one movement. The wind-up runs into the strike without a picture of the rest pose in between, and it lands when the rule says.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createMob, MOB_KINDS, type Mob } from './createMob.ts';
import { HIT } from './mobKit.ts';
import { Beat, STRIKE_S } from './wire.ts';

/** Where every joint is. */
function places(m: Mob): number[] {
  m.root.updateMatrixWorld(true);
  const out: number[] = [];
  const v = new THREE.Vector3();
  m.root.traverse((o) => {
    if (o.name && !o.name.includes(':') && o.name !== 'halo') out.push(...v.setFromMatrixPosition(o.matrixWorld).toArray());
  });
  return out;
}
const far = (a: readonly number[], b: readonly number[]): number => Math.max(...a.map((x, i) => Math.abs(x - b[i]!)));

describe('one swing', () => {
  for (const kind of MOB_KINDS)
    it(`${kind}: the first picture of the blow is still the wind-up`, () => {
      const m = createMob(kind);
      m.update({ t: 2, windup: 1 });
      const drawn = places(m);
      m.update({ t: 2, strike: 0.001 });
      expect(far(drawn, places(m))).toBeLessThan(0.03);
    });

  it('the blow lands on the rule moment, whatever the frame rate', () => {
    for (const fps of [30, 60, 144]) {
      const beat = new Beat();
      const total = 700;
      let landed = -1;
      let last = 0;
      for (let f = 1; f / fps < 1.6; f++) {
        const ms = (f / fps) * 1000;
        const tick = Math.floor(ms / 100) * 100; // the rules run at 10 Hz
        const { windup, strike } = beat.step(1 / fps, Math.max(0, total - tick), Math.min(1, tick / total), STRIKE_S);
        if (strike === 0 && landed < 0) {
          expect(windup).toBeGreaterThanOrEqual(last - 1e-6);
          last = windup;
        }
        if (strike >= HIT && landed < 0) landed = ms;
      }
      expect(Math.abs(landed - total)).toBeLessThan(45);
    }
  });
});
