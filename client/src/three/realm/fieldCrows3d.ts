// FV10 CROWS ON THE FIELD in the realm (3D): a few crows peck between the food crops of a field on your land while you are away and burst
// up cawing when you walk up (pure part: fieldCrows.ts). They draw into the critters' ONE instanced box mesh (RealmCritters3d.extra,
// so +0 draw calls); they follow the critter layer (life flag, Low quality hides them). Look only: nothing eaten, nothing saved.
import * as THREE from 'three';
import { parseRealmKey, type Plant } from '@pixel-hotel/shared';
import type { BoxBatch } from './boxBatch.ts';
import { CROW_PARTS, type Crow, type CrowPlant, crowPose, crowSpots, crowVisitOf, newCrow, stepCrows } from './fieldCrows.ts';

/** The avatar must move this many columns before the spots are picked again. */
const REPICK_STEP = 4;

const tmp = { model: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1) };

export class FieldCrows3d {
  private plants: CrowPlant[] = [];
  private plantKey = '';
  private seed = 0;
  private at: { x: number; z: number; visit: number; mood: string; plants: string } | null = null;
  private crows: Crow[] = [];
  private flights = 0;
  /** Called when crows take off this frame (the caw). */
  onScare: ((n: number) => void) | null = null;

  /** The land's plants (null = leaving the land). */
  setPlants(plants: Readonly<Record<string, Plant>> | null, seed: number): void {
    this.seed = seed;
    if (!plants) {
      this.plants = [];
      this.plantKey = '';
      this.crows = [];
      this.at = null;
      return;
    }
    const list: CrowPlant[] = [];
    for (const [k, p] of Object.entries(plants)) {
      const c = parseRealmKey(k);
      if (c) list.push({ x: c.x, y: c.y, z: c.z, seed: p.seed });
    }
    this.plants = list;
    this.plantKey = Object.keys(plants).sort().join('|');
  }

  /** Once a frame before the critters draw: picks (on a move, a new visit, a mood or plant change) and steps the crows. */
  update(nowMs: number, feet: { x: number; z: number }, mood: { night?: boolean; wet?: boolean }, still: boolean): void {
    const visit = crowVisitOf(nowMs);
    const moodKey = `${mood.night ? 1 : 0}${mood.wet ? 1 : 0}`;
    const a = this.at;
    if (!a || a.visit !== visit || a.mood !== moodKey || a.plants !== this.plantKey || Math.max(Math.abs(a.x - feet.x), Math.abs(a.z - feet.z)) >= REPICK_STEP) {
      this.at = { x: feet.x, z: feet.z, visit, mood: moodKey, plants: this.plantKey };
      const t = performance.now();
      const keep = new Map(this.crows.map((c) => [c.spot.id, c]));
      this.crows = crowSpots(this.plants, this.seed, visit, feet.x, feet.z, mood).map((s) => keep.get(s.id) ?? newCrow(s, t, still));
    }
    const n = stepCrows(this.crows, feet.x, feet.z, performance.now(), still);
    if (n > 0) {
      this.flights += n;
      this.onScare?.(n);
    }
  }

  /** Draws the crows into the critters' box mesh (RealmCritters3d.extra). */
  fill(batch: BoxBatch, still: boolean): void {
    const t = performance.now();
    const { model, q, e, p, s } = tmp;
    for (const c of this.crows) {
      const pose = crowPose(c, t, still);
      if (!pose.visible) continue;
      e.set(0, pose.yaw, 0);
      model.compose(p.set(pose.x, pose.y, pose.z), q.setFromEuler(e), s);
      for (const pt of CROW_PARTS) {
        if (!pt.role) batch.part(model, pt);
        else if (pt.role === 'head') batch.part(model, { ...pt, y: pt.y - pose.head, z: pt.z + pose.head * 0.8 });
        else batch.part(model, { ...pt, rz: (pt.role === 'wingL' ? 1 : -1) * (0.15 + pose.flap) });
      }
    }
  }

  /** e2e / perf: crows picked, where and in which phase, take-offs so far. */
  stats(): { crows: number; flights: number; spots: { x: number; z: number; phase: string }[] } {
    return { crows: this.crows.length, flights: this.flights, spots: this.crows.map((c) => ({ x: c.spot.x, z: c.spot.z, phase: c.phase })) };
  }
}
