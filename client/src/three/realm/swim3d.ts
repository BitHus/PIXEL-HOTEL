// SWIM 26 DEC (owner: "je moet ook in het water kunnen zwemmen"): the look of a swimmer on the own land. The rules (float, climb out, pace) are
// shared/src/realm/walk.ts; here: the doll's swim pose on and off, a splash going in and out, and rings that widen on the water round it.
import * as THREE from 'three';
import { swimming, type RealmCell, type RealmGrid } from '@pixel-hotel/shared';
import { WATER_TOP } from './water3d.ts';
import type { RealmWalker } from './realmWalker.ts';

const RINGS = 3;
const RING_S = 1.3;

export interface Swim3dHooks {
  scene: THREE.Scene;
  doll: { swim: boolean };
  grid(): RealmGrid | null;
  walker(): RealmWalker | null;
  airborne(): boolean;
  /** Drops and a sound at this cell; n = how many drops. */
  splash(at: RealmCell, n: number): void;
}

export function createSwim3d(h: Swim3dHooks) {
  const geo = new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2);
  const rings = Array.from({ length: RINGS }, () => {
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0, depthWrite: false }));
    mesh.visible = false;
    mesh.renderOrder = 3; // over the water sheet
    h.scene.add(mesh);
    return { mesh, age: RING_S };
  });
  let next = 0;
  let wait = 0;
  let last = { x: 0, z: 0 };

  return {
    /** Per frame, after the walker placed the doll. */
    update(dt: number, _t: number): void {
      const g = h.grid();
      const w = h.walker();
      const b = w?.body;
      const wet = !!g && !!b && !h.airborne() && swimming(g, b);
      if (b && wet !== h.doll.swim) {
        if (g) h.splash({ x: Math.floor(b.x), y: b.y, z: Math.floor(b.z) }, wet ? 9 : 4);
        h.doll.swim = wet;
        wait = 0;
      }
      wait -= dt;
      if (wet && b && wait <= 0) {
        wait = Math.hypot(b.x - last.x, b.z - last.z) > 0.15 ? 0.42 : 0.9;
        last = { x: b.x, z: b.z };
        const r = rings[next++ % RINGS]!;
        r.age = 0;
        r.mesh.position.set(b.x, b.y + WATER_TOP + 0.015, b.z);
        r.mesh.visible = true;
      }
      for (const r of rings) {
        if (!r.mesh.visible) continue;
        r.age += dt;
        const p = r.age / RING_S;
        r.mesh.visible = p < 1;
        r.mesh.scale.setScalar(0.32 + 0.5 * Math.sqrt(p));
        r.mesh.material.opacity = 0.5 * (1 - p);
      }
    },
  };
}
