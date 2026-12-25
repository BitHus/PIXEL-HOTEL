// HAND 25 DEC: what is carried stands beside the doll, off the floor and out of the head; a mug or plate never tips over.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Character } from '../character.ts';
import { lookOf } from './look3d.ts';
import { guestLook } from '@pixel-hotel/shared';
import { heldModel } from './held3d.ts';
import { HOLDS, type HoldId } from './pose3d.ts';
import { BLOCKY } from './blocky/proportions.ts';

const DT = 1 / 60;
function doll(id: HoldId): { c: Character; held: THREE.Object3D; run: (s: number, each?: () => void) => void } {
  const look = lookOf(guestLook(3));
  delete look.hat;
  delete look.held;
  const c = new Character(look, { x: 0, y: 0 }, 100, 1);
  c.hold(id);
  let t = 1;
  const run = (s: number, each?: () => void): void => {
    for (let i = 0; i < s * 60; i++) {
      c.update(DT, (t += DT));
      c.root.updateMatrixWorld(true);
      each?.();
    }
  };
  run(1);
  return { c, held: c.root.getObjectByName('handR')!.children.find((o) => !(o instanceof THREE.Bone))!, run };
}

describe('carried things', () => {
  for (const id of Object.keys(HOLDS) as HoldId[]) {
    it(`${id}: within 500 triangles, off the floor and out of the head, standing and walking`, () => {
      let tris = 0;
      heldModel(id).traverse((o) => { if (o instanceof THREE.Mesh) tris += o.geometry.getAttribute('position').count / 3; });
      expect(tris).toBeLessThanOrEqual(500);
      const { c, held, run } = doll(id);
      const head = c.root.getObjectByName('head')!;
      const v = new THREE.Vector3();
      const clear = (): void => held.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const at = o.geometry.getAttribute('position');
        for (let i = 0; i < at.count; i++) {
          v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
          if (v.y < -0.03) throw new Error(`${id} through the floor: ${v.y}`);
          head.worldToLocal(v);
          const deep = Math.min(BLOCKY.headW / 2 - Math.abs(v.x), BLOCKY.headD / 2 - Math.abs(v.z), v.y, BLOCKY.headH - v.y);
          if (deep > 0.08) throw new Error(`${id} in the head: ${deep}`);
        }
      });
      clear();
      c.walk([{ x: 0, y: 0 }, { x: 0, y: 1e5 }]);
      run(1, clear);
    });
  }
  it('the mug stays upright through a toast and a cheer', () => {
    const { c, held, run } = doll('mug');
    const up = new THREE.Vector3();
    for (const g of ['toast', 'cheer', 'wave'] as const) {
      c.gesture(g);
      run(1.5, () => expect(up.set(0, 1, 0).transformDirection(held.matrixWorld).y).toBeGreaterThan(0.9));
    }
  });
});
