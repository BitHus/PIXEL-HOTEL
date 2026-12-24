import { describe, expect, it } from 'vitest';
import { CATCH_TYPES } from '@pixel-hotel/shared';
import { FISH_CHARMS, fishBodyOf, fishCharmParts } from './fishCharms3d.ts';

const FISH = CATCH_TYPES.filter((c) => c.kind === 'fish');

describe('fish bodies', () => {
  it('every fish has a body type and its own colours, and all six types are used', () => {
    for (const f of FISH) {
      expect(fishBodyOf(f.id), f.id).toBeDefined();
      expect(FISH_CHARMS[f.id], f.id).toBeDefined();
    }
    expect(new Set(FISH.map((f) => fishBodyOf(f.id))).size).toBe(6);
  });
  it('one mesh of 300-600 triangles, whole numbers, about the old size, centred', () => {
    for (const f of FISH) {
      const { parts } = fishCharmParts(f.id);
      expect(parts.length, f.id).toBe(1);
      const g = parts[0]!.geo;
      const pos = g.getAttribute('position');
      expect(pos.count / 3, f.id).toBeGreaterThanOrEqual(300);
      expect(pos.count / 3, f.id).toBeLessThanOrEqual(600);
      expect(g.getAttribute('color').count, f.id).toBe(pos.count);
      expect(Array.from(pos.array).every(Number.isFinite) && Array.from(g.getAttribute('normal').array).every(Number.isFinite), f.id).toBe(true);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      const long = b.max.x - b.min.x;
      expect(long, f.id).toBeGreaterThan(1.5);
      expect(long, f.id).toBeLessThan(2.9);
      expect(Math.abs(b.max.x + b.min.x) / long, f.id).toBeLessThan(0.12);
      expect(Math.abs(b.max.z + b.min.z), f.id).toBeLessThan(0.02);
      g.dispose();
    }
  });
});
