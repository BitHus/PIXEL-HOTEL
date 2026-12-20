import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, canPlace, createNewPlayer, DEFAULT_NEW_PLAYER, getFurnitureType, shapesFor } from '@pixel-hotel/shared';
import { furnitureModel } from '../models.ts';
import type { YieldBox } from '../room/shell/shellKit.ts';
import { shellPlan } from '../world.ts';
import { garlandCells, WinterGarland3d } from './winterGarland3d.ts';

function bounds(model: THREE.Object3D): YieldBox {
  const { min, max } = new THREE.Box3().setFromObject(model, true);
  return { minX: min.x, maxX: max.x, minY: min.y, maxY: max.y, minZ: min.z, maxZ: max.z, floor: true };
}

describe('Midwinter garland gives way to placed furniture', () => {
  for (const shape of shapesFor('shop')) {
    it(`clears tall furniture in a starter ${shape.id} without stripping the wall`, () => {
      const state = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: shape.id }, 0);
      const shop = state.rooms.find(r => r.id === state.tavern.roomId)!;
      const type = getFurnitureType('stove');
      // The fixed hearth itself moves for a stove. Find a legal floor footprint
      // first, then use the hearth columns that the rebuilt world actually keeps.
      const wall = garlandCells(shop, []);
      const pair = wall.find(({ c, r }) => wall.some(g => g.r === r && g.c === c + 1)
        && canPlace(shop, [], type, (c + 1) * BUILD_CELL, (r + 1) * BUILD_CELL, 'down'));
      if (shape.id === 'long') {
        // Doorways leave just single loops. A two-cell stove cannot go here.
        expect(pair).toBeUndefined();
        const before = garlandCells(shop);
        const { c, r } = before[0]!;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, 0.9), new THREE.MeshBasicMaterial());
        post.position.set(c + 0.5, 1.1, r + 0.5);
        expect(garlandCells(shop, undefined, [bounds(post)])).toEqual(before.slice(1));
        post.position.z += 1;
        expect(garlandCells(shop, undefined, [bounds(post)])).toEqual(before);
        post.geometry.dispose();
        post.material.dispose();
        return;
      }
      expect(pair).toBeDefined();
      const { c, r } = pair!;
      const stove = furnitureModel(type.id, type.w, type.d);
      stove.position.set(c + 1, 0, r + 0.5);
      const boxes = [bounds(stove)];
      const hearth = shellPlan(shop, boxes).kitchen?.hearth;
      const before = garlandCells(shop, hearth);
      expect(before.filter(g => g.r === r && (g.c === c || g.c === c + 1))).toHaveLength(2);
      const after = garlandCells(shop, hearth, boxes);
      expect(after.some(g => g.r === r && (g.c === c || g.c === c + 1))).toBe(false);
      expect(after.length).toBeGreaterThan(0);
      expect(after.every(g => before.some(b => b.c === g.c && b.r === g.r))).toBe(true);
      stove.position.z += 1;
      expect(garlandCells(shop, hearth, [bounds(stove)])).toEqual(before);
    });
  }

  it('updates both instanced meshes after rotation, moving or removing a tall piece with no room change', () => {
    const shop = createNewPlayer().rooms.find(r => r.kind === 'shop')!;
    const cells = garlandCells(shop);
    const { c, r } = cells.find(g => cells.some(n => n.r === g.r && n.c === g.c + 1))!;
    const scene = new THREE.Scene();
    const garland = new WinterGarland3d(scene, () => shop);
    const group = scene.getObjectByName('midwinter-garland')!;
    const count = () => {
      expect(group.children).toHaveLength(2);
      return group.children.map(mesh => (mesh as THREE.InstancedMesh).count);
    };
    garland.setSeason(true);
    garland.sync([]);
    const [pine, lights] = count() as [number, number];
    // The stove only faces down. Use a tall rectangular stand-in to test a quarter turn.
    const tall = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.4), new THREE.MeshBasicMaterial());
    tall.position.set(c + 1, 1.2, r + 0.2);
    garland.sync([bounds(tall)]);
    const [lessPine, lessLights] = count() as [number, number];
    expect(lessPine).toBeLessThan(pine);
    expect(lessLights).toBe(lights - 4);
    const original = group.children[0];
    garland.sync([bounds(tall)]);
    expect(group.children[0]).toBe(original);
    tall.rotation.y = Math.PI / 2;
    tall.position.set(c + 0.5, 1.2, r + 0.8);
    garland.sync([bounds(tall)]);
    expect(count()[1]).toBe(lights - 2);
    tall.position.z += 1;
    garland.sync([bounds(tall)]);
    expect(count()).toEqual([pine, lights]);
    tall.position.z -= 1;
    garland.sync([bounds(tall)]);
    expect(count()[1]).toBe(lights - 2);
    garland.sync([]);
    expect(count()).toEqual([pine, lights]);
    garland.update(Math.PI);
    expect(group.visible).toBe(false);
    garland.update(0);
    expect(group.visible).toBe(true);
    garland.setSeason(false);
    expect(group.children).toHaveLength(0);
    tall.geometry.dispose();
    tall.material.dispose();
  });
});
