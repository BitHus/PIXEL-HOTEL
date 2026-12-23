// RARE BLOCKS 3D (blocks/rareBlockFx.ts = the look language): the emblems, pulse, night aura, motes and break sparks of rare, ultra rare
// and legendary blocks, on the land (realm/realmRares.ts scans the grid) and in rooms (blocks3d.ts). PHONE BUDGET: four instanced meshes
// for ALL rare blocks (emblem bars, aura shells, motes + sparks); the emblem matrices are written once per set(), a frame only rewrites the
// colours of the pulsing ones and the few motes. Draws only.
import * as THREE from 'three';
import { paletteColor, type PaletteName } from '@pixel-hotel/shared';
import { RARE_MOTE_RANGE, RARE_MOTES_MAX, RARE_VIEWS_MAX, rareFxOf, rarePulse, type RareEmblem, type RareFx } from './rareBlockFx.ts';

/** One rare block: its id and the bottom middle of its cube (world units). */
export interface RareSpot {
  id: string;
  x: number;
  y: number;
  z: number;
}

/** An emblem bar on a face: u across, v up (0..1 of the face, 0.5 = middle), w x h (of the face), in-plane turn, core colour or theme. */
type Bar = readonly [u: number, v: number, w: number, h: number, roll: number, core?: 1];

const EMBLEMS: Readonly<Record<RareEmblem, readonly Bar[]>> = {
  // a glowing crack zig-zags down the face, a hot core in its middle
  cracks: [[-0.12, 0.8, 0.06, 0.24, 0.55], [0.02, 0.6, 0.06, 0.26, -0.6], [-0.08, 0.38, 0.06, 0.24, 0.5], [0.08, 0.17, 0.06, 0.2, -0.5], [0.02, 0.6, 0.03, 0.14, -0.6, 1], [0.22, 0.48, 0.04, 0.14, 1.1]],
  flake: [[0, 0.5, 0.05, 0.44, 0], [0, 0.5, 0.05, 0.44, Math.PI / 3], [0, 0.5, 0.05, 0.44, -Math.PI / 3], [0, 0.5, 0.09, 0.09, Math.PI / 4, 1]],
  facets: [[-0.1, 0.6, 0.04, 0.3, 0.6], [0.1, 0.6, 0.04, 0.3, -0.6], [-0.1, 0.4, 0.04, 0.3, -0.6], [0.1, 0.4, 0.04, 0.3, 0.6], [0, 0.5, 0.1, 0.1, Math.PI / 4, 1]],
  glyph: [[0, 0.5, 0.05, 0.46, 0], [-0.1, 0.62, 0.05, 0.22, 0.8], [0.1, 0.38, 0.05, 0.22, 0.8], [0, 0.82, 0.07, 0.07, Math.PI / 4, 1]],
  rivets: [[-0.36, 0.86, 0.08, 0.08, 0], [0.36, 0.86, 0.08, 0.08, 0], [-0.36, 0.14, 0.08, 0.08, 0], [0.36, 0.14, 0.08, 0.08, 0], [-0.33, 0.83, 0.03, 0.03, 0, 1]],
  vein: [[-0.05, 0.5, 0.035, 0.8, 0.5], [0.12, 0.62, 0.03, 0.3, -0.4], [-0.05, 0.5, 0.06, 0.06, 0.5, 1]],
  bubble: [[0.08, 0.55, 0.16, 0.16, Math.PI / 4], [0.05, 0.58, 0.05, 0.05, 0, 1], [-0.18, 0.3, 0.08, 0.08, Math.PI / 4]],
  moss: [[-0.3, 0.88, 0.07, 0.22, 0], [-0.05, 0.85, 0.07, 0.3, 0], [0.24, 0.9, 0.07, 0.18, 0], [-0.05, 0.72, 0.05, 0.05, 0, 1]],
  star: [[0, 0.5, 0.06, 0.36, 0], [0, 0.5, 0.36, 0.06, 0], [0, 0.5, 0.05, 0.2, Math.PI / 4], [0, 0.5, 0.05, 0.2, -Math.PI / 4], [0, 0.5, 0.08, 0.08, Math.PI / 4, 1]],
  glint: [[-0.28, 0.78, 0.04, 0.16, Math.PI / 4], [-0.28, 0.78, 0.04, 0.16, -Math.PI / 4]],
};

const unit = new THREE.BoxGeometry(1, 1, 1);
/** Emblem bars are flat quads on the face (2 triangles each, the camera never sees their back). */
const quad = new THREE.PlaneGeometry(1, 1);
const moteGeo = new THREE.OctahedronGeometry(0.06, 0);
const UP = new THREE.Vector3(0, 1, 0);
const col = (n: PaletteName): THREE.Color => new THREE.Color(paletteColor(n));

/** B7: whether the block at this spot wears its little glint (a fixed third of the cells). */
export function glintsAt(s: { x: number; y: number; z: number }): boolean {
  const h = Math.sin(Math.floor(s.x) * 12.9898 + Math.floor(s.y) * 37.719 + Math.floor(s.z) * 78.233) * 43758.5453;
  return h - Math.floor(h) < 1 / 3;
}

interface View {
  spot: RareSpot;
  fx: RareFx;
  /** First emblem instance and how many. */
  e0: number;
  en: number;
  /** Aura instance (-1 = none). */
  aura: number;
  /** Next mote time (s). */
  next: number;
}

interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  c: THREE.Color;
  kind: 'embers' | 'flakes' | 'sparks' | 'motes' | 'burst';
}

export class RareBlocks3d {
  readonly group = new THREE.Group();
  private emblems: THREE.InstancedMesh;
  private auras: THREE.InstancedMesh;
  private readonly motes: THREE.InstancedMesh;
  private readonly emblemMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  /** B7: drawn from its inside only, so the aura is a rim of light round the block and never a veil over its face. */
  private readonly auraMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide });
  private readonly moteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private views: View[] = [];
  /** The emblem colours (theme / core) of each emblem instance, for the pulse. */
  private baseCols: THREE.Color[] = [];
  private readonly live: Mote[] = [];
  private night = 0;
  private readonly m = new THREE.Matrix4();
  private readonly m2 = new THREE.Matrix4();
  private readonly c = new THREE.Color();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private key = '';

  /** The night aura shells (the icon bake turns them off: a baked icon shows only the emblems). */
  set showAura(on: boolean) {
    this.auras.visible = on;
  }

  /** `size` = the cube's edge (1 on the land, BLOCK_W in rooms). */
  constructor(parent: THREE.Object3D, private readonly size = 1) {
    this.group.name = 'rareBlocks';
    parent.add(this.group);
    this.emblems = this.make(quad, this.emblemMat, 64);
    this.auras = this.make(unit, this.auraMat, 16);
    this.motes = this.make(moteGeo, this.moteMat, RARE_MOTES_MAX + 48);
  }

  private make(geo: THREE.BufferGeometry, mat: THREE.Material, cap: number): THREE.InstancedMesh {
    const im = new THREE.InstancedMesh(geo, mat, cap);
    im.count = 0;
    im.frustumCulled = false;
    im.castShadow = false;
    im.receiveShadow = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.setColorAt(0, new THREE.Color(1, 1, 1));
    this.group.add(im);
    return im;
  }

  private grow(im: THREE.InstancedMesh, need: number): THREE.InstancedMesh {
    if (im.instanceMatrix.count >= need) return im;
    const cap = 2 ** Math.ceil(Math.log2(need));
    this.group.remove(im);
    im.dispose();
    return this.make(im.geometry, im.material as THREE.Material, cap);
  }

  /** The rare blocks shown now (the nearest RARE_VIEWS_MAX to `near`, when given). Rewrites only when the list changed. */
  set(spots: readonly RareSpot[], near?: { x: number; z: number }): void {
    let list = spots.filter((s) => rareFxOf(s.id) !== null);
    if (list.length > RARE_VIEWS_MAX && near) list = [...list].sort((a, b) => (a.x - near.x) ** 2 + (a.z - near.z) ** 2 - ((b.x - near.x) ** 2 + (b.z - near.z) ** 2)).slice(0, RARE_VIEWS_MAX);
    else list = list.slice(0, RARE_VIEWS_MAX);
    const key = list.map((s) => `${s.id}@${s.x},${s.y},${s.z}`).join('|');
    if (key === this.key) return;
    this.key = key;
    const views: View[] = [];
    let bars = 0;
    let auras = 0;
    for (const spot of list) {
      const fx = rareFxOf(spot.id)!;
      // four sides and the top; B7: a glint only on one block in three, so a wall of rare stone sparkles here and there and is not stitched
      const n = fx.emblem === 'glint' && !glintsAt(spot) ? 0 : EMBLEMS[fx.emblem].length * 5;
      views.push({ spot, fx, e0: bars, en: n, aura: fx.halo ? auras++ : -1, next: 0 });
      bars += n;
    }
    this.emblems = this.grow(this.emblems, Math.max(1, bars));
    const auraOn = this.auras.visible;
    this.auras = this.grow(this.auras, Math.max(1, auras));
    this.auras.visible = auraOn;
    this.baseCols = new Array<THREE.Color>(bars);
    const S = this.size;
    for (const v of views) {
      const { x, y, z } = v.spot;
      const theme = col(v.fx.theme);
      const core = col(v.fx.core);
      let i = v.e0;
      if (v.en) for (let face = 0; face < 5; face++) {
        for (const [u, h0, w, h, roll, isCore] of EMBLEMS[v.fx.emblem]) {
          // face space: x across, y up the face, z out of it (the top: y across its depth)
          this.m.makeTranslation(x, y + S / 2, z);
          if (face < 4) this.m.multiply(this.m2.makeRotationY((face * Math.PI) / 2)).multiply(this.m2.makeTranslation(u * S, (h0 - 0.5) * S, S / 2 + 0.006));
          else this.m.multiply(this.m2.makeRotationX(-Math.PI / 2)).multiply(this.m2.makeTranslation(u * S, (h0 - 0.5) * S, S / 2 + 0.006));
          this.m.multiply(this.m2.makeRotationZ(roll)).multiply(this.m2.makeScale(w * S, h * S, 1));
          this.emblems.setMatrixAt(i, this.m);
          const base = isCore ? core : theme;
          this.baseCols[i] = base;
          this.c.copy(base).multiplyScalar(rarePulse(v.fx, 0, x, z));
          this.emblems.setColorAt(i, this.c);
          i++;
        }
      }
      if (v.aura >= 0) {
        this.v.set(x, y + S / 2, z);
        this.s.setScalar(S * 1.07);
        this.m.compose(this.v, this.q.identity(), this.s);
        this.auras.setMatrixAt(v.aura, this.m);
      }
    }
    this.views = views;
    this.emblems.count = bars;
    this.auras.count = auras;
    this.emblems.instanceMatrix.needsUpdate = true;
    this.auras.instanceMatrix.needsUpdate = true;
    if (this.emblems.instanceColor) this.emblems.instanceColor.needsUpdate = true;
    this.paintAuras(0);
  }

  private paintAuras(t: number): void {
    for (const v of this.views) {
      if (v.aura < 0) continue;
      this.c.set(paletteColor(v.fx.auraColor));
      if (v.fx.rank === 'legendary') this.c.setHSL((t * 0.08 + v.spot.x * 0.05) % 1, 0.85, 0.6);
      // the aura is a light by night, a faint breath by day
      const k = (0.02 + 0.1 * this.night) * (v.fx.pulseHz > 0 ? rarePulse(v.fx, t, v.spot.x, v.spot.z) : 0.85);
      this.auras.setColorAt(v.aura, this.c.multiplyScalar(k));
    }
    if (this.auras.instanceColor) this.auras.instanceColor.needsUpdate = true;
  }

  /** A rare block broke here: sparks in its rank colour and its theme colour. */
  burst(x: number, y: number, z: number, id: string): void {
    const fx = rareFxOf(id);
    if (!fx) return;
    const rank = col(fx.auraColor);
    const theme = col(fx.theme);
    for (let i = 0; i < fx.burst; i++) {
      const a = (i / fx.burst) * Math.PI * 2 + Math.random() * 0.4;
      const sp = 1.4 + Math.random() * 1.2;
      this.push({ x, y: y + this.size / 2, z, vx: Math.cos(a) * sp, vy: 2.2 + Math.random() * 1.6, vz: Math.sin(a) * sp, age: 0, life: 0.75, c: i % 2 ? rank : theme, kind: 'burst' }, true);
    }
  }

  private push(m: Mote, force = false): void {
    if (this.live.length >= RARE_MOTES_MAX + (force ? 48 : 0)) {
      if (!force) return;
      this.live.shift();
    }
    this.live.push(m);
  }

  /** Every frame: pulses, aura, motes near the avatar. `night` = it is night on the land (rooms: false); reduced = no motes. */
  update(dt: number, t: number, near: { x: number; y: number; z: number } | null, night = false, reduced = false): void {
    this.night += ((night ? 1 : 0) - this.night) * Math.min(1, dt * 1.5);
    let pulsed = false;
    for (const v of this.views) {
      if (v.fx.pulseHz === 0) continue;
      const k = rarePulse(v.fx, t, v.spot.x, v.spot.z) * (1 + 0.25 * this.night);
      for (let i = v.e0; i < v.e0 + v.en; i++) this.emblems.setColorAt(i, this.c.copy(this.baseCols[i]!).multiplyScalar(k));
      pulsed = true;
      // motes from the blocks near the avatar
      // (near = null: a room, small enough that every rare block may give off motes)
      if (reduced || v.fx.motes === 'none' || t < v.next) continue;
      if (near && (v.spot.x - near.x) ** 2 + (v.spot.z - near.z) ** 2 > RARE_MOTE_RANGE ** 2) continue;
      v.next = t + (v.fx.motes === 'embers' ? 0.35 : 0.6) + Math.random() * 0.4;
      const S = this.size;
      const kind = v.fx.motes;
      const ox = (Math.random() - 0.5) * S * 0.9;
      const oz = (Math.random() - 0.5) * S * 0.9;
      const c = kind === 'sparks' ? (Math.random() < 0.5 ? col(v.fx.auraColor) : col('white')) : col(v.fx.theme);
      if (kind === 'embers') this.push({ x: v.spot.x + ox, y: v.spot.y + S, z: v.spot.z + oz, vx: 0, vy: 0.45 + Math.random() * 0.25, vz: 0, age: 0, life: 1.8, c, kind });
      else if (kind === 'flakes') this.push({ x: v.spot.x + ox, y: v.spot.y + S * 1.6, z: v.spot.z + oz, vx: 0.1, vy: -0.25, vz: 0, age: 0, life: 2.2, c, kind });
      else this.push({ x: v.spot.x + (Math.random() < 0.5 ? -0.5 : 0.5) * S, y: v.spot.y + S * (0.3 + Math.random() * 0.8), z: v.spot.z + (Math.random() < 0.5 ? -0.5 : 0.5) * S, vx: 0, vy: 0.05, vz: 0, age: 0, life: 0.9, c, kind });
    }
    if (pulsed && this.emblems.instanceColor) this.emblems.instanceColor.needsUpdate = true;
    this.paintAuras(t);
    // motes and sparks
    let n = 0;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const m = this.live[i]!;
      m.age += dt;
      if (m.age >= m.life) {
        this.live.splice(i, 1);
        continue;
      }
      if (m.kind === 'burst') m.vy -= 9 * dt;
      if (m.kind === 'embers') m.vx = Math.sin(t * 2.3 + m.y * 3) * 0.18;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
    }
    for (const m of this.live) {
      const k = m.age / m.life;
      // embers shrink and cool, sparks twinkle in and out, flakes fade
      const sc = m.kind === 'sparks' ? Math.sin(k * Math.PI) * 1.4 : m.kind === 'burst' ? 1.2 * (1 - k) : 1 - k * 0.7;
      this.v.set(m.x, m.y, m.z);
      this.s.setScalar(Math.max(0.01, sc * this.size));
      this.q.setFromAxisAngle(UP, t * 3 + m.x);
      this.m.compose(this.v, this.q, this.s);
      this.motes.setMatrixAt(n, this.m);
      this.motes.setColorAt(n, this.c.copy(m.c).multiplyScalar(m.kind === 'embers' ? 1.2 - k * 0.6 : 1));
      n++;
    }
    this.motes.count = n;
    if (n > 0) {
      this.motes.instanceMatrix.needsUpdate = true;
      if (this.motes.instanceColor) this.motes.instanceColor.needsUpdate = true;
    }
  }

  /** Rare blocks shown, emblem bars, motes alive, triangles and draw calls this layer adds (perf, e2e). */
  stats(): { blocks: number; bars: number; motes: number; tris: number; calls: number } {
    return { blocks: this.views.length, bars: this.emblems.count, motes: this.motes.count, tris: this.emblems.count * 2 + (this.auras.visible ? this.auras.count * 12 : 0) + this.motes.count * 8, calls: (this.emblems.count > 0 ? 1 : 0) + (this.auras.count > 0 ? 1 : 0) + (this.motes.count > 0 ? 1 : 0) };
  }

  dispose(): void {
    for (const im of [this.emblems, this.auras, this.motes]) im.dispose();
    this.group.removeFromParent();
  }
}
