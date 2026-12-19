import { describe, expect, it } from 'vitest';
import { beachRoute, beachStep, EAST_COAST, onBeach, throughArch, tideSpots, type Spot } from './beachMove.ts';

describe('South Beach free roam', () => {
  it('only walks back to town through the north boardwalk', () => {
    expect(throughArch([0,-5.6], -0.05, -0.2)).toBe(true);
    expect(throughArch([0,-5.7], 0.2, -0.05)).toBe(false);
    expect(throughArch([2,-5.6], 0, -0.2)).toBe(false);
    expect(throughArch([0,-4.5], 0, -0.2)).toBe(false);
  });
  it('lets you explore both sides of the stall, but keeps feet out of the market and sea', () => {
    for (const p of [[-11.6,5.7],[11,-5],[4,-4],[-4,10.5]] as const) expect(onBeach(p)).toBe(true);
    for (const p of [[7,-2],[-3,8],[-4,11],[0,6],[12,0],[0,-6]] as const) {
      expect(onBeach(p)).toBe(false);
      expect(beachRoute([0,0], p)).toEqual([]);
    }
  });

  it('slides along the shore, rails and counter without stepping through corners', () => {
    expect(beachStep([2,5.7], 0.1, 0.2)).toEqual([2.1,5.7]);
    expect(beachStep([-3.35,7], 0.1, 0.2)).toEqual([-3.35,7.2]);
    expect(beachStep([7,-1.35], 0, -0.2)).toEqual([7,-1.35]);
    expect(beachStep([3.95,-1.55], 0.2, 0.25)).toEqual([3.95,-1.3]);
    expect(beachStep([-4,5.6], 0, 0.2)).toEqual([-4,5.8]);
  });

  it('routes between every interaction and both ends of the sand without cutting across water or the market', () => {
    const points: Spot[] = [[0,-4.5],[0,-5.7],...tideSpots(0),...tideSpots(59),[7,-1],
      [-4,9.9],[-9.4,-5.3],[-11,5.7],[11,-5.7],[-3.4,6],[3.95,-1.55],[10,-5.5],
      // BIG-BEACH-2: the coast walk east, its corners and the lighthouse end.
      [12,1.4],[12,5.5],[18,3],[24.6,1.4],[24.6,5.5],[24.4,3.2],[11.5,0],[11.5,5.7]];
    for (const from of points) for (const to of points) {
      const route = beachRoute(from,to);
      expect(route.at(-1)).toEqual(to);
      let [x,z] = from;
      for (const [u,v] of route) {
        for (let i = 1; i < 100; i++) {
          if (!onBeach([x + (u-x)*i/100, z + (v-z)*i/100])) throw Error(JSON.stringify({from,to,route}));
        }
        x = u;
        z = v;
      }
    }
  });
});

it('BIG-BEACH-2: the coast walk runs east past the headland to the lighthouse point, never onto the bluff, rocks or sea', () => {
  for (const p of [[12,3],[18,1.4],[24.6,5.5],[20,4]] as const) expect(onBeach(p)).toBe(true);
  for (const p of [[18,1.2],[18,5.7],[25,3],[12,0],[14,-3],[20,7]] as const) expect(onBeach(p)).toBe(false);
  // Sliding along the bluff foot and the water edge, and stopping at the point.
  expect(beachStep([15,1.4], 0.1, -0.2)).toEqual([15.1,1.4]);
  expect(beachStep([15,5.5], 0.1, 0.2)).toEqual([15.1,5.5]);
  expect(beachStep([24.6,3], 0.2, 0)).toEqual([24.6,3]);
  // The headland corner: no stepping from the sand behind it onto the walk.
  expect(beachStep([11.6,1], 0.2, 0)).toEqual([11.6,1]);
  expect(beachStep([11.6,2], 0.25, 0)).toEqual([11.85,2]);
  // From behind the stall, the route goes round the counter and in through the headland gap.
  const route = beachRoute([11,-5], [EAST_COAST.x1,3]);
  expect(route.at(-1)).toEqual([EAST_COAST.x1,3]);
  expect(route.length).toBeGreaterThan(1);
});

it('puts all tide finds near the surf and away from the pier at every phase', () => {
  for (let id = 0; id < 60; id++) {
    const spots = tideSpots(id);
    expect(spots).toEqual(tideSpots(id));
    expect(spots).not.toEqual(tideSpots(id + 1));
    expect(spots).toHaveLength(4);
    for (const [x, z] of spots) {
      expect(onBeach([x, z]) && z > 4 && (x < -5 || x > -3)).toBe(true);
    }
  }
});

it('scatters each slot on either side of the pier, with occasional close pairs and room to tap', () => {
  const westCounts = new Set<number>();
  const sides = Array.from({ length: 4 }, () => new Set<boolean>());
  let closest = Infinity, widest = 0;
  for (let id = 5_980_000; id < 5_980_256; id++) {
    const spots = tideSpots(id);
    westCounts.add(spots.filter(([x]) => x < -4).length);
    let gap = Infinity;
    spots.forEach(([x, z], i) => {
      sides[i]!.add(x < -4);
      if (!onBeach([x,z]) || z <= 4 || Math.abs(x + 4) < 1.6) throw Error('Bad tide ' + id);
      for (const [other] of spots.slice(i + 1)) gap = Math.min(gap, Math.abs(x - other));
    });
    closest = Math.min(closest, gap);
    widest = Math.max(widest, gap);
  }
  expect(westCounts).toEqual(new Set([0,1,2,3]));
  expect(sides.every(s => s.size === 2)).toBe(true);
  expect(closest).toBeGreaterThanOrEqual(2.2);
  expect(closest).toBeLessThan(2.6);
  expect(widest).toBeGreaterThan(3);
});
