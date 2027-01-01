import { describe, expect, it } from 'vitest';
import type { Plant } from '@pixel-hotel/shared';
import { ripeBeside, ripeInReach } from './ripeBeside.ts';

const plant = (readyAt: number): Plant => ({ seed: 'turnip_seed', plantedAt: 0, readyAt }) as unknown as Plant;
const feet = { x: 10, y: 5, z: 10 };

describe('ripeBeside (TESTER 20 DEC B: seeds in hand beside a ripe crop harvest it)', () => {
  it('a ripe crop on the next cell (host one below the feet level) is the target', () => {
    expect(ripeBeside({ '11,4,10': plant(100) }, feet, 200)).toEqual({ x: 11, y: 4, z: 10 });
  });
  it('a growing crop, or one two cells away, is not', () => {
    expect(ripeBeside({ '11,4,10': plant(300) }, feet, 200)).toBeNull();
    expect(ripeBeside({ '12,4,10': plant(100) }, feet, 200)).toBeNull();
    expect(ripeBeside({ '11,7,10': plant(100) }, feet, 200)).toBeNull();
  });
  it('the nearest ripe crop wins (a side before a corner)', () => {
    expect(ripeBeside({ '11,4,11': plant(100), '10,4,9': plant(100) }, feet, 200)).toEqual({ x: 10, y: 4, z: 9 });
  });
});

describe('ripeInReach', () => {
  it('takes the nearest ripe crop the arm reaches, never a young or far one', () => {
    const plants = { '13,4,10': plant(100), '12,4,10': plant(100), '11,4,10': plant(300), '15,4,10': plant(100) };
    expect(ripeInReach(plants, feet, 200, 0)).toEqual({ x: 12, y: 4, z: 10 });
    expect(ripeInReach({ '15,4,10': plant(100) }, feet, 200, 0)).toBeNull();
    expect(ripeInReach({ '15,4,10': plant(100) }, feet, 200, 2)).toEqual({ x: 15, y: 4, z: 10 });
  });
});
