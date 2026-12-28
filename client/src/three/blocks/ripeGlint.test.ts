// The ripe glint sits ON the fruit of a block tree and stays there while the tree twists, leans or pops, in rooms and on the land.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createRoom, type Plant, type Room } from '@pixel-hotel/shared';
import { PlantLayer3d } from './plants3d.ts';
import { seedTreeModel, TREE_GLINT } from './seedTrees3d.ts';
import { RealmPlants3d } from '../realm/realmPlants3d.ts';

// the yield label is a canvas picture in the game: here only which one shows counts
beforeAll(() => { vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) }); });
afterAll(() => { vi.unstubAllGlobals(); });

const ripe: Plant = { seed: 'stone_seed', plantedAt: 0, readyAt: 1000 };
interface V { root: THREE.Group; glint: THREE.Mesh; shake: number }
const viewOf = (layer: object, key: string): V => (layer as unknown as { views: Map<string, V> }).views.get(key)!;
/** Where the glint is, in the tree model's own space. */
function onModel(v: V): THREE.Vector3 {
  let top: THREE.Object3D = v.glint;
  while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);
  v.root.updateMatrixWorld(true);
  const model = v.root.children[0]!;
  return model.worldToLocal(v.glint.getWorldPosition(new THREE.Vector3()));
}

describe('ripe glint on a block tree', () => {
  it('its anchor lies on the little block in the fork', () => {
    const fruit = seedTreeModel('stone_seed', 'full').getObjectByName('fruit')!;
    expect(new THREE.Box3().setFromObject(fruit, true).distanceToPoint(TREE_GLINT)).toBeLessThan(0.01);
  });

  it('on the land: follows a shake, a brush and the settle after it', () => {
    const plants = new RealmPlants3d(new THREE.Scene());
    plants.set({ '5,3,4': ripe }, 2000);
    const v = viewOf(plants, '5,3,4');
    let turned = 0;
    const look = (dt: number, t: number): void => {
      plants.update(dt, t, 2000);
      turned = Math.max(turned, Math.abs(v.root.children[0]!.rotation.y));
      expect(onModel(v).distanceTo(TREE_GLINT)).toBeLessThan(1e-4);
    };
    look(0.016, 0);
    plants.shake('5,3,4');
    for (let i = 0; i < 30; i++) look(0.016, i * 0.016);
    expect(turned).toBeGreaterThan(0.05);
    plants.brush({ x: 5.2, y: 4, z: 4.5 });
    plants.brush({ x: 5.4, y: 4, z: 4.5 });
    turned = 0;
    for (let i = 0; i < 60; i++) look(0.016, 1 + i * 0.016);
    expect(turned).toBeGreaterThan(0.05);
    expect(v.root.children[0]!.rotation.y).toBe(0);
  });

  it('in a room: follows the breeze and a shake', () => {
    const plants = new PlantLayer3d(new THREE.Scene());
    const room: Room = { ...createRoom(1, 'farm', 1, 1), plants: { '3,3': ripe } };
    plants.set(room, 2000);
    const v = viewOf(plants, '3,3');
    plants.shake(3, 3);
    let turned = 0;
    for (let i = 0; i < 30; i++) {
      plants.update(0.016, i * 0.016, 2000);
      turned = Math.max(turned, Math.abs(v.root.children[0]!.rotation.y));
      expect(onModel(v).distanceTo(TREE_GLINT)).toBeLessThan(1e-4);
    }
    expect(turned).toBeGreaterThan(0.05);
  });

  it('on the land the label follows the aimed tree, by its host or by its own cell', () => {
    const plants = new RealmPlants3d(new THREE.Scene());
    const v = (k: string): { tag: THREE.Object3D } => viewOf(plants, k) as unknown as { tag: THREE.Object3D };
    plants.set({ '5,3,4': ripe, '6,3,4': ripe }, 2000);
    const feet = { x: 5.4, y: 4, z: 5 };
    plants.brush(feet, null);
    expect([v('5,3,4').tag.visible, v('6,3,4').tag.visible]).toEqual([true, false]);
    for (const y of [3, 4]) {
      plants.brush(feet, { x: 6, y, z: 4 });
      expect([v('5,3,4').tag.visible, v('6,3,4').tag.visible]).toEqual([false, true]);
    }
  });
});
