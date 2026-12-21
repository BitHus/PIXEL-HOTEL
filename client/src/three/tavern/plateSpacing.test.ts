import { expect, it } from 'vitest';
import { PLATE_SPACING, spreadPlates } from './plateSpacing.ts';

const top = { x0: 6, x1: 8, z0: 10, z1: 11 };

it('pulls a plate whose centre lies off the tabletop back onto it', () => {
  const [p] = spreadPlates([{ x: 5.875, z: 10.5, top }]);
  expect(p!.x).toBeGreaterThanOrEqual(6);
  expect(p!.x).toBeLessThan(6.1);
});

it('leaves settings alone that are far enough apart and on the top', () => {
  const a = { x: 6.5, z: 10.5, top }, b = { x: 7.5, z: 10.5, top };
  expect(spreadPlates([a, b])).toEqual([a, b]);
});

it('separates the two corner plates of the glazed table', () => {
  const [a, b] = spreadPlates([{ x: 6.5, z: 10.22, top }, { x: 6.22, z: 10.5, top }]);
  expect(Math.hypot(a!.x - b!.x, a!.z - b!.z)).toBeGreaterThanOrEqual(PLATE_SPACING - 1e-6);
  for (const p of [a!, b!]) { expect(p.x).toBeGreaterThanOrEqual(6); expect(p.z).toBeGreaterThanOrEqual(10); expect(p.z).toBeLessThanOrEqual(11); }
});

it('does not depend on list order and handles identical points', () => {
  const a = { x: 6.5, z: 10.5, top }, b = { x: 6.5, z: 10.5, top };
  const r = spreadPlates([a, b]);
  expect(Math.hypot(r[0]!.x - r[1]!.x, r[0]!.z - r[1]!.z)).toBeGreaterThanOrEqual(PLATE_SPACING - 1e-6);
  const f = spreadPlates([{ x: 6.5, z: 10.22, top }, { x: 6.22, z: 10.5, top }]);
  const g = spreadPlates([{ x: 6.22, z: 10.5, top }, { x: 6.5, z: 10.22, top }]);
  expect(f[0]!.x).toBeCloseTo(g[1]!.x); expect(f[0]!.z).toBeCloseTo(g[1]!.z);
});
