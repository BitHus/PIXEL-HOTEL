// The blocky figure builder: parts are authored in the local space of a bone, then baked into ONE skinned geometry per
// look (vertex colours, rigid weights, one group per material kind), like people/rig3d.ts. The bones have the SAME names
// in the SAME order as rig3d.ts BONES (so BONE_INDEX, pose3d.ts, held items and the face bones all keep working); only
// their rest positions come from the blocky proportions.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../../kit.ts';
import { BLOCKY_MATS, detailMats } from './rim.ts';
import type { DetailName } from '../rugged/detail.ts';
import { coarser } from './coarser.ts';
import { bakeDetail } from '../rugged/fast.ts';
import { fxClock } from './rarityFx.ts';
import { BONE_INDEX, BONES, type BoneName, type MatKind } from '../rig3d.ts';
import { BLOCKY, faceLines, type Proportions } from './proportions.ts';
import { RefLru } from './refLru.ts';
import { prism, roundedBox, spike, type RoundSpec } from './shapes.ts';

const KINDS: MatKind[] = ['matte', 'metal', 'glow', 'sheen', 'spark', 'ember', 'wing', 'sky'];

/** Rest position of every bone relative to its parent. */
export function restPositions(P: Proportions = BLOCKY): Record<BoneName, [number, number, number]> {
  const thigh = (P.hipY - 0.02) * 0.47;
  const F = faceLines(P);
  const fz = P.headD / 2;
  return {
    root: [0, 0, 0],
    hips: [0, P.hipY, 0],
    thighL: [-P.legX, -0.02, 0],
    shinL: [0, -thigh, 0],
    thighR: [P.legX, -0.02, 0],
    shinR: [0, -thigh, 0],
    chest: [0, 0.02, 0],
    head: [0, P.torsoH - 0.015, 0],
    armL: [-P.armX, P.torsoH - 0.085, 0],
    foreL: [0, -P.upper, 0],
    handL: [0, -P.fore, 0],
    armR: [P.armX, P.torsoH - 0.085, 0],
    foreR: [0, -P.upper, 0],
    handR: [0, -P.fore, 0],
    eyes: [0, F.eyeY, fz],
    eyesJoy: [0, F.eyeY + 0.008, fz],
    browL: [-F.eyeX, F.browY, fz],
    browR: [F.eyeX, F.browY, fz],
    mouth: [0, F.mouthY, fz],
    mouthSmile: [0, F.mouthY, fz],
    mouthO: [0, F.mouthY, fz],
    mouthSad: [0, F.mouthY, fz],
    cape: [0, P.torsoH - 0.03, -(P.torsoD * P.taper) / 2 - 0.025],
    skirt: [0, 0.02, 0],
    ...wingRest(P),
  };
}

/** WINGS 10 DEC: where the wrist (bone 2) and the lower fan (bone 3) hinge, in the wing root's space (right wing; x out, y up). */
export const WING_WRIST: readonly [number, number] = [0.38, 0.17];
export const WING_LOW: readonly [number, number] = [0.06, -0.03];
/** The wing bones at rest: the roots sit mid-back and BEHIND the deep doll head (a wing on the spine ran inside the head), the wings
 *  lie flat in the root's x / y plane (pinned open: the icon view); the pose sweeps them back (pose3d.ts wingPose). */
function wingRest(P: Proportions): Record<'wingL' | 'wingL2' | 'wingL3' | 'wingR' | 'wingR2' | 'wingR3', [number, number, number]> {
  const y = P.torsoH * 0.76;
  const z = -Math.max(P.headD / 2 + 0.03, (P.torsoD * P.taper) / 2 + 0.1);
  return {
    wingL: [-0.05, y, z],
    wingL2: [-WING_WRIST[0], WING_WRIST[1], 0],
    wingL3: [-WING_LOW[0], WING_LOW[1], 0],
    wingR: [0.05, y, z],
    wingR2: [WING_WRIST[0], WING_WRIST[1], 0],
    wingR3: [WING_LOW[0], WING_LOW[1], 0],
  };
}

/** The bones of one blocky avatar at rest (index order = rig3d BONES). */
export function makeBlockyBones(P: Proportions = BLOCKY): THREE.Bone[] {
  const rest = restPositions(P);
  const bones = BONES.map(([name]) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(...rest[name]);
    return b;
  });
  BONES.forEach(([, parent], i) => {
    if (parent >= 0) bones[parent]!.add(bones[i]!);
  });
  return bones;
}

/** A skinned mesh of a baked blocky figure with its own bones (same contract as rig3d.ts skinnedFigure). */
export function blockySkinnedFigure(geo: THREE.BufferGeometry, mats: THREE.Material[], P: Proportions = BLOCKY): { mesh: THREE.SkinnedMesh; bones: THREE.Bone[] } {
  const bones = makeBlockyBones(P);
  const mesh = new THREE.SkinnedMesh(geo, mats.length === 1 ? mats[0]! : mats);
  mesh.add(bones[0]!);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  // EI-A1: the rarity effects (sheen sweep, glints, embers) read one shared clock, set just before a doll draws.
  mesh.onBeforeRender = fxClock;
  // Fixed generous bounds (picking tests these first).
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.1);
  mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-0.7, -0.1, -0.7), new THREE.Vector3(0.7, 2, 0.7));
  return { mesh, bones };
}

export interface PartOpts {
  rx?: number;
  ry?: number;
  rz?: number;
  kind?: MatKind;
  bone2?: BoneName;
  /** A colour of its own instead of the palette name's (in-between shades are allowed on 3D cloth). */
  hex?: string;
  /** Its detail layer (Proportions.detail); default the builder's `tex`, else what its colour and kind suggest. */
  tex?: DetailName | null;
}
/** Box options: rotation and kind, `r` = the corner radius, plus the shape (rx and rz here are ROTATIONS). */
export type BoxOpts = PartOpts & {
  r?: number;
  top?: number;
  bot?: number;
  s?: number;
  taperTop?: number;
  taperBot?: number;
  /** A bevelled prism (28 triangles) instead of a rounded box: flat ends (limbs). Thin bands get it by themselves. */
  flat?: boolean;
};

interface Piece {
  geo: THREE.BufferGeometry;
  m: THREE.Matrix4;
  bone: BoneName;
  color: PaletteName;
  kind: MatKind;
  /** CLOTH 24 DEC: a second bone the cloth hangs on: the geometry's `w2` attribute is its share per vertex (a sleeve over the elbow). */
  bone2?: BoneName;
  hex?: string;
  tex: DetailName | null;
}

/** The kept slots (plain data, nothing on the video card): about ten full outfits. */
const SLOTS = new RefLru<{ pieces: Piece[]; plain: Piece[]; hemFront: number | null; belted: boolean; bootTop: number }>(64, () => {});

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
}

/**
 * COLOUR WITHOUT GLOW (owner 24 Dec): cloth carries no warm cast of its own, the game light brings the warmth. Linen is a true white,
 * and the browns stand clearly apart from the reds (Endesga's own browns lean red). Clothes only: never the doll or its skin.
 */
export const CLOTH_TONES: Partial<Record<PaletteName, string>> = { cream: '#f3f2ee', walnut: '#674a37', oak: '#a5744d', tan: '#b88f68' };

/** CLOTH 24 DEC: the soft shade a plain part gets in the bake: its underside and its lower edge a little darker (no light, no triangle). */
function footShade(g: THREE.BufferGeometry): Float32Array {
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const h = Math.max(1e-4, max.y - min.y);
  const out = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) out[i] = 1 - 0.14 * (1 - Math.min(1, (pos.getY(i) - min.y) / h)) * Math.min(1, h / 0.08) - 0.14 * Math.max(0, -nor.getY(i));
  return out;
}

const restAt = new Map<Proportions, THREE.Vector3[]>();
/** Where every bone is at rest in model space. */
function bonesAt(P: Proportions): THREE.Vector3[] {
  let at = restAt.get(P);
  if (!at) {
    const bones = makeBlockyBones(P);
    bones[0]!.updateMatrixWorld(true);
    restAt.set(P, (at = bones.map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld))));
  }
  return at;
}

/** The cells of a crowd doll's coarser cut (units; a guest is about 35 px high, so 0.04 is 1 px of it). */
const COARSER = [0.02, 0.03, 0.04, 0.05, 0.06, 0.075, 0.09, 0.11] as const;
/** The largest loose bit (a buckle, a toggle, a bow) such a doll may lose. */
const LOOSE_BIT = 0.2;
/** The longest side of a piece. */
function sizeOf(g: THREE.BufferGeometry): number {
  if (!g.boundingBox) g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  return Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
}
const e = new THREE.Euler();
const q = new THREE.Quaternion();
const one = new THREE.Vector3(1, 1, 1);

export class BlockyBuilder {
  readonly pieces: Piece[] = [];
  /** Set by hems: how far forward the widest hem reaches (a waist apron must clear it). */
  hemFront: number | null = null;
  /** Set once a belt is on (an outer piece does not draw a second one). */
  belted = false;
  /** The skin tones of this look: bare arms and legs keep the doll's flat skin (no baked cloth shade). */
  skin: ReadonlySet<PaletteName> = new Set();
  /** Set while a hat is worn over the hair (head bone y of the hat's lower edge): the hair shell tucks under it and a
   *  fringe shows below it (r3: under a hat the doll looked bald). null = no hat. */
  hatBand: number | null = null;

  /** The detail layer of what is drawn now (Proportions.detail only; null = by colour and kind). */
  tex: DetailName | null = null;
  /** Draws with one detail layer. */
  as(tex: DetailName, draw: () => void): void {
    const was = this.tex;
    this.tex = tex;
    draw();
    this.tex = was;
  }

  /** Pieces that keep one flat colour (the doll's own head and hands). */
  /** The shirt is worn inside a skirt or waistband (figure.ts sets it before the top is cut). */
  tuck = false;
  /** Cloth detail (clothKit.shell): under 1 for a look with very many pieces. */
  lean = 1;
  /** A count of loose leaves, tufts or knots, fewer in a very full outfit. */
  few(n: number): number {
    return this.lean < 0.7 ? Math.max(3, Math.round(n * 0.6)) : n;
  }
  /** How high the shoe's shaft reaches over the floor: trouser legs end in it. */
  bootTop = 0;
  /** A cloth hangs down to the heels (figure.ts sets it before the shoes): spurs would come through it. */
  heelCloth = false;
  readonly plain = new Set<Piece>();

  /** A hat that covers the crown of the head all round is worn (figure.ts sets it before the head is built). */
  lowHat = false;

  constructor(readonly P: Proportions = BLOCKY) {}

  /** One slot of a detailed doll (its head, a top, a hat ...), kept: a change of one piece, or a next guest in the same boots, uses the
   *  others as they are. `key` = the piece and every colour it is drawn in; what it takes from the slots before it is added here. */
  part(key: string, draw: () => void): void {
    if (!this.P.detail) return draw();
    const full = `${this.P.id}|${this.lean}|${this.tuck}|${this.hemFront}|${this.belted}|${this.bootTop}|${this.heelCloth}|${[...this.skin].join('.')}|${key}`;
    const slot = SLOTS.acquire(full, () => {
      const from = this.pieces.length;
      draw();
      const pieces = this.pieces.splice(from);
      return { pieces, plain: pieces.filter((p) => this.plain.has(p)), hemFront: this.hemFront, belted: this.belted, bootTop: this.bootTop };
    });
    SLOTS.release(full);
    this.pieces.push(...slot.pieces);
    for (const p of slot.plain) this.plain.add(p);
    ({ hemFront: this.hemFront, belted: this.belted, bootTop: this.bootTop } = slot);
  }

  /** Everything built so far is the doll itself, not clothes: no baked shade on it. */
  sealDoll(): void {
    for (const p of this.pieces) this.plain.add(p);
  }

  /** Bare arms and legs drawn by a garment: the doll's own skin, never a cloth tone or shade. */
  bare(draw: () => void): void {
    const from = this.pieces.length;
    draw();
    for (const p of this.pieces.slice(from)) this.plain.add(p);
  }

  /** Any ready geometry (position + normal, non-indexed), placed at (x, y, z) in the bone's space. */
  add(bone: BoneName, geo: THREE.BufferGeometry, color: PaletteName, x: number, y: number, z: number, o: PartOpts = {}): void {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), one);
    if (this.lean < 0.55 && geo.userData.top) geo = geo.userData.top as THREE.BufferGeometry;
    this.pieces.push({ geo, m, bone, color, kind: o.kind ?? 'matte', bone2: o.bone2, hex: o.hex, tex: o.tex ?? this.tex });
  }

  /** Gives the parts drawn since `from` (pieces.length then) their own shade per palette name. */
  dye(from: number, shades: Partial<Record<PaletteName, string>>): void {
    for (const p of this.pieces.slice(from)) p.hex = shades[p.color] ?? p.hex;
  }

  /** A rounded box CENTRED at (x, y, z). Without a radius it is a third of the smallest side. */
  box(bone: BoneName, w: number, h: number, d: number, color: PaletteName, x: number, y: number, z: number, o: BoxOpts = {}): void {
    const r = o.r ?? Math.min(w, h, d) * 0.34;
    const spec: RoundSpec = {
      rx: r,
      rz: r,
      top: o.top ?? r,
      bot: o.bot ?? r,
      s: o.s ?? (Math.min(w, h, d) < 0.045 ? 0 : 1),
      taperTop: o.taperTop ?? 1,
      taperBot: o.taperBot ?? 1,
    };
    const key = `b${[w, h, d, spec.rx, spec.top, spec.bot, spec.s, spec.taperTop!, spec.taperBot!].map((v) => v.toFixed(3)).join(':')}`;
    // Bands (small end radii, one segment) look the same as a prism at a good third of the triangles less.
    // A wide band with big corners gets two corner segments so it keeps hugging the round piece under it.
    const flat = !!o.flat || (spec.s > 0 && spec.s <= 2 && spec.top <= 0.02 && spec.bot <= 0.02);
    const segs = r > 0.1 ? 2 : 1;
    const make = flat ? () => prism(w, h, d, r, spec.taperTop, spec.taperBot, segs) : () => roundedBox(w, h, d, spec);
    this.add(bone, cached(`${flat ? 'p' : ''}${key}`, make), color, x, y, z, o);
  }

  /** A rounded box from height y0 to y1 (for stacked and hanging pieces). */
  span(bone: BoneName, w: number, y0: number, y1: number, d: number, color: PaletteName, x = 0, z = 0, o: BoxOpts = {}): void {
    this.box(bone, w, y1 - y0, d, color, x, (y0 + y1) / 2, z, o);
  }

  /** A soft ball (s1 = 8 triangles, s2 = 32, s3 = 72), optionally squashed. */
  ball(bone: BoneName, r: number, color: PaletteName, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, s = 2, o: PartOpts = {}): void {
    const w = 2 * r * sx;
    const h = 2 * r * sy;
    const d = 2 * r * sz;
    const key = `o${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${s}`;
    this.add(bone, cached(key, () => roundedBox(w, h, d, { rx: w / 2, rz: d / 2, top: h / 2, bot: h / 2, s })), color, x, y, z, o);
  }

  /** A pointed tuft or crown tine: base centre at (x, y, z). */
  spike(bone: BoneName, w: number, h: number, d: number, color: PaletteName, x: number, y: number, z: number, o: PartOpts = {}): void {
    this.add(bone, cached(`k${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`, () => spike(w, h, d)), color, x, y, z, o);
  }

  /** A doll of the town is about 35 px high: studs, buttons and eyelets under 2 px of it are left out (never on the face). */
  dropSmall(): void {
    const keep = this.pieces.filter((p) => {
      if (!/^(chest|skirt|cape|arm|thigh|shin|hips|foot)/.test(p.bone)) return true;
      return sizeOf(p.geo) >= 0.07;
    });
    this.pieces.splice(0, this.pieces.length, ...keep);
  }

  /** Still over `target`: the clothes are cut coarser step by step (coarser.ts), then their smallest loose bits go. Never the doll's own head, face
   *  and hands. */
  coarsenTo(target: number): void {
    const own = this.pieces.slice();
    const worn = (p: Piece): boolean => !this.plain.has(p) && p.bone !== 'eyes';
    for (const cell of COARSER) {
      if (this.triangles() < target) return;
      this.pieces.splice(0, this.pieces.length, ...own.map((p) => (worn(p) ? { ...p, geo: coarser(p.geo, cell) } : p)));
    }
    for (const p of this.pieces.filter((q) => worn(q) && sizeOf(q.geo) < LOOSE_BIT).sort((a, b) => sizeOf(a.geo) - sizeOf(b.geo))) {
      if (this.triangles() < target) return;
      this.pieces.splice(this.pieces.indexOf(p), 1);
    }
  }

  /** Triangles so far. */
  triangles(): number {
    return this.pieces.reduce((n, p) => n + (p.geo.index ? p.geo.index.count : p.geo.getAttribute('position').count) / 3, 0);
  }
  /** Every part in model space, merged: one geometry with one group per material kind used. */
  bake(): { geo: THREE.BufferGeometry; mats: THREE.Material[] } {
    if (this.P.detail) {
      const { geo, kinds } = bakeDetail(this.pieces, this.P, bonesAt(this.P), CLOTH_TONES, (p) => this.plain.has(p as Piece), this.skin, KINDS);
      return { geo, mats: kinds.map((k) => detailMats()[k]) };
    }
    const bones = makeBlockyBones(this.P);
    bones[0]!.updateMatrixWorld(true);
    const byKind = new Map<MatKind, THREE.BufferGeometry[]>();
    const col = new THREE.Color();
    for (const p of this.pieces) {
      const bi = BONE_INDEX[p.bone];
      // the older dolls take the rugged pieces too (?doll=D, or the switch in flag.ts put back): their cords share corners and carry detail
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      g.deleteAttribute('flat');
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(bones[bi]!.matrixWorld, p.m));
      const n = g.getAttribute('position').count;
      col.set(p.hex ?? (this.plain.has(p) ? undefined : CLOTH_TONES[p.color]) ?? hex(p.color));
      const shade = g.getAttribute('color'); // the tools and the cloth shells carry a baked shade (fx/toolGeo.ts, clothKit.ts)
      const w2 = p.bone2 ? g.getAttribute('w2') : undefined;
      const b2 = p.bone2 ? BONE_INDEX[p.bone2] : 0;
      const soft = !shade && p.kind !== 'glow' && p.kind !== 'spark' && p.kind !== 'ember' && p.kind !== 'wing' && p.color !== 'ink' && !this.plain.has(p) && !this.skin.has(p.color) ? footShade(g) : null;
      const c = new Float32Array(n * 3);
      const si = new Uint16Array(n * 4);
      const sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        col.toArray(c, i * 3);
        if (shade) for (let k = 0; k < 3; k++) c[i * 3 + k]! *= shade.getComponent(i, k);
        else if (soft) for (let k = 0; k < 3; k++) c[i * 3 + k]! *= soft[i]!;
        si[i * 4] = bi;
        sw[i * 4] = 1;
        if (w2) {
          si[i * 4 + 1] = b2;
          sw[i * 4 + 1] = w2.getX(i);
          sw[i * 4] = 1 - w2.getX(i);
        }
      }
      g.deleteAttribute('w2');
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
      mats.push(BLOCKY_MATS[k]);
      for (const g of list) g.dispose();
    }
    const geo = mergeGeometries(parts, true)!;
    for (const g of parts) g.dispose();
    return { geo, mats };
  }
}
