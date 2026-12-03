// TWO THUMBS: the ring under the enemy the ACTION button would hit (within ACTION_RING_PX; crypt/actionAim.ts ringTarget). One flat mesh,
// one draw call, unlit. Placeholder look (butter, 0.34-0.42 units): the artist may restyle it here.
import * as THREE from 'three';
import { hex } from '../kit.ts';

export class ActionRing3d {
  readonly mesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    const mat = new THREE.MeshBasicMaterial({ color: hex('butter'), transparent: true, opacity: 0.85, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 32).rotateX(-Math.PI / 2), mat);
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Units position on the ground (null hides it); t = clock s for a soft pulse (off with reduced motion). */
  show(at: { x: number; z: number } | null, t: number, reduced: boolean): void {
    this.mesh.visible = at !== null;
    if (!at) return;
    this.mesh.position.set(at.x, 0.03, at.z);
    const k = reduced ? 1 : 1 + Math.sin(t * 6) * 0.05;
    this.mesh.scale.set(k, 1, k);
  }
}
