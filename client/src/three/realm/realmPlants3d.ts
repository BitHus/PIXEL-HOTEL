// REALM PLANTS (B1 S3): every plant of realm.plants (keyed by its HOST block "x,y,z") as the room plant model (blocks/plants3d.ts
// plantModel, three growth stages) standing on the host's top face. Ripe plants bob and glint, a punch on an unripe one shakes it, a
// harvest pops it. The stage is re-read every second from the API clock. Draws only.
// OW4: the plant groups are PROXIES (never in the scene) drawn by InstancedParts: one InstancedMesh per (geometry, material) of a kind
// and stage, so 100 turnips cost the draw calls of one. plantModel clones share their template's geometry; the splice marker and the
// glint are shared too.
import * as THREE from 'three';
import { companionLinks, parseRealmKey, realmKeyNeighbours, type Plant } from '@pixel-hotel/shared';
import { ball, cyl, hex, mat } from '../kit.ts';
import type { GrowSpot } from '../blocks/growRing.ts';
import { HARVEST_POP_MS, harvestPop } from '../blocks/harvestPop.ts';
import { plantModel } from '../blocks/plants3d.ts';
import { plantState } from '../blocks/plantLooks.ts';
import { ripeTagSprite, ripeTagText, RIPE_TAG_Y } from '../blocks/ripeTag.ts';
import { InstancedParts } from './instancedParts.ts';

const RECHECK_MS = 1000;
const SHAKE_MS = 360;
const linkMat = new THREE.LineBasicMaterial({ color: hex('lime'), transparent: true, opacity: 0.7 });
const glintGeo = new THREE.OctahedronGeometry(0.06, 0);
let spliceTemplate: THREE.Group | null = null;
/** The splice marker (a stake with a ball), one template, cloned (shared geometry: instanced). */
function spliceMarker(): THREE.Group {
  if (!spliceTemplate) {
    spliceTemplate = new THREE.Group();
    cyl(spliceTemplate, 0.012, 0.012, 0.3, 'walnut', 0.24, 0, 0.18, 4);
    ball(spliceTemplate, 0.045, 'orchid', 0.24, 0.32, 0.18, 0);
  }
  return spliceTemplate.clone();
}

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

interface View {
  root: THREE.Group;
  key: string;
  ripe: boolean;
  shake: number;
  glint: THREE.Mesh | null;
  seed: number;
  /** W-B8: the ripe count tag (a real sprite in this group; the plant proxies are instanced, so it is not a child of root). */
  tag: THREE.Sprite | null;
  /** The drawn plant in world units, for taps on its crown or trunk. */
  box: THREE.Box3;
}

export class RealmPlants3d {
  readonly group = new THREE.Group();
  private readonly views = new Map<string, View>();
  private plants: Readonly<Record<string, Plant>> = {};
  private checkedAt = 0;
  private readonly pops: { mesh: THREE.Group; age: number; baseY: number }[] = [];
  private readonly parts = new InstancedParts(this.group);
  private links: THREE.LineSegments | null = null;
  private linkSig = '';

  constructor(parent: THREE.Object3D) {
    this.group.name = 'realmPlants';
    parent.add(this.group);
  }

  /** G2-1: the realm's view test for the plant proxies (realmCull.ts; null = draw them all). */
  setCull(needs: ((box: THREE.Box3, casts: boolean) => boolean) | null): void {
    this.parts.cull = needs;
  }

  /** OW4: plant proxies shown and instanced meshes drawn (perf, e2e). */
  get counts(): { plants: number; drawn: number } {
    return { plants: this.views.size, drawn: this.parts.drawn };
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
    this.checkedAt = now;
    for (const [host, plant] of Object.entries(plants)) {
      const c = parseRealmKey(host);
      if (!c) continue;
      const s = plantState(plant, now);
      const wet = plantIsWet(plant, s.stage);
      const key = `${plant.seed}:${s.stage}:${s.spliced}:${wet}`;
      const had = this.views.get(host);
      if (had?.key === key) continue;
      if (had) {
        this.parts.remove(had.root);
        if (had.tag) this.group.remove(had.tag);
      }
      const root = new THREE.Group();
      root.position.set(c.x + 0.5, c.y + 1, c.z + 0.5);
      root.rotation.y = ((c.x * 7 + c.z * 13) % 8) * 0.4; // a little variety
      root.add(plantModel(plant.seed, s.stage));
      if (s.spliced) root.add(spliceMarker());
      if (wet) root.add(wetPatch());
      let glint: THREE.Mesh | null = null;
      if (s.ripe) {
        glint = new THREE.Mesh(glintGeo, mat('butter', 1.6));
        glint.position.set(0.2, 0.88, 0);
        root.add(glint);
      }
      const text = ripeTagText(plant, now);
      let tag: THREE.Sprite | null = null;
      if (text) {
        tag = ripeTagSprite(text);
        tag.position.set(c.x + 0.5, c.y + 1 + RIPE_TAG_Y, c.z + 0.5);
        this.group.add(tag);
      }
      this.views.set(host, { root, key, ripe: s.ripe, shake: 0, glint, seed: c.x * 3 + c.z, tag, box: new THREE.Box3().setFromObject(root) });
      this.parts.add(root);
    }
    for (const [host, v] of this.views) {
      if (plants[host]) continue;
      this.parts.remove(v.root);
      if (v.tag) this.group.remove(v.tag);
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
    if (v) v.shake = SHAKE_MS;
  }

  /** A harvest: the old plant pops up and away (call before set() with the new plants). */
  harvestFx(host: string): void {
    const v = this.views.get(host);
    if (!v) return;
    const ghost = v.root.clone();
    this.parts.add(ghost);
    this.pops.push({ mesh: ghost, age: 0, baseY: ghost.position.y });
  }

  update(dtS: number, t: number, now: number): void {
    if (now - this.checkedAt >= RECHECK_MS) this.set(this.plants, now);
    for (const v of this.views.values()) {
      const model = v.root.children[0];
      if (!model) continue;
      if (v.shake > 0) {
        v.shake = Math.max(0, v.shake - dtS * 1000);
        model.rotation.z = Math.sin(v.shake * 0.06) * 0.22 * (v.shake / SHAKE_MS);
      } else if (v.ripe) {
        model.position.y = Math.abs(Math.sin(t * 2.6 + v.seed)) * 0.03;
        model.rotation.z = Math.sin(t * 1.3 + v.seed) * 0.04;
      } else model.rotation.z = Math.sin(t * 1.1 + v.seed * 0.7) * 0.03;
      if (v.glint) {
        v.glint.rotation.y = t * 3;
        v.glint.scale.setScalar(0.7 + Math.abs(Math.sin(t * 4 + v.seed)) * 0.6);
      }
    }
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

  clear(): void {
    this.parts.clear();
    for (const v of this.views.values()) if (v.tag) this.group.remove(v.tag);
    this.pops.length = 0;
    this.views.clear();
    this.plants = {};
    this.setLinks({});
  }
}
