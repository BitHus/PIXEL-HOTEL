// REALM PLANTS (B1 S3): every plant of realm.plants (keyed by its HOST block "x,y,z") as the room plant model (blocks/plants3d.ts
// plantModel, three growth stages) standing on the host's top face. Ripe plants bob and glint, a punch on an unripe one shakes it, a
// harvest pops it. The stage is re-read every second from the API clock. Draws only.
// OW4: the plant groups are PROXIES (never in the scene) drawn by InstancedParts: one InstancedMesh per (geometry, material) of a kind
// and stage, so 100 turnips cost the draw calls of one. plantModel clones share their template's geometry (a spliced plant shows its result, spliceFx.ts); the
// glint is shared too.
// LAND PLATE S4: STILL plants are baked into PlantBatch (one merged mesh per material family and region: a full plate in budget); only a
// shaking or popping plant, the ripe glints and the ripe tags (billboards, one instanced plane per text) stay in InstancedParts. A ripe
// plant no longer bobs (it glints and shows its tag); the pick box stays per plant, so a tap on a crown or trunk still means that plant.
import * as THREE from 'three';
import { companionLinks, parseRealmKey, realmKeyNeighbours, type Plant } from '@pixel-hotel/shared';
import { cyl, hex, mat } from '../kit.ts';
import type { GrowSpot } from '../blocks/growRing.ts';
import { HARVEST_POP_MS, harvestPop } from '../blocks/harvestPop.ts';
import { plantModel } from '../blocks/plants3d.ts';
import { plantState } from '../blocks/plantLooks.ts';
import { shownSeed, spliceOutPose, spliceRank } from '../blocks/spliceFx.ts';
import { SpliceSparkles3d } from '../blocks/spliceSparkles3d.ts';
import { ripeTagSprite, ripeTagText, RIPE_TAG_Y } from '../blocks/ripeTag.ts';
import { InstancedParts } from './instancedParts.ts';
import { PlantBatch } from './plantBatch.ts';
import { CropBeds } from './cropBed3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { brushedHosts, stageTurn, swayTilt, SWAY_MS, TURN_FX_MAX, turnPose, type TurnKind } from '../blocks/fieldLife.ts';

/** S4: ?plantbatch=0 draws every plant through InstancedParts as before (a kill switch and the before / after measure). */
const PLANT_BATCH_ON = !/[?&]plantbatch=0/.test(pageSearch());

const RECHECK_MS = 1000;
const SHAKE_MS = 360;
/** FARM 17 DEC: the drawn "stage:ripe" back into its parts. */
function parseStage(v: string): { stage: 'sprout' | 'small' | 'full'; ripe: boolean } {
  const [stage, ripe] = v.split(':');
  return { stage: stage === 'small' || stage === 'full' ? stage : 'sprout', ripe: ripe === 'true' };
}
const linkMat = new THREE.LineBasicMaterial({ color: hex('lime'), transparent: true, opacity: 0.7 });
const glintGeo = new THREE.OctahedronGeometry(0.06, 0);
let wetTemplate: THREE.Group | null = null;
/** FV7 WATERED: a dark wet soil patch at the plant's foot while it is watered in its growth stage (one template, cloned: instanced). */
function wetPatch(): THREE.Group {
  if (!wetTemplate) {
    wetTemplate = new THREE.Group();
    cyl(wetTemplate, 0.36, 0.36, 0.012, 'walnut', 0, 0.007, 0, 14);
  }
  return wetTemplate.clone();
}

/** FV7: the plant shows the wet soil patch now (watered in the stage it is in; the next stage may be watered again). Pure. */
export function plantIsWet(plant: Plant, stage: string): boolean {
  return plant.watered !== undefined && plant.watered === stage;
}

const boards = new Map<string, { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial }>();
/** S4: the ripe tag as a camera-facing plane (shared geometry and material per text: instanced, one call per text, not one per plant). */
function tagBoard(text: string): THREE.Group {
  let b = boards.get(text);
  if (!b) {
    const s = ripeTagSprite(text);
    const map = (s.material as THREE.SpriteMaterial).map;
    b = { geo: new THREE.PlaneGeometry(s.scale.x, s.scale.y), mat: new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: true, depthWrite: false, fog: false }) };
    boards.set(text, b);
  }
  const g = new THREE.Group();
  const m = new THREE.Mesh(b.geo, b.mat);
  m.renderOrder = 15;
  g.add(m);
  return g;
}

interface View {
  root: THREE.Group;
  /** The ripe glint's own proxy (instanced; the root is baked). */
  glintRoot: THREE.Group | null;
  key: string;
  ripe: boolean;
  shake: number;
  glint: THREE.Mesh | null;
  seed: number;
  /** W-B8: the ripe count tag (S4: a billboard proxy in InstancedParts, turned to the camera every frame). */
  tag: THREE.Group | null;
  /** The drawn plant in world units, for taps on its crown or trunk. */
  box: THREE.Box3;
  /** FARM 17 DEC: the stage and ripeness drawn (a change while drawn = a turn). */
  stage: string;
  /** FARM 17 DEC: a stage-up / ripe boing running (age ms), or null. */
  turn: { kind: TurnKind; age: number } | null;
  /** FARM 17 DEC: a brush sway running (age ms, the step it leans along), or null. */
  sway: { age: number; dx: number; dz: number } | null;
  /** Out of the batch, drawn by the instanced drawer while it moves. */
  lifted: boolean;
  /** SPLICE AT ONCE: the popping-in plant is not in the batch yet; settle() bakes it at rest. */
  bakeLater?: boolean;
}

export class RealmPlants3d {
  readonly group = new THREE.Group();
  private readonly views = new Map<string, View>();
  private plants: Readonly<Record<string, Plant>> = {};
  private checkedAt = 0;
  private readonly pops: { mesh: THREE.Group; age: number; baseY: number }[] = [];
  /** SPLICE AT ONCE: old plants shrinking away, the hosts whose next view pops in, and the sparkle bursts. */
  private readonly outs: { mesh: THREE.Group; age: number; spin0: number }[] = [];
  private readonly splicing = new Set<string>();
  private readonly sparkles: SpliceSparkles3d;
  private readonly parts = new InstancedParts(this.group);
  private readonly batch = new PlantBatch(this.group);
  private readonly beds = new CropBeds(this.group);
  /** S4: the camera the ripe tags face (realm3d sets it; null = tags keep their last turn). */
  camera: THREE.Camera | null = null;
  /** FARM 17 DEC: reduced motion (realm3d sets it every frame): no boing, no sway. */
  still = false;
  /** FARM 17 DEC: a plant turned a stage (grow) or ripe while drawn: realm3d puffs leaves / sparkles there. At most TURN_FX_MAX per look. */
  onTurn: ((cell: { x: number; y: number; z: number }, kind: TurnKind) => void) | null = null;
  private lastFeet: { x: number; z: number } | null = null;
  private links: THREE.LineSegments | null = null;
  private linkSig = '';

  constructor(parent: THREE.Object3D) {
    this.group.name = 'realmPlants';
    parent.add(this.group);
    this.sparkles = new SpliceSparkles3d(this.group);
  }

  /** G2-1: the realm's view test for the plant proxies (realmCull.ts; null = draw them all). */
  setCull(needs: ((box: THREE.Box3, casts: boolean) => boolean) | null): void {
    this.parts.cull = needs;
  }

  /** OW4: plant proxies shown and instanced meshes drawn (perf, e2e). */
  get counts(): { plants: number; drawn: number; batched: number; batchMeshes: number; batchTris: number; moving: number; swaying: number } {
    const b = this.batch.stats;
    let moving = 0;
    let swaying = 0;
    for (const v of this.views.values()) {
      if (v.lifted) moving++;
      if (v.sway) swaying++;
    }
    return { plants: this.views.size, drawn: this.parts.drawn + b.meshes, batched: b.proxies, batchMeshes: b.meshes, batchTris: b.triangles, moving, swaying };
  }

  /** Takes a view's proxies out of both drawers. */
  private unshow(host: string, v: View): void {
    this.parts.remove(v.root);
    this.batch.drop(host);
    if (v.glintRoot) this.parts.remove(v.glintRoot);
    if (v.tag) this.parts.remove(v.tag);
  }

  /** FV1: every plant as a ring candidate (the base of its model in world units; growRing.growMarks picks the near ones). */
  growSpots(): GrowSpot[] {
    const out: GrowSpot[] = [];
    for (const [host, plant] of Object.entries(this.plants)) {
      const c = parseRealmKey(host);
      if (c) out.push({ key: host, x: c.x + 0.5, y: c.y + 1, z: c.z + 0.5, plant });
    }
    return out;
  }

  /** Shows these plants at `now` (the API clock); only changed plants are rebuilt. */
  set(plants: Readonly<Record<string, Plant>>, now: number): void {
    this.plants = plants;
    this.beds.set(plants);
    this.checkedAt = now;
    let turns = 0;
    for (const [host, plant] of Object.entries(plants)) {
      const c = parseRealmKey(host);
      if (!c) continue;
      const s = plantState(plant, now);
      const wet = plantIsWet(plant, s.stage);
      const shown = shownSeed(plant); // SPLICE AT ONCE: a spliced plant shows its result, one plant per cell
      const key = `${shown}:${s.stage}:${s.spliced}:${wet}`;
      const had = this.views.get(host);
      if (had?.key === key) continue;
      // FARM 17 DEC: a stage-up or ripe while this plant was drawn (not a new plant, not entering the land)
      const turnKind = had?.key.startsWith(`${shown}:`) ? stageTurn(parseStage(had.stage), { stage: s.stage, ripe: s.ripe }) : null;
      if (had) this.unshow(host, had);
      const root = new THREE.Group();
      root.position.set(c.x + 0.5, c.y + 1, c.z + 0.5);
      root.rotation.y = ((c.x * 7 + c.z * 13) % 8) * 0.4; // a little variety
      root.add(plantModel(shown, s.stage));
      if (wet) root.add(wetPatch());
      let glint: THREE.Mesh | null = null;
      let glintRoot: THREE.Group | null = null;
      if (s.ripe) {
        glintRoot = new THREE.Group();
        glintRoot.position.copy(root.position);
        glintRoot.rotation.copy(root.rotation);
        glint = new THREE.Mesh(glintGeo, mat('butter', 1.6));
        glint.position.set(0.2, 0.88, 0);
        glintRoot.add(glint);
        this.parts.add(glintRoot);
      }
      const text = ripeTagText(plant, now);
      let tag: THREE.Group | null = null;
      if (text) {
        tag = tagBoard(text);
        tag.position.set(c.x + 0.5, c.y + 1 + RIPE_TAG_Y, c.z + 0.5);
        this.parts.add(tag);
      }
      root.rotation.order = 'ZXY'; // FARM 17 DEC: x / z tilt in world axes after the y spin (a sway leans along the step)
      const view: View = { root, glintRoot, key, ripe: s.ripe, shake: 0, glint, seed: c.x * 3 + c.z, tag, box: new THREE.Box3().setFromObject(root), stage: `${s.stage}:${s.ripe}`, turn: null, sway: null, lifted: false };
      this.views.set(host, view);
      if (PLANT_BATCH_ON) this.batch.put(host, root);
      else this.parts.add(root);
      if (this.splicing.delete(host) && !this.still) {
        // SPLICE AT ONCE: the new plant pops in from nothing; it stays out of the batch until it rests (a batch bakes the pose it sees)
        view.turn = { kind: 'splice', age: 0 };
        view.root.scale.setScalar(0.001);
        if (PLANT_BATCH_ON) {
          this.batch.drop(host);
          this.parts.add(root);
          view.lifted = true;
          view.bakeLater = true;
        }
      } else if (turnKind && turns < TURN_FX_MAX) {
        turns++;
        if (!this.still) {
          view.turn = { kind: turnKind, age: 0 };
          this.lift(host, view);
        }
        this.onTurn?.(c, turnKind);
      }
    }
    for (const [host, v] of this.views) {
      if (plants[host]) continue;
      this.unshow(host, v);
      this.views.delete(host);
    }
    this.setLinks(plants);
  }

  /** GP3-7 companion rows: a thin line low between two partner plants side by side (realm: same y, shared companionLinks). */
  private setLinks(plants: Readonly<Record<string, Plant>>): void {
    const links = companionLinks(plants, realmKeyNeighbours);
    const sig = links.map((l) => l.join('|')).join(';');
    if (sig === this.linkSig) return;
    this.linkSig = sig;
    if (this.links) {
      this.group.remove(this.links);
      this.links.geometry.dispose();
      this.links = null;
    }
    if (links.length === 0) return;
    const pts: number[] = [];
    for (const [a, b] of links) {
      for (const k of [a, b]) {
        const c = parseRealmKey(k);
        if (c) pts.push(c.x + 0.5, c.y + 1.04, c.z + 0.5);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.links = new THREE.LineSegments(geo, linkMat);
    this.group.add(this.links);
  }

  /** The nearest plant the ray goes through: its host cell and the distance along the ray. */
  pickPlant(ray: THREE.Ray): { x: number; y: number; z: number; dist: number } | null {
    let best: { x: number; y: number; z: number; dist: number } | null = null;
    const at = new THREE.Vector3();
    for (const [host, v] of this.views) {
      if (!ray.intersectBox(v.box, at)) continue;
      const dist = at.distanceTo(ray.origin);
      const c = parseRealmKey(host);
      if (c && (!best || dist < best.dist)) best = { x: c.x, y: c.y, z: c.z, dist };
    }
    return best;
  }

  /** A punch on an unripe plant: it shakes. */
  shake(host: string): void {
    const v = this.views.get(host);
    if (!v) return;
    // S4: a shaking plant leaves the batch for the instanced drawer until it is still again
    this.lift(host, v);
    v.shake = SHAKE_MS;
  }

  /** FARM 17 DEC: a moving plant (shake, boing, sway) is drawn by the instanced drawer; a still one sits in the batch. */
  private moving(v: View): boolean {
    return v.shake > 0 || v.turn !== null || v.sway !== null;
  }

  /** Takes a plant out of the batch while it moves (no-op when it already moves). */
  private lift(host: string, v: View): void {
    if (v.lifted) return;
    v.lifted = true;
    if (!PLANT_BATCH_ON) return; // ?plantbatch=0: the plant is always in the instanced drawer
    this.batch.setHidden(host, true);
    this.parts.add(v.root);
  }

  /** Puts a plant that stopped moving back into the batch, upright and at rest. */
  private settle(host: string, v: View): void {
    v.root.scale.set(1, 1, 1);
    if (v.bakeLater) {
      // SPLICE AT ONCE: first time in the batch, baked now at rest
      v.bakeLater = false;
      v.lifted = false;
      this.parts.remove(v.root);
      this.batch.put(host, v.root);
      return;
    }
    v.root.rotation.x = 0;
    v.root.rotation.z = 0;
    if (v.tag) v.tag.scale.set(1, 1, 1);
    const model = v.root.children[0];
    if (model) model.rotation.z = 0;
    if (!v.lifted) return;
    v.lifted = false;
    if (!PLANT_BATCH_ON) return;
    this.parts.remove(v.root);
    this.batch.setHidden(host, false);
  }

  /** FARM 17 DEC BRUSH: the avatar's feet (world units) this frame; a plant it walks through or past leans along the step and wobbles back. */
  brush(feet: { x: number; y: number; z: number }): void {
    const last = this.lastFeet;
    this.lastFeet = { x: feet.x, z: feet.z };
    if (!last || this.still) return;
    const dx = feet.x - last.x;
    const dz = feet.z - last.z;
    if (Math.hypot(dx, dz) < 0.004) return; // standing still brushes nothing
    for (const host of brushedHosts(feet, this.hostCells())) {
      const v = this.views.get(host);
      if (!v || v.sway) continue; // one sway at a time: it ends before the next step can start one
      v.sway = { age: 0, dx, dz };
      this.lift(host, v);
    }
  }

  private hostCache: { key: string; x: number; y: number; z: number }[] = [];
  private hostCacheOf: Readonly<Record<string, Plant>> | null = null;
  /** The plant host cells (re-read only when the plant list changes). */
  private hostCells(): { key: string; x: number; y: number; z: number }[] {
    if (this.hostCacheOf !== this.plants) {
      this.hostCacheOf = this.plants;
      this.hostCache = [];
      for (const key of Object.keys(this.plants)) {
        const c = parseRealmKey(key);
        if (c) this.hostCache.push({ key, x: c.x, y: c.y, z: c.z });
      }
    }
    return this.hostCache;
  }

  /** A harvest: the old plant pops up and away (call before set() with the new plants). */
  harvestFx(host: string): void {
    const v = this.views.get(host);
    if (!v) return;
    const ghost = v.root.clone();
    this.parts.add(ghost);
    this.pops.push({ mesh: ghost, age: 0, baseY: ghost.position.y });
  }

  /** SPLICE AT ONCE: call before set() with the spliced plant: the old plant shrinks away, the new one pops in with a sparkle burst
   *  (more for a rarer result). `plant` = the spliced plant (its result decides the rank). */
  spliceFx(host: string, plant: Plant | undefined): void {
    const c = parseRealmKey(host);
    if (!c) return;
    const v = this.views.get(host);
    if (v && !this.still) {
      const ghost = v.root.clone();
      ghost.scale.set(1, 1, 1);
      this.parts.add(ghost);
      this.outs.push({ mesh: ghost, age: 0, spin0: ghost.rotation.y });
    }
    this.splicing.add(host);
    this.sparkles.burst(c.x + 0.5, c.y + 1, c.z + 0.5, plant ? spliceRank(plant) : 'common', this.still);
  }

  update(dtS: number, t: number, now: number): void {
    if (now - this.checkedAt >= RECHECK_MS) this.set(this.plants, now);
    const q = this.camera?.quaternion;
    for (const [host, v] of this.views) {
      const model = v.root.children[0];
      if (model && v.shake > 0) {
        v.shake = Math.max(0, v.shake - dtS * 1000);
        model.rotation.z = Math.sin(v.shake * 0.06) * 0.22 * (v.shake / SHAKE_MS);
      }
      if (v.turn) {
        v.turn.age += dtS * 1000;
        const pose = turnPose(v.turn.kind, v.turn.age);
        if (pose) {
          v.root.scale.set(pose.sx, pose.sy, pose.sx);
          if (v.tag) v.tag.scale.setScalar(Math.min(1, v.turn.age / 260)); // the ripe tag pops in with it
        } else v.turn = null;
      }
      if (v.sway) {
        v.sway.age += dtS * 1000;
        if (v.sway.age >= SWAY_MS) v.sway = null;
        else {
          const tilt = swayTilt(v.sway.dx, v.sway.dz, v.sway.age / SWAY_MS);
          v.root.rotation.x = tilt.rx;
          v.root.rotation.z = tilt.rz;
        }
      }
      if (v.lifted && !this.moving(v)) this.settle(host, v); // still again: back into the batch
      if (v.tag && q) v.tag.quaternion.copy(q);
      if (v.glint) {
        v.glint.rotation.y = t * 3;
        v.glint.scale.setScalar(0.7 + Math.abs(Math.sin(t * 4 + v.seed)) * 0.6);
      }
    }
    for (let i = this.outs.length - 1; i >= 0; i--) {
      const o = this.outs[i]!;
      o.age += dtS * 1000;
      const pose = spliceOutPose(o.age);
      if (!pose) {
        this.parts.remove(o.mesh);
        this.outs.splice(i, 1);
        continue;
      }
      o.mesh.scale.setScalar(Math.max(0.001, pose.s));
      o.mesh.rotation.y = o.spin0 + pose.spin;
    }
    this.sparkles.camera = this.camera;
    this.sparkles.update(dtS);
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]!;
      p.age += dtS * 1000;
      const pose = harvestPop(p.age / HARVEST_POP_MS);
      p.mesh.position.y = p.baseY + pose.lift;
      p.mesh.scale.set(pose.sx, pose.sy, pose.sx);
      if (p.age >= HARVEST_POP_MS) {
        this.parts.remove(p.mesh);
        this.pops.splice(i, 1);
      }
    }
    this.parts.sync();
    this.batch.sync();
  }

  clear(): void {
    this.beds.set({});
    this.parts.clear();
    this.batch.clear();
    this.pops.length = 0;
    this.outs.length = 0;
    this.splicing.clear();
    this.sparkles.clear();
    this.views.clear();
    this.lastFeet = null;
    this.plants = {};
    this.setLinks({});
  }
}
