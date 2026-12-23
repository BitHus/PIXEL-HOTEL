// THE WARD, seen (C6, 23 Dec; draw only): while the next blow on this floor will do nothing (Player.ward: the landmark's gift, or a pack
// room cleared without a scratch) four small rune plates circle the doll at hip height. They fly outward and go when the ward is spent.
// One instanced mesh = one draw call, none without a ward. Reduced motion: the plates stand still.
import * as THREE from 'three';
import { hex } from '../kit.ts';

const PLATES = 4;
const BREAK_S = 0.35;

export class WardFx3d {
  private readonly mesh: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private on = 0;
  private brokeAt = -9;

  constructor(parent: THREE.Object3D) {
    // A little shield plate: a flat six-sided shard, point down.
    const g = new THREE.CylinderGeometry(0.13, 0.05, 0.045, 6).rotateX(Math.PI / 2).scale(0.85, 1.35, 1);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: hex('sky'), emissive: new THREE.Color(hex('cyan')), emissiveIntensity: 0.75, roughness: 0.35, flatShading: true, transparent: true }), PLATES);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.raycast = () => {};
    parent.add(this.mesh);
  }

  clear(): void {
    this.on = 0;
    this.brokeAt = -9;
    this.mesh.visible = false;
  }

  /** The ward ate a blow. */
  spend(t: number): void {
    this.brokeAt = t;
  }

  update(dtS: number, t: number, ward: boolean, at: { x: number; z: number }, reduced: boolean): void {
    this.on = ward ? Math.min(1, this.on + dtS * 3) : 0;
    const b = (t - this.brokeAt) / BREAK_S;
    const breaking = !ward && b >= 0 && b < 1;
    this.mesh.visible = ward || breaking;
    if (!this.mesh.visible) return;
    const spin = reduced ? 0 : t * 1.5;
    const r = breaking ? 0.52 + b * 0.9 : 0.52 + (1 - this.on) * 0.5;
    const s = breaking ? 1 - b : this.on;
    (this.mesh.material as THREE.MeshStandardMaterial).opacity = breaking ? 1 - b : 0.92;
    for (let i = 0; i < PLATES; i++) {
      const a = spin + (i / PLATES) * Math.PI * 2;
      this.o.position.set(at.x + Math.sin(a) * r, 0.62 + (reduced ? 0 : Math.sin(t * 2.4 + i * 1.7) * 0.06) + (breaking ? b * 0.4 : 0), at.z + Math.cos(a) * r);
      this.o.rotation.set(0, a, 0);
      this.o.scale.setScalar(Math.max(0.001, s));
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
