import { getFurnitureType } from '@pixel-hotel/shared';
import { Box3, Group, Mesh } from 'three';
import { expect, it } from 'vitest';
import { HAND_MADE, SURFACE_Y, furnitureModel } from '../models.ts';
import { CHUNKY5_MODELS } from './chunky5.ts';
import { coplanarHits } from './coplanar.ts';
import { modelStats } from './common.ts';

for (const id of ['glazed_table','table_for_two','swirl_rug']) {
  it(id + ' fits its footprint and keeps its working surface', () => {
    const t = getFurnitureType(id);
    expect(HAND_MADE[id]).toBe(CHUNKY5_MODELS[id]);
    const g = furnitureModel(id, t.w, t.d);
    const box = new Box3().setFromObject(g, true);
    expect(box.min.y).toBeCloseTo(0, 4);
    expect(Math.max(-box.min.x, box.max.x)).toBeLessThanOrEqual(t.w / 64);
    expect(Math.max(-box.min.z, box.max.z)).toBeLessThanOrEqual(t.d / 64);
    expect(coplanarHits(g)).toEqual([]);
    expect(modelStats(g).calls).toBeLessThanOrEqual(10);
    expect(modelStats(g).tris).toBeLessThanOrEqual(2400);
    if (id === 'swirl_rug') {
      expect(t.blocks).toBe(false);
      expect(box.max.y).toBeCloseTo(0.09, 4);
      return;
    }
    const parts = new Group();
    CHUNKY5_MODELS[id]!(parts, t.w/32, t.d/32);
    const h = id === 'glazed_table' ? 0.78 : 0.75;
    expect(SURFACE_Y[id]).toBe(h);
    expect(t.surface).toBe(true);
    const boards = parts.children.filter(o => o instanceof Mesh).map(o=>new Box3().setFromObject(o,true));
    expect(boards.some(b=>b.max.x-b.min.x>1.75 && Math.abs(b.max.y-h)<0.0001)).toBe(true);
    if(id==='table_for_two'){
      const light=parts.children.find(o=>o.userData.fire)!;
      expect(light.position.toArray()).toEqual([0,0.96,0]);
      expect(light.userData.fire.light).toBe(1.4);
    } else expect(box.max.y).toBeCloseTo(h,4);
  });
}
