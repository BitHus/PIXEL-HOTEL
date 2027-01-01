// D2 CRYPT LIFE in 3D (shared dungeon/cryptLife.ts holds every rule; this file only draws and asks): the floor's breakables (crate,
// urn, skull pile: a few plain meshes each, seen once the fog showed their block), the skeleton's lost head rolling on the floor until
// it is put back on, the slime's two little blobs that hop apart when it dies (look only), and the landmark's gift card (two buttons;
// the choice is the GameAPI input 'landmark'). Placeholder shapes in palette colours: the artist may replace the look, the hooks stay.
import * as THREE from 'three';
import { DUNGEON_BLOCK, landmarkChoiceOpen, type Breakable, type DungeonRun, type LandmarkPick } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { hex } from '../kit.ts';
import { skullEyes, skullGeo, skullMat } from '../models/skull.ts';
import type { BurstStyle } from './cryptFx3d.ts';
import { propSink } from './propFade3d.ts';
import './cryptLife3d.css';

const U = DUNGEON_BLOCK;
/** Finger slack for tapping a breakable (CSS px). */
export const SMASH_TAP_PX = 36;

/**
 * T15-1: a press that started on a breakable breaks it on release when it was a tap OR the finger still rests on that same breakable
 * (a held press used to do nothing: a hold is not a tap). A press dragged off it does nothing (that finger meant something else).
 */
export function smashOnRelease(tap: boolean, pressedId: number, underId: number | null): boolean {
  return tap || underId === pressedId;
}

const mat = (c: string): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0 });
const MATS = {
  // ART 14 DEC: the breakables read apart from the solid decor at a glance: pale weathered wood (the decor crate is oak / walnut
  // with iron caps), and every breakable shows EMBER CRACKS (one shared warm glow material, slow pulse) as if something
  // glints inside. The rolling lost head keeps dark eyes (it is not a thing to smash).
  wood: mat(hex('sand')),
  plank: mat(hex('tan')),
  dark: mat(hex('walnut')),
  clay: mat(hex('clay')),
  rim: mat(hex('rust')),
  bone: mat(hex('cream')),
  hole: mat(hex('outline')),
  glow: new THREE.MeshStandardMaterial({ color: hex('gold'), emissive: hex('orange'), emissiveIntensity: 0.6, roughness: 0.6, metalness: 0 }),
  // D11 D2-ART: a faint warm RIM round the body (a back-face shell, fog off) so a breakable reads in the dark beside the solid decor.
  rimGlow: new THREE.MeshBasicMaterial({ color: hex('butter'), side: THREE.BackSide, transparent: true, opacity: 0.3, depthWrite: false, fog: false }),
};
/** C2: one in the way of a fight sinks this far (units; propFade3d.ts); its top still shows. */
const SINK = 0.26;
/** D11 D2-ART: the rim shell's size against the piece it wraps. */
const RIM_SCALE = 1.14;
/** D11 D2-ART: a breakable leans this much (rad, at most; seeded by id) and rattles for RATTLE_S every RATTLE_EVERY_S (as if something
 *  stirs inside); the break POPs (swells, squashes) for POP_S while the shards fly. */
const LEAN_MAX = 0.13;
const RATTLE_EVERY_S = 3.6;
const RATTLE_S = 0.32;
const POP_S = 0.12;
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  belly: new THREE.SphereGeometry(0.2, 8, 6),
  neck: new THREE.CylinderGeometry(0.1, 0.13, 0.12, 8, 1, true),
  rim: new THREE.CylinderGeometry(0.12, 0.11, 0.05, 8),
  mouth: new THREE.CylinderGeometry(0.085, 0.085, 0.004, 8),
  band: new THREE.CylinderGeometry(0.205, 0.205, 0.035, 8, 1, true),
  skull: skullGeo('far', 0.12).translate(0, -0.12, 0),
  bone: new THREE.CylinderGeometry(0.025, 0.025, 0.34, 5),
  knob: new THREE.SphereGeometry(0.04, 5, 3),
  blob: new THREE.SphereGeometry(0.16, 8, 6),
};
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shard colours of a breakable (cryptFx3d kill tones). */
export const SMASH_TONES: Record<Breakable['kind'], readonly [string, string]> = {
  crate: [hex('sand'), hex('orange')],
  urn: [hex('clay'), hex('orange')],
  skulls: [hex('cream'), hex('orange')],
};

/** D11 D2-ART: how each breakable bursts (cryptFx3d kill style): the crate throws splinters, all three puff dust of their own colour. */
export const SMASH_BURST: Record<Breakable['kind'], BurstStyle> = {
  crate: { splinters: true, count: 12, dust: hex('tan') },
  urn: { splinters: false, count: 11, dust: hex('clay') },
  skulls: { splinters: false, count: 10, dust: hex('silver') },
};

/** D11 D2-ART: the seeded lean of breakable `id` (rad round x and z, each within LEAN_MAX; never upright). Pure. */
export function leanOf(id: number): { x: number; z: number } {
  const a = ((id * 2.399963) % (Math.PI * 2)) + 0.4;
  return { x: Math.cos(a) * LEAN_MAX, z: Math.sin(a) * LEAN_MAX };
}

/** D11 D2-ART: the rattle angle at time t (s) of breakable `id`: 0 most of the time, a short damped shake every RATTLE_EVERY_S. Pure. */
export function rattleAt(id: number, t: number): number {
  const k = (t + id * 1.37) % RATTLE_EVERY_S;
  if (k > RATTLE_S) return 0;
  return Math.sin((k / RATTLE_S) * Math.PI * 5) * 0.09 * (1 - k / RATTLE_S);
}

const addRim = (m: THREE.Mesh): void => rim(m);

/** The rim shell of a body piece (same geometry, a little larger, back faces only). */
function rim(m: THREE.Mesh): void {
  const shell = new THREE.Mesh(m.geometry, MATS.rimGlow);
  shell.scale.setScalar(RIM_SCALE);
  shell.renderOrder = -1;
  m.add(shell);
}

/** A box from the shared unit box: size, centre, optional turn (z = roll in the face plane, y = yaw). */
function box(g: THREE.Object3D, m: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, rz = 0, ry = 0): THREE.Mesh {
  const b = new THREE.Mesh(GEO.box, m);
  b.scale.set(sx, sy, sz);
  b.position.set(x, y, z);
  b.rotation.set(0, ry, rz, 'YXZ');
  g.add(b);
  return b;
}

/** An ember crack on a face: a dark gash with a glowing core, from (x1, y1) to (x2, y2) in the face plane at depth z. */
function crack(g: THREE.Object3D, x1: number, y1: number, x2: number, y2: number, z: number, ry = 0, w = 0.035): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const rz = Math.atan2(y2 - y1, x2 - x1);
  const p = new THREE.Group();
  p.position.set((x1 + x2) / 2, (y1 + y2) / 2, z);
  p.rotation.y = ry;
  box(p, MATS.hole, len + 0.02, w, 0.012, 0, 0, 0, rz);
  box(p, MATS.glow, len - 0.01, w * 0.45, 0.012, 0, 0, 0.004, rz);
  g.add(p);
}

function skull(glow = false): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Mesh(GEO.skull, skullMat);
  g.add(s);
  if (glow) skullEyes(g, 0, -0.12, 0, 0.12, MATS.glow);
  return g;
}

function buildBreakable(kind: Breakable['kind']): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'crate') {
    // A rickety crate: pale planks, a broken lid plank sprung up, an ember X splitting the front.
    const W = 0.4;
    const H = 0.34;
    rim(box(g, MATS.wood, W, H, W, 0, H / 2, 0));
    for (const y of [0.11, 0.23]) {
      box(g, MATS.dark, W + 0.004, 0.012, W + 0.004, 0, y, 0); // plank seams all round
    }
    box(g, MATS.plank, W + 0.02, 0.04, 0.12, 0, H + 0.02, -0.13); // lid planks: back one flat
    box(g, MATS.plank, W + 0.02, 0.04, 0.12, 0, H + 0.02, 0.0);
    const sprung = box(g, MATS.plank, W * 0.7, 0.04, 0.12, 0.08, H + 0.06, 0.14, 0.35); // the front plank snapped and sprung
    sprung.rotation.x = -0.25;
    crack(g, -0.13, 0.06, 0.12, 0.29, W / 2 + 0.006);
    crack(g, 0.12, 0.07, -0.1, 0.27, W / 2 + 0.006);
  } else if (kind === 'urn') {
    // A sealed burial urn: a wax-red band round its belly, a glowing zig-zag crack up the front, a chipped rim.
    const belly = new THREE.Mesh(GEO.belly, MATS.clay);
    belly.position.y = 0.2;
    belly.scale.set(1, 1.1, 1);
    const neck = new THREE.Mesh(GEO.neck, MATS.clay);
    neck.position.y = 0.4;
    const rim = new THREE.Mesh(GEO.rim, MATS.rim);
    rim.position.y = 0.47;
    rim.rotation.z = 0.12; // knocked a little askew
    const band = new THREE.Mesh(GEO.band, MATS.rim);
    band.position.y = 0.27;
    band.scale.set(0.93, 1, 0.93);
    const mouth = new THREE.Mesh(GEO.mouth, MATS.hole);
    mouth.position.set(0, 0.026, 0);
    rim.add(mouth); // the dark open mouth on top of the rim
    g.add(belly, neck, rim, band);
    addRim(belly);
    box(g, MATS.hole, 0.05, 0.03, 0.05, 0.09, 0.48, 0.07, 0, 0.6); // the chip out of the rim
    const zig: [number, number][] = [[-0.02, 0.38], [0.04, 0.3], [-0.03, 0.22], [0.035, 0.13], [0, 0.06]];
    for (let i = 0; i < zig.length - 1; i++) {
      const [x1, y1] = zig[i]!;
      const [x2, y2] = zig[i + 1]!;
      const yy = ((y1 + y2) / 2 - 0.2) / 1.1;
      const xx = (x1 + x2) / 2;
      const z = Math.sqrt(Math.max(0, 0.2 * 0.2 - xx * xx - yy * yy)) + 0.004;
      crack(g, x1, y1, x2, y2, z, Math.atan2(xx, z), 0.03);
    }
  } else {
    // A heap of three skulls on crossed bones; their eyes glint like embers.
    for (const [x, rz] of [[-0.03, 0.5], [0.03, -0.5]] as const) {
      const b = new THREE.Mesh(GEO.bone, MATS.bone);
      b.position.set(x, 0.03, -0.06);
      b.rotation.set(0, rz, Math.PI / 2, 'YXZ'); // lying flat, the two crossed
      g.add(b);
    }
    for (const [x, z] of [[-0.17, -0.1], [0.17, 0.0]] as const) {
      const k = new THREE.Mesh(GEO.knob, MATS.bone);
      k.position.set(x, 0.03, z);
      g.add(k);
    }
    const spots: [number, number, number, number][] = [[-0.12, 0.12, 0.03, 0.3], [0.12, 0.12, -0.01, -0.4], [0, 0.3, 0, 0.1]];
    for (const [x, y, z, ry] of spots) {
      const s = skull(true);
      addRim(s.children[0] as THREE.Mesh);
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
  /** D11 D2-ART: breakables that just broke: they pop (swell, squash) for POP_S, then go. */
  private readonly pops: { g: THREE.Group; age: number }[] = [];
  private readonly blobMat = new THREE.MeshStandardMaterial({ color: hex('lime'), roughness: 0.5, transparent: true });
  private readonly card: HTMLElement;
  private cardOn = false;

  constructor(scene: THREE.Object3D, ui: HTMLElement, hooks: LifeCardHooks) {
    scene.add(this.group);
    this.card = el('div', 'ui-panel crypt3d-gift');
    const row = el('div', 'crypt3d-gift-row');
    // ART 14 DEC: a carved-stone card with a candle-warm title, an ember rule and two option tiles, each with the game's own icon
    // (heart = rest, armor = ward) and its own one-line effect (the old shared line split in two). Buttons and hooks unchanged.
    const opt = (label: string, icon: 'heart' | 'armor', note: string, pick: LandmarkPick): HTMLButtonElement => {
      const b = textButton('', () => hooks.pick(pick), 'crypt3d-gift-btn');
      const sign = el('span', 'crypt3d-gift-sign');
      sign.append(pixelIcon(icon));
      b.append(sign, el('span', 'crypt3d-gift-label', label), el('span', 'crypt3d-gift-note', note));
      b.setAttribute('aria-label', `${label}: ${note}`);
      return b;
    };
    row.append(opt('Rest a while', 'heart', 'Heals a little', 'rest'), opt('Take the ward', 'armor', 'Blocks one blow', 'ward'));
    this.card.append(el('div', 'crypt3d-gift-title', 'The old stones offer a gift'), el('div', 'crypt3d-gift-rule'), el('div', 'crypt3d-gift-line', 'Choose one.'), row);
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
      // D11 D2-ART: it leans a little (a breakable is never stood square like the solid decor) and rattles now and then.
      const lean = leanOf(b.id);
      g.rotation.set(lean.x, ((b.id * 1.7) % 1) - 0.5, lean.z, 'YXZ');
      g.userData.lean = lean;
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
    for (const p of this.pops) this.group.remove(p.g);
    this.pops.length = 0;
    this.showCard(false);
  }

  modelOf(id: number): THREE.Object3D | null {
    return this.items.get(id) ?? null;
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
    this.items.delete(id);
    // D11 D2-ART: it POPS (a quick swell and squash) while the splinters fly, then it is gone (reduced motion: gone at once).
    if (REDUCED) this.group.remove(g);
    else this.pops.push({ g, age: 0 });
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
  update(dt: number, t: number, r: DungeonRun, seen: ReadonlySet<number>, woken: boolean, sleepingHeads: ReadonlySet<number>, calm = true): void {
    const cols = r.map.cols;
    // The ember cracks breathe slowly (one shared material, no cost per item); held still under reduced motion.
    MATS.glow.emissiveIntensity = REDUCED ? 0.6 : 0.55 + Math.sin(t * 2.4) * 0.25;
    for (const b of r.smash?.items ?? []) {
      const g = this.items.get(b.id);
      if (!g) continue;
      g.visible = seen.has(Math.floor(b.y / U) * cols + Math.floor(b.x / U));
      g.position.y = -SINK * propSink(b.x / U, b.y / U);
      const lean = g.userData.lean as { x: number; z: number } | undefined;
      if (lean && !REDUCED) g.rotation.z = lean.z + rattleAt(b.id, t);
    }
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]!;
      p.age += dt;
      const k = p.age / POP_S;
      if (k >= 1) {
        this.group.remove(p.g);
        this.pops.splice(i, 1);
        continue;
      }
      const s = 1.25 * (1 + Math.sin(k * Math.PI) * 0.3);
      p.g.scale.set(s, 1.25 * (1 - k * 0.85), s);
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
    this.showCard(calm && woken && landmarkChoiceOpen(r)); // C3: no card over a fight
  }
}
