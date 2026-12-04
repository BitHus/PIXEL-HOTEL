// WA3 rare critter looks: each model is one merged vertex-colour geometry inside its triangle cap, feet on the ground.
import { RARE_CRITTER_KINDS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { RARE_SOFT_TRIS_MAX } from './critterPlan.ts';
import { RARE_MODEL_TOP, rareCritterGeometry, rareCritterTris, rareGlowIntensity } from './rareCritterModel.ts';

describe('WA3 rare critter models', () => {
  it('one merged geometry each, with vertex colours, inside RARE_SOFT_TRIS_MAX', () => {
    for (const k of RARE_CRITTER_KINDS) {
      const g = rareCritterGeometry(k);
      expect(g.getAttribute('color'), k).toBeTruthy();
      console.log(k, rareCritterTris(k));
      expect(rareCritterTris(k), k).toBeLessThanOrEqual(RARE_SOFT_TRIS_MAX);
    }
  });
  it('stand on the ground and stay near their listed height', () => {
    for (const k of RARE_CRITTER_KINDS) {
      const g = rareCritterGeometry(k);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(b.min.y, k).toBeGreaterThanOrEqual(-0.01);
      expect(b.min.y, k).toBeLessThanOrEqual(0.02);
      expect(b.max.y, k).toBeLessThanOrEqual(RARE_MODEL_TOP[k] + 0.05);
    }
  });
  it('the glow frog glows more at night than in daytime rain', () => {
    expect(rareGlowIntensity(true, false)).toBeGreaterThan(rareGlowIntensity(false, true));
  });
});
