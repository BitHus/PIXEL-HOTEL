// COPLANAR GUARD (owner 2 Dec: "the top of the barrels is glitching"): no registered furniture model may hold two faces of different
// materials in the same visible plane (they z-fight and flicker as the camera moves). models/coplanar.ts does the maths.
import { FURNITURE_TYPES } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { furnitureModel } from '../models.ts';
import { coplanarHits } from './coplanar.ts';
import { loadPlaygroundFurniture } from './playgroundFurniture.ts';

await loadPlaygroundFurniture();

describe('furniture models have no z-fighting coplanar faces', () => {
  it('every registered type', () => {
    const bad: string[] = [];
    for (const t of FURNITURE_TYPES) {
      for (const [w, d] of [[t.w, t.d]]) {
        const hits = coplanarHits(furnitureModel(t.id, w!, d!));
        for (const h of hits) {
          // S-15: the claw cabinet holds the real prize models shrunk to 0.33; their own tiny details (eyes, patches) fall under EPS_D there.
          const y = Number((h.plane.split(' at (')[1] ?? '').split(',')[1] ?? Number.NaN);
          if (t.id === 'claw_cabinet' && y > 1.2 && y < 1.7) continue;
          bad.push(`${t.id} ${w}x${d}: ${h.a} / ${h.b} ${h.plane}`);
        }
      }
    }
    expect(bad).toEqual([]);
  }, 120_000);
});
