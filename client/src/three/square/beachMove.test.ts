import { describe, expect, it } from 'vitest';
import { beachRoute, beachStep, onBeach, throughArch, tideSpots, type Spot } from './beachMove.ts';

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
      [-4,9.9],[-9.4,-5.3],[-11,5.7],[11,-5.7],[-3.4,6],[3.95,-1.55],[10,-5.5]];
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
