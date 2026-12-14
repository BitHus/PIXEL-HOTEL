// D2 CRYPT LIFE in 3D (shared dungeon/cryptLife.ts holds every rule; this file only draws and asks): the floor's breakables (crate,
// urn, skull pile: a few plain meshes each, seen once the fog showed their block), the skeleton's lost head rolling on the floor until
// it is put back on, the slime's two little blobs that hop apart when it dies (look only), and the landmark's gift card (two buttons;
// the choice is the GameAPI input 'landmark'). Placeholder shapes in palette colours: the artist may replace the look, the hooks stay.
import * as THREE from 'three';
import { DUNGEON_BLOCK, landmarkChoiceOpen, type Breakable, type DungeonRun, type LandmarkPick } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { hex } from '../kit.ts';
import './cryptLife3d.css';

const U = DUNGEON_BLOCK;
/** Finger slack for tapping a breakable (CSS px). */
export const SMASH_TAP_PX = 36;

const mat = (c: string): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0 });
const MATS = {
  wood: mat(hex('oak')),
  dark: mat(hex('walnut')),
  clay: mat(hex('clay')),
  rim: mat(hex('rust')),
  bone: mat(hex('cream')),
  hole: mat(hex('outline')),
};
const GEO = {
  crate: new THREE.BoxGeometry(0.46, 0.42, 0.46),
  slat: new THREE.BoxGeometry(0.5, 0.06, 0.08),
  urn: new THREE.CylinderGeometry(0.15, 0.12, 0.42, 10),
  belly: new THREE.SphereGeometry(0.2, 10, 8),
  lip: new THREE.TorusGeometry(0.12, 0.035, 6, 12),
  skull: new THREE.SphereGeometry(0.12, 8, 6),
  eye: new THREE.SphereGeometry(0.03, 5, 4),
  blob: new THREE.SphereGeometry(0.16, 8, 6),
};

/** Shard colours of a breakable (cryptFx3d kill tones). */
export const SMASH_TONES: Record<Breakable['kind'], readonly [string, string]> = {
  crate: [hex('oak'), hex('walnut')],
  urn: [hex('clay'), hex('rust')],
  skulls: [hex('cream'), hex('silver')],
};

function skull(): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Mesh(GEO.skull, MATS.bone);
  s.scale.set(1, 0.9, 1.05);
  g.add(s);
  for (const x of [-0.045, 0.045]) {
    const e = new THREE.Mesh(GEO.eye, MATS.hole);
    e.position.set(x, 0.01, 0.105);
    g.add(e);
  }
  return g;
}

function buildBreakable(kind: Breakable['kind']): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'crate') {
    const box = new THREE.Mesh(GEO.crate, MATS.wood);
    box.position.y = 0.21;
    g.add(box);
    for (const y of [0.08, 0.36]) {
      const s = new THREE.Mesh(GEO.slat, MATS.dark);
      s.position.set(0, y, 0.21);
      g.add(s);
    }
  } else if (kind === 'urn') {
    const belly = new THREE.Mesh(GEO.belly, MATS.clay);
    belly.position.y = 0.2;
    belly.scale.set(1, 1.1, 1);
    const neck = new THREE.Mesh(GEO.urn, MATS.clay);
    neck.position.y = 0.3;
    neck.scale.set(0.8, 0.6, 0.8);
    const lip = new THREE.Mesh(GEO.lip, MATS.rim);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.44;
    g.add(belly, neck, lip);
  } else {
    // Three skulls in a little heap.
    const spots: [number, number, number, number][] = [[-0.12, 0.1, 0.02, 0.3], [0.12, 0.1, -0.02, -0.4], [0, 0.27, 0, 0.1]];
    for (const [x, y, z, ry] of spots) {
      const s = skull();
      s.position.set(x, y, z);
      s.rotation.y = ry;
      g.add(s);
    }
  }
  return g;
}

interface Head {
  g: THREE.Group;
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
}

interface Blob {
  m: THREE.Mesh;
  ox: number;
  oz: number;
  dx: number;
  dz: number;
  age: number;
}

export interface LifeCardHooks {
  pick(p: LandmarkPick): void;
}

export class CryptLife3d {
  private readonly group = new THREE.Group();
  private readonly items = new Map<number, THREE.Group>();
  private readonly heads = new Map<number, Head>();
  private readonly blobs: Blob[] = [];
  private readonly blobMat = new THREE.MeshStandardMaterial({ color: hex('lime'), roughness: 0.5, transparent: true });
  private readonly card: HTMLElement;
  private cardOn = false;

  constructor(scene: THREE.Object3D, ui: HTMLElement, hooks: LifeCardHooks) {
    scene.add(this.group);
    this.card = el('div', 'ui-panel crypt3d-gift');
    const row = el('div', 'crypt3d-gift-row');
    row.append(textButton('Rest a while', () => hooks.pick('rest'), 'crypt3d-gift-btn'), textButton('Take the ward', () => hooks.pick('ward'), 'crypt3d-gift-btn'));
    this.card.append(el('div', 'crypt3d-gift-title', 'The old stones offer a gift'), el('div', 'crypt3d-gift-line', 'Rest heals a little. The ward stops the next blow on this floor.'), row);
    this.card.hidden = true;
    ui.append(this.card);
  }

  /** A new floor: the breakables of r.smash (none outside a life run). */
  setFloor(r: DungeonRun): void {
    this.clear();
    for (const b of r.smash?.items ?? []) {
      const g = buildBreakable(b.kind);
      // A small seeded turn so a row of them does not look stamped (look only; the rule's point is the block middle).
      g.position.set(b.x / U, 0, b.y / U);
      g.rotation.y = ((b.id * 1.7) % 1) - 0.5;
      g.scale.setScalar(1.25);
      g.visible = false;
      this.items.set(b.id, g);
      this.group.add(g);
    }
  }

  clear(): void {
    for (const g of this.items.values()) this.group.remove(g);
    this.items.clear();
    for (const h of this.heads.values()) this.group.remove(h.g);
    this.heads.clear();
    for (const b of this.blobs) this.group.remove(b.m);
    this.blobs.length = 0;
    this.showCard(false);
  }

  /** The breakable under a screen point (seen ones only), or null. */
  under(r: DungeonRun, seen: ReadonlySet<number>, toScreen: (v: THREE.Vector3) => { x: number; y: number }, at: { x: number; y: number }): number | null {
    let best: number | null = null;
    let bestD = SMASH_TAP_PX;
    for (const b of r.smash?.items ?? []) {
      if (!seen.has(Math.floor(b.y / U) * r.map.cols + Math.floor(b.x / U))) continue;
      const s = toScreen(new THREE.Vector3(b.x / U, 0.25, b.y / U));
      const d = Math.hypot(s.x - at.x, s.y - at.y);
      if (d < bestD) {
        bestD = d;
        best = b.id;
      }
    }
    return best;
  }

  /** The 'smash' event: the mesh goes (the shards come from cryptFx3d). Returns its floor point (units) for the effects. */
  smash(id: number): THREE.Vector3 | null {
    const g = this.items.get(id);
    if (!g) return null;
    this.group.remove(g);
    this.items.delete(id);
    return new THREE.Vector3(g.position.x, 0.3, g.position.z);
  }

  /** 'head_off': the skull flies from the skeleton's neck (units) to where the rule put it. */
  headOff(enemyId: number, neck: THREE.Vector3 | null, x: number, y: number): void {
    this.headOn(enemyId);
    const g = skull();
    g.scale.setScalar(2.2);
    const to = new THREE.Vector3(x / U, 0.24, y / U);
    const from = neck ?? to.clone().setY(1.2);
    g.position.copy(from);
    this.group.add(g);
    this.heads.set(enemyId, { g, from, to, age: 0 });
  }

  /** 'head_on' (or the skeleton died): the loose skull goes. */
  headOn(enemyId: number): void {
    const h = this.heads.get(enemyId);
    if (!h) return;
    this.group.remove(h.g);
    this.heads.delete(enemyId);
  }

  /** A slime died: two little blobs hop apart and melt (look only). */
  slimeSplit(at: THREE.Vector3, reduced: boolean): void {
    if (reduced) return;
    for (const s of [-1, 1]) {
      const a = Math.random() * Math.PI;
      const m = new THREE.Mesh(GEO.blob, this.blobMat.clone());
      m.position.set(at.x, 0.12, at.z);
      this.group.add(m);
      this.blobs.push({ m, ox: at.x, oz: at.z, dx: Math.cos(a) * s * 0.7, dz: Math.sin(a) * s * 0.7, age: 0 });
    }
  }

  private showCard(on: boolean): void {
    if (on === this.cardOn) return;
    this.cardOn = on;
    this.card.hidden = !on;
  }

  /** Every frame: breakables show once their block was seen; the loose heads roll; the blobs hop; the gift card shows while the choice is open. */
  update(dt: number, t: number, r: DungeonRun, seen: ReadonlySet<number>, woken: boolean, sleepingHeads: ReadonlySet<number>): void {
    const cols = r.map.cols;
    for (const b of r.smash?.items ?? []) {
      const g = this.items.get(b.id);
      if (g) g.visible = seen.has(Math.floor(b.y / U) * cols + Math.floor(b.x / U));
    }
    for (const [id, h] of this.heads) {
      if (!sleepingHeads.has(id)) {
        this.headOn(id);
        continue;
      }
      h.age += dt;
      const k = Math.min(1, h.age / 0.35);
      h.g.position.lerpVectors(h.from, h.to, k);
      h.g.position.y = h.to.y + (h.from.y - h.to.y) * (1 - k) + Math.sin(k * Math.PI) * 0.4;
      // It rolls, then wobbles as if it looked around for its body.
      h.g.rotation.z = k < 1 ? k * 6 : Math.sin(t * 5) * 0.25;
      h.g.rotation.y = Math.sin(t * 2.3 + id) * 0.6;
    }
    for (let i = this.blobs.length - 1; i >= 0; i--) {
      const b = this.blobs[i]!;
      b.age += dt;
      const k = b.age / 0.6;
      b.m.position.set(b.ox + b.dx * Math.min(1, k), 0.12 + Math.abs(Math.sin(k * Math.PI * 2)) * 0.25 * (1 - k), b.oz + b.dz * Math.min(1, k));
      b.m.scale.set(1 + k * 0.4, Math.max(0.05, 1 - k), 1 + k * 0.4);
      (b.m.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - k);
      if (k >= 1) {
        this.group.remove(b.m);
        (b.m.material as THREE.Material).dispose();
        this.blobs.splice(i, 1);
      }
    }
    this.showCard(woken && landmarkChoiceOpen(r));
  }
}
