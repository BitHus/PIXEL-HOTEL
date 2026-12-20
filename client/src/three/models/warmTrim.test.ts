import { getFurnitureType } from '@pixel-hotel/shared';
import { Group, Mesh, MeshStandardMaterial } from 'three';
import { expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { mat } from '../kit.ts';
import { modelStats } from './common.ts';
import { coplanarHits } from './coplanar.ts';

const pieces = [
  'lute_stand', 'whistle_rack', 'applause_bell', 'rocking_chair', 'warming_pan',
  'boat_shelf', 'tide_clock', 'bee_skep', 'pumpkin_scarecrow', 'pewter_rack', 'copper_kettle',
] as const;

for (const id of pieces) {
  it(id + ' has warm rank fittings without losing the tide marks or painted hull', () => {
    const t = getFurnitureType(id);
    expect(t.rank).toBe('rare');
    const g = new Group();
    HAND_MADE[id]!(g, t.w/32, t.d/32);
    const blue: Mesh[] = [];
    let brass = 0, pewter = 0;
    g.traverse(o => {
      if (!(o instanceof Mesh)) return;
      const m = o.material as MeshStandardMaterial;
      if (m.color.equals(mat('sky').color)) blue.push(o);
      if (m.color.equals(mat('gold').color) && m.metalness > 0) {
        expect(m.roughness).toBeGreaterThanOrEqual(0.5);
        expect(m.metalness).toBeLessThanOrEqual(0.45);
        brass++;
      }
      if (m.color.equals(mat('steel').color) && m.metalness > 0) pewter++;
    });
    expect(brass).toBeGreaterThan(0);
    if (id !== 'pumpkin_scarecrow') expect(pewter).toBeGreaterThan(0);
    if (id === 'tide_clock') expect(blue.map(o=>o.position.y)).toEqual([0.99,0.75]);
    else if (id === 'boat_shelf') {
      expect(blue).toHaveLength(1);
      expect(blue[0]!.geometry.type).toBe('ExtrudeGeometry');
    } else expect(blue).toHaveLength(0);
    const model = furnitureModel(id, t.w, t.d);
    expect(coplanarHits(model)).toEqual([]);
    expect(modelStats(model).calls).toBeLessThanOrEqual(10);
    expect(modelStats(model).tris).toBeLessThanOrEqual(t.onSurface ? 500 : 2400);
  });
}
