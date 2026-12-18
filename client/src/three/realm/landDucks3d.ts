// D25 DUCKS IN YOUR POND in the realm (3D): the ducks of a pond you built on your land (pure part: landDucks.ts). They draw into the
// critters' ONE instanced box mesh (RealmCritters3d.extra, so +0 draw calls) and follow the critter layer (life flag, Low quality hides
// them). Look only: nothing saved, no reward, no toast (a secret).
import * as THREE from 'three';
import type { RealmGrid } from '@pixel-hotel/shared';
import type { BoxBatch } from './boxBatch.ts';
import { builtPond, duckPose, LAND_DUCK_PARTS, LAND_DUCKLING_PARTS, type LandDuck, type LandPond, newDucks, pondBanks, stepDucks } from './landDucks.ts';

const tmp = { model: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1) };

export class LandDucks3d {
  private waterKey = '';
  private pond: LandPond | null = null;
  private ducks: LandDuck[] = [];
  private last = 0;

  /**
   * The land's placed water (RealmState.water; null = leaving the land). The pond is looked for again only when the water changed; the
   * same pond keeps its ducks, a new one gets new ducks (they come and hop in), no pond = no ducks.
   */
  setWater(water: readonly string[] | undefined | null, g: RealmGrid | null, still: boolean): void {
    if (water === null || !g) {
      this.waterKey = '';
      this.pond = null;
      this.ducks = [];
      return;
    }
    const key = (water ?? []).join('|');
    if (key === this.waterKey) return;
    this.waterKey = key;
    const pond = builtPond(water, g);
    if (!pond) {
      this.pond = null;
      this.ducks = [];
      return;
    }
    const same = this.pond?.id === pond.id && this.pond.surface.length === pond.surface.length;
    this.pond = pond;
    if (!same) this.ducks = newDucks(pond, pondBanks(g, pond), performance.now(), still);
  }

  /** Once a frame before the critters draw. */
  update(feet: { x: number; z: number } | null, still: boolean): void {
    const now = performance.now();
    const dt = Math.min(100, Math.max(0, now - (this.last || now)));
    this.last = now;
    if (this.pond) stepDucks(this.ducks, this.pond, now, dt, feet, still);
  }

  /** Draws the ducks into the critters' box mesh (RealmCritters3d.extra). */
  fill(batch: BoxBatch, still: boolean): void {
    const t = performance.now();
    const { model, q, e, p, s } = tmp;
    for (const d of this.ducks) {
      const pose = duckPose(d, t, still);
      if (!pose.visible) continue;
      e.set(0, pose.yaw, 0);
      model.compose(p.set(pose.x, pose.y, pose.z), q.setFromEuler(e), s);
      for (const pt of d.chick ? LAND_DUCKLING_PARTS : LAND_DUCK_PARTS) {
        if (pt.role === 'head' && pose.head > 0) batch.part(model, { ...pt, y: pt.y - pose.head * 0.2, z: pt.z + pose.head * 0.06, rx: (pt.rx ?? 0) + pose.head * 1.1 });
        else batch.part(model, pt);
      }
    }
  }

  /** e2e / perf: the pond (surface columns) and where the ducks are, in which phase. */
  stats(): { pond: string | null; surface: number; ducks: { x: number; z: number; phase: string; chick: boolean }[] } {
    return {
      pond: this.pond?.id ?? null,
      surface: this.pond?.surface.length ?? 0,
      ducks: this.ducks.map((d) => ({ x: Math.round(d.x * 100) / 100, z: Math.round(d.z * 100) / 100, phase: d.phase, chick: d.chick })),
    };
  }
}
