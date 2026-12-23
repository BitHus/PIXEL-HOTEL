// READABLE BOSSES (23 Dec; the rule is shared fight2Packs.ts openBoss): while a boss is stuck after a blow that missed, a GOLD ring lies round
// its feet and closes in on it as the time runs out. Red = get out, gold = go in; the shape differs too (a thin closing ring with four
// notches pointing inward, never a filled zone). Shared by the crypt's Bone King and the mine's warden. One draw call.
import * as THREE from 'three';
import { BOSS_OPEN_MS } from '@pixel-hotel/shared';

/** Only an opening at least this long (ms) shows the ring: a finisher's short reel is no opening. */
export const OPEN_RING_FROM_MS = 600;
const R_OUT = 1.35;
const R_IN = 0.62;

/** Pure: the ring's radius (world units) with `ms` of the opening left. */
export function openRingRadius(ms: number): number {
  return R_IN + (R_OUT - R_IN) * Math.min(1, Math.max(0, ms / BOSS_OPEN_MS));
}

function ringGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 1, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.88, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const notches = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const at = (r: number, da: number): THREE.Vector2 => new THREE.Vector2(Math.cos(a + da) * r, Math.sin(a + da) * r);
    return new THREE.Shape([at(0.9, -0.17), at(0.9, 0.17), at(0.66, 0)]);
  });
  return new THREE.ShapeGeometry([shape, ...notches], 40).rotateX(-Math.PI / 2);
}

export class OpenRing3d {
  readonly mesh: THREE.Mesh;
  private on = false;
  private left = 0;

  constructor(parent: THREE.Object3D) {
    this.mesh = new THREE.Mesh(ringGeometry(), new THREE.MeshBasicMaterial({ color: '#fee761', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 }));
    this.mesh.name = 'boss-open-ring';
    this.mesh.renderOrder = 21;
    this.mesh.raycast = () => {};
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  /** Per frame: ms = what is left of the opening (0 = none), at (x, z) in world units. */
  update(dtS: number, ms: number, x: number, z: number): void {
    if (ms <= 0) this.on = false;
    else if (ms >= OPEN_RING_FROM_MS) {
      if (!this.on) this.left = ms;
      this.on = true;
    }
    this.mesh.visible = this.on;
    if (!this.on) return;
    // The run counts in ticks of 100 ms: run on smoothly in between, never more than a tick away from it.
    this.left = Math.min(ms + 50, Math.max(ms - 100, this.left - dtS * 1000));
    const r = openRingRadius(this.left);
    this.mesh.position.set(x, 0.04, z);
    this.mesh.scale.set(r, 1, r);
  }

  clear(): void {
    this.on = false;
    this.mesh.visible = false;
  }
}
