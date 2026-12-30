import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BUILD_CELL, HEARTH_OUT, hearthBreast, cellOnFloor, createRoom, doorY } from '@pixel-hotel/shared';
import { openAnnexRoom } from '../../../../../shared/src/tavernTest.ts';
import { shellPlan, shellPlanKey } from '../../world.ts';
import fs from 'node:fs';
import path from 'node:path';
import { HEARTH_TRIS, HEARTH_TOP, HEARTH_FLAMES, HEARTH_FLOOR_H, HEARTH_MOUTH, hallHearth, hearthPlace } from './hallHearth.ts';
import { SHELL_DEPTH } from './shellKit.ts';

describe('hall hearth', () => {
  it('burns inside its own mouth, under the kettle', () => {
    for (const f of HEARTH_FLAMES) {
      expect(Math.abs(f.z) + f.s / 2).toBeLessThan(HEARTH_MOUTH.half);
      expect(f.x).toBeLessThan(0);
      expect(f.y + f.s).toBeLessThan(HEARTH_MOUTH.top);
    }
  });

  it('comes as one light file with its colours and its roundness, in its own place in the wall', () => {
    const b = fs.readFileSync(path.resolve(import.meta.dirname, '../../../assets/models/hearth.glb'));
    const g = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
    expect(b.length).toBeLessThan(500 * 1024);
    expect(g.meshes).toHaveLength(1);
    const [p] = g.meshes[0].primitives;
    expect(g.meshes[0].primitives).toHaveLength(1);
    expect(g.accessors[p.indices].count / 3).toBeLessThanOrEqual(HEARTH_TRIS);
    expect(g.materials[p.material].normalTexture).toBeDefined();
    expect(g.materials[p.material].pbrMetallicRoughness.baseColorTexture).toBeDefined();
    const { min, max } = g.accessors[p.attributes.POSITION];
    expect(max[2]).toBeLessThanOrEqual(SHELL_DEPTH);
    expect(min[2]).toBeGreaterThanOrEqual(-0.85);
    expect(max[1]).toBeCloseTo(HEARTH_TOP, 1);
    expect(Math.max(-min[0], max[0])).toBeLessThanOrEqual(1.2);
  });

  it('fits inside the west wall trim and the reserved span', () => {
    const west = new THREE.Group();
    const z = 13.4;
    hallHearth(west, -1, 0, { x: 0, z });
    // The flat hearth stones lie out on the floor, too thin to stand in anyone's way.
    west.updateMatrixWorld(true);
    const stones = west.children[0]!.children.filter((o) => new THREE.Box3().setFromObject(o).max.y <= HEARTH_FLOOR_H + 1e-6);
    expect(stones).toHaveLength(9);
    const floor = new THREE.Box3();
    for (const o of stones) floor.expandByObject(o);
    expect(floor.max.x).toBeLessThan(0.75);
    expect(Math.max(z - floor.min.z, floor.max.z - z)).toBeLessThanOrEqual(1.11); // no wider than the jambs
    for (const o of stones) o.removeFromParent();
    const bounds = new THREE.Box3().setFromObject(west);
    expect(bounds.isEmpty()).toBe(false);
    // Its mouth and its chimney stand behind the wall (29 Dec), no further than the old outside chimney did.
    expect(bounds.min.x).toBeGreaterThanOrEqual(-0.85);
    expect(bounds.max.x).toBeLessThanOrEqual(SHELL_DEPTH + 1e-6);
    expect(bounds.min.y).toBeGreaterThanOrEqual(-1e-6);
    expect(bounds.min.z).toBeGreaterThanOrEqual(z - 1.2);
    expect(bounds.max.z).toBeLessThanOrEqual(z + 1.2);
  });

  it('30 Dec: in the big tavern it stands out of the back wall on a chimney breast, inside the row its floor takes', () => {
    const room = createRoom(2, 'shop', 1, 1);
    const at = hearthPlace(room);
    const b = hearthBreast(room)!;
    const back = new THREE.Group();
    hallHearth(back, 0, -1, at);
    const flat = new THREE.Group();
    hallHearth(flat, 0, -1, { x: at.x, z: at.z });
    const tris = (g: THREE.Group): number => { let n = 0; g.traverse((o) => { if (o instanceof THREE.Mesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); return n; };
    expect(tris(back) - tris(flat)).toBeLessThanOrEqual(400);
    const box = new THREE.Box3();
    back.updateMatrixWorld(true);
    back.traverse((o) => { if (o instanceof THREE.Mesh) { const q = new THREE.Box3().setFromObject(o); if (q.max.y > HEARTH_FLOOR_H + 0.003) box.union(q); } });
    expect(box.max.z - at.z).toBeGreaterThan(HEARTH_OUT);
    expect(box.max.z).toBeLessThanOrEqual((b.y + b.h) / BUILD_CELL + 1e-6);
    expect(box.max.x).toBeLessThanOrEqual((b.x + b.w) / BUILD_CELL + 0.06);
    expect(box.min.x).toBeGreaterThanOrEqual(b.x / BUILD_CELL - 0.2);
  });

  for (const level of [1, 2, 3] as const) {
    it.each([createRoom(2, 'shop', level, 1, 'square_shop'), openAnnexRoom(2, level)])(
      'has a west wall and yields to wall items at level ' + level + ' (layout %#)', (room) => {
        // An existing player's answer to the layout offer doesn't change the hearth.
        const z = doorY(room) / BUILD_CELL - 2.6;
        for (let r = Math.floor(z - 1.2); r < z + 1.2; r++) {
          expect(cellOnFloor(room, 0, r)).toBe(true);
          expect(cellOnFloor(room, -1, r)).toBe(false);
        }
        const clear = shellPlan(room);
        expect(clear.hallFire).toBe(true);
        const sign = { minX: 0, maxX: 0.2, minY: 1, maxY: 1.6, minZ: z + 0.9, maxZ: z + 1.9 };
        const blocked = shellPlan(room, [sign]);
        expect(blocked.hallFire).toBe(false);
        expect(shellPlanKey(blocked)).not.toBe(shellPlanKey(clear));
        expect(shellPlan(room, [{ ...sign, minZ: z + 1.3 }]).hallFire).toBe(true);
        expect(shellPlanKey(shellPlan(room, []))).toBe(shellPlanKey(clear));
      });
  }

  it('keeps the original shell on other tavern shapes', () => {
    for (const shape of ['long', 'l_shape', 'plus', 'wide_hall']) {
      expect(shellPlan(createRoom(2, 'shop', 1, 1, shape)).hallFire).toBeFalsy();
    }
  });
});
