// 3D plants layer: every plant of Room.plants as a small code-made model (one family per seed category, plantLooks.ts) in 3 growth
// stages, standing on its soil tile or on the top face of its block. Ripe plants bob and glint; a punch on an unripe plant shakes it;
// a harvest pops. Stages move on by themselves with the clock (re-read every second). Draws only: rules are in shared/.
import * as THREE from 'three';
import { companionLinks, plantList, roomKeyNeighbours, type PaletteName, type Plant, type Room } from '@pixel-hotel/shared';
import { ball, box, cyl, hex, mat, matLook } from '../kit.ts';
import { cellTop } from './blockLayout.ts';
import type { GrowSpot } from './growRing.ts';
import { HARVEST_POP_MS, harvestPop } from './harvestPop.ts';
import { RipeFocus, ripeTagSprite, ripeTagText, RIPE_TAG_Y } from './ripeTag.ts';
import { plantLook, plantState, stageScale, type PlantForm, type PlantLook } from './plantLooks.ts';
import { cropModelForSeed } from './cropModels3d.ts';
import { seedTreeModel, TREE_GLINT } from './seedTrees3d.ts';
import { InstancedParts } from '../realm/instancedParts.ts';
import { shownSeed, spliceInPose, spliceOutPose, spliceRank } from './spliceFx.ts';
import { SpliceSparkles3d } from './spliceSparkles3d.ts';
import { roomPlantBrushed, SWAY_MS, swayTilt } from './fieldLife.ts';

const RECHECK_MS = 1000;
const SHAKE_MS = 360;
/** RUN 3D-1 #11: plants drawn bigger than the cell math alone gives, so a ripe crop reads at the outdoor zoom and peeks out from behind the avatar. */
export const PLANT_SCALE = 1.35;
/** FARM #4 (tester 4 Dec): young stages read too small next to the avatar; extra scale per stage on top of PLANT_SCALE (full stays 1). */
export const STAGE_BOOST: Record<'sprout' | 'small' | 'half' | 'full', number> = { sprout: 1.7, small: 1.35, half: 1, full: 1 };

function leafBlade(p: THREE.Object3D, color: PaletteName, a: number, tilt: number, h: number): void {
  const m = box(p, 0.07, h, 0.03, color, 0, 0, 0, 0.012);
  m.geometry.translate(0, 0, 0);
  const pivot = new THREE.Group();
  pivot.rotation.set(tilt, a, 0, 'YXZ');
  p.remove(m);
  pivot.add(m);
  p.add(pivot);
}

function blob(p: THREE.Object3D, r: number, color: PaletteName | THREE.Material, x: number, y: number, z: number, sy = 1): THREE.Mesh {
  const b = ball(p, r, color, x, y, z, 0);
  b.scale.y = sy;
  return b;
}

/** The fully grown model of a form (it is scaled down for the earlier stages). y = 0 is the soil or block top. */
function fullModel(form: PlantForm, l: PlantLook): THREE.Group {
  const g = new THREE.Group();
  switch (form) {
    case 'root':
      for (let i = 0; i < 5; i++) leafBlade(g, i % 2 ? l.leaf : 'forest', (i / 5) * Math.PI * 2, 0.35, 0.42);
      blob(g, 0.15, l.main, 0, 0.04, 0, 0.8);
      break;
    case 'leafy':
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        blob(g, 0.13, i % 2 ? l.leaf : 'forest', Math.cos(a) * 0.14, 0.1, Math.sin(a) * 0.14, 0.6);
      }
      blob(g, 0.12, l.main, 0, 0.2, 0, 0.9);
      break;
    case 'pumpkin':
      for (let i = 0; i < 3; i++) blob(g, 0.12, l.leaf, Math.cos(i * 2.1) * 0.28, 0.06, Math.sin(i * 2.1) * 0.28, 0.4);
      for (let i = 0; i < 4; i++) blob(g, 0.17, l.main, Math.cos(i * 1.57) * 0.07, 0.15, Math.sin(i * 1.57) * 0.07, 0.75);
      cyl(g, 0.025, 0.035, 0.12, 'walnut', 0, 0.26, 0, 5);
      break;
    case 'mushroom':
      cyl(g, 0.06, 0.08, 0.26, 'white', 0, 0, 0, 7);
      blob(g, 0.2, l.main, 0, 0.27, 0, 0.55);
      for (let i = 0; i < 4; i++) blob(g, 0.035, l.accent, Math.cos(i * 1.6) * 0.11, 0.35, Math.sin(i * 1.6) * 0.11);
      cyl(g, 0.04, 0.05, 0.14, 'white', 0.2, 0, 0.08, 6);
      blob(g, 0.09, l.main, 0.2, 0.14, 0.08, 0.6);
      break;
    case 'berry':
      blob(g, 0.24, l.leaf, 0, 0.2, 0, 0.85);
      blob(g, 0.16, 'forest', 0.1, 0.32, -0.06);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        blob(g, 0.05, i % 3 ? l.main : l.accent, Math.cos(a) * 0.2, 0.18 + (i % 2) * 0.12, Math.sin(a) * 0.2 + 0.04);
      }
      break;
    case 'vine':
      cyl(g, 0.02, 0.025, 0.85, 'walnut', 0, 0, 0, 5);
      for (let i = 0; i < 5; i++) {
        const y = 0.12 + i * 0.15;
        blob(g, 0.08, l.leaf, Math.cos(i * 2.4) * 0.1, y, Math.sin(i * 2.4) * 0.1, 0.6);
        if (i > 1) blob(g, 0.055, i % 2 ? l.main : l.accent, Math.cos(i * 2.4 + 1.2) * 0.1, y - 0.05, Math.sin(i * 2.4 + 1.2) * 0.1, 1.4);
      }
      break;
    case 'blockbud':
      cyl(g, 0.025, 0.03, 0.3, l.leaf, 0, 0, 0, 5);
      for (let i = 0; i < 2; i++) blob(g, 0.09, l.leaf, i ? 0.1 : -0.1, 0.15, 0, 0.45);
      box(g, 0.24, 0.24, 0.24, l.main, 0, 0.3, 0, 0.03).rotation.y = 0.6;
      box(g, 0.25, 0.05, 0.25, l.accent, 0, 0.5, 0, 0.02).rotation.y = 0.6;
      break;
    case 'crystal': {
      const glass = matLook(l.main, { glow: 0.45, rough: 0.3 });
      blob(g, 0.14, 'slate', 0, 0.04, 0, 0.5);
      for (const [x, z, h, tilt] of [[0, 0, 0.5, 0], [0.1, 0.06, 0.32, 0.4], [-0.1, -0.02, 0.36, -0.35]] as const) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.07, h, 5), glass);
        shard.position.set(x, h / 2 + 0.03, z);
        shard.rotation.z = tilt;
        shard.castShadow = true;
        g.add(shard);
      }
      break;
    }
    case 'sapling':
      cyl(g, 0.035, 0.05, 0.42, 'walnut', 0, 0, 0, 6);
      blob(g, 0.2, l.leaf, 0, 0.5, 0);
      blob(g, 0.13, 'forest', 0.1, 0.62, 0.04);
      box(g, 0.12, 0.1, 0.12, l.main, 0.08, 0.36, 0.14, 0.02);
      break;
    case 'flax':
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const x = Math.cos(a) * 0.08;
        const z = Math.sin(a) * 0.08;
        const h = 0.45 + (i % 2) * 0.1;
        cyl(g, 0.012, 0.016, h, l.leaf, x, 0, z, 4);
        blob(g, 0.05, i % 2 ? l.main : l.accent, x, h + 0.02, z, 0.7);
      }
      break;
    case 'flower':
      cyl(g, 0.02, 0.025, 0.36, l.leaf, 0, 0, 0, 5);
      blob(g, 0.08, l.leaf, 0.08, 0.12, 0, 0.4);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        blob(g, 0.06, l.main, Math.cos(a) * 0.08, 0.4, Math.sin(a) * 0.08, 0.5);
      }
      blob(g, 0.045, l.accent, 0, 0.42, 0);
      break;
  }
  return g;
}

/** The sprout: two seed leaves (a crystal shows a tiny shard, a mushroom a tiny cap). */
function sproutModel(form: PlantForm, l: PlantLook): THREE.Group {
  if (form === 'crystal' || form === 'mushroom') return fullModel(form, l);
  const g = new THREE.Group();
  cyl(g, 0.02, 0.025, 0.14, l.leaf, 0, 0, 0, 4);
  blob(g, 0.07, l.leaf, -0.06, 0.15, 0, 0.45);
  blob(g, 0.07, 'lime', 0.06, 0.16, 0, 0.45);
  return g;
}

const templates = new Map<string, THREE.Group>();

export function plantModel(seed: string, stage: 'sprout' | 'small' | 'half' | 'full'): THREE.Group {
  const key = `${seed}:${stage}`;
  let t = templates.get(key);
  // FV2: the 13 crops have their own model per stage, at their true size (cropModels3d.ts); other seeds keep the forms below.
  const crop = t ? null : cropModelForSeed(seed, stage);
  if (crop) {
    crop.scale.setScalar(PLANT_SCALE * STAGE_BOOST[stage]);
    templates.set(key, (t = crop));
  }
  if (!t) {
    const look = plantLook(seed as never);
    if (look.form === 'blockbud') {
      t = seedTreeModel(seed, stage);
      templates.set(key, t);
      return t.clone();
    }
    if (stage === 'half') return plantModel(seed, 'small');
    t = stage === 'sprout' ? sproutModel(look.form, look) : fullModel(look.form, look);
    t.scale.setScalar((PLANT_SCALE * STAGE_BOOST[stage] * stageScale(stage)) / (stage === 'sprout' && look.form !== 'crystal' && look.form !== 'mushroom' ? stageScale('sprout') : 1));
    templates.set(key, t);
  }
  return t.clone();
}

interface PlantView {
  root: THREE.Group;
  tree: boolean;
  key: string;
  ripe: boolean;
  shake: number;
  glint: THREE.Mesh | null;
  /** The ripe count tag (a real sprite in the group: the plant proxies are instanced, so it is not a child of root). */
  tag: THREE.Sprite | null;
  c: number;
  r: number;
  /** SPLICE AT ONCE: ms since the splice while the new plant pops in, else null. */
  popIn: number | null;
  /** D18 H2: a brush by the avatar's feet (ms, step direction) and the model's own x tilt to come back to, else null. */
  sway?: { age: number; dx: number; dz: number; rx0: number } | null;
}

const glintGeo = new THREE.OctahedronGeometry(0.06, 0);
const CROP_GLINT = new THREE.Vector3(0.2, 0.88, 0);
/** The glint of a ripe plant (rooms and land). */
export function ripeGlint(): THREE.Mesh {
  return new THREE.Mesh(glintGeo, mat('butter', 1.6));
}
/** Puts the glint on its plant for this frame: a block tree wears it on its fruit, so it turns, leans and lifts with the `model`. */
export function poseGlint(glint: THREE.Mesh, model: THREE.Object3D | undefined, tree: boolean, t: number, seed: number): void {
  glint.position.copy(tree ? TREE_GLINT : CROP_GLINT);
  if (model) glint.position.applyEuler(model.rotation).add(model.position);
  glint.rotation.y = t * 3;
  glint.scale.setScalar((tree ? .65 : 1) * (0.7 + Math.abs(Math.sin(t * 4 + seed)) * 0.6));
}
const linkMat = new THREE.LineBasicMaterial({ color: hex('lime'), transparent: true, opacity: 0.7 });
const invGroup = new THREE.Matrix4();
const localRay = new THREE.Raycaster();

/** SEED TREES 9 DEC: the plants are PROXIES (never in the scene) drawn by InstancedParts like the realm's (realm/realmPlants3d.ts): one
 *  InstancedMesh per (geometry, material) of a seed and stage, so a full farm of 80 trees costs a few draw calls per kind, not 3 per plant. */
export class PlantLayer3d {
  readonly group = new THREE.Group();
  private readonly views = new Map<string, PlantView>();
  private room: Room | null = null;
  private checkedAt = 0;
  private readonly pops: { mesh: THREE.Group; age: number; baseY: number }[] = [];
  /** SPLICE AT ONCE: old plants shrinking away, cells whose next view pops in, the sparkle bursts. */
  private readonly outs: { mesh: THREE.Group; age: number; spin0: number }[] = [];
  private readonly splicing = new Set<string>();
  private readonly sparkles: SpliceSparkles3d;
  /** The camera the sparkles face (blockPlay3d sets it; null = they keep their turn). */
  camera: THREE.Camera | null = null;
  /** Reduced motion: no shrink / pop, a third of the sparkles. */
  still = false;
  private readonly parts = new InstancedParts(this.group);
  private readonly focus = new RipeFocus();
  private links: THREE.LineSegments | null = null;
  private linkSig = '';

  constructor(parent: THREE.Object3D) {
    parent.add(this.group);
    this.sparkles = new SpliceSparkles3d(this.group);
  }

  /** Shows the plants of this room at `now` (the API clock); only changed plants are rebuilt. */
  set(room: Room, now: number): void {
    this.room = room;
    this.checkedAt = now;
    this.focus.stale = true;
    const keep = new Set<string>();
    for (const { c, r, plant } of plantList(room)) {
      const cell = `${c},${r}`;
      keep.add(cell);
      const s = plantState(plant, now);
      const y = cellTop(room, c, r);
      const shown = shownSeed(plant); // SPLICE AT ONCE: a spliced plant shows its result, one plant per cell
      const key = `${shown}:${s.look}:${s.spliced}:${y}`;
      const had = this.views.get(cell);
      if (had?.key === key) continue;
      if (had) this.drop(had);
      const root = new THREE.Group();
      root.position.set(c + 0.5, y, r + 0.5);
      const tree = plantLook(shown).form === 'blockbud';
      const spin = c * 7 + r * 13;
      root.rotation.y = tree ? (spin % 4) * Math.PI / 2 : (spin % 8) * 0.4;
      root.userData.cell = cell;
      root.add(plantModel(shown, s.look));
      let glint: THREE.Mesh | null = null;
      let tag: THREE.Sprite | null = null;
      if (s.ripe) {
        glint = ripeGlint();
        root.add(glint);
        const text = room.kind === 'cellar' ? null : ripeTagText(plant, now); // R22-KITCHEN-2: the beds stay calm, the tick says it
        if (text) {
          tag = ripeTagSprite(text);
          tag.visible = false; // RipeFocus shows the one beside you
          tag.position.set(c + 0.5, y + RIPE_TAG_Y, r + 0.5);
          this.group.add(tag);
        }
      }
      const popIn = this.splicing.delete(cell) && !this.still ? 0 : null;
      if (popIn !== null) root.scale.setScalar(0.001);
      this.views.set(cell, { root, tree, key, ripe: s.ripe, shake: 0, glint, tag, c, r, popIn });
      this.parts.add(root);
    }
    for (const [cell, v] of this.views) {
      if (keep.has(cell)) continue;
      this.drop(v);
      this.views.delete(cell);
    }
    this.setLinks(room);
  }

  private drop(v: PlantView): void {
    this.parts.remove(v.root);
    if (v.tag) this.group.remove(v.tag);
  }

  /** GP3-7 companion rows: a thin line low between two partner plants side by side (shared farmCompanions.ts companionLinks). */
  private setLinks(room: Room): void {
    const links = companionLinks(room.plants, roomKeyNeighbours);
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
        const [c, r] = k.split(',').map(Number) as [number, number];
        pts.push(c + 0.5, cellTop(room, c, r) + 0.04, r + 0.5);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.links = new THREE.LineSegments(geo, linkMat);
    this.group.add(this.links);
  }

  private lastFeet: { x: number; z: number } | null = null;
  /** D18 H2 (the land has it since FARM 17 DEC): the avatar's feet (world x, z) this frame; a plant it walks past leans away from the
   *  step and wobbles back (fieldLife.ts swayTilt). Standing still brushes nothing; reduced motion (still) = no sway.
   *  `aimed` = the cell under the finger or pointer: its ripe label goes first. */
  brush(x: number, z: number, aimed: { c: number; r: number } | null = null): void {
    this.focus.update(this.views.values(), x, z, undefined, aimed && this.views.get(`${aimed.c},${aimed.r}`));
    const last = this.lastFeet;
    this.lastFeet = { x, z };
    if (!last || this.still) return;
    const dx = x - last.x;
    const dz = z - last.z;
    if (Math.hypot(dx, dz) < 0.004) return;
    for (const v of this.views.values()) {
      if (v.sway || !roomPlantBrushed(v.c, v.r, x, z)) continue;
      const model = v.root.children[0];
      if (model) v.sway = { age: 0, dx, dz, rx0: model.rotation.x };
    }
  }

  /** A punch on an unripe plant: it shakes. */
  shake(c: number, r: number): void {
    const v = this.views.get(`${c},${r}`);
    if (v) v.shake = SHAKE_MS;
  }

  /** A harvest: the old plant pops up and away (call before set() with the new room). */
  harvestFx(c: number, r: number): void {
    const v = this.views.get(`${c},${r}`);
    if (!v) return;
    const ghost = v.root.clone();
    this.parts.add(ghost);
    this.pops.push({ mesh: ghost, age: 0, baseY: ghost.position.y });
  }

  /** SPLICE AT ONCE: call before set() with the spliced room: the old plant shrinks away, the new one pops in with a sparkle burst
   *  (more for a rarer result). `plant` = the spliced plant (its result decides the rank). */
  spliceFx(c: number, r: number, plant: Plant | undefined): void {
    const v = this.views.get(`${c},${r}`);
    if (v && !this.still) {
      const ghost = v.root.clone();
      this.parts.add(ghost);
      this.outs.push({ mesh: ghost, age: 0, spin0: ghost.rotation.y });
    }
    this.splicing.add(`${c},${r}`);
    const y = this.room ? cellTop(this.room, c, r) : 0;
    this.sparkles.burst(c + 0.5, y, r + 0.5, plant ? spliceRank(plant) : 'common', this.still);
  }

  /** The cell of the plant under a ray, or null (the proxies live in the group's space: the ray is moved there first). */
  pick(ray: THREE.Raycaster): { c: number; r: number; distance: number } | null {
    this.group.updateMatrixWorld();
    invGroup.copy(this.group.matrixWorld).invert();
    localRay.ray.copy(ray.ray).applyMatrix4(invGroup);
    localRay.near = ray.near;
    localRay.far = ray.far;
    const roots = [...this.views.values()].map((v) => v.root);
    for (const r of roots) r.updateMatrixWorld(true);
    const hit = localRay.intersectObjects(roots, true)[0];
    if (!hit) return null;
    let o: THREE.Object3D | null = hit.object;
    while (o && o.userData.cell === undefined) o = o.parent;
    if (!o) return null;
    const v = this.views.get(o.userData.cell as string);
    // The block picker measures in world space, while these plant roots are local.
    const distance = hit.point.applyMatrix4(this.group.matrixWorld).distanceTo(ray.ray.origin);
    return v ? { c: v.c, r: v.r, distance } : null;
  }

  update(dtS: number, t: number, now: number): void {
    if (this.room && now - this.checkedAt >= RECHECK_MS) this.set(this.room, now);
    for (const v of this.views.values()) {
      const model = v.root.children[0];
      if (!model) continue;
      if (v.shake > 0) {
        v.shake = Math.max(0, v.shake - dtS * 1000);
        model.rotation.z = Math.sin(v.shake * 0.06) * 0.22 * (v.shake / SHAKE_MS);
      } else if (v.ripe) {
        model.position.y = Math.abs(Math.sin(t * 2.6 + v.c)) * 0.03;
        model.rotation.z = Math.sin(t * 1.3 + v.r) * 0.04;
      } else model.rotation.z = Math.sin(t * 1.1 + v.c * 0.7 + v.r) * 0.03; // a breeze
      if (v.sway) {
        v.sway.age += dtS * 1000;
        if (v.sway.age >= SWAY_MS || this.still) {
          model.rotation.x = v.sway.rx0;
          v.sway = null;
        } else {
          // The step direction in the root's own (turned) frame, so the lean goes away from the feet whatever the plant's turn.
          const a = v.root.rotation.y;
          const tilt = swayTilt(v.sway.dx * Math.cos(a) - v.sway.dz * Math.sin(a), v.sway.dx * Math.sin(a) + v.sway.dz * Math.cos(a), v.sway.age / SWAY_MS);
          model.rotation.x = v.sway.rx0 + tilt.rx;
          model.rotation.z += tilt.rz;
        }
      }
      if (v.tree) {
        // Twist around the trunk instead of lifting the mound or tipping it through the floor.
        model.rotation.y = model.rotation.z + model.rotation.x;
        model.rotation.x = model.rotation.z = model.position.y = 0;
      }
      if (v.glint) poseGlint(v.glint, model, v.tree, t, v.c);
      if (v.popIn !== null) {
        v.popIn += dtS * 1000;
        const pose = spliceInPose(v.popIn);
        if (pose) {
          v.root.scale.set(pose.sx, pose.sy, pose.sx);
          if (v.tree) v.root.scale.clampScalar(0, 1);
        } else {
          v.root.scale.set(1, 1, 1);
          v.popIn = null;
        }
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
  }

  count(): number {
    return this.views.size;
  }

  /** Instanced meshes drawn now (perf, tests). */
  get drawn(): number {
    return this.parts.drawn;
  }

  /** FV1: every plant as a ring candidate (the base of its model in world units; growRing.growMarks picks the near ones). */
  growSpots(): GrowSpot[] {
    const room = this.room;
    if (!room) return [];
    return plantList(room).map(({ c, r, plant }) => ({ key: `${c},${r}`, x: c + 0.5, y: cellTop(room, c, r), z: r + 0.5, plant }));
  }
}
