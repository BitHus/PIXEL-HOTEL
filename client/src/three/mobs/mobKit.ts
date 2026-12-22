// The mob modelling kit: BLOCKY WITH ROUNDED EDGES (owner 30 Nov). Parts are added to named JOINTS; bake() merges every joint's
// parts into one mesh per layer with vertex colours, so one mob is only a few draw calls and owns its materials (it can flash alone).
// Layers: lit (matte), jelly (see-through slime), glow (unshaded: eyes, flames), hull (elite outline). Palette colours only.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { mobGlow, type MobGlow } from './mobGlow.ts';

export type Layer = 'lit' | 'jelly' | 'glow' | 'hull';

export interface PartOpts {
  /** Corner radius. */
  r?: number;
  /** A softer corner (108 triangles instead of 44): only for the big silhouette parts. */
  soft?: boolean;
  /** Top width and depth as a share of the bottom (1 = straight sides). */
  taper?: number;
  rot?: readonly [number, number, number];
  layer?: Layer;
  /** false = no elite outline around this part. */
  outline?: boolean;
  /** Part of an eye: its middle height; asleep the part folds onto that line (mobGlow.ts). */
  lid?: number;
}

/** How far the elite outline stands off a part (units). */
export const HULL = 0.022;
/** Parts smaller than this (largest side) get no outline. */
const HULL_MIN = 0.2;
/** A part whose middle side is smaller than this stays a plain box (12 triangles): at phone size its corners are under a pixel. */
const SHARP_UNDER = 0.095;
const HULL_SHARP_R = 0.06;

/**
 * A box with cut edges whose corner points keep their face's normal: the faces stay flat and the edges shade round. 44 triangles.
 */
export function chamferBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2];
  const rr = Math.max(0, Math.min(r, half[0]! * 0.92, half[1]! * 0.92, half[2]! * 0.92));
  const pos: number[] = [];
  const nor: number[] = [];
  // The point of corner (signs s) that lies on the face across axis `a`.
  const pt = (a: number, s: readonly number[]): { p: number[]; n: number[] } => {
    const p = [0, 1, 2].map((i) => s[i]! * (i === a ? half[i]! : half[i]! - rr));
    const n = [0, 0, 0];
    n[a] = s[a]!;
    return { p, n };
  };
  const tri = (v: { p: number[]; n: number[] }[]): void => {
    const [a, b, c] = v.map((q) => new THREE.Vector3(...(q.p as [number, number, number]))) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const out = new THREE.Vector3().add(a).add(b).add(c);
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    const order = face.dot(out) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const i of order) {
      pos.push(...v[i]!.p);
      nor.push(...v[i]!.n);
    }
  };
  const quad = (a: { p: number[]; n: number[] }, b: typeof a, c: typeof a, e: typeof a): void => {
    tri([a, b, c]);
    tri([a, c, e]);
  };
  const sg = [-1, 1] as const;
  for (let a = 0; a < 3; a++) {
    const [u, v] = [(a + 1) % 3, (a + 2) % 3];
    for (const s of sg) {
      const q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
        const sign = [0, 0, 0];
        sign[a] = s;
        sign[u] = i;
        sign[v] = j;
        return pt(a, sign);
      });
      quad(q[0]!, q[1]!, q[2]!, q[3]!);
    }
    // The 4 edges that run along axis a: between the faces across u and v.
    for (const i of sg)
      for (const j of sg) {
        const lo = [0, 0, 0];
        lo[u] = i;
        lo[v] = j;
        lo[a] = -1;
        const hi = [...lo];
        hi[a] = 1;
        quad(pt(u, lo), pt(u, hi), pt(v, hi), pt(v, lo));
      }
  }
  for (const x of sg) for (const y of sg) for (const z of sg) tri([pt(0, [x, y, z]), pt(1, [x, y, z]), pt(2, [x, y, z])]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

function boxGeo(w: number, h: number, d: number, o: PartOpts, grow: number): THREE.BufferGeometry {
  const base = o.r ?? Math.min(w, h, d) * 0.28;
  const r = Math.min(base + grow, (w + grow * 2) / 2.1, (h + grow * 2) / 2.1, (d + grow * 2) / 2.1);
  // The outline of a part with small corners is a plain box too: it can not be told apart and costs a quarter of the triangles.
  const sharp = grow ? base <= HULL_SHARP_R : [w, h, d].sort((a, b) => a - b)[1]! < SHARP_UNDER;
  const geo = sharp ? new THREE.BoxGeometry(w + grow * 2, h + grow * 2, d + grow * 2) : o.soft && !grow ? new RoundedBoxGeometry(w, h, d, 1, r) : chamferBox(w + grow * 2, h + grow * 2, d + grow * 2, r);
  const taper = o.taper ?? 1;
  if (taper !== 1) {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + (taper - 1) * Math.min(1, Math.max(0, p.getY(i) / h + 0.5));
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
  }
  return geo;
}

interface Piece {
  joint: THREE.Group;
  layer: Layer;
  geo: THREE.BufferGeometry;
}

export interface Rest {
  o: THREE.Object3D;
  p: THREE.Vector3;
  r: THREE.Euler;
  s: THREE.Vector3;
}

export interface Mats {
  lit: THREE.MeshStandardMaterial;
  jelly: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  hull: THREE.MeshBasicMaterial;
}

export class MobKit {
  readonly root = new THREE.Group();
  /** Everything of the body hangs under `pose` (hurt and death move it as a whole). */
  readonly pose: THREE.Group;
  readonly mats: Mats;
  /** The mob's own light and its closed eyes (all 0 = the plain look). */
  readonly glow: MobGlow;
  private readonly pieces: Piece[] = [];
  private readonly joints: THREE.Object3D[] = [];

  constructor(readonly elite: boolean) {
    this.mats = {
      lit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }),
      jelly: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0, transparent: true, opacity: 0.86 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      hull: new THREE.MeshBasicMaterial({ color: hex('orange'), side: THREE.BackSide, transparent: true, opacity: 0.95 }),
    };
    this.glow = mobGlow([this.mats.lit, this.mats.jelly], this.mats.glow);
    this.pose = this.joint(this.root, 'pose');
  }

  /** A moving part: a group at (x, y, z) in its parent. */
  joint(parent: THREE.Object3D, name: string, x = 0, y = 0, z = 0): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    this.joints.push(g);
    return g;
  }

  private put(joint: THREE.Group, geo: THREE.BufferGeometry, color: PaletteName, layer: Layer, at: readonly [number, number, number], rot?: readonly [number, number, number] | THREE.Quaternion, lid?: number): void {
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    for (const name of Object.keys(flat.attributes)) if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name);
    const q = rot instanceof THREE.Quaternion ? rot : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0])));
    flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), q, new THREE.Vector3(1, 1, 1)));
    const col = new THREE.Color(hex(color));
    const n = (flat.attributes.position as THREE.BufferAttribute).count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(colors, i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const lids = new Float32Array(n * 2);
    if (lid !== undefined) for (let i = 0; i < n; i++) lids.set([lid, 1], i * 2);
    flat.setAttribute('aLid', new THREE.BufferAttribute(lids, 2));
    this.pieces.push({ joint, layer, geo: flat });
  }

  private outlined(o: PartOpts, size: number): boolean {
    return this.elite && o.outline !== false && (o.layer ?? 'lit') !== 'glow' && size >= HULL_MIN;
  }

  /** A rounded box centred at (x, y, z). */
  box(j: THREE.Group, w: number, h: number, d: number, color: PaletteName, x = 0, y = 0, z = 0, o: PartOpts = {}): void {
    this.put(j, boxGeo(w, h, d, o, 0), color, o.layer ?? 'lit', [x, y, z], o.rot, o.lid);
    if (this.outlined(o, Math.max(w, h, d))) this.put(j, boxGeo(w, h, d, o, HULL), 'orange', 'hull', [x, y, z], o.rot);
  }

  /** A rounded bar from a to b, `t` thick. */
  bar(j: THREE.Group, a: readonly [number, number, number], b: readonly [number, number, number], t: number, color: PaletteName, o: PartOpts = {}): void {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const mid = va.clone().add(vb).multiplyScalar(0.5);
    const dir = vb.sub(va);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const at: [number, number, number] = [mid.x, mid.y, mid.z];
    this.put(j, boxGeo(t, len, t, o, 0), color, o.layer ?? 'lit', at, q);
    if (this.outlined(o, len)) this.put(j, boxGeo(t, len, t, o, HULL), 'orange', 'hull', at, q);
  }

  /** A cone or spike: base centred at (x, y, z), pointing along +y before `rot`. */
  spike(j: THREE.Group, r: number, h: number, color: PaletteName, x: number, y: number, z: number, o: PartOpts & { sides?: number } = {}): void {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0])));
    const mid = new THREE.Vector3(0, h / 2, 0).applyQuaternion(q).add(new THREE.Vector3(x, y, z));
    const sides = o.sides ?? 5;
    this.put(j, new THREE.ConeGeometry(r, h, sides), color, o.layer ?? 'lit', [mid.x, mid.y, mid.z], q);
    if (this.outlined(o, h)) this.put(j, new THREE.ConeGeometry(r + HULL, h + HULL * 2.4, sides), 'orange', 'hull', [mid.x, mid.y, mid.z], q);
  }

  /** A gem or pebble (8 triangles) centred at (x, y, z). */
  gem(j: THREE.Group, r: number, color: PaletteName, x: number, y: number, z: number, o: PartOpts = {}): void {
    this.put(j, new THREE.OctahedronGeometry(r, 0), color, o.layer ?? 'lit', [x, y, z], o.rot);
  }

  /** A flat disc on the floor (soft shadows of fliers, holes). */
  shade(radius: number, opacity = 0.34): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex('ink'), transparent: true, opacity, depthWrite: false }));
    m.position.y = 0.015;
    m.name = 'shade';
    this.root.add(m);
    this.joints.push(m);
    return m;
  }

  /** A pair of eyes on a face at depth z: chunky rounded squares. `look`: white with a dark pupil, or a glowing colour. */
  eyes(j: THREE.Group, y: number, z: number, gap: number, size: number, look: 'white' | PaletteName, o: { x?: number; tall?: number; angry?: number } = {}): void {
    const tall = o.tall ?? 1;
    for (const s of [-1, 1]) {
      const x = (o.x ?? 0) + s * gap;
      const rot: [number, number, number] = [0, 0, s * (o.angry ?? 0)];
      if (look === 'white') {
        this.box(j, size, size * tall, 0.04, 'white', x, y, z, { r: size * 0.3, rot, outline: false, lid: y });
        this.box(j, size * 0.52, size * tall * 0.6, 0.03, 'ink', x - s * size * 0.1, y - size * 0.1, z + 0.022, { r: size * 0.16, outline: false, lid: y });
        this.box(j, size * 0.18, size * 0.18, 0.012, 'white', x - s * size * 0.1 - size * 0.1, y + size * 0.06, z + 0.04, { layer: 'glow', r: 0, lid: y });
      } else this.box(j, size, size * tall, 0.035, look, x, y, z, { r: size * 0.3, rot, layer: 'glow', lid: y });
    }
  }

  /** Merges every joint's pieces into one mesh per layer. Returns the rest transforms of all joints. */
  bake(): Rest[] {
    const by = new Map<THREE.Group, Map<Layer, THREE.BufferGeometry[]>>();
    for (const p of this.pieces) {
      let layers = by.get(p.joint);
      if (!layers) by.set(p.joint, (layers = new Map()));
      const list = layers.get(p.layer) ?? [];
      list.push(p.geo);
      layers.set(p.layer, list);
    }
    for (const [joint, layers] of by)
      for (const [layer, geos] of layers) {
        const merged = mergeGeometries(geos, false)!;
        for (const g of geos) g.dispose();
        const mesh = new THREE.Mesh(merged, this.mats[layer]);
        mesh.name = `${joint.name}:${layer}`;
        mesh.userData.layer = layer;
        mesh.castShadow = false;
        if (layer === 'hull') mesh.raycast = () => {};
        joint.add(mesh);
      }
    this.pieces.length = 0;
    return this.joints.map((o) => ({ o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }));
  }
}

// ---- small maths for the poses (pure) ----

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Smooth start and end. */
export const ease = (k: number): number => {
  const c = clamp01(k);
  return c * c * (3 - 2 * c);
};
/** The share of k between a and b, eased: staging one value into steps. */
export const span = (k: number, a: number, b: number): number => ease((k - a) / (b - a));
/** The wind-up as a pose: moves out fast, then HOLDS (a readable tell). */
export const anticipate = (w: number): number => 1 - (1 - clamp01(w)) ** 2.6;
/** A shake that grows near the end of the wind-up (the "about to hit" tremble). */
export const tremble = (w: number, t: number, amp = 0.025): number => Math.sin(t * 55) * amp * span(w, 0.45, 1);

/** Moves a joint from where it is now to a resting place on the floor as d goes 0..1 (it falls: slow, then fast). */
export function fall(o: THREE.Object3D, d: number, to: { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number }): void {
  if (d <= 0) return;
  const side = ease(d / 0.7);
  const down = clamp01(d / 0.6) ** 2;
  if (to.x !== undefined) o.position.x = lerp(o.position.x, to.x, side);
  if (to.z !== undefined) o.position.z = lerp(o.position.z, to.z, side);
  if (to.y !== undefined) o.position.y = lerp(o.position.y, to.y, down);
  if (to.rx !== undefined) o.rotation.x = lerp(o.rotation.x, to.rx, side);
  if (to.ry !== undefined) o.rotation.y = lerp(o.rotation.y, to.ry, side);
  if (to.rz !== undefined) o.rotation.z = lerp(o.rotation.z, to.rz, side);
}

/** What a kind's builder hands back. `animate` gets every pose value filled in (t already carries the seed). */
export interface MobModel {
  height: number;
  radius: number;
  /** The colour the body flashes toward during the wind-up. */
  tell: PaletteName;
  /** Its SLEEPING shape as a share of its own fall (0..0.7): bones lie in a heap, a slime lies flat. Missing = it nods where it stands. */
  nap?: number;
  animate(p: Required<import('./mobTypes.ts').MobPose>): void;
}
export type MobBuilder = (kit: MobKit, opts: import('./mobTypes.ts').MobOpts) => MobModel;
