// LW10 FISH JUMPS in the realm (3D; docs/PLAN-LIVELY-WORLDS-4DEC.md LW10, look only): every 6 to 14 s a small fish arcs out of open water
// near the avatar with a ring ripple where it leaves and where it lands (fishJumpPlan.ts). Day and dusk only; reduced motion, Low quality
// or the flag off = none. One mesh for the fish and its ripples. No gameplay effect.
// Behind REALM_LIFE_ENABLED or `?life=1` (client/src/api/lifeFlags.ts).
import * as THREE from 'three';
import type { RealmGrid, RealmState } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import { jumpFishGeometry } from '../fx/fishCharms3d.ts';
import { palColour } from './boxBatch.ts';
import { JUMP_BUDGET, jumpSpecies, jumpPick, jumpPose, jumpsAllowed, openWater, RING_SEGS, type WaterSpot } from './fishJumpPlan.ts';

const turn = new THREE.Euler(0, 0, 0, 'YXZ');
const rotation = new THREE.Quaternion();
const v = new THREE.Vector3();
const RING_COLOUR = palColour('white', 1.1);
const buffer = () => new THREE.BufferAttribute(new Float32Array(JUMP_BUDGET.tris * 9), 3).setUsage(THREE.DynamicDrawUsage);

export class RealmFishJumps3d {
  readonly group = new THREE.Group();
  private readonly positions = buffer();
  private readonly normals = buffer();
  private readonly colors = buffer();
  private readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
  private parts = 0;
  private grid: RealmGrid | null = null;
  private n = 0;
  private next = -1;
  private jump: { t0: number; at: WaterSpot; dir: number; fish: THREE.BufferGeometry } | null = null;
  private jumps = 0;
  private readonly box = new THREE.Box3();
  private readonly on: boolean;

  constructor(parent: THREE.Object3D, on: boolean = lifeFlags().life, private readonly realm: () => RealmState | null = () => null) {
    this.on = on;
    this.group.name = 'realmFishJumps';
    this.mesh.name = 'fishJumps';
    this.mesh.geometry.setAttribute('position', this.positions).setAttribute('normal', this.normals).setAttribute('color', this.colors);
    this.mesh.frustumCulled = false; // culled by needs()
    this.mesh.visible = false;
    this.group.add(this.mesh);
    this.group.visible = on;
    parent.add(this.group);
  }

  set(g: RealmGrid | null): void {
    this.grid = g;
    this.mesh.visible = false;
    this.parts = 0;
    this.jump = null;
    this.next = -1;
  }

  private start(at: WaterSpot, dir: number, t: number): boolean {
    if (!this.grid) return false;
    const id = jumpSpecies(this.grid, this.realm() ?? {}, at, this.n);
    if (!id) return false;
    // The arc points along +z. Turn the nose from -x before applying pitch and yaw.
    const fish = jumpFishGeometry(id).rotateY(Math.PI / 2).scale(0.33, 0.33, 0.33);
    this.jump = { t0: t, at, dir, fish };
    this.jumps++;
    return true;
  }

  /**
   * Once a frame (`t` = performance ms). A new jump is due `gap` ms after the last one ended; it picks an open water spot near the avatar
   * then (no water near = it waits for the next turn). `needs` = the realm's view test.
   */
  update(t: number, feet: { x: number; z: number }, night: boolean, needs: ((box: THREE.Box3, casts: boolean) => boolean) | null, still: boolean): void {
    const low = activeQuality()?.tier === 'low';
    const ok = !!this.grid && jumpsAllowed(this.on, night, still, low);
    this.group.visible = ok;
    this.parts = 0;
    this.mesh.visible = false;
    if (!ok || !this.grid) {
      this.jump = null;
      return;
    }
    if (this.next < 0) this.next = t + jumpPick(this.grid.seed, this.n, 1).gap;
    if (!this.jump && t >= this.next) {
      const spots = openWater(this.grid, Math.floor(feet.x), Math.floor(feet.z));
      const pick = jumpPick(this.grid.seed, this.n++, spots.length);
      if (pick.spot >= 0) this.start(spots[pick.spot]!, pick.dir, t);
      this.next = t + jumpPick(this.grid.seed, this.n, 1).gap;
    }
    let n = 0;
    const j = this.jump;
    if (j) {
      const pose = jumpPose(t - j.t0, j.at, j.dir);
      if (pose.done) this.jump = null;
      else if (!needs || needs(this.box.set(this.box.min.set(j.at.x - 1, j.at.y - 1, j.at.z - 1), this.box.max.set(j.at.x + 2, j.at.y + 1, j.at.z + 2)), false)) {
        if (pose.fish) {
          const { pitch, yaw, x, y, z } = pose.fish;
          rotation.setFromEuler(turn.set(pitch, yaw, 0));
          const p = j.fish.getAttribute('position');
          const normals = j.fish.getAttribute('normal');
          this.colors.array.set(j.fish.getAttribute('color').array);
          for (; n < p.count; n++) {
            v.fromBufferAttribute(p, n).applyQuaternion(rotation);
            this.positions.setXYZ(n, x + v.x, y + v.y, z + v.z);
            v.fromBufferAttribute(normals, n).applyQuaternion(rotation);
            this.normals.setXYZ(n, v.x, v.y, v.z);
          }
          this.parts++;
        }
        for (const r of pose.rings)
          for (let i = 0; i < RING_SEGS; i++) {
            const a = (i / RING_SEGS) * Math.PI * 2;
            const half = ((Math.PI * r.r) / RING_SEGS) * 0.8;
            const sin = Math.sin(a), cos = Math.cos(a);
            for (const corner of [0, 1, 2, 2, 1, 3]) {
              const radius = r.r + (corner & 1 ? 1 : -1) * 0.025 * (0.4 + r.k);
              const tangent = corner < 2 ? -half : half;
              this.positions.setXYZ(n, r.x + sin * radius + cos * tangent, r.y + 0.02, r.z + cos * radius - sin * tangent);
              this.normals.setXYZ(n, 0, 1, 0);
              this.colors.setXYZ(n++, RING_COLOUR.r, RING_COLOUR.g, RING_COLOUR.b);
            }
            this.parts++;
          }
      }
    }
    if (n) {
      this.mesh.geometry.setDrawRange(0, n);
      this.positions.needsUpdate = this.normals.needsUpdate = this.colors.needsUpdate = true;
      this.mesh.visible = true;
    }
  }

  clear(): void {
    this.set(null);
  }

  /** e2e / perf: flag, a jump showing now, jumps so far, instances, draw calls. */
  stats(): { on: boolean; showing: boolean; jumps: number; parts: number; calls: number } {
    return { on: this.on && this.group.visible, showing: this.jump !== null, jumps: this.jumps, parts: this.parts, calls: this.group.visible && this.mesh.visible ? 1 : 0 };
  }

  /** e2e: start a jump now at the nearest open water (false = no open water near). */
  force(feet: { x: number; z: number }, t: number): boolean {
    if (!this.grid) return false;
    const spots = openWater(this.grid, Math.floor(feet.x), Math.floor(feet.z));
    return spots.some(at => this.start(at, 0, t));
  }
}
