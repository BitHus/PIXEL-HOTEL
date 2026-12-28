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
import { companionLinks, parseRealmKey, realmGiants, realmKey, realmKeyNeighbours, type Plant, type RealmGiantField } from '@pixel-hotel/shared';
import { cyl, hex, mat } from '../kit.ts';
import type { GrowSpot } from '../blocks/growRing.ts';
import { HARVEST_POP_MS, harvestPop } from '../blocks/harvestPop.ts';
import { plantModel, poseGlint, ripeGlint } from '../blocks/plants3d.ts';
import { plantLook, plantState } from '../blocks/plantLooks.ts';
import { shownSeed, spliceOutPose, spliceRank } from '../blocks/spliceFx.ts';
import { SpliceSparkles3d } from '../blocks/spliceSparkles3d.ts';
import { RipeFocus, ripeTagSprite, ripeTagText, RIPE_TAG_Y } from '../blocks/ripeTag.ts';
import { InstancedParts } from './instancedParts.ts';
import { PlantBatch } from './plantBatch.ts';
import { CropBeds } from './cropBed3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { brushedHosts, stageTurn, swayTilt, SWAY_MS, TURN_FX_MAX, turnPose, type TurnKind } from '../blocks/fieldLife.ts';
import { giantShape } from './giantModels3d.ts';
import { GIANT_SCALE, GIANT_SPARKLE_COLORS, giantAppearPose, giantBurstPose, giantHitPose, giantSparkle, type GiantPose } from './giantLook.ts';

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

// ---------- FV9 GIANT CROPS ----------
const giantSparkleGeo = new THREE.OctahedronGeometry(0.15, 0);
const giantRingGeo = new THREE.TorusGeometry(1.25, 0.06, 6, 28).rotateX(Math.PI / 2);
let giantRingMat: THREE.MeshStandardMaterial | null = null;
/** A ripe giant: one chunky model over its 3 x 3 (not instanced: giants are few), a glowing gold ring, rainbow sparkles, a tag. */
interface GiantView {
  outer: THREE.Group;
  body: THREE.Group;
  /** The body's size at rest: a giant with its own shape is modelled at full size, else the ripe crop enlarged. */
  size: number;
  sparkles: THREE.Mesh[];
  box: THREE.Box3;
  anim: { kind: 'appear' | 'hit'; age: number; share: number } | null;
}
function giantModel(seed: string, c: { x: number; y: number; z: number }): GiantView {
  const outer = new THREE.Group();
  outer.name = 'giantCrop';
  outer.position.set(c.x + 0.5, c.y + 1, c.z + 0.5);
  const body = new THREE.Group();
  const own = giantShape(seed);
  body.add(own ?? plantModel(seed, 'full'));
  const size = own ? 1 : GIANT_SCALE;
  body.scale.setScalar(size);
  body.rotation.y = ((c.x * 7 + c.z * 13) % 8) * 0.4;
  outer.add(body);
  giantRingMat ??= new THREE.MeshStandardMaterial({ color: hex('gold'), emissive: new THREE.Color(hex('butter')), emissiveIntensity: 0.9, roughness: 0.4 });
  const ring = new THREE.Mesh(giantRingGeo, giantRingMat);
  ring.position.y = 0.04;
  outer.add(ring);
  const sparkles = GIANT_SPARKLE_COLORS.map((col) => {
    const m = new THREE.Mesh(giantSparkleGeo, mat(col, 1.6));
    outer.add(m);
    return m;
  });
  const tag = ripeTagSprite('GIANT!');
  tag.position.y = 3.05;
  tag.renderOrder = 15;
  outer.add(tag);
  outer.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body);
  box.expandByScalar(0.1);
  return { outer, body, size, sparkles, box, anim: null };
}
function poseGiant(g: GiantView, p: GiantPose): void {
  g.body.scale.set(g.size * p.sx, g.size * p.sy, g.size * p.sx);
  g.body.rotation.z = p.rz;
  g.body.position.y = p.lift;
}

interface View {
  root: THREE.Group;
  tree: boolean;
  /** FV9: the centre key of the giant this plant is part of (drawn by the giant, not here), or null. */
  giant: string | null;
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
  private readonly focus = new RipeFocus();
  private lastFeet: { x: number; z: number } | null = null;
  private links: THREE.LineSegments | null = null;
  private linkSig = '';
  /** FV9: the ripe giants drawn, by centre key; a burst one plays out in `bursts`. */
  private readonly giants = new Map<string, GiantView>();
  private readonly bursts: { g: GiantView; age: number }[] = [];
  /** FV9: a giant appeared (`live` = it merged while drawn): realm3d adds the sparkle burst and sound. */
  onGiant: ((centre: { x: number; y: number; z: number }, live: boolean, seed: string) => void) | null = null;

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
    this.focus.stale = true;
    let turns = 0;
    // FV9: the ripe giants (pure, shared): their nine plants are drawn as ONE giant model
    const giantList = realmGiants(plants, now);
    const giantOf = new Map<string, string>();
    for (const f of giantList) for (const k of f.keys) giantOf.set(k, realmKey(f.centre));
    const mergedLive = new Set<string>();
    for (const [host, plant] of Object.entries(plants)) {
      const c = parseRealmKey(host);
      if (!c) continue;
      const s = plantState(plant, now);
      const wet = plantIsWet(plant, s.stage);
      const giant = giantOf.get(host) ?? null;
      const shown = shownSeed(plant); // SPLICE AT ONCE: a spliced plant shows its result, one plant per cell
      const key = `${shown}:${s.look}:${s.spliced}:${wet}:${giant ?? ''}`;
      const had = this.views.get(host);
      if (had?.key === key) continue;
      // FARM 17 DEC: a stage-up or ripe while this plant was drawn (not a new plant, not entering the land)
      const turnKind = had?.key.startsWith(`${shown}:`) ? stageTurn(parseStage(had.stage), { stage: s.stage, ripe: s.ripe }) : null;
      if (had) this.unshow(host, had);
      if (giant) {
        if (had && !had.giant) mergedLive.add(giant); // the nine were drawn as plants: the merge happens before your eyes
        const empty = new THREE.Group();
        this.views.set(host, { root: empty, tree: false, giant, glintRoot: null, key, ripe: true, shake: 0, glint: null, seed: c.x * 3 + c.z, tag: null, box: new THREE.Box3(), stage: `${s.stage}:${s.ripe}`, turn: null, sway: null, lifted: false });
        continue;
      }
      const root = new THREE.Group();
      root.position.set(c.x + 0.5, c.y + 1, c.z + 0.5);
      const tree = plantLook(shown).form === 'blockbud';
      const spin = c.x * 7 + c.z * 13;
      root.rotation.y = tree ? (spin % 4) * Math.PI / 2 : (spin % 8) * 0.4;
      root.add(plantModel(shown, s.look));
      if (wet) root.add(wetPatch());
      let glint: THREE.Mesh | null = null;
      let glintRoot: THREE.Group | null = null;
      if (s.ripe) {
        glintRoot = new THREE.Group();
        glint = ripeGlint();
        glintRoot.add(glint);
        this.parts.add(glintRoot);
      }
      const text = ripeTagText(plant, now);
      let tag: THREE.Group | null = null;
      if (text) {
        tag = tagBoard(text);
        tag.visible = false; // RipeFocus shows the one beside you
        tag.position.set(c.x + 0.5, c.y + 1 + RIPE_TAG_Y, c.z + 0.5);
        this.parts.add(tag);
      }
      root.rotation.order = 'ZXY'; // FARM 17 DEC: x / z tilt in world axes after the y spin (a sway leans along the step)
      const view: View = { root, tree, giant: null, glintRoot, key, ripe: s.ripe, shake: 0, glint, seed: c.x * 3 + c.z, tag, box: new THREE.Box3().setFromObject(root), stage: `${s.stage}:${s.ripe}`, turn: null, sway: null, lifted: false };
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
    this.syncGiants(giantList, mergedLive);
    this.setLinks(plants);
  }

  /** FV9: adds new giants (a merge seen live swells up), drops gone ones, gives their nine plants the giant's pick box. */
  private syncGiants(list: readonly RealmGiantField[], mergedLive: ReadonlySet<string>): void {
    const keep = new Set<string>();
    for (const f of list) {
      const ck = realmKey(f.centre);
      keep.add(ck);
      let g = this.giants.get(ck);
      if (!g) {
        g = giantModel(f.seed, f.centre);
        this.giants.set(ck, g);
        this.group.add(g.outer);
        const live = mergedLive.has(ck);
        if (live && !this.still) {
          g.anim = { kind: 'appear', age: 0, share: 0 };
          poseGiant(g, giantAppearPose(0)!);
        }
        this.onGiant?.(f.centre, live, f.seed);
      }
      for (const k of f.keys) {
        const v = this.views.get(k);
        if (v) v.box = g.box;
      }
    }
    for (const [ck, g] of this.giants) {
      if (keep.has(ck)) continue;
      this.group.remove(g.outer);
      this.giants.delete(ck);
    }
  }

  /** FV9: a punch on a giant that did not burst it (hits of need): a squash and a wobble, bigger as it nears the end. */
  giantHit(centreKey: string, hits: number, need: number): void {
    const g = this.giants.get(centreKey);
    if (!g || this.still) return;
    g.anim = { kind: 'hit', age: 0, share: need > 1 ? hits / (need - 1) : 1 };
  }

  /** FV9: the last punch: the giant swells and pops away (call before set() with the new plants). */
  giantBurstFx(centreKey: string): void {
    const g = this.giants.get(centreKey);
    if (!g) return;
    this.giants.delete(centreKey);
    g.anim = null;
    for (const sp of g.sparkles) sp.visible = false;
    if (this.still) {
      this.group.remove(g.outer);
      return;
    }
    this.bursts.push({ g, age: 0 });
  }

  /** FV9: giants drawn now (e2e, perf). */
  get giantCount(): number {
    return this.giants.size;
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
      const c = parseRealmKey(v.giant ?? host); // FV9: a tap on a giant means its middle plant
      if (c && (!best || dist < best.dist)) best = { x: c.x, y: c.y, z: c.z, dist };
    }
    return best;
  }

  /** A punch on an unripe plant: it shakes. */
  shake(host: string): void {
    const v = this.views.get(host);
    if (!v || v.giant) return;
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
    if (model) model.rotation.y = model.rotation.z = 0;
    if (!v.lifted) return;
    v.lifted = false;
    if (!PLANT_BATCH_ON) return;
    this.parts.remove(v.root);
    this.batch.setHidden(host, false);
  }

  /** FARM 17 DEC BRUSH: the avatar's feet (world units) this frame; a plant it walks through or past leans along the step and wobbles back.
   *  `aimed` = the yellow target (a plant's host or its own cell): its ripe label goes before the nearest one. */
  brush(feet: { x: number; y: number; z: number }, aimed: { x: number; y: number; z: number } | null = null): void {
    const tag = this.focus.update(this.views.values(), feet.x, feet.z, feet.y, aimed && (this.views.get(realmKey(aimed)) ?? this.views.get(realmKey({ ...aimed, y: aimed.y - 1 }))));
    if (tag && this.camera) tag.quaternion.copy(this.camera.quaternion); // the shown one alone turns to you
    const last = this.lastFeet;
    this.lastFeet = { x: feet.x, z: feet.z };
    if (!last || this.still) return;
    const dx = feet.x - last.x;
    const dz = feet.z - last.z;
    if (Math.hypot(dx, dz) < 0.004) return; // standing still brushes nothing
    for (const host of brushedHosts(feet, this.hostCells())) {
      const v = this.views.get(host);
      if (!v || v.sway || v.giant) continue; // one sway at a time: it ends before the next step can start one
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
    if (!v || v.giant) return;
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
          if (v.tree) v.root.scale.clampScalar(0, 1);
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
      if (v.tree && model && v.lifted) {
        model.rotation.y = model.rotation.z + v.root.rotation.x + v.root.rotation.z;
        model.rotation.z = v.root.rotation.x = v.root.rotation.z = 0;
      }
      if (v.lifted && !this.moving(v)) this.settle(host, v); // still again: back into the batch
      if (v.glint && v.glintRoot) {
        // the plant itself may sit in the batch: the glint's own proxy takes over its place, lean and size
        v.glintRoot.position.copy(v.root.position);
        v.glintRoot.quaternion.copy(v.root.quaternion);
        v.glintRoot.scale.copy(v.root.scale);
        poseGlint(v.glint, model, v.tree, t, v.seed);
      }
    }
    for (const g of this.giants.values()) {
      for (let i = 0; i < g.sparkles.length; i++) {
        const sp = giantSparkle(i, g.sparkles.length, this.still ? 0 : t);
        const m = g.sparkles[i]!;
        m.position.set(sp.x, sp.y, sp.z);
        m.rotation.y = t * 3 + i;
        m.scale.setScalar(sp.scale);
      }
      if (!g.anim) continue;
      g.anim.age += dtS * 1000;
      const pose = g.anim.kind === 'appear' ? giantAppearPose(g.anim.age) : giantHitPose(g.anim.age, g.anim.share);
      if (pose) poseGiant(g, pose);
      else {
        g.anim = null;
        poseGiant(g, { sx: 1, sy: 1, rz: 0, lift: 0 });
      }
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]!;
      b.age += dtS * 1000;
      const pose = giantBurstPose(b.age);
      if (pose) poseGiant(b.g, pose);
      else {
        this.group.remove(b.g.outer);
        this.bursts.splice(i, 1);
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
    for (const g of this.giants.values()) this.group.remove(g.outer);
    for (const b of this.bursts) this.group.remove(b.g.outer);
    this.giants.clear();
    this.bursts.length = 0;
    this.outs.length = 0;
    this.splicing.clear();
    this.sparkles.clear();
    this.views.clear();
    this.lastFeet = null;
    this.plants = {};
    this.setLinks({});
  }
}
