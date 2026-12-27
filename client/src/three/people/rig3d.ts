// 3D avatar rig: ONE skeleton for every person (player, guests, NPC roles). Parts are authored in the local space of a bone,
// then baked into ONE skinned geometry per look (vertex colours, rigid weights): one draw call per material kind per avatar,
// geometry shared by every avatar with the same look. Faces switch by scaling small face bones (blink, moods).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import type { BodyMesh, BodyTri } from './body3d.ts';
import { shellGeometry, type ShellSpec } from './head3d.ts';

/** The bones, parent first. Rest positions are relative to the parent (units: 1 = one cell). The figure faces +z. */
export const BONES = [
  ['root', -1, 0, 0, 0],
  ['hips', 0, 0, 0.5, 0],
  ['thighL', 1, -0.125, -0.02, 0],
  ['shinL', 2, 0, -0.23, 0],
  ['thighR', 1, 0.125, -0.02, 0],
  ['shinR', 4, 0, -0.23, 0],
  ['chest', 1, 0, 0.02, 0],
  ['head', 6, 0, 0.46, 0],
  ['armL', 6, -0.355, 0.4, 0],
  ['foreL', 8, 0, -0.2, 0],
  ['handL', 9, 0, -0.18, 0],
  ['armR', 6, 0.355, 0.4, 0],
  ['foreR', 11, 0, -0.2, 0],
  ['handR', 12, 0, -0.18, 0],
  ['eyes', 7, 0, 0.25, 0.255],
  ['eyesJoy', 7, 0, 0.26, 0.255],
  ['browL', 7, -0.12, 0.36, 0.258],
  ['browR', 7, 0.12, 0.36, 0.258],
  ['mouth', 7, 0, 0.13, 0.258],
  ['mouthSmile', 7, 0, 0.135, 0.258],
  ['mouthO', 7, 0, 0.125, 0.258],
  ['mouthSad', 7, 0, 0.125, 0.258],
  ['cape', 6, 0, 0.44, -0.2],
  ['skirt', 1, 0, 0.02, 0],
  // WINGS 10 DEC: three bones a side (root = the whole wing, 2 = the outer upper fan from the wrist, 3 = the lower fan). Added at
  // the END so every older index stays; the blocky rest positions are builder.ts restPositions (wingRest).
  ['wingL', 6, -0.05, 0.24, -0.3],
  ['wingL2', 24, -0.38, 0.17, 0],
  ['wingL3', 24, -0.06, -0.03, 0],
  ['wingR', 6, 0.05, 0.24, -0.3],
  ['wingR2', 27, 0.38, 0.17, 0],
  ['wingR3', 27, 0.06, -0.03, 0],
] as const;

export type BoneName = (typeof BONES)[number][0];
export const BONE_INDEX = Object.fromEntries(BONES.map((b, i) => [b[0], i])) as Record<BoneName, number>;
/** Height of the hip bone at rest (feet at 0). */
export const HIP_Y = 0.5;

/** EI-A1: sheen / spark / ember are the clothing rarity kinds (blocky/rarityFx.ts); the old body draws them as metal / glow. */
/** EI-A2 r3: 'wing' = lit + softly self-lit moth wings (blocky/rarityFx.ts addWingGlow; their own bones move them); the old body draws it matte. 'sky' = the mantle of level 100 (blocky/cloudMantle.ts). */
export type MatKind = 'matte' | 'metal' | 'glow' | 'sheen' | 'spark' | 'ember' | 'wing' | 'sky';
const KINDS: MatKind[] = ['matte', 'metal', 'glow', 'sheen', 'spark', 'ember', 'wing', 'sky'];

const metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.5 });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
/** Shared materials of every avatar (vertex colours carry the palette). */
export const AVATAR_MATS: Record<MatKind, THREE.Material> = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }),
  metal: metalMat,
  glow: glowMat,
  sheen: metalMat,
  spark: glowMat,
  ember: glowMat,
  wing: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }),
  sky: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }),
};

interface Piece {
  geo: THREE.BufferGeometry;
  m: THREE.Matrix4;
  bone: number;
  color: PaletteName;
  kind: MatKind;
  /** Per-vertex colours by the geometry's `tone` attribute (shells). */
  tones?: readonly PaletteName[];
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    geoCache.set(key, g);
  }
  return g;
}

const e = new THREE.Euler();
const q = new THREE.Quaternion();
const one = new THREE.Vector3(1, 1, 1);
function matrix(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: THREE.Vector3 = one): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s);
}

/** Rotation and kind options of a part. */
export interface PartOpts {
  rx?: number;
  ry?: number;
  rz?: number;
  kind?: MatKind;
  /** Depth scale (cyl and ring): an oval instead of a circle. */
  sz?: number;
}

/** Colours a triangle of the connected body (undefined = leave it); later paints win. */
export type Paint = (t: BodyTri) => PaletteName | undefined;

/** Collects the parts of one figure; `bake` turns them into one skinned geometry. y of box and cyl = their BOTTOM.
 * With a `body` (people/body3d.ts) the figure is the one connected skin, recoloured by `paint`; without it the old
 * box body parts are drawn (fallback). */
export class FigureBuilder {
  readonly pieces: Piece[] = [];
  private readonly paints: Paint[] = [];

  constructor(readonly body: BodyMesh | null = null) {}

  /** Recolours body regions (tight clothes, skin, shoes). Ignored without a body. */
  paint(fn: Paint): void {
    if (this.body) this.paints.push(fn);
  }

  private push(bone: BoneName, geo: THREE.BufferGeometry, color: PaletteName, m: THREE.Matrix4, o?: PartOpts): void {
    this.pieces.push({ geo, m, bone: BONE_INDEX[bone], color, kind: o?.kind ?? 'matte' });
  }

  box(bone: BoneName, w: number, h: number, d: number, c: PaletteName, x = 0, y = 0, z = 0, round = 0.03, o?: PartOpts): void {
    const r = Math.min(round, w / 2.2, h / 2.2, d / 2.2);
    const key = `b${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${r.toFixed(3)}`;
    // One rounding step (long capes two): soft enough at game size for a third of the triangles.
    const seg = Math.max(w, h, d) < 0.7 ? 1 : 2;
    // Thin trims and straps: a plain box (the rounding cannot be seen at that size).
    const soft = r > 0.008 && Math.min(w, h, d) >= 0.035;
    const geo = cached(`${key}:${seg}`, () => (soft ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d)));
    // The box pivots at its bottom centre, so rotations tilt it from there.
    const m = matrix(x, y, z, o?.rx, o?.ry, o?.rz).multiply(new THREE.Matrix4().makeTranslation(0, h / 2, 0));
    this.push(bone, geo, c, m, o);
  }

  cyl(bone: BoneName, rt: number, rb: number, h: number, c: PaletteName, x = 0, y = 0, z = 0, sides = 12, o?: PartOpts): void {
    const key = `c${rt.toFixed(3)}:${rb.toFixed(3)}:${h.toFixed(3)}:${sides}`;
    const geo = cached(key, () => new THREE.CylinderGeometry(rt, rb, h, sides));
    const m = matrix(x, y, z, o?.rx, o?.ry, o?.rz, new THREE.Vector3(1, 1, o?.sz ?? 1)).multiply(new THREE.Matrix4().makeTranslation(0, h / 2, 0));
    this.push(bone, geo, c, m, o);
  }

  /** A ball centred at (x, y, z), optionally squashed (sx, sy, sz). */
  ball(bone: BoneName, r: number, c: PaletteName, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, o?: PartOpts & { detail?: number }): void {
    const det = o?.detail ?? 1;
    const geo = cached(`s${r.toFixed(3)}:${det}`, () => new THREE.IcosahedronGeometry(r, det));
    this.push(bone, geo, c, matrix(x, y, z, o?.rx, o?.ry, o?.rz, new THREE.Vector3(sx, sy, sz)), o);
  }

  /** A cone (point up) with its base at y. */
  cone(bone: BoneName, r: number, h: number, c: PaletteName, x = 0, y = 0, z = 0, sides = 6, o?: PartOpts): void {
    const geo = cached(`k${r.toFixed(3)}:${h.toFixed(3)}:${sides}`, () => new THREE.ConeGeometry(r, h, sides));
    const m = matrix(x, y, z, o?.rx, o?.ry, o?.rz).multiply(new THREE.Matrix4().makeTranslation(0, h / 2, 0));
    this.push(bone, geo, c, m, o);
  }

  /** A sculpted shell hugging the head (hair, hood, helmet; people/head3d.ts), cached by `key`; tones = the ramp. */
  shell(key: string, spec: ShellSpec, tones: readonly PaletteName[], o?: PartOpts): void {
    const geo = cached(`h${key}`, () => shellGeometry(spec));
    this.pieces.push({ geo, m: new THREE.Matrix4(), bone: BONE_INDEX.head, color: tones[1] ?? tones[0]!, kind: o?.kind ?? 'matte', tones });
  }

  /** A ring (torus) lying flat, centred at (x, y, z). */
  ring(bone: BoneName, r: number, t: number, c: PaletteName, x = 0, y = 0, z = 0, sides = 16, o?: PartOpts): void {
    const geo = cached(`t${r.toFixed(3)}:${t.toFixed(3)}:${sides}`, () => new THREE.TorusGeometry(r, t, 5, sides));
    this.push(bone, geo, c, matrix(x, y, z, (o?.rx ?? 0) + Math.PI / 2, o?.ry, o?.rz, new THREE.Vector3(1, o?.sz ?? 1, 1)), o);
  }

  /** Every part of every bone in model space, merged: one geometry with one group per material kind used. */
  bake(): { geo: THREE.BufferGeometry; mats: THREE.Material[] } {
    const rest = restMatrices();
    const byKind = new Map<MatKind, THREE.BufferGeometry[]>();
    const col = new THREE.Color();
    if (this.body) byKind.set('matte', [this.paintedBody(this.body)]);
    for (const p of this.pieces) {
      const g = p.geo.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(rest[p.bone]!, p.m));
      const n = g.getAttribute('position').count;
      col.set(hex(p.color));
      const c = new Float32Array(n * 3);
      const si = new Uint16Array(n * 4);
      const sw = new Float32Array(n * 4);
      const tone = p.tones ? g.getAttribute('tone') : undefined;
      for (let i = 0; i < n; i++) {
        if (tone) col.set(hex(p.tones![Math.round(tone.getX(i))] ?? p.color));
        c[i * 3] = col.r;
        c[i * 3 + 1] = col.g;
        c[i * 3 + 2] = col.b;
        si[i * 4] = p.bone;
        sw[i * 4] = 1;
      }
      if (g.getAttribute('tone')) g.deleteAttribute('tone');
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const list = byKind.get(p.kind) ?? [];
      list.push(g);
      byKind.set(p.kind, list);
    }
    const parts: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    for (const k of KINDS) {
      const list = byKind.get(k);
      if (!list) continue;
      parts.push(mergeGeometries(list, false)!);
      mats.push(AVATAR_MATS[k]);
      for (const g of list) g.dispose();
    }
    const geo = mergeGeometries(parts, true)!;
    for (const g of parts) g.dispose();
    return { geo, mats };
  }

  /** The body skin with one colour per triangle from the paints (the last paint that answers wins). */
  private paintedBody(b: BodyMesh): THREE.BufferGeometry {
    const g = b.geo.clone();
    const c = new Float32Array(g.getAttribute('position').count * 3);
    const memo = new Map<PaletteName, THREE.Color>();
    b.tris.forEach((t, i) => {
      let name: PaletteName = 'skin';
      for (const p of this.paints) name = p(t) ?? name;
      let cc = memo.get(name);
      if (!cc) memo.set(name, (cc = new THREE.Color(hex(name))));
      for (let k = 0; k < 3; k++) cc.toArray(c, (i * 3 + k) * 3);
    });
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  }
}

/** Makes the bones of one avatar at rest (index order = BONES). */
export function makeBones(): THREE.Bone[] {
  const bones = BONES.map(([name, , x, y, z]) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    return b;
  });
  BONES.forEach(([, parent], i) => {
    if (parent >= 0) bones[parent]!.add(bones[i]!);
  });
  return bones;
}

let restCache: THREE.Matrix4[] | null = null;
function restMatrices(): THREE.Matrix4[] {
  if (!restCache) {
    const bones = makeBones();
    bones[0]!.updateMatrixWorld(true);
    restCache = bones.map((b) => b.matrixWorld.clone());
  }
  return restCache;
}

/** A skinned mesh of a baked figure with its own bones (the geometry stays shared). */
export function skinnedFigure(geo: THREE.BufferGeometry, mats: THREE.Material[]): { mesh: THREE.SkinnedMesh; bones: THREE.Bone[] } {
  const bones = makeBones();
  const mesh = new THREE.SkinnedMesh(geo, mats.length === 1 ? mats[0]! : mats);
  mesh.add(bones[0]!);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  // Fixed generous bounds (picking tests these first; recomputing them from the skin every pose is not needed).
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.1);
  mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-0.7, -0.1, -0.7), new THREE.Vector3(0.7, 2, 0.7));
  return { mesh, bones };
}
