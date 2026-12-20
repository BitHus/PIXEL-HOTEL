import { getFurnitureType } from '@pixel-hotel/shared';
import { Box3, Group, Mesh, MeshStandardMaterial } from 'three';
import { expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { coplanarHits } from './coplanar.ts';
import { modelStats } from './common.ts';

const pieces = [
  ['gumdrop_lamp', 0.442, 500, [0.75, 0.6], [[0, 0.08, 0, 0.045, 1.3, 3]]],
  ['sugarglass_vase', 0.865, 500, [0.65, 0.25], []],
  ['twin_lanterns', 1.63, 1500, [0.8, 0.7], [[-0.3, 0.96, 0, 0.04, 1.4, 3.2], [0.3, 0.96, 0, 0.04, 0, 3.2]]],
  ['bonbon_shelf', 2.14, 2500, null, []],
  ['grand_jelly_throne', 2.16, 2500, null, []],
  ['lollipop_lamp', 2.253, 1500, [0.6, 0.6], [[0, 1.72, 0, 0.07, 1.8, 4]]],
] as const;

for (const [id, height, budget, glass, fire] of pieces) {
  it(id + ' retains its height, lighting, glass and phone budget', () => {
    const t = getFurnitureType(id);
    const model = furnitureModel(id, t.w, t.d);
    const b = new Box3().setFromObject(model, true);
    expect(b.min.y).toBeCloseTo(0, 4);
    expect(b.max.y).toBeCloseTo(height, 3);
    expect(Math.max(-b.min.x, b.max.x)).toBeLessThanOrEqual(t.w / 64);
    expect(Math.max(-b.min.z, b.max.z)).toBeLessThanOrEqual(t.d / 64);
    expect(modelStats(model).calls).toBeLessThanOrEqual(10);
    expect(modelStats(model).tris).toBeLessThanOrEqual(budget);
    expect(coplanarHits(model)).toEqual([]);
    const g = new Group();
    HAND_MADE[id]!(g, t.w / 32, t.d / 32);
    const lamps: number[][] = [], panes: number[][] = [];
    g.traverse(o => {
      const f = o.userData.fire;
      if (f) lamps.push([...o.position.toArray(), f.size, f.light, f.range]);
      if (!(o instanceof Mesh)) return;
      const m = o.material as MeshStandardMaterial;
      expect(m.roughness).toBeGreaterThanOrEqual(m.metalness > 0 ? 0.5 : 0.8);
      expect(m.metalness).toBeLessThanOrEqual(0.45);
      if (m.transparent) panes.push([m.opacity, m.emissiveIntensity]);
    });
    expect(lamps).toEqual(fire);
    if (glass) {
      expect(panes.length).toBe(id === 'lollipop_lamp' ? 1 : 2);
      for (const pane of panes) expect(pane).toEqual(glass);
    } else expect(panes).toEqual([]);
    if (id === 'grand_jelly_throne') {
      expect(t.sittable).toBe(true);
      expect(g.children.some(o => o.userData.live && o.userData.beat)).toBe(true);
    }
  });
}
