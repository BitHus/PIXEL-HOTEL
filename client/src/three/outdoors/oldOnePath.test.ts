import { describe, expect, it } from 'vitest';
import { isWaterCell, LAKE_POND_DECOR } from '@pixel-hotel/shared';
import { OLD_ONE_LANDING, OLD_ONE_LAP_S, OLD_ONE_SPINE, oldOneAt, oldOneLeap, oldOneRise, pierGap } from './oldOnePath.ts';

// the rowboat as lakeScene.ts draws it: anchor (x, y - 0.4 units), turned 0.5 rad, about 2 x 1.2 units
const b = LAKE_POND_DECOR.find((d) => d.kind === 'rowboat')!;
const boat = { x: b.x / 32, z: b.y / 32 - 0.4 };
const boatDist = (x: number, z: number): number => {
  const dx = x - boat.x;
  const dz = z - boat.z;
  const u = dx * Math.cos(0.5) - dz * Math.sin(0.5);
  const v = dx * Math.sin(0.5) + dz * Math.cos(0.5);
  return Math.hypot(u / 1.0, v / 0.6);
};

describe('the Old One swims on the park pond', () => {
  it('the spine and both body ends stay over water, it never cuts the rowboat, it dives wherever it nears the pier', () => {
    let dived = 0;
    for (const pull of [0, 0.5, 1]) {
      for (let t = 0; t < OLD_ONE_LAP_S; t += 0.2) {
        const p = oldOneAt(t, pull);
        let near = Infinity;
        for (const along of [-0.8, 0, 0.8]) {
          const x = p.x + Math.cos(p.yaw) * along;
          const z = p.z - Math.sin(p.yaw) * along;
          expect(isWaterCell(Math.floor(x), Math.floor(z)), `pull ${pull} t ${t} along ${along}`).toBe(true);
          expect(boatDist(x, z), `boat t ${t}`).toBeGreaterThan(1.1);
        }
        for (const l of OLD_ONE_SPINE) near = Math.min(near, pierGap(p.x + Math.cos(p.yaw) * l, p.z - Math.sin(p.yaw) * l));
        if (near < 0.15) expect(p.dive, `dive t ${t}`).toBeGreaterThan(0.95);
        if (near > 0.7) expect(p.dive).toBe(0);
        if (p.dive > 0.95) {
          dived++;
          expect(p.surf).toBeLessThan(0.05);
        }
      }
    }
    expect(dived).toBeGreaterThan(0); // it really passes under the pier
  });

  it('heads along its swim (the next point is ahead of the nose)', () => {
    const a = oldOneAt(3, 0);
    const n = oldOneAt(3.05, 0);
    const ahead = (n.x - a.x) * Math.cos(a.yaw) + (n.z - a.z) * -Math.sin(a.yaw);
    expect(ahead).toBeGreaterThan(0);
  });

  it('surfaces and dips (surf spans 0..1); a pull rides it higher and thrashes harder', () => {
    const s = (pull: number): number[] => Array.from({ length: 80 }, (_, i) => oldOneAt(i * 0.1, pull).surf);
    expect(Math.min(...s(0))).toBeLessThan(0.05);
    expect(Math.max(...s(0))).toBeGreaterThan(0.6);
    const mean = (v: number[]): number => v.reduce((a, c) => a + c, 0) / v.length;
    expect(mean(s(1))).toBeGreaterThan(mean(s(0)));
    expect(oldOneAt(0, 1).thrash).toBe(1);
  });

  it('the leap starts and ends in the water, lands on open water by the pier end, the rise eases in', () => {
    expect(oldOneLeap(0).up).toBeCloseTo(0);
    expect(oldOneLeap(1).up).toBeCloseTo(0);
    expect(oldOneLeap(0.5).up).toBeGreaterThan(1);
    expect(isWaterCell(Math.floor(OLD_ONE_LANDING.x), Math.floor(OLD_ONE_LANDING.z))).toBe(true);
    expect(pierGap(OLD_ONE_LANDING.x, OLD_ONE_LANDING.z)).toBeGreaterThan(0.5);
    expect(boatDist(OLD_ONE_LANDING.x, OLD_ONE_LANDING.z)).toBeGreaterThan(1.1);
    expect(oldOneRise(0, 1)).toBe(0);
    expect(oldOneRise(10, 1)).toBe(1);
  });
});
