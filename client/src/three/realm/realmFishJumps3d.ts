// LW10 FISH JUMPS in the realm (3D; docs/PLAN-LIVELY-WORLDS-4DEC.md LW10, look only): every 6 to 14 s a small fish arcs out of open water
// near the avatar with a ring ripple where it leaves and where it lands (fishJumpPlan.ts). Day and dusk only; reduced motion, Low quality
// or the flag off = none. ONE instanced box mesh (boxBatch.ts: +1 draw call while a jump shows, JUMP_BUDGET.tris). No gameplay effect.
// Behind REALM_LIFE_ENABLED or `?life=1` (client/src/api/lifeFlags.ts).
import * as THREE from 'three';
import type { RealmGrid, RealmState } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import { BoxBatch, palColour } from './boxBatch.ts';
import { JUMP_PARTS_MAX, jumpParts, jumpPick, jumpPose, jumpsAllowed, openWater, RING_SEGS, type WaterSpot } from './fishJumpPlan.ts';

const tmp = { model: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1) };
const RING_COLOUR = palColour('white', 1.1);

export class RealmFishJumps3d {
  readonly group = new THREE.Group();
  private readonly batch: BoxBatch;
  private grid: RealmGrid | null = null;
  private n = 0;
  private next = -1;
  private jump: { t0: number; at: WaterSpot; dir: number; parts: NonNullable<ReturnType<typeof jumpParts>> } | null = null;
  private jumps = 0;
  private readonly box = new THREE.Box3();
  private readonly on: boolean;

  constructor(parent: THREE.Object3D, on: boolean = lifeFlags().life, private readonly realm: () => RealmState | null = () => null) {
    this.on = on;
    this.group.name = 'realmFishJumps';
    this.batch = new BoxBatch(this.group, JUMP_PARTS_MAX, 'fishJumps', 0.4);
    this.group.visible = on;
    parent.add(this.group);
  }

  set(g: RealmGrid | null): void {
    this.grid = g;
    this.jump = null;
    this.next = -1;
  }

  private start(at: WaterSpot, dir: number, t: number): boolean {
    if (!this.grid) return false;
    const parts = jumpParts(this.grid, this.realm() ?? {}, at, this.n);
    if (!parts) return false;
    this.jump = { t0: t, at, dir, parts };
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
    if (!ok || !this.grid) {
      this.jump = null;
      this.batch.begin();
      this.batch.end();
      return;
    }
    if (this.next < 0) this.next = t + jumpPick(this.grid.seed, this.n, 1).gap;
    if (!this.jump && t >= this.next) {
      const spots = openWater(this.grid, Math.floor(feet.x), Math.floor(feet.z));
      const pick = jumpPick(this.grid.seed, this.n++, spots.length);
      if (pick.spot >= 0) this.start(spots[pick.spot]!, pick.dir, t);
      this.next = t + jumpPick(this.grid.seed, this.n, 1).gap;
    }
    this.batch.begin();
    const j = this.jump;
    if (j) {
      const pose = jumpPose(t - j.t0, j.at, j.dir);
      if (pose.done) this.jump = null;
      else if (!needs || needs(this.box.set(this.box.min.set(j.at.x - 1, j.at.y - 1, j.at.z - 1), this.box.max.set(j.at.x + 2, j.at.y + 1, j.at.z + 2)), false)) {
        const { model, q, e, p, s } = tmp;
        if (pose.fish) {
          e.set(pose.fish.pitch, pose.fish.yaw, 0);
          model.compose(p.set(pose.fish.x, pose.fish.y, pose.fish.z), q.setFromEuler(e), s);
          for (const pt of j.parts) this.batch.part(model, pt);
        }
        for (const r of pose.rings)
          for (let i = 0; i < RING_SEGS; i++) {
            const a = (i / RING_SEGS) * Math.PI * 2;
            const len = ((2 * Math.PI * r.r) / RING_SEGS) * 0.8;
            this.batch.box(r.x + Math.sin(a) * r.r, r.y + 0.01, r.z + Math.cos(a) * r.r, 0.05 * (0.4 + r.k), 0.02, len, RING_COLOUR, 0, a + Math.PI / 2, 0); // long side along the ring
          }
      }
    }
    this.batch.end();
  }

  clear(): void {
    this.set(null);
    this.batch.begin();
    this.batch.end();
  }

  /** e2e / perf: flag, a jump showing now, jumps so far, instances, draw calls. */
  stats(): { on: boolean; showing: boolean; jumps: number; parts: number; calls: number } {
    return { on: this.on && this.group.visible, showing: this.jump !== null, jumps: this.jumps, parts: this.batch.count, calls: this.group.visible ? this.batch.calls : 0 };
  }

  /** e2e: start a jump now at the nearest open water (false = no open water near). */
  force(feet: { x: number; z: number }, t: number): boolean {
    if (!this.grid) return false;
    const spots = openWater(this.grid, Math.floor(feet.x), Math.floor(feet.z));
    return spots.some(at => this.start(at, 0, t));
  }
}
