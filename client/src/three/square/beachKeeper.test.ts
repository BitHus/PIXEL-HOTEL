import { expect, it } from 'vitest';
import { COAST_LIGHT } from './beachCoast3d.ts';
import { coastLean, KEEPER_AT, KEEPER_LINES, KEEPER_TALK, keeperLine, LIGHT_LOOK, lighthouseLine, onLighthouse } from './beachKeeper.ts';
import { beachRoute, onBeach } from './beachMove.ts';

const YAW0 = Math.PI / 4;

it('the keeper, his talk spot and the lighthouse look spot are on the coast walk and reachable from the boardwalk', () => {
  for (const p of [KEEPER_AT, KEEPER_TALK, LIGHT_LOOK]) {
    expect(onBeach(p)).toBe(true);
    expect(beachRoute([0, -4.5], p).length).toBeGreaterThan(0);
  }
  expect(onLighthouse(...LIGHT_LOOK)).toBe(false);
  expect(onLighthouse(...COAST_LIGHT)).toBe(true);
});

it('keeper lines cycle through all of them, start a day later one on, and name him', () => {
  const seen = new Set(KEEPER_LINES.map((_, n) => keeperLine(n, 3)));
  expect(seen.size).toBe(KEEPER_LINES.length);
  expect(keeperLine(0, 1)).toBe(keeperLine(1, 0));
  expect(keeperLine(-1, 0)).toMatch(/^Hobb: /);
  expect(lighthouseLine(true)).not.toBe(lighthouseLine(false));
});

it('no lean in the cove; at the walk end the lighthouse fits whole and the avatar stays clear of the edge', () => {
  expect(coastLean(0, 2, YAW0, 5.8)).toEqual({ x: 0, z: 0 });
  expect(coastLean(15, 3, YAW0, 5.8)).toEqual({ x: 0, z: 0 });
  // Half screen widths in world units: a 360 / 412 portrait phone measured about 5.8 (shots 19 Dec), a closer zoom, a wide window.
  for (const halfW of [4.5, 5.8, 6.5, 9]) for (const pz of [1.4, 3, 5.5]) for (const px of [21, 23, 24.6]) {
    const lean = coastLean(px, pz, YAW0, halfW);
    const rx = Math.cos(YAW0), rz = -Math.sin(YAW0);
    const cam = (px + lean.x) * rx + (pz + lean.z) * rz;
    const light = COAST_LIGHT[0] * rx + COAST_LIGHT[1] * rz;
    const me = px * rx + pz * rz;
    expect(light + 1.45).toBeLessThanOrEqual(cam + halfW + 1e-9);
    expect(Math.abs(me - cam)).toBeLessThanOrEqual(halfW - 1.1 + 1e-9);
  }
});

it('zoomed in close, the view leans east at the walk end and the lighthouse still fits', () => {
  const lean = coastLean(24.6, 3, YAW0, 3);
  expect(lean.x).toBeGreaterThan(0);
  const rx = Math.cos(YAW0), rz = -Math.sin(YAW0);
  const cam = (24.6 + lean.x) * rx + (3 + lean.z) * rz;
  expect(COAST_LIGHT[0] * rx + COAST_LIGHT[1] * rz + 1.45).toBeLessThanOrEqual(cam + 3 + 1e-9);
});

it('the lean grows smoothly (no jump) along the walk', () => {
  let last = 0;
  for (let px = 15; px <= 24.6; px += 0.1) {
    const l = coastLean(px, 3, YAW0, 5.8);
    const m = Math.hypot(l.x, l.z);
    expect(Math.abs(m - last)).toBeLessThan(0.15);
    last = m;
  }
});
