// D25 DUCKS IN YOUR POND in the realm (3D): the ducks of a pond you built on your land (pure part: landDucks.ts). They draw into the
// critters' herd (RealmCritters3d.extra: one draw call per kind while they are out) and follow the critter layer (life flag, Low quality hides
// them). Look only: nothing saved, no reward, no toast (a secret).
import type { RealmGrid } from '@pixel-hotel/shared';
import type { AnimalHerd } from '../animals/animalHerd.ts';
import { DUCK_LEGS } from '../animals/animals3d.ts';
import { builtPond, duckPose, LAND_DUCK_HOP_MS, type LandDuck, type LandPond, newDucks, pondBanks, stepDucks } from './landDucks.ts';

/** The ducks' size on the land (the park's are a little bigger). */
const SIZE = 0.8;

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

  /** Draws the ducks into the critters' herd (RealmCritters3d.extra). */
  fill(herd: AnimalHerd, still: boolean): void {
    const t = performance.now();
    for (const d of this.ducks) {
      const pose = duckPose(d, t, still);
      if (!pose.visible) continue;
      const kind = d.chick ? 'duckling' : 'duck';
      // On the bank it stands on its feet; in the water it floats and they hang under. In the hop it opens its wings.
      const hop = d.phase === 'hop' ? Math.min(1, (t - d.t) / LAND_DUCK_HOP_MS) : 0;
      const dry = d.phase === 'bank' ? 1 : d.phase === 'hop' ? 1 - hop : 0;
      const open = d.phase === 'hop' && !still ? Math.sin(hop * Math.PI) : 0;
      const step = still ? 0 : d.phase === 'bank' ? Math.sin((t - d.t) / 70) * 0.4 : Math.sin(t / 160 + d.i) * 0.5;
      herd.put(kind, pose.x, pose.y + DUCK_LEGS[kind] * SIZE * dry, pose.z, pose.yaw, { head: pose.head * 1.3, step, tail: open, flap: open * Math.sin(t / 40) * 0.6 }, SIZE, pose.head * 0.35);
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
