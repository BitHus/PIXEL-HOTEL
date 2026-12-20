import { blocksWallHook, getFurnitureType } from '@pixel-hotel/shared';
import { Box3, Mesh, MeshStandardMaterial } from 'three';
import { expect, it } from 'vitest';
import { dropFlames, flames, hex } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { markGlowParts, setGlowLevel } from '../room/glowParts.ts';
import { modelStats } from './common.ts';

it('keeps the tall stove in one cell and banks its coals without dimming a second fire', () => {
  const t = getFurnitureType('pot_belly_stove');
  const a = furnitureModel(t.id, t.w, t.d);
  const b = furnitureModel(t.id, t.w, t.d);
  expect(t.use).toBe('fire');
  expect(blocksWallHook(t)).toBe(true);
  const box = new Box3().setFromObject(a, true);
  expect(box.min.y).toBeCloseTo(0);
  expect(box.max.y).toBeCloseTo(t.height / 32);
  expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)).toBeLessThanOrEqual(0.46);
  expect(modelStats(a).tris).toBeLessThanOrEqual(1500);
  expect(flames.filter(f => f.mesh.parent === a)).toHaveLength(1);
  a.traverse(o => {
    if (!(o instanceof Mesh) || !(o.material instanceof MeshStandardMaterial)) return;
    expect('#' + o.material.color.getHexString()).not.toBe(hex('sky'));
    expect(o.material.roughness).toBeGreaterThanOrEqual(o.material.metalness ? 0.5 : 0.8);
  });
  const hot = markGlowParts(a);
  const second = markGlowParts(b);
  expect(hot).toHaveLength(1);
  setGlowLevel(hot, 0);
  expect(hot[0]!.material.emissiveIntensity).toBe(0);
  expect('#' + hot[0]!.material.color.getHexString()).toBe(hex('dusk'));
  expect(second[0]!.material.emissiveIntensity).toBeGreaterThan(0);
  setGlowLevel(hot, 1);
  expect(hot[0]!.material.emissiveIntensity).toBe(second[0]!.material.emissiveIntensity);
  dropFlames(a);
  dropFlames(b);
});
