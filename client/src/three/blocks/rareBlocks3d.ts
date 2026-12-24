// RARE BLOCKS 3D (blocks/rareBlockFx.ts = the look language): the aura, motes, break sparks and the legendary crown of shards of rare,
// ultra rare and legendary blocks, on the land (realm/realmRares.ts scans the grid) and in rooms (blocks3d.ts). Their mark and their light
// are in the baked face. PHONE BUDGET: three instanced meshes for ALL rare blocks (crowns, aura shells, motes + sparks). Draws only.
import * as THREE from 'three';
import { paletteColor, type PaletteName } from '@pixel-hotel/shared';
import { RARE_MOTE_RANGE, RARE_MOTES_MAX, RARE_VIEWS_MAX, rareFxOf, rarePulse, type RareFx } from './rareBlockFx.ts';

/** One rare block: its id and the bottom middle of its cube (world units). */
export interface RareSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Nothing stands on it: a legendary block then wears its crown of shards. */
  open?: boolean;
}

const unit = new THREE.BoxGeometry(1, 1, 1);
/** The crown of a legendary block: a tall shard over its middle and two small ones that circle it (24 triangles, a tone per facet). */
export const SHARD_TRIS = 24;
function shardGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], tone: number[] = [];
  for (const [cx, cy, r, h] of [[0, 0, 0.13, 0.25], [0.31, -0.08, 0.06, 0.12], [-0.31, -0.08, 0.06, 0.12]] as const)
    for (let i = 0; i < 4; i++) for (const up of [1, -1]) {
      const p = (k: number): [number, number, number] => [cx + Math.cos((k * Math.PI) / 2) * r, cy, Math.sin((k * Math.PI) / 2) * r];
      const tri = [[cx, cy + h * up, 0] as [number, number, number], ...(up > 0 ? [p(i + 1), p(i)] : [p(i), p(i + 1)])];
      const t = (up > 0 ? 1 : 0.72) * [1, 0.8, 0.6, 0.9][i]!;
      for (const v of tri) { pos.push(...v); tone.push(t, t, t); }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
  return g;
}
const shardGeo = shardGeometry();
const moteGeo = new THREE.OctahedronGeometry(0.06, 0);
const UP = new THREE.Vector3(0, 1, 0);
const col = (n: PaletteName): THREE.Color => new THREE.Color(paletteColor(n));

interface View {
  spot: RareSpot;
  fx: RareFx;
  /** Its crown of shards (-1 = none). */
  shard: number;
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
  private shards: THREE.InstancedMesh;
  private auras: THREE.InstancedMesh;
  private readonly motes: THREE.InstancedMesh;
  /** Unlit: the shards are light themselves, by day and by night. */
  private readonly shardMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
  /** B7: drawn from its inside only, so the aura is a rim of light round the block and never a veil over its face. */
  private readonly auraMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide });
  private readonly moteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private views: View[] = [];
  private readonly live: Mote[] = [];
  private night = 0;
  private readonly m = new THREE.Matrix4();
  private readonly m2 = new THREE.Matrix4();
  private readonly c = new THREE.Color();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private key = '';

  /** The night aura shells (the icon bake turns them off). */
  set showAura(on: boolean) {
    this.auras.visible = on;
  }

  /** `size` = the cube's edge (1 on the land, BLOCK_W in rooms). */
  constructor(parent: THREE.Object3D, private readonly size = 1) {
    this.group.name = 'rareBlocks';
    parent.add(this.group);
    this.shards = this.make(shardGeo, this.shardMat, 16);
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
    const key = list.map((s) => `${s.id}@${s.x},${s.y},${s.z}${s.open ? '^' : ''}`).join('|');
    if (key === this.key) return;
    this.key = key;
    const views: View[] = [];
    let shards = 0;
    let auras = 0;
    // blocks of one kind side by side (the land) wear ONE rim of light round the group, not one each: whole boxes, as large as they go
    const kin = new Map(this.size === 1 ? list.map((s) => [`${s.id}@${s.x},${s.y},${s.z}`, s] as const) : []);
    const taken = new Set<RareSpot>();
    const span = new Map<RareSpot, [number, number, number]>();
    for (const s of list) {
      if (taken.has(s)) continue;
      const n: [number, number, number] = [1, 1, 1];
      const cells = (from: readonly number[], to: readonly number[]): RareSpot[] | null => {
        const got: RareSpot[] = [];
        for (let i = from[0]!; i < to[0]!; i++) for (let j = from[1]!; j < to[1]!; j++) for (let k = from[2]!; k < to[2]!; k++) {
          const o = i + j + k === 0 ? s : kin.get(`${s.id}@${s.x + i},${s.y + j},${s.z + k}`);
          if (!o || taken.has(o)) return null;
          got.push(o);
        }
        return got;
      };
      for (const a of [0, 2, 1]) for (;;) {
        const from = [0, 0, 0], to = [...n];
        from[a] = n[a]!;
        to[a] = n[a]! + 1;
        if (!cells(from, to)) break;
        n[a]!++;
      }
      for (const o of cells([0, 0, 0], n) ?? [s]) taken.add(o);
      span.set(s, n);
    }
    for (const spot of list) {
      const fx = rareFxOf(spot.id)!;
      views.push({ spot, fx, shard: fx.rank === 'legendary' && spot.open ? shards++ : -1, aura: fx.halo && span.has(spot) ? auras++ : -1, next: 0 });
    }
    this.shards = this.grow(this.shards, Math.max(1, shards));
    const auraOn = this.auras.visible;
    this.auras = this.grow(this.auras, Math.max(1, auras));
    this.auras.visible = auraOn;
    const S = this.size;
    for (const v of views) {
      const { x, y, z } = v.spot;
      if (v.aura >= 0) {
        const [nx, ny, nz] = span.get(v.spot)!;
        this.v.set(x + (nx - 1) / 2, y + S / 2 + (ny - 1) / 2, z + (nz - 1) / 2);
        this.s.set(nx - 1 + S * 1.07, ny - 1 + S * 1.07, nz - 1 + S * 1.07);
        this.m.compose(this.v, this.q.identity(), this.s);
        this.auras.setMatrixAt(v.aura, this.m);
      }
    }
    this.views = views;
    this.shards.count = shards;
    this.auras.count = auras;
    this.auras.instanceMatrix.needsUpdate = true;
    this.paintAuras(0);
    this.turnShards(0, true);
  }

  /** The crowns: they turn, float up and down a little and breathe with the block's light. */
  private turnShards(t: number, still: boolean): void {
    if (this.shards.count === 0) return;
    const S = this.size;
    for (const v of this.views) {
      if (v.shard < 0) continue;
      const ph = v.spot.x * 1.7 + v.spot.z * 2.3;
      this.v.set(v.spot.x, v.spot.y + S * (1.37 + (still ? 0 : Math.sin(t * 1.6 + ph) * 0.035)), v.spot.z);
      this.q.setFromAxisAngle(UP, ph + (still ? 0 : t * 0.8));
      this.m.compose(this.v, this.q, this.s.setScalar(S));
      this.shards.setMatrixAt(v.shard, this.m);
      this.c.copy(col(v.fx.theme)).multiplyScalar(0.8 + 0.4 * rarePulse(v.fx, t, v.spot.x, v.spot.z));
      this.shards.setColorAt(v.shard, this.c);
    }
    this.shards.instanceMatrix.needsUpdate = true;
    if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;
  }

  private paintAuras(t: number): void {
    for (const v of this.views) {
      if (v.aura < 0) continue;
      this.c.set(paletteColor(v.fx.auraColor));
      if (v.fx.rank === 'legendary') this.c.setHSL((t * 0.08 + v.spot.x * 0.05) % 1, 0.85, 0.6);
      // the aura is a light by night, a faint breath by day
      const k = (v.fx.rank === 'legendary' ? 0.05 + 0.1 * this.night : 0.05 + 0.08 * this.night) * (v.fx.pulseHz > 0 ? rarePulse(v.fx, t, v.spot.x, v.spot.z) : 0.85);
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
    for (const v of this.views) {
      if (v.fx.pulseHz === 0) continue;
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
    this.turnShards(t, reduced);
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

  /** Rare blocks shown, crowns, motes alive, triangles and draw calls this layer adds (perf, e2e). */
  stats(): { blocks: number; bars: number; motes: number; tris: number; calls: number } {
    return { blocks: this.views.length, bars: this.shards.count, motes: this.motes.count, tris: this.shards.count * SHARD_TRIS + (this.auras.visible ? this.auras.count * 12 : 0) + this.motes.count * 8, calls: (this.shards.count > 0 ? 1 : 0) + (this.auras.count > 0 ? 1 : 0) + (this.motes.count > 0 ? 1 : 0) };
  }

  dispose(): void {
    for (const im of [this.shards, this.auras, this.motes]) im.dispose();
    this.group.removeFromParent();
  }
}
