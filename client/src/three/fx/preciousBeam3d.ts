// D18 FEEL PASS I7: the PRECIOUS CEREMONY. When an ultra rare or legendary block goes down, a soft column of light in its rank colour
// comes down onto it, widens and fades (fx/feelPass.ts ceremonyPose), with one clear tone (audio3d.feel('ceremony')). One reused
// open cylinder, additive, no light, no shadow: zero draw calls while idle. Reduced motion: no beam (the tone stays).
import * as THREE from 'three';
import { ceremonyPose } from './feelPass.ts';

const BEAM_H = 3;

export class PreciousBeam3d {
  private readonly mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, BEAM_H, 16, 1, true), this.mat);
  private age = -1;
  private baseY = 0;

  constructor(parent: THREE.Object3D) {
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
    parent.add(this.mesh);
  }

  /** A ceremony at the block's top middle (world units), in a CSS / hex colour. */
  start(x: number, topY: number, z: number, color: number | string): void {
    this.mat.color.set(color);
    this.mesh.position.set(x, topY, z);
    this.baseY = topY;
    this.age = 0;
    this.mesh.visible = true;
  }

  update(dtS: number): void {
    if (this.age < 0) return;
    this.age += dtS * 1000;
    const pose = ceremonyPose(this.age);
    if (!pose) {
      this.age = -1;
      this.mesh.visible = false;
      return;
    }
    this.mat.opacity = pose.alpha;
    this.mesh.position.y = this.baseY + pose.bottom + BEAM_H / 2;
    this.mesh.scale.set(pose.width / 0.5, 1, pose.width / 0.5);
  }
}
