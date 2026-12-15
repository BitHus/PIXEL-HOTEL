import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MaterialId } from '@pixel-hotel/shared';
import { drinkCharmOf, triangles } from './carryModels3d.ts';
import { PITCHER_JUG_SCALE, pitcherJug, queueMaxOf, syncPitcherJug, trayShown } from './pitcher3d.ts';
import { pitcherModel } from './pitcherModel3d.ts';

describe('D22 pitcher look', () => {
  it('a pitcher rides as one mug of its drink (the jug shows the rest); plain mugs stay', () => {
    expect(trayShown([{ item: 'carrot_cider' }, { item: 'root_ale', pitcher: 7 }, { item: 'root_ale', pitcher: 7 }, { item: 'root_ale', pitcher: 7 }])).toEqual({ items: ['carrot_cider', 'root_ale'], pitchers: 1 });
    expect(trayShown([{ item: 'root_ale' }, { item: 'root_ale' }])).toEqual({ items: ['root_ale', 'root_ale'], pitchers: 0 });
  });

  it('the jug goes on the tray model while a pitcher is there and comes off after', () => {
    expect(pitcherJug()).not.toBeNull();
    const tray = new THREE.Group();
    const base = new THREE.Group();
    tray.add(base);
    syncPitcherJug(tray, 1);
    syncPitcherJug(tray, 1);
    expect(base.children.filter((c) => c.name === 'pitcher-jug')).toHaveLength(1);
    syncPitcherJug(tray, 0);
    expect(base.children).toHaveLength(0);
  });

  it('the pitcher is its own small model: carry budget, handle to +x, spout to -x, the drink colour at the lip', () => {
    const g = pitcherModel('carrot_cider' as MaterialId);
    expect(triangles(g)).toBeLessThanOrEqual(500);
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    expect(box.min.y).toBeCloseTo(0, 2);
    expect(box.max.y * PITCHER_JUG_SCALE).toBeLessThanOrEqual(0.27);
    expect(box.max.x).toBeGreaterThan(0.25); // the handle
    expect(box.min.x).toBeLessThan(-0.22); // the spout
    const want = new THREE.Color(drinkCharmOf('carrot_cider' as MaterialId).ramp.m);
    const lip = new THREE.Box3();
    g.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (o.userData.drink && m?.color?.equals(want)) lip.expandByObject(o);
    });
    expect(lip.isEmpty()).toBe(false);
    expect(lip.max.y).toBeGreaterThan(box.max.y - 0.06); // at the top, not hidden in the belly
    // Two drinks, two lip colours; the tray swaps the pitcher when the drink changes.
    const tray = new THREE.Group();
    const base = new THREE.Group();
    tray.add(base);
    syncPitcherJug(tray, 1, 'root_ale' as MaterialId);
    const first = base.getObjectByName('pitcher-jug');
    syncPitcherJug(tray, 1, 'root_ale' as MaterialId);
    expect(base.getObjectByName('pitcher-jug')).toBe(first);
    syncPitcherJug(tray, 1, 'carrot_cider' as MaterialId);
    expect(base.getObjectByName('pitcher-jug')).not.toBe(first);
    expect(base.children.filter((c) => c.name === 'pitcher-jug')).toHaveLength(1);
  });

  it('the queue limit follows the big tray, never under the old one', () => {
    expect(queueMaxOf({}, 3)).toBe(3);
    expect(queueMaxOf({ trayMax: 5 }, 3)).toBe(5);
    expect(queueMaxOf({ trayMax: 3 }, 3)).toBe(3);
  });
});
