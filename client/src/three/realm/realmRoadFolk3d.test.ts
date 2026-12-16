// LW9 road folk 3D: what is drawn and what it costs (draw calls + triangles inside the LW life budget), Low = nobody, reduced motion =
// still, off = nothing, culled by the view test. The pure plan (who, where, when) is roadFolkPlan.test.ts.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { decodeRealm, findSpawn, renownView, newRealm, type TavernView } from '@pixel-hotel/shared';
import { BOX_TRIS, BoxBatch } from './boxBatch.ts';
import type { QualityTier } from '../core/quality3d.ts';
import { CRITTER_BUDGET } from './critterPlan.ts';
import { JUMP_BUDGET } from './fishJumpPlan.ts';
import { LIFE_BUDGET } from './realmLifePlan.ts';
import { RealmRoadFolk3d, roadTavernOf } from './realmRoadFolk3d.ts';
import { ROAD_BUDGET, ROAD_FULL_MAX, ROAD_LAYER_BUDGET, ROAD_PARTS_MAX, ROAD_WALKERS_MAX } from './roadFolkPlan.ts';

type Tv = Pick<TavernView, 'open' | 'arrival' | 'guests' | 'night' | 'at' | 'renown'>;
const tavern = (inMs: number, open = true): Tv => ({ open, arrival: { inMs, nextId: -5 }, guests: [], night: null, at: 1000, renown: renownView({ renown: 0, renownClaimed: [] }, 2) });

function make(tier: QualityTier, on = true): { v: RealmRoadFolk3d; scene: THREE.Scene; batch: BoxBatch; feet: { x: number; z: number }; clock: { t: number } } {
  const g = decodeRealm(newRealm(4242, undefined, 2));
  const s = findSpawn(g);
  const scene = new THREE.Scene();
  const clock = { t: 10_000 };
  const v = new RealmRoadFolk3d(scene, { tier: () => tier, clock: () => clock.t }, on);
  v.set(g);
  return { v, scene, batch: new BoxBatch(scene, ROAD_PARTS_MAX, 'test'), feet: { x: s.x + 0.5, z: s.z + 0.5 }, clock };
}
const frame = (m: ReturnType<typeof make>, apiNow: number, needs: ((b: THREE.Box3, c: boolean) => boolean) | null = null, still = false): ReturnType<RealmRoadFolk3d['stats']> => {
  m.clock.t += 1000;
  m.v.update(0.016, m.clock.t / 1000, apiNow, m.feet, needs, still);
  m.batch.begin();
  m.v.fill(m.batch);
  m.batch.end();
  return m.v.stats();
};

describe('LW9 road folk 3D', () => {
  it('the tavern is only read: sign, timer, free places', () => {
    expect(roadTavernOf(tavern(3000))).toMatchObject({ open: true, arrival: { inMs: 3000, nextId: -5 } });
    expect(roadTavernOf(tavern(3000, false)).open).toBe(false);
    expect(roadTavernOf({ ...tavern(3000), night: { leftMs: 1000, lastRound: true } }).open).toBe(false);
    const v = tavern(3000);
    expect(roadTavernOf({ open: true, guests: [], night: null, renown: v.renown }).arrival).toBeNull();
    expect(roadTavernOf(v).room).toBe(2);
    expect(roadTavernOf({ ...v, renown: { ...v.renown, renown: 1500 } }).room).toBe(3);
  });

  it('open tavern: at most 3 walkers on the road, the carter and the angler; every tier stays inside the budget', () => {
    for (const tier of ['medium', 'high'] as const) {
      const m = make(tier);
      m.v.setTavern(tavern(4000));
      let worstCalls = 0;
      let worstTris = 0;
      let walkersSeen = 0;
      // The whole last 4 s of the walk, from where the player stands and from beside every figure (the worst case: all full figures near).
      for (let ms = 0; ms <= 4000; ms += 250) {
        let st = frame(m, 1000 + ms);
        for (const spot of [null, ...st.spots]) {
          if (spot) m.feet = { x: spot.x + 1, z: spot.z };
          st = frame(m, 1000 + ms);
          expect(st.on).toBe(true);
          expect(st.road).toBeGreaterThan(0);
          expect(st.walkers).toBeLessThanOrEqual(ROAD_WALKERS_MAX);
          expect(st.full.length).toBeLessThanOrEqual(ROAD_FULL_MAX[tier]);
          expect(st.boxes).toBeLessThanOrEqual(ROAD_PARTS_MAX);
          expect(m.batch.count).toBe(st.boxes);
          walkersSeen = Math.max(walkersSeen, st.walkers);
          // Counted on the real meshes: the box parts (no call of their own: they ride in the critters' mesh) + the full figures.
          const tris = st.boxes * BOX_TRIS + st.fullTris;
          worstCalls = Math.max(worstCalls, st.fullCalls);
          worstTris = Math.max(worstTris, tris);
          expect(st.fullCalls).toBeLessThanOrEqual(st.full.length * ROAD_BUDGET.fullCalls);
          expect(st.fullTris).toBeLessThanOrEqual(st.full.length * ROAD_BUDGET.fullTris);
        }
      }
      expect(walkersSeen).toBeGreaterThan(0);
      expect(m.v.stats().folk.sort()).toEqual(['angler', 'carter']);
      expect(worstCalls, tier).toBeLessThanOrEqual(ROAD_LAYER_BUDGET[tier].calls);
      expect(worstTris, tier).toBeLessThanOrEqual(ROAD_LAYER_BUDGET[tier].tris);
    }
  });

  it('the phone tier (Medium) keeps the WHOLE life layer inside its line: +6 draw calls, +2,500 triangles', () => {
    // docs/PLAN-LIVELY-WORLDS-4DEC.md 'Shared budget': meadow life + critters + fish jump + the road folk (box figures only on Medium).
    expect(ROAD_FULL_MAX.medium).toBe(0);
    expect(ROAD_LAYER_BUDGET.medium).toEqual({ calls: 0, tris: ROAD_BUDGET.tris });
    expect(LIFE_BUDGET.calls + CRITTER_BUDGET.calls + JUMP_BUDGET.calls + ROAD_LAYER_BUDGET.medium.calls).toBeLessThanOrEqual(6);
    expect(LIFE_BUDGET.tris + CRITTER_BUDGET.tris + JUMP_BUDGET.tris + ROAD_LAYER_BUDGET.medium.tris).toBeLessThanOrEqual(2500);
    // High shows at most ONE full doll: its own cap.
    expect(ROAD_LAYER_BUDGET.high.calls).toBeLessThanOrEqual(5);
    expect(ROAD_LAYER_BUDGET.high.tris).toBeLessThanOrEqual(2600);
  });

  it('closed sign or no timer: nobody walks, the road folk stay; the timer run out = everyone is inside', () => {
    const m = make('high');
    m.v.setTavern(tavern(4000, false));
    expect(frame(m, 1000).walkers).toBe(0);
    expect(m.v.stats().folk.length).toBe(2);
    m.v.setTavern(null);
    expect(frame(m, 1000).walkers).toBe(0);
    m.v.setTavern(tavern(4000));
    expect(frame(m, 1000).walkers).toBeGreaterThan(0);
    expect(frame(m, 1000 + 4001).walkers).toBe(0);
  });

  it('Low quality draws nobody; off draws nobody; out of view = no boxes, no figures', () => {
    const low = make('low');
    low.v.setTavern(tavern(4000));
    expect(frame(low, 1000)).toMatchObject({ on: false, walkers: 0, boxes: 0, fullCalls: 0, fullTris: 0 });
    const off = make('high', false);
    off.v.setTavern(tavern(4000));
    expect(frame(off, 1000)).toMatchObject({ on: false, walkers: 0, boxes: 0, fullCalls: 0 });
    expect(off.v.wantsTavern).toBe(false);
    expect(off.scene.getObjectByName('realmRoadFolk')!.visible).toBe(false);
    const cut = make('high');
    cut.v.setTavern(tavern(4000));
    expect(frame(cut, 1000, () => false)).toMatchObject({ boxes: 0, fullCalls: 0, full: [] });
  });

  it('reduced motion: the same input draws the same still picture', () => {
    const m = make('medium');
    m.v.setTavern(tavern(9000));
    const a = frame(m, 1000, null, true).spots;
    const first = Array.from(m.batch.mesh.instanceMatrix.array.slice(0, m.batch.count * 16));
    const b = frame(m, 1400, null, true).spots; // 0.4 s later, inside the same whole step
    expect(b).toEqual(a);
    expect(Array.from(m.batch.mesh.instanceMatrix.array.slice(0, m.batch.count * 16))).toEqual(first);
  });

  it('leaving the land drops everything', () => {
    const m = make('high');
    m.v.setTavern(tavern(4000));
    frame(m, 1000);
    m.v.clear();
    expect(frame(m, 1000)).toMatchObject({ on: false, walkers: 0, boxes: 0, fullCalls: 0, folk: [] });
  });
});
