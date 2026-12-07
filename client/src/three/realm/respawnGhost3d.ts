// RESPAWN GHOST (owner 7 Dec): a see-through copy of the avatar with a halo and two little wings floats up and fades. Draws only.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const GHOST_S = 1.2;
const RISE = 2.6;

export function createRespawnGhost3d(parent: THREE.Object3D) {
  const body = new THREE.MeshBasicMaterial({ color: 0xc0e8ff, transparent: true, opacity: 0.5, depthWrite: false });
  const gold = new THREE.MeshBasicMaterial({ color: 0xfee761, transparent: true, opacity: 0.9, depthWrite: false });
  const halo = new THREE.TorusGeometry(0.24, 0.045, 6, 16);
  const wing = new THREE.SphereGeometry(0.24, 8, 6);
  let group: THREE.Group | null = null;
  let wings: THREE.Mesh[] = [];
  let t = 0;
  let y0 = 0;

  function clear(): void {
    group?.removeFromParent();
    group = null;
    wings = [];
  }

  return {
    clear,
    /** Starts at the avatar's spot; `source` is only copied, never changed. */
    rise(source: THREE.Object3D): void {
      clear();
      const copy = clone(source);
      copy.visible = true;
      copy.position.set(0, 0, 0);
      copy.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = body;
      });
      group = new THREE.Group();
      group.position.copy(source.position);
      const ring = new THREE.Mesh(halo, gold);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.75;
      wings = [-1, 1].map((side) => {
        const w = new THREE.Mesh(wing, body);
        w.scale.set(1.3, 0.7, 0.25);
        w.position.set(side * 0.42, 0.85, 0);
        return w;
      });
      group.add(copy, ring, ...wings);
      y0 = source.position.y;
      t = 0;
      parent.add(group);
    },
    update(dt: number): void {
      if (!group) return;
      t += dt;
      const k = Math.min(1, t / GHOST_S);
      group.position.y = y0 + RISE * k * k;
      wings.forEach((w, i) => {
        w.rotation.z = (i === 0 ? -1 : 1) * (0.35 + 0.4 * Math.sin(t * 14));
      });
      body.opacity = 0.5 * (1 - k * k);
      gold.opacity = 0.9 * (1 - k * k);
      if (k >= 1) clear();
    },
  };
}
