import { getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { dropFlames, flames } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { disposeGlowParts, markGlowParts, setGlowLevel } from '../room/glowParts.ts';

it.each(['coat_rack', 'banner_stand', 'lantern_post', 'midwinter_lantern_post'])('%s sits on the floor and fits under the tavern trim', id => {
  const { w, d } = getFurnitureType(id);
  const model = furnitureModel(id, w, d);
  try {
    const bounds = new THREE.Box3().setFromObject(model, true);
    expect(bounds.min.y).toBeCloseTo(0, 4);
    expect(bounds.max.y).toBeGreaterThan(2);
    expect(bounds.max.y).toBeLessThan(2.3);
  } finally { dropFlames(model); }
});

it.each(['lantern_post', 'midwinter_lantern_post'])('%s keeps its flame and point light inside the switchable glass', id => {
  const { w, d, use } = getFurnitureType(id);
  const start = flames.length;
  const model = furnitureModel(id, w, d);
  try {
    expect(use).toBe('toggle');
    const glow = markGlowParts(model);
    expect(glow).toHaveLength(1);
    expect(flames.length).toBe(start + 1);
    const { mesh, light, base } = flames[start]!;
    expect(base).toBe(2.2);
    expect(light?.distance).toBe(4.5);
    for (const turn of [0, Math.PI / 2]) {
      model.rotation.y = turn;
      model.position.set(3, 0, -5);
      model.updateMatrixWorld(true);
      const glass = new THREE.Box3().setFromObject(glow[0]!, true);
      expect(glass.containsPoint(mesh.getWorldPosition(new THREE.Vector3()))).toBe(true);
      expect(glass.containsPoint(light!.getWorldPosition(new THREE.Vector3()))).toBe(true);
    }
    const full = glow[0]!.material.emissiveIntensity;
    expect(full).toBeGreaterThan(0);
    setGlowLevel(glow, 0);
    expect(glow[0]!.material.emissiveIntensity).toBe(0);
    setGlowLevel(glow, 1);
    expect(glow[0]!.material.emissiveIntensity).toBe(full);
  } finally {
    disposeGlowParts(model);
    dropFlames(model);
  }
  expect(flames).toHaveLength(start);
});
