// LW6 CRITTERS THAT REACT in the realm (3D; docs/PLAN-LIVELY-WORLDS-4DEC.md LW6): rabbits in the meadow, frogs on the banks, ground
// birds on grass and paths, crabs on the sandy shore, only near the avatar (critterPlan.ts crittersOf: each UTC day elsewhere). They idle
// (nibble, peck, snip) and flee the moment the avatar comes within 3 blocks: hop away, scurry sideways, dive, fly off and come back later.
// The commons are rounded skins (animals/animalHerd.ts: 1 draw call per kind in view); the one rare critter is ONE soft-baked mesh (rareCritterModel.ts,
// +1 call while it shows); together <= CRITTER_TRIS_MAX. Culled per column chunk with the
// realm's view test; Low quality hides them; reduced motion = they sit still (no hop, no flight). Draw only: nothing caught, nothing saved.
// Behind REALM_LIFE_ENABLED or `?life=1` (client/src/api/lifeFlags.ts).
import * as THREE from 'three';
import { REALM_CHUNK, type RareCritterKind, type RealmGrid } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import { AnimalHerd } from '../animals/animalHerd.ts';
import { BoxBatch } from './boxBatch.ts';
import { CROW_MAX, CROW_TRIS_MAX } from './fieldCrows.ts';
import { LAND_DUCK_TRIS_MAX } from './landDucks.ts';
import { noteCritterShown } from './critterSeenNow.ts';
import { CRITTER_BASE, CRITTER_BUDGET, CRITTER_MAX, CRITTER_NEAR_R, CRITTER_REPICK_STEP, type Critter, type CritterLand, type CritterMood, critterLandOf, type CritterPose, critterPose, crittersOf, isRareCritter, newCritter, RARE_SOFT_TRIS_MAX, rareCritterSpot, stepCritter } from './critterPlan.ts';
import { crabLegs } from '../fx/insectGait.ts';
import { softMat } from '../models/softBake.ts';
import { rareCritterGeometry, rareGlowIntensity, rareGlowMat } from './rareCritterModel.ts';

/** WA3: what the sky allows now (realm3d.ts sets it; missing = a plain day, no rare critter). */
export interface CritterSky extends CritterMood {
  /** The rare critter out now (shared rareCritterNow), or null. */
  rare: RareCritterKind | null;
}

/** How far a nibble, a peck or a look up turns the head (radians per block of the pose's old head dip). */
const NOD = { rabbit: 6, frog: 9, bird: 15, crab: 0 } as const;
/** The most animals the herd draws: every critter, the crows and three ducks. */
const HERD_CAP = Object.values(CRITTER_MAX).reduce((a, b) => a + b, 0) + CROW_MAX + 3;

/** The chunk box a critter is culled with (its spot's column chunk, a few blocks up for a flying bird). */
function chunkBox(x: number, y: number, z: number): THREE.Box3 {
  const cx = Math.floor(x / REALM_CHUNK);
  const cz = Math.floor(z / REALM_CHUNK);
  return new THREE.Box3(new THREE.Vector3(cx * REALM_CHUNK - 8, y - 1, cz * REALM_CHUNK - 8), new THREE.Vector3((cx + 1) * REALM_CHUNK + 8, y + 5, (cz + 1) * REALM_CHUNK + 8));
}

export class RealmCritters3d {
  readonly group = new THREE.Group();
  private readonly batch: BoxBatch;
  private readonly herd: AnimalHerd;
  private grid: RealmGrid | null = null;
  private land: CritterLand | null = null;
  private at: { x: number; z: number; day: number } | null = null;
  private live: { c: Critter; box: THREE.Box3 }[] = [];
  private shown = 0;
  private fled = 0;
  private readonly on: boolean;
  private sky: CritterSky = { rare: null };
  private moodKey = '';
  /** WA3 art round 1: the ONE rare critter's soft-baked model (its own mesh: one draw call while it shows; geometry swapped per kind). */
  private readonly rareMesh: THREE.Mesh;

  /**
   * LW9: more things drawn by this layer: box models (the road folk) in the box mesh, animals (the crows, the pond's ducks) in the herd.
   * Called once a frame between the critters and the upload, only while the layer shows (flag on, on a land, not Low quality).
   */
  extra: ((batch: BoxBatch, herd: AnimalHerd) => void) | null = null;

  /** `extraParts` = room in the box mesh for the `extra` models (LW9). */
  constructor(parent: THREE.Object3D, on: boolean = lifeFlags().life, extraParts = 0) {
    this.on = on;
    this.group.name = 'realmCritters';
    this.batch = new BoxBatch(this.group, Math.max(1, extraParts), 'critters');
    this.herd = new AnimalHerd(this.group, HERD_CAP, 'critter-herd');
    this.rareMesh = new THREE.Mesh(new THREE.BufferGeometry(), softMat());
    this.rareMesh.name = 'rareCritter';
    this.rareMesh.visible = false;
    this.rareMesh.frustumCulled = false; // culled per chunk like the others
    this.group.add(this.rareMesh);
    this.group.visible = on;
    parent.add(this.group);
  }

  /** WA3: places the rare critter's soft model for a pose (idle nibble = a small nod of the whole body, flight = a wobble, breathing). */
  private drawRare(c: Critter, pose: CritterPose, t: number, still: boolean): void {
    const kind = c.spot.kind;
    if (!isRareCritter(kind)) return;
    const m = this.rareMesh;
    m.geometry = rareCritterGeometry(kind);
    const glow = kind === 'glow_frog';
    m.material = glow ? rareGlowMat() : softMat();
    if (glow) rareGlowMat().emissiveIntensity = rareGlowIntensity(!!this.sky.night, !!this.sky.wet);
    m.position.set(pose.x, pose.y, pose.z);
    const breathe = still ? 0 : Math.sin(t / 420 + c.spot.k * 9) * 0.025;
    m.rotation.set(pose.head * 3, pose.yaw, pose.flap * 0.12, 'YXZ');
    m.scale.set(1 - breathe * 0.5, 1 + breathe, 1 - breathe * 0.5);
    m.visible = true;
  }

  /** WA3: the weather / hour mood and the rare critter out now (a change picks again on the next update). */
  setSky(sky: CritterSky): void {
    this.sky = sky;
    const key = `${sky.wet ? 1 : 0}${sky.night ? 1 : 0}:${sky.rare ?? ''}`;
    if (key !== this.moodKey) {
      this.moodKey = key;
      this.at = null;
    }
  }

  /** The land (null = leaving the realm). Picks again on the next update. */
  set(g: RealmGrid | null): void {
    this.grid = g;
    this.land = g ? critterLandOf(g) : null;
    this.at = null;
    if (!g) this.live = [];
  }

  /**
   * Once a frame. `nowMs` = the API clock (the UTC day of the spots); `feet` = the avatar; `needs` = the realm's view test; `still` =
   * reduced motion. Re-picks when the avatar moved CRITTER_REPICK_STEP columns or the day changed (a critter that is still picked keeps
   * its state, so a fleeing rabbit is never reset).
   */
  update(nowMs: number, feet: { x: number; z: number }, needs: ((box: THREE.Box3, casts: boolean) => boolean) | null, still: boolean): void {
    const low = activeQuality()?.tier === 'low';
    this.group.visible = this.on && !!this.grid && !low;
    this.rareMesh.visible = false;
    if (!this.group.visible || !this.grid || !this.land) {
      this.shown = 0;
      return;
    }
    const day = Math.floor(nowMs / 86_400_000);
    const a = this.at;
    if (!a || a.day !== day || Math.max(Math.abs(a.x - feet.x), Math.abs(a.z - feet.z)) >= CRITTER_REPICK_STEP) this.repick(feet, day);
    const t = performance.now();
    this.batch.begin();
    this.herd.begin();
    let shown = 0;
    for (const L of this.live) {
      if (stepCritter(L.c, feet.x, feet.z, t, this.land, still)) this.fled++;
      if (needs && !needs(L.box, false)) continue;
      const pose = critterPose(L.c, t, still);
      if (!pose.visible) continue;
      shown++;
      noteCritterShown(L.c.spot.kind); // LW13: the Book of the Land's sightings
      if (isRareCritter(L.c.spot.kind)) {
        this.drawRare(L.c, pose, t, still);
        continue;
      }
      const kind = CRITTER_BASE[L.c.spot.kind];
      const run = L.c.flee !== null;
      // In the air the wings are open; a hopping rabbit or frog tips up as it leaves the ground, a crab's legs scurry.
      const open = kind === 'bird' && pose.flap !== 0 ? 1 : 0;
      const lean = run && (kind === 'rabbit' || kind === 'frog') ? -0.18 : kind === 'bird' && !open ? pose.head * 6 : 0;
      this.herd.put(kind, pose.x, pose.y, pose.z, pose.yaw, { head: pose.head * NOD[kind], flap: pose.flap * 0.8, step: kind === 'crab' && L.c.flee ? crabLegs(Math.hypot(pose.x - L.c.flee.fx, pose.z - L.c.flee.fz)) : 0, tail: kind === 'crab' ? pose.claw : open }, 1, lean);
    }
    const own = this.herd.count;
    this.extra?.(this.batch, this.herd);
    // Triangle room: the critters' own budget (less the rare one while it is out), and what the crows and ducks may bring while they are out.
    this.herd.room = CRITTER_BUDGET.tris - (this.rareMesh.visible ? RARE_SOFT_TRIS_MAX : 0) + (this.herd.count > own ? CROW_TRIS_MAX + LAND_DUCK_TRIS_MAX : 0);
    this.batch.end();
    this.herd.end();
    this.shown = shown;
  }

  private repick(feet: { x: number; z: number }, day: number): void {
    this.at = { x: feet.x, z: feet.z, day };
    const sky = this.sky;
    const spots = crittersOf(this.land!, this.grid!.seed, day, feet.x, feet.z, sky);
    // WA3: the one rare critter of the weather near the avatar. One that is still out and near stays where it is.
    const old = this.live.find((L) => L.c.spot.kind === sky.rare);
    const near = old && Math.hypot(old.c.spot.x - feet.x, old.c.spot.z - feet.z) <= CRITTER_NEAR_R + 2;
    const rare = near ? old.c.spot : rareCritterSpot(this.land!, this.grid!.seed, day, feet.x, feet.z, sky.rare);
    // The rare one never shares its column with a common critter (they were drawn inside each other).
    if (rare) spots.splice(0, spots.length, ...spots.filter((s) => s.x !== rare.x || s.z !== rare.z), rare);
    const keep = new Map(this.live.map((L) => [L.c.spot.id, L]));
    this.live = spots.map((sp) => keep.get(sp.id) ?? { c: newCritter(sp), box: chunkBox(sp.x, sp.y, sp.z) });
  }

  /** Leaving the realm. */
  clear(): void {
    this.set(null);
    this.batch.begin();
    this.batch.end();
    this.herd.begin();
    this.herd.end();
    this.rareMesh.visible = false;
    this.shown = 0;
  }

  /** e2e / perf: flag, critters picked per kind, drawn now, flights so far, instances, draw calls, where they sit. */
  stats(): { on: boolean; rare: string | null; critters: number; kinds: Record<string, number>; shown: number; fled: number; parts: number; calls: number; rareTris: number; rareGlow: number; spots: { kind: string; x: number; z: number; away: boolean; fleeing: boolean }[] } {
    const kinds: Record<string, number> = {};
    for (const L of this.live) kinds[L.c.spot.kind] = (kinds[L.c.spot.kind] ?? 0) + 1;
    return {
      on: this.on && this.group.visible,
      rare: this.live.find((L) => L.c.spot.kind === this.sky.rare)?.c.spot.kind ?? null,
      critters: this.live.length,
      kinds,
      shown: this.shown,
      fled: this.fled,
      parts: this.batch.count + this.herd.count,
      calls: this.group.visible ? this.batch.calls + this.herd.calls + (this.rareMesh.visible ? 1 : 0) : 0,
      rareTris: this.rareMesh.visible ? (this.rareMesh.geometry.getAttribute('position')?.count ?? 0) / 3 : 0,
      rareGlow: this.rareMesh.visible && this.rareMesh.material === rareGlowMat() ? rareGlowMat().emissiveIntensity : 0,
      spots: this.live.map((L) => ({ kind: L.c.spot.kind, x: L.c.x, z: L.c.z, away: L.c.away > 0, fleeing: L.c.flee !== null })),
    };
  }
}
