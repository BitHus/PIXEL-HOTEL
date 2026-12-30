// CATCH WALL (25 Dec): the bigger-looking board must hang everywhere the old plaque hung, and the fish must show the record.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CATCH_TYPES, FISH_TROPHY_TYPES, getFurnitureType } from '@pixel-hotel/shared';
import { furnitureModel } from '../models.ts';
import { PLATE_Y } from '../models/showcase.ts';
import { putAllFish } from '../fx/fishModels.testkit.ts';
import { mountedFish } from './mountedFish.ts';

const boxOf = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o, true);
const t = getFurnitureType('best_catch_plaque');
/** The old plaque's box (commit 05f486176): foot and nail decide where room/wallLift.ts can lift it. */
const OLD = { foot: 0.0698, top: 1.15 };

describe('catch wall', () => {
  beforeAll(putAllFish);
  it('keeps the old footprint and hanging height, so no room that has one changes', () => {
    expect([t.w, t.d, t.height]).toEqual([48, 6, 34]);
    const b = boxOf(furnitureModel(t.id, t.w, t.d));
    expect(b.max.x).toBeLessThanOrEqual(t.w / 64 + 0.005);
    expect(b.min.x).toBeGreaterThanOrEqual(-t.w / 64 - 0.005);
    expect(b.min.y).toBeGreaterThanOrEqual(OLD.foot - 0.005);
    expect(b.max.y).toBeLessThanOrEqual(OLD.top + 0.005);
    expect(b.max.y - b.min.y).toBeLessThanOrEqual(OLD.top - OLD.foot + 0.002);
  });

  it('every fish grows with its record, stays off the plate and out of the side wall', () => {
    for (const f of CATCH_TYPES.filter((c) => c.kind === 'fish')) {
      const small = boxOf(mountedFish(f.id, f.minCm!));
      const big = boxOf(mountedFish(f.id, f.maxCm!));
      const wide = (b: THREE.Box3) => b.max.x - b.min.x;
      expect(wide(big), f.id).toBeGreaterThan(wide(small) * 1.12);
      for (const b of [small, big]) {
        expect(b.min.y, f.id).toBeGreaterThan(PLATE_Y + 0.065);
        expect(b.max.y, f.id).toBeLessThan(1.1);
        expect(b.min.x, f.id).toBeGreaterThan(-0.7);
        expect(b.max.x, f.id).toBeLessThan(0.82);
        expect(b.min.z, f.id).toBeGreaterThan(0); // its back is cut flat inside the panel
      }
    }
  });

  it('the longest record passes the rim, a small one floats in the water', () => {
    expect(boxOf(mountedFish('glass_sturgeon', 170)).max.x).toBeGreaterThan(0.65);
    expect(boxOf(mountedFish('old_king_barbel', 200)).max.x).toBeGreaterThan(0.75);
    expect(boxOf(mountedFish('mudfin', 8)).max.x).toBeLessThan(0.35);
  });

  it('a wall trophy: every kind has one, inside its own cells, and its rim is not the catch wall\'s', () => {
    for (const f of FISH_TROPHY_TYPES) {
      const b = boxOf(furnitureModel(f.id, f.w, f.d));
      expect(b.max.x, f.id).toBeLessThanOrEqual(f.w / 64 + 0.005);
      expect(b.min.x, f.id).toBeGreaterThanOrEqual(-f.w / 64 - 0.005);
      expect(b.min.y, f.id).toBeGreaterThan(0.06);
      expect(b.max.y, f.id).toBeLessThanOrEqual(f.height / 32 + 0.15);
    }
  });
});
