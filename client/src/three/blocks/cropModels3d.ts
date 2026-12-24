// FV2 CROP MODELS R1 (docs/ART-CROPS-FV2.md): every one of the 13 crops has its OWN silhouette in THREE real stage looks (sprout = two
// seed leaves / blades / pins; growing = its own foliage, no fruit; ripe = the fruit shows or the top swells). Built with the soft-bake
// kit of the trophies and rare critters (models/softBake.ts): primitives painted a palette tone PER TRIANGLE by the face's up / side /
// down normal (plants get a random yaw, so no fixed light direction is baked), a baked height shade, ONE merged geometry and the ONE
// shared matte vertex-colour material per crop and stage (the ripe glowcap adds a glowing cap mesh). <= 200 triangles each.
// plants3d.ts plantModel caches and clones these (shared geometry), so the realm instances every copy of a crop + stage in one call.
// Draws only: no rules.
import * as THREE from 'three';
import { seedProduct, type PaletteName, type SeedId } from '@pixel-hotel/shared';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { hex } from '../kit.ts';
import { LEAF as LEAVES, leafDome, type Soup } from '../nature/foliage.ts';
import { bean, heightShade, SoftPart, type Paint } from '../models/softBake.ts';

export type CropStage = 'sprout' | 'small' | 'full';
export const CROP_MODEL_IDS = ['turnip', 'potato', 'carrot', 'beet', 'onion', 'leek', 'pepper', 'berry', 'pumpkin', 'sunmelon', 'honey_root', 'brown_cap', 'glowcap',
  // MI-8 FIELD AND CASK
  'barley', 'cabbage', 'parsnip', 'butter_squash', 'hedge_plum', 'emberroot', 'wheat'] as const;
export type CropModelId = (typeof CROP_MODEL_IDS)[number];
export const isCropModelId = (id: string): id is CropModelId => (CROP_MODEL_IDS as readonly string[]).includes(id);
/** Triangle budget per crop and stage (FV2). */
export const CROP_TRI_BUDGET = 200;

// R2: the base shade is lighter (0.74 -> 0.8): under a crown the baked dark plus the real shadow made pods and berries near-black.
const SHADE = heightShade(0, 0.4, 0.8, 1.06);
/** R2: ripe models are drawn up to this much bigger (they read small next to the avatar), capped by the cell reach. */
export const RIPE_GROW = 1.18;
const RIPE_REACH = 0.37;
let cropMat: THREE.MeshStandardMaterial | null = null;
/** ONE shared matte vertex-colour material for every crop and stage. DOUBLE SIDED (R2): leaves and fronds are single thin blades
 *  (10-14 tris for a curled, folded leaf instead of a puffy 8-tri lozenge). */
const MAT = (): THREE.MeshStandardMaterial => (cropMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }));
const glowMats = new Map<string, THREE.MeshStandardMaterial>();
/** A ripe crop's glowing part: vertex colours plus a soft glow (the one second draw call of a crop): the glowcap's caps plum,
 *  MI-8 the emberroot's ember cracks orange (rare looks rare). */
function cropGlow(tint: PaletteName, k: number): THREE.MeshStandardMaterial {
  let m = glowMats.get(tint);
  if (!m) glowMats.set(tint, (m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: new THREE.Color(hex(tint)), emissiveIntensity: k })));
  return m;
}

// ---------- paint ----------
/** Up / side / down tones by the face normal. */
const tone = (up: PaletteName, side: PaletteName, down: PaletteName, k = 0.4): Paint => (_c, n) => (n.y > k ? up : n.y < -0.3 ? down : side);
const _LEAF = tone('lime', 'green', 'forest');
const _DARK_LEAF = tone('green', 'forest', 'forest');
/** Leaf tones: [base, tip] for the LIGHT half and the DARK half of a blade (the fold between them reads as the midrib). */
interface LeafTones { light: readonly [PaletteName, PaletteName]; dark: readonly [PaletteName, PaletteName]; at?: number }
const L_FRESH: LeafTones = { light: ['green', 'lime'], dark: ['forest', 'green'] };
const L_DEEP: LeafTones = { light: ['forest', 'green'], dark: ['pine', 'forest'] };
const L_BEET: LeafTones = { light: ['crimson', 'green'], dark: ['plum', 'forest'], at: 0.32 };

// ---------- geometry helpers (each returns a geometry already placed in the crop frame) ----------
interface Place { x?: number; y?: number; z?: number; tilt?: number; yaw?: number; roll?: number }
function place(g: THREE.BufferGeometry, p: Place): THREE.BufferGeometry {
  if (p.roll) g.rotateZ(p.roll);
  if (p.tilt) g.rotateX(p.tilt);
  if (p.yaw) g.rotateY(p.yaw);
  g.translate(p.x ?? 0, p.y ?? 0, p.z ?? 0);
  return g;
}

/** One half of a leaf blade (side -1 or +1): base at the origin, tip at +y, widest at `mid` of the length, a thin stalk at the base,
 *  the edge raised by `fold` (a V along the midrib) and the length CURLED toward +z by `curl` radians (the tip droops). 2 * seg - 1 tris. */
function bladeHalf(side: number, w: number, len: number, mid: number, curl: number, fold: number, seg: number): THREE.BufferGeometry {
  const c: THREE.Vector3[] = [];
  const e: THREE.Vector3[] = [];
  let at = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const a = curl * t;
    const width = w * (t <= mid ? 0.18 + 0.82 * Math.sin((Math.PI / 2) * (t / mid)) : Math.cos((Math.PI / 2) * ((t - mid) / (1 - mid))));
    const up = new THREE.Vector3(0, Math.sin(a), -Math.cos(a)); // the blade's upper face
    c.push(at.clone());
    e.push(at.clone().add(new THREE.Vector3(side * width, 0, 0)).addScaledVector(up, fold * width));
    at = at.clone().add(new THREE.Vector3(0, Math.cos(a + curl / seg / 2), Math.sin(a + curl / seg / 2)).multiplyScalar(len / seg));
  }
  const v: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3): void => {
    if (side > 0) v.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
    else v.push(a.x, a.y, a.z, d.x, d.y, d.z, b.x, b.y, b.z);
  };
  for (let i = 0; i < seg; i++) {
    tri(c[i]!, e[i]!, i === seg - 1 ? c[i + 1]! : e[i + 1]!);
    if (i < seg - 1) tri(c[i]!, e[i + 1]!, c[i + 1]!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

interface LeafShape { mid?: number; curl?: number; fold?: number; seg?: number }
/** A curled, folded leaf blade (R2; was an 8-tri lozenge): two halves in a light and a dark tone, base tone near the stalk.
 *  Base at `p`, tip toward +y before the turn; tilt leans it to +z (outward), curl droops the tip further out. */
function addLeaf(part: SoftPart, w: number, len: number, p: Place, tones: LeafTones = L_FRESH, s: LeafShape = {}): void {
  const base = new THREE.Vector3(p.x ?? 0, p.y ?? 0, p.z ?? 0);
  const cut = tones.at ?? 0.28;
  for (const side of [-1, 1]) {
    const [b, t] = side < 0 ? tones.light : tones.dark;
    const g = place(bladeHalf(side, w, len, s.mid ?? 0.45, s.curl ?? 0.7, s.fold ?? 0.35, s.seg ?? 3), p);
    part.add(g, (cc) => (cc.distanceTo(base) < len * cut ? b : t));
  }
}

/** A carrot frond (R2; was 3 star tufts = a pinwheel): a thin stem from `a` along `dir`, lacy leaflets (2 tris each) alternating
 *  left and right up its length, swept toward the tip, plus a tip leaflet. */
function frond(part: SoftPart, a: THREE.Vector3, dir: THREE.Vector3, len: number, n: number, size: number): void {
  const d = dir.clone().normalize();
  const tip = a.clone().addScaledVector(d, len);
  part.add(stick([a.x, a.y, a.z], [tip.x, tip.y, tip.z], 0.011, 0.007, 3), 'green');
  const side = new THREE.Vector3(0, 1, 0).cross(d);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  const up = d.clone().cross(side).normalize();
  const v: number[] = [];
  const kite = (at: THREE.Vector3, out: THREE.Vector3, l: number): void => {
    const t = at.clone().addScaledVector(out, l);
    const m = at.clone().addScaledVector(out, l * 0.45);
    const s1 = m.clone().addScaledVector(d, l * 0.32).addScaledVector(up, l * 0.1);
    const s2 = m.clone().addScaledVector(d, -l * 0.26).addScaledVector(up, -l * 0.05);
    v.push(at.x, at.y, at.z, s1.x, s1.y, s1.z, t.x, t.y, t.z, at.x, at.y, at.z, t.x, t.y, t.z, s2.x, s2.y, s2.z);
  };
  for (let k = 0; k < n; k++) {
    const f = 0.3 + (0.62 * k) / Math.max(1, n - 1);
    const at = a.clone().addScaledVector(d, len * f);
    const sgn = k % 2 ? 1 : -1;
    const out = side.clone().multiplyScalar(sgn).addScaledVector(d, 0.75).addScaledVector(up, 0.25).normalize();
    kite(at, out, size * (1.15 - 0.45 * f));
  }
  kite(tip.clone().addScaledVector(d, -0.01), d.clone().addScaledVector(up, 0.2).normalize(), size * 0.7);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  let i = 0;
  part.add(g, () => ((i++ >> 1) % 2 ? 'lime' : 'green'));
}

/** A stick from a to b (open tube, `radial` sides), radius r0 at a, r1 at b. */
function stick(a: readonly number[], b: readonly number[], r0: number, r1: number, radial = 4): THREE.BufferGeometry {
  const A = new THREE.Vector3(a[0], a[1], a[2]);
  const B = new THREE.Vector3(b[0], b[1], b[2]);
  const g = new THREE.CylinderGeometry(r1, r0, Math.max(0.01, A.distanceTo(B)), radial, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}

/** A smooth ellipsoid placed at p. */
const blob = (rx: number, ry: number, rz: number, seg: number, rings: number, p: Place): THREE.BufferGeometry => place(bean(rx, ry, rz, seg, rings), p);

/** A small flat star (8 triangles): flowers, berries. */
function star(r: number, h: number, p: Place): THREE.BufferGeometry {
  const o = new THREE.OctahedronGeometry(1, 0);
  o.deleteAttribute('normal');
  o.deleteAttribute('uv');
  const g = mergeVertices(o).scale(r, h, r);
  g.computeVertexNormals();
  return place(g, p);
}

const around = (i: number, n: number, off = 0): number => (i / n) * Math.PI * 2 + off;

// ---------- sprouts ----------
function sproutDicot(p: SoftPart, stem: PaletteName = 'green'): void {
  p.add(stick([0, 0, 0], [0, 0.12, 0], 0.018, 0.014, 4), stem);
  for (const yaw of [0, Math.PI]) addLeaf(p, 0.055, 0.11, { y: 0.115, tilt: 1.05, yaw: yaw + 0.3 }, L_FRESH, { mid: 0.5, curl: 0.35, seg: 2 });
}
function sproutBlades(p: SoftPart): void {
  p.add(place(new THREE.ConeGeometry(0.02, 0.22, 4), { y: 0.11, roll: 0.12 }), tone('lime', 'green', 'green'));
  p.add(place(new THREE.ConeGeometry(0.017, 0.16, 4), { x: 0.03, y: 0.08, roll: -0.25 }), tone('lime', 'lime', 'green'));
}
function sproutPins(p: SoftPart, cap: Paint): void {
  for (const [x, z, h] of [[-0.04, 0.01, 0.08], [0.045, -0.025, 0.06]] as const) {
    p.add(stick([x, 0, z], [x, h, z], 0.016, 0.013, 4), 'white');
    p.add(blob(0.04, 0.032, 0.04, 6, 3, { x, y: h, z }), cap);
  }
}

// ---------- the crops (full = ripe, small = growing) ----------
type Build = (p: SoftPart, glow: SoftPart) => void;
interface CropArt { sprout: (p: SoftPart) => void; small: Build; full: Build; produce: (p: SoftPart) => void }

function turnipLeaves(p: SoftPart, n: number, len: number, y: number): void {
  for (let i = 0; i < n; i++) addLeaf(p, 0.075 * (len / 0.3), len, { y, tilt: 0.55 + (i % 2) * 0.25, yaw: around(i, n, 0.4) }, L_FRESH, { mid: 0.62, curl: 0.9 });
}
/** The turnip root: purple shoulders, white below (a little rose on the very top). */
const TURNIP: Paint = (c, n) => (c.y > 0.125 ? (n.y > 0.8 ? 'rose' : 'orchid') : n.y < -0.3 ? 'silver' : 'white');

/** Carrot top: `n` fronds fanning out of the crown, each a lacy stem (R2). */
function carrotTop(p: SoftPart, n: number, len: number, leaflets: number, y: number, size: number, off = 0.2): void {
  const tilts = [0.2, 0.45, 0.38, 0.55, 0.3];
  for (let i = 0; i < n; i++) {
    const yaw = around(i, n, off);
    const tilt = tilts[i % tilts.length]!;
    const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(yaw), Math.cos(tilt), Math.sin(tilt) * Math.sin(yaw));
    frond(p, new THREE.Vector3(0, y, 0), dir, len * (1 - (i % 3) * 0.1), leaflets, size);
  }
}
/** The carrot root: orange with a clay ring every band, a pale crown top. h = the root's length below its top. */
function carrotRoot(p: SoftPart, r: number, h: number, top: number): void {
  const pts = [[0.004, -h], [r * 0.35, -h * 0.7], [r * 0.75, -h * 0.35], [r, -0.03], [r * 0.85, 0], [r * 0.3, 0.012]].map(([a, b]) => new THREE.Vector2(a, b! + top));
  p.add(new THREE.LatheGeometry(pts, 7), (c, n) => (n.y > 0.6 ? 'gold' : Math.floor((top - c.y) / (h / 5)) % 2 ? 'clay' : 'orange'));
}

function beetLeaf(p: SoftPart, yaw: number, s: number, y = 0.08): void {
  const tilt = 0.45;
  const dir = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const end = dir.clone().multiplyScalar(0.12 * s).add(new THREE.Vector3(0, y, 0));
  p.add(stick([0, y, 0], [end.x, end.y, end.z], 0.016 * s, 0.012 * s, 3), 'crimson');
  // a broad, ruffled blade: red at the base (the veins run in), deep green above, the tip drooping
  addLeaf(p, 0.1 * s, 0.25 * s, { x: end.x, y: end.y, z: end.z, tilt: tilt + 0.15, yaw }, L_BEET, { mid: 0.4, curl: 0.95, fold: 0.45 });
}
const BEET_ROOT: Paint = (c, n) => (n.y > 0.55 ? 'red' : n.y < -0.4 || c.y < 0.05 ? 'plum' : 'crimson');

function onionTubes(p: SoftPart, n: number, h: number, y: number): void {
  const tubeTone: Paint = (_c, nn) => (nn.y > 0.4 ? 'lime' : nn.x - nn.z > 0.2 ? 'lime' : 'green');
  for (let i = 0; i < n; i++) {
    const a = around(i, n, 0.5);
    const hh = h * (1 - (i % 3) * 0.12);
    p.add(place(new THREE.ConeGeometry(0.02, hh, 4), { x: Math.cos(a) * 0.025, y: y + hh / 2, z: Math.sin(a) * 0.025, roll: Math.cos(a) * 0.14, tilt: Math.sin(a) * 0.14 }), tubeTone);
  }
}
function onionBulb(p: SoftPart): void {
  const pts = [[0.012, 0], [0.11, 0.03], [0.135, 0.1], [0.075, 0.18], [0.026, 0.225]].map(([a, b]) => new THREE.Vector2(a, b));
  p.add(new THREE.LatheGeometry(pts, 8), (c, n) => {
    if (c.y < 0.025) return 'rust';
    if (n.y > 0.7) return 'sand';
    const seg = Math.floor(((Math.atan2(c.z, c.x) + Math.PI) / (Math.PI * 2)) * 8);
    return seg % 2 === 0 ? 'clay' : 'tan';
  });
}

function leekStalk(p: SoftPart, x: number, z: number, h: number, r: number, blades: number, yaw: number): void {
  const shaft = new THREE.CylinderGeometry(r, r * 1.1, h, 6, 3, false);
  shaft.translate(x, h / 2, z);
  p.add(shaft, (c, n) => (c.y < h * 0.4 ? (n.y < -0.5 ? 'silver' : 'white') : c.y < h * 0.75 ? 'lime' : n.y > 0.5 ? 'lime' : 'green'));
  for (let i = 0; i < blades; i++) {
    const side = i % 2 ? Math.PI : 0;
    const len = 0.3 * (h / 0.32) * (1 - Math.floor(i / 2) * 0.2);
    addLeaf(p, 0.04, len, { x, y: h - 0.03, z, tilt: 0.3 + Math.floor(i / 2) * 0.4, yaw: yaw + side }, { light: ['green', 'lime'], dark: ['forest', 'green'], at: 0.2 }, { mid: 0.3, curl: 0.8, fold: 0.5 });
  }
}

/** A bramble cane: a thick woody arch out of the bush, returns its tip (berries hang there). */
function cane(p: SoftPart, yaw: number, len: number, h: number): THREE.Vector3 {
  const out = (d: number, y: number): number[] => [Math.cos(yaw) * d, y, Math.sin(yaw) * d];
  const mid = out(len * 0.55, h);
  const tip = out(len, h * 0.78);
  const wood: Paint = 'plum';
  p.add(stick(out(0.06, 0.12), mid, 0.024, 0.02, 4), wood);
  p.add(stick(mid, tip, 0.02, 0.014, 4), wood);
  return new THREE.Vector3(tip[0], tip[1], tip[2]);
}
/** A hanging cluster of 3 berries (round, a light cap on top). */
function berries(p: SoftPart, at: THREE.Vector3, r: number): void {
  for (const [dx, dy, dz] of [[0, -0.02, 0], [0.038, -0.05, 0.02], [-0.03, -0.06, 0.03]] as const) {
    p.add(star(r, r * 0.95, { x: at.x + dx, y: at.y + dy, z: at.z + dz, yaw: 0.4 }), (_c, n) => (n.y > 0.75 ? 'rose' : n.y < -0.4 ? 'plum' : 'magenta'));
  }
}

function groundLeaves(p: SoftPart, n: number, len: number, off: number, tones: LeafTones = L_DEEP): void {
  for (let i = 0; i < n; i++) addLeaf(p, len * 0.6, len, { y: 0.015, tilt: 1.25, yaw: around(i, n, off) }, tones, { mid: 0.5, curl: 0.25, fold: 0.2 });
}

function mushroomCap(p: SoftPart, x: number, z: number, stemH: number, capR: number, capH: number, cap: Paint, gill: PaletteName, stemTone: PaletteName): void {
  p.add(new THREE.CylinderGeometry(capR * 0.28, capR * 0.34, stemH, 6, 1, true).translate(x, stemH / 2, z), stemTone);
  p.add(new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(capR, capH, capR).translate(x, stemH - 0.01, z), cap);
  p.add(new THREE.CircleGeometry(capR, 8).rotateX(Math.PI / 2).translate(x, stemH - 0.01, z), gill);
}

/** The pale spots of a bell cap: [side, on the shoulder (true) or low on the skirt, size, tone]. */
const CAP_SPOTS = [[0, true, 0.2, 'white'], [2, true, 0.16, 'cyan'], [4, true, 0.2, 'white'], [1, false, 0.17, 'cyan'], [3, false, 0.2, 'white'], [5, false, 0.15, 'cyan']] as const;
/** A bell cap (glowcap): lathe profile, 6 sides, plum with pale spots like its picture (24 Dec); the gill disc under it. */
function bellCap(p: SoftPart, x: number, y: number, z: number, r: number): void {
  const pts = [[r, 0], [r * 0.78, r * 0.55], [r * 0.35, r * 1.0], [0, r * 1.1]].map(([a, b]) => new THREE.Vector2(a, b));
  const g = new THREE.LatheGeometry(pts, 6);
  g.translate(x, y, z);
  p.add(g, (_c, n) => (n.y > 0.75 ? 'orchid' : 'plum'));
  p.add(new THREE.CircleGeometry(r, 6).rotateX(Math.PI / 2).translate(x, y, z), 'cream');
  for (const [side, high, size, col] of CAP_SPOTS) {
    const yaw = ((side + 0.5) * Math.PI) / 3;
    const out = (high ? 0.565 : 0.89) * 0.866 * r + 0.002; // the middle of that flat side, a hair in front of it
    const d = new THREE.PlaneGeometry(size * 1.7 * r, size * 1.7 * r).rotateZ(Math.PI / 4).rotateX(high ? -0.69 : -0.33).rotateY(yaw);
    p.add(d.translate(x + Math.sin(yaw) * out, y + (high ? 0.775 : 0.275) * r + 0.002, z + Math.cos(yaw) * out), col);
  }
}

/** Pseudo-random speckle by a triangle's centre (stable). */
const speckle = (c: THREE.Vector3, rate: number): boolean => (Math.abs(Math.sin(c.x * 91.7 + c.z * 47.3 + c.y * 13.1)) % 1) < rate;

/** A hanging pepper pod (R2: round shouldered, bright, was a dark spike): green cap, red body, its tip down. */
function pod(p: SoftPart, x: number, y: number, z: number, len: number, r: number, lean: number, yaw: number, col: PaletteName, plump = false): void {
  const pts = (plump ? [[0.004, -len], [r * 0.55, -len * 0.82], [r * 0.95, -len * 0.45], [r, -len * 0.15], [r * 0.6, 0], [0.014, 0.025]] : [[0.004, -len], [r * 0.8, -len * 0.6], [r, -len * 0.18], [0.014, 0.02]]).map(([a, b]) => new THREE.Vector2(a, b));
  const g = new THREE.LatheGeometry(pts, 5);
  // the cap is found in the pod's OWN frame (a lying pod, the produce, keeps its green cap at the stalk end)
  const toLocal = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationZ(lean)).invert();
  p.add(place(g, { x, y, z, roll: lean, yaw }), (c) => (c.clone().applyMatrix4(toLocal).y > -0.012 ? 'green' : col));
}
function pepperCrown(p: SoftPart, y: number, s: number): void {
  leaves(p, 0, y - 0.03 * s, 0, 0.17 * s, 0.13 * s, 6, 1);
  leaves(p, -0.02 * s, y + 0.05 * s, 0, 0.11 * s, 0.1 * s, 5, 2);
}
/** A clump of big pointed leaves, the same as on the bushes and trees (nature/foliage.ts). */
function leaves(p: SoftPart, x: number, y: number, z: number, r: number, h: number, n: number, seed: number, dark = false): void {
  const s: Soup = { pos: [], nrm: [], col: [] };
  leafDome(s, x, y, z, { rx: r, ry: h, n, yaw: seed * 1.7, seed }, dark ? LEAVES.oak : LEAVES.bush);
  p.soup(s);
}

const PUMPKIN: Paint = (_c, n) => (n.y > 0.6 ? 'gold' : n.y < -0.35 ? 'rust' : 'orange');
function pumpkinGourd(p: SoftPart): void {
  // four fat lobes round the middle: the grooves between them are the ribs
  for (let i = 0; i < 4; i++) {
    const a = around(i, 4, Math.PI / 4);
    p.add(blob(0.12, 0.155, 0.15, 7, 4, { x: Math.cos(a) * 0.11, y: 0.15, z: Math.sin(a) * 0.11, yaw: -a }), PUMPKIN);
  }
  p.add(stick([0, 0.27, 0], [0.015, 0.35, 0.01], 0.028, 0.022, 4), 'walnut');
  p.add(stick([0.015, 0.35, 0.01], [0.07, 0.38, 0.03], 0.022, 0.014, 4), tone('oak', 'walnut', 'walnut'));
}
const MELON: Paint = (c, n) => {
  if (n.y > 0.82) return 'butter';
  if (n.y < -0.5) return 'orange';
  const seg = Math.floor(((Math.atan2(c.z, c.x) + Math.PI) / (Math.PI * 2)) * 10);
  return seg % 2 === 0 ? 'lime' : 'gold';
};
/** Honey root, as on its icon: a BUNCH of three tapering golden-tan roots from one crown, hair rootlets, a lacy frond top. */
const HONEY = tone('sand', 'tan', 'clay', 0.3);
function honeyRoots(p: SoftPart, y: number): void {
  p.add(blob(0.085, 0.045, 0.075, 6, 3, { y: y - 0.005 }), HONEY);
  // [crown end] -> [elbow] -> [tip], fanned so every side shows at least two roots
  for (const [yaw, out, r] of [[0.3, 0.17, 0.056], [2.4, 0.15, 0.05], [4.4, 0.13, 0.046]] as const) {
    const c = Math.cos(yaw);
    const z = Math.sin(yaw);
    const mid = [c * out * 0.65, y * 0.5, z * out * 0.65];
    const tip = [c * out * 1.15, 0.006, z * out * 1.15];
    p.add(stick([c * 0.03, y, z * 0.03], mid, r, r * 0.68, 6), HONEY);
    p.add(stick(mid, tip, r * 0.68, 0.005, 6), HONEY);
    p.add(stick(mid, [mid[0]! - z * 0.07, mid[1]! - 0.045, mid[2]! + c * 0.07], 0.007, 0.002, 3), 'clay');
  }
}
function honeyTop(p: SoftPart, n: number, len: number, y: number): void {
  carrotTop(p, n, len, 5, y, 0.085, 1.2);
}
const BROWN_CAP: Paint = (c, n) => (n.y > 0.55 ? (speckle(c, 0.25) ? 'cream' : 'oak') : 'walnut');

// ---------- MI-8 FIELD AND CASK: barley, cabbage, parsnip, butter squash, hedge plum, emberroot ----------
const EAR: Paint = tone('butter', 'gold', 'clay', 0.3);
/** One barley stalk from the crown: a thin straw, the ear NODDING at its tip (an 8-tri spindle, gold). */
function barleyStalk(p: SoftPart, yaw: number, lean: number, h: number, ear: number): void {
  const tip = [Math.cos(yaw) * Math.sin(lean) * h, Math.cos(lean) * h, Math.sin(yaw) * Math.sin(lean) * h];
  p.add(stick([0, 0.02, 0], tip, 0.011, 0.008, 3), tone('sand', 'tan', 'tan'));
  // the ear's base sits ON the straw's tip, leaning a little further out than the straw (nodding)
  const n = lean + 0.35;
  p.add(star(ear * 0.34, ear, { x: tip[0]! + Math.cos(yaw) * Math.sin(n) * ear * 0.9, y: tip[1]! + Math.cos(n) * ear * 0.9, z: tip[2]! + Math.sin(yaw) * Math.sin(n) * ear * 0.9, roll: -Math.cos(yaw) * n, tilt: Math.sin(yaw) * n }), EAR);
}
/** One wheat stalk (its foot `foot` out of the middle): a straw and a tall ear of two spindles, one on the other, straight on. */
function wheatStalk(p: SoftPart, yaw: number, lean: number, h: number, foot = 0, ears: readonly (readonly [number, number, number])[] = [[0.05, 0.034, 0.062], [0.125, 0.027, 0.062]]): void {
  const at = (d: number): [number, number, number] => [Math.cos(yaw) * (foot + Math.sin(lean) * d), Math.cos(lean) * d, Math.sin(yaw) * (foot + Math.sin(lean) * d)];
  p.add(stick(at(0.02), at(h), 0.012, 0.009, 3), tone('butter', 'gold', 'clay'));
  for (const [d, r, long] of ears) {
    const [x, y, z] = at(h + d);
    p.add(star(r, long, { x, y, z, roll: -Math.cos(yaw) * lean, tilt: Math.sin(yaw) * lean }), tone('butter', 'gold', 'orange', 0.3));
  }
}
function barleyBlades(p: SoftPart, n: number, h: number): void {
  for (let i = 0; i < n; i++) {
    const a = around(i, n, 0.3);
    const hh = h * (1 - (i % 3) * 0.15);
    p.add(place(new THREE.ConeGeometry(0.018, hh, 4), { x: Math.cos(a) * 0.03, y: hh / 2, z: Math.sin(a) * 0.03, roll: -Math.cos(a) * 0.35, tilt: Math.sin(a) * 0.35 }), tone('lime', 'green', 'green'));
  }
}
/** The cabbage head: pale lime top, the sides striped lime / green like folded leaves, dark under. */
const CABBAGE: Paint = (c, n) => {
  if (n.y > 0.72) return 'lime';
  if (n.y < -0.35) return 'forest';
  const seg = Math.floor(((Math.atan2(c.z, c.x) + Math.PI) / (Math.PI * 2)) * 7);
  return seg % 2 === 0 ? 'lime' : 'green';
};
const L_CABBAGE: LeafTones = { light: ['green', 'lime'], dark: ['forest', 'green'], at: 0.2 };
function cabbageWrap(p: SoftPart, n: number, w: number, len: number, tilt: number, y: number, off: number): void {
  for (let i = 0; i < n; i++) addLeaf(p, w, len, { y, tilt, yaw: around(i, n, off) }, L_CABBAGE, { mid: 0.6, curl: 0.5, fold: 0.15 });
}
/** The parsnip root: cream with sand rings, a tan crown top (a pale cousin of the carrot). */
function parsnipRoot(p: SoftPart, r: number, h: number, top: number): void {
  const pts = [[0.004, -h], [r * 0.3, -h * 0.72], [r * 0.7, -h * 0.38], [r, -0.03], [r * 0.85, 0], [r * 0.3, 0.014]].map(([a, b]) => new THREE.Vector2(a, b! + top));
  p.add(new THREE.LatheGeometry(pts, 7), (c, n) => (n.y > 0.6 ? 'tan' : Math.floor((top - c.y) / (h / 6)) % 2 ? 'sand' : 'cream'));
}
/** Parsnip leaves: `n` stalks with a broad, flat, lobed leaf each (celery-like, not the carrot's lace). */
function parsnipTop(p: SoftPart, n: number, len: number, y: number, s: number): void {
  for (let i = 0; i < n; i++) {
    const a = around(i, n, 0.7);
    const top = [Math.cos(a) * 0.07 * s, y + len * (0.8 + (i % 2) * 0.15), Math.sin(a) * 0.07 * s];
    p.add(stick([0, y, 0], top, 0.012, 0.009, 3), 'green');
    addLeaf(p, 0.085 * s, 0.13 * s, { x: top[0], y: top[1], z: top[2], tilt: 0.75, yaw: a + Math.PI / 2 }, L_FRESH, { mid: 0.4, curl: 0.5, fold: 0.3 });
  }
}
/** The butter squash: a bulb and a long neck (lathe, along y), laid on its side; tan with a butter top and a clay belly. */
const SQUASH: Paint = (_c, n) => (n.y > 0.55 ? 'butter' : n.y < -0.4 ? 'clay' : 'tan');
function butterSquash(p: SoftPart, x: number, y: number, z: number, s: number, yaw: number): void {
  const pts = [[0.004, 0], [0.085, 0.02], [0.12, 0.08], [0.11, 0.145], [0.068, 0.195], [0.058, 0.28], [0.048, 0.33], [0.012, 0.35]].map(([a, b]) => new THREE.Vector2(a! * s, b! * s));
  const g = new THREE.LatheGeometry(pts, 7);
  g.translate(0, -0.175 * s, 0);
  p.add(place(g, { x, y, z, roll: Math.PI / 2 - 0.12, yaw }), SQUASH);
  // the stalk on the neck end
  const end = new THREE.Vector3(-0.175 * s, 0.01, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  p.add(stick([x + end.x, y + end.y, z + end.z], [x + end.x * 1.25, y + 0.05 * s, z + end.z * 1.25], 0.016, 0.012, 4), tone('oak', 'walnut', 'walnut'));
}
const PLUM: Paint = (_c, n) => (n.y > 0.65 ? 'orchid' : n.y < -0.3 ? 'dusk' : 'plum');
/** A hedge plum tree's crown: two leafy mounds on a little walnut trunk. */
function plumTree(p: SoftPart, s: number): void {
  p.add(stick([0, 0, 0], [0, 0.2 * s, 0], 0.024 * s, 0.018 * s, 4), tone('oak', 'walnut', 'walnut'));
  p.add(stick([0, 0.16 * s, 0], [0.09 * s, 0.25 * s, 0.03 * s], 0.014, 0.011, 3), 'walnut');
  p.add(stick([0, 0.18 * s, 0], [-0.08 * s, 0.27 * s, -0.04 * s], 0.014, 0.011, 3), 'walnut');
  leaves(p, 0, 0.25 * s, 0, 0.2 * s, 0.16 * s, 6, 1, true);
  leaves(p, 0.03 * s, 0.35 * s, -0.02 * s, 0.13 * s, 0.11 * s, 6, 2);
}
/** Emberroot, as on its icon: one big round wine-red root with a curling tail and rootlets, ORANGE ember cracks over it (the ripe
 *  plant's second mesh, a soft glow), broad dark leaves on red stalks. */
const L_EMBER: LeafTones = { light: ['crimson', 'forest'], dark: ['crimson', 'pine'], at: 0.3 };
const EMBER_ROOT: Paint = (_c, n) => (n.y > 0.5 ? 'crimson' : n.y < -0.3 ? 'outline' : 'walnut');
const EMBER_GLOW: Paint = 'orange';
function emberBulb(p: SoftPart, embers: SoftPart): void {
  const R = 0.125;
  const H = 0.11;
  const Y = 0.135;
  p.add(blob(R, H, R, 8, 4, { y: Y }), EMBER_ROOT);
  p.add(stick([0, 0.05, 0], [0.05, 0.012, 0.02], 0.04, 0.016, 5), 'walnut');
  p.add(stick([0.05, 0.012, 0.02], [0.15, 0.012, 0.0], 0.016, 0.003, 4), 'crimson');
  for (const [a, y] of [[2.2, 0.09], [4.6, 0.085]] as const) {
    p.add(stick([Math.cos(a) * 0.09, y, Math.sin(a) * 0.09], [Math.cos(a) * 0.18, y - 0.06, Math.sin(a) * 0.18], 0.008, 0.002, 3), 'crimson');
  }
  // the cracks: three forked zigzags lying ON the skin, one for each third of the way round (yaw, height -1..1)
  const on = (a: number, t: number): number[] => {
    const k = Math.sqrt(1 - t * t) * 1.02;
    return [Math.cos(a) * R * k, Y + t * H * 1.02, Math.sin(a) * R * k];
  };
  for (const a of [0.5, 2.6, 4.7]) {
    for (const [from, to] of [[[0, 0.75], [0.35, 0.2]], [[0.35, 0.2], [0.05, -0.35]], [[0.35, 0.2], [0.85, -0.05]]] as const) {
      embers.add(stick(on(a + from[0], from[1]), on(a + to[0], to[1]), 0.01, 0.008, 3), EMBER_GLOW);
    }
  }
}
function emberLeaves(p: SoftPart, n: number, len: number, y: number, tilt = 0.45): void {
  for (let i = 0; i < n; i++) {
    const yaw = around(i, n, 0.2);
    const lean = tilt + (i % 2) * 0.25;
    const dir = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), lean).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const end = dir.multiplyScalar(len * 0.3).add(new THREE.Vector3(0, y, 0));
    p.add(stick([0, y, 0], [end.x, end.y, end.z], 0.015, 0.011, 3), 'crimson');
    addLeaf(p, 0.1 * (len / 0.24), len * 0.85, { x: end.x, y: end.y, z: end.z, tilt: lean + 0.1, yaw }, L_EMBER, { mid: 0.55, curl: 0.7, fold: 0.3 });
  }
}

const ART: Record<CropModelId, CropArt> = {
  turnip: {
    sprout: (p) => sproutDicot(p),
    small: (p) => turnipLeaves(p, 4, 0.25, 0),
    full: (p) => {
      p.add(blob(0.13, 0.12, 0.13, 8, 5, { y: 0.09 }), TURNIP);
      turnipLeaves(p, 5, 0.3, 0.17);
    },
    produce: (p) => {
      p.add(blob(0.13, 0.12, 0.13, 8, 5, { y: 0.12 }), TURNIP);
      p.add(place(new THREE.ConeGeometry(0.03, 0.08, 4), { y: 0.0, roll: Math.PI }), 'white');
      turnipLeaves(p, 3, 0.24, 0.2);
    },
  },
  potato: {
    sprout: (p) => sproutDicot(p, 'forest'),
    small: (p) => {
      leaves(p, 0, 0.04, 0, 0.16, 0.13, 6, 1);
      leaves(p, 0.02, 0.12, 0, 0.09, 0.08, 5, 2);
    },
    full: (p) => {
      leaves(p, -0.05, 0.05, -0.03, 0.18, 0.16, 6, 1, true);
      leaves(p, 0.09, 0.05, 0.05, 0.14, 0.13, 6, 2, true);
      leaves(p, 0, 0.16, 0, 0.13, 0.12, 6, 3);
      p.add(star(0.045, 0.024, { x: 0.02, y: 0.275, z: 0.01 }), tone('white', 'silver', 'silver'));
      p.add(star(0.04, 0.022, { x: -0.1, y: 0.2, z: 0.05, yaw: 0.6 }), tone('white', 'silver', 'silver'));
      p.add(blob(0.065, 0.045, 0.05, 6, 3, { x: 0.2, y: 0.025, z: 0.12, yaw: 0.5 }), tone('sand', 'tan', 'oak'));
      p.add(blob(0.055, 0.04, 0.045, 6, 3, { x: -0.13, y: 0.02, z: 0.2, yaw: 2.1 }), tone('sand', 'tan', 'oak'));
    },
    produce: (p) => {
      const skin: Paint = (c, n) => (speckle(c, 0.12) ? 'oak' : n.y > 0.45 ? 'sand' : 'tan');
      p.add(blob(0.15, 0.1, 0.11, 8, 5, { y: 0.1, yaw: 0.3 }), skin);
      p.add(blob(0.1, 0.075, 0.085, 7, 4, { x: 0.13, y: 0.07, z: 0.1, yaw: -0.6 }), skin);
    },
  },
  carrot: {
    sprout: (p) => {
      p.add(stick([0, 0, 0], [0, 0.11, 0], 0.012, 0.009, 3), 'green');
      for (const yaw of [0.3, 0.3 + Math.PI]) addLeaf(p, 0.022, 0.1, { y: 0.1, tilt: 0.9, yaw }, L_FRESH, { curl: 0.3, seg: 2 });
    },
    small: (p) => carrotTop(p, 4, 0.27, 5, 0.02, 0.11),
    full: (p) => {
      carrotRoot(p, 0.1, 0.17, 0.06); // the orange shoulder stands out of the soil with its rings
      carrotTop(p, 5, 0.42, 6, 0.06, 0.115);
    },
    produce: (p) => {
      carrotRoot(p, 0.095, 0.36, 0.36);
      carrotTop(p, 3, 0.22, 4, 0.36, 0.085, 0.6);
    },
  },
  beet: {
    sprout: (p) => sproutDicot(p, 'crimson'),
    small: (p) => {
      for (let i = 0; i < 4; i++) beetLeaf(p, around(i, 4, 0.3), 0.72);
    },
    full: (p) => {
      p.add(blob(0.105, 0.095, 0.105, 7, 4, { y: 0.06 }), BEET_ROOT);
      for (let i = 0; i < 5; i++) beetLeaf(p, around(i, 5, 0.2), 1, 0.12);
    },
    produce: (p) => {
      p.add(blob(0.13, 0.12, 0.13, 8, 5, { y: 0.15 }), BEET_ROOT);
      p.add(place(new THREE.ConeGeometry(0.028, 0.1, 4), { y: 0.02, roll: Math.PI }), 'plum');
      for (let i = 0; i < 3; i++) beetLeaf(p, around(i, 3, 0.4), 0.8, 0.24);
    },
  },
  onion: {
    sprout: (p) => sproutBlades(p),
    small: (p) => {
      p.add(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 5, 1, true).translate(0, 0.025, 0), 'white');
      onionTubes(p, 3, 0.22, 0.04);
    },
    full: (p) => {
      onionBulb(p);
      onionTubes(p, 5, 0.34, 0.2);
    },
    produce: (p) => {
      onionBulb(p);
      onionTubes(p, 3, 0.1, 0.2);
    },
  },
  leek: {
    sprout: (p) => sproutBlades(p),
    small: (p) => leekStalk(p, 0, 0, 0.18, 0.03, 2, 0.4),
    full: (p) => {
      leekStalk(p, -0.06, 0.04, 0.32, 0.05, 4, 0.4);
      leekStalk(p, 0.09, -0.06, 0.24, 0.04, 3, 1.3);
    },
    produce: (p) => leekStalk(p, 0, 0, 0.34, 0.05, 4, 0.4),
  },
  pepper: {
    sprout: (p) => sproutDicot(p),
    small: (p) => {
      p.add(stick([0, 0, 0], [0, 0.2, 0], 0.018, 0.014, 4), tone('oak', 'oak', 'walnut'));
      pepperCrown(p, 0.24, 0.75);
      p.add(star(0.03, 0.018, { x: 0.09, y: 0.29, z: 0.03 }), tone('white', 'silver', 'silver'));
      p.add(star(0.028, 0.016, { x: -0.06, y: 0.3, z: -0.06 }), tone('white', 'silver', 'silver'));
    },
    full: (p) => {
      // a bush: short woody stem, a crown, four fat bright pods hanging OUT past its rim (outside its shadow, readable from every side)
      p.add(stick([0, 0, 0], [0, 0.26, 0], 0.024, 0.018, 4), tone('oak', 'oak', 'walnut'));
      pepperCrown(p, 0.34, 1);
      const pods: [number, PaletteName][] = [[0.3, 'red'], [1.9, 'red'], [3.5, 'red'], [5.0, 'crimson']];
      for (const [a, col] of pods) pod(p, Math.cos(a) * 0.15, 0.31, Math.sin(a) * 0.15, 0.17, 0.05, 0.3, -a, col);
    },
    produce: (p) => {
      pod(p, 0, 0.1, 0, 0.28, 0.085, Math.PI / 2 - 0.2, 0.3, 'red', true);
      pod(p, 0.06, 0.08, 0.1, 0.22, 0.07, Math.PI / 2 - 0.12, -0.6, 'crimson', true);
      p.add(stick([0, 0.115, 0], [-0.03, 0.2, -0.01], 0.014, 0.01, 4), 'green');
    },
  },
  berry: {
    sprout: (p) => sproutDicot(p, 'plum'),
    small: (p) => {
      leaves(p, 0, 0.04, 0, 0.15, 0.12, 6, 1);
      leaves(p, 0.08, 0.03, 0.06, 0.1, 0.09, 5, 2);
      for (let i = 0; i < 2; i++) cane(p, around(i, 2, 0.6), 0.22, 0.17);
      p.add(star(0.03, 0.018, { x: 0.05, y: 0.16, z: 0.04 }), tone('white', 'silver', 'silver'));
    },
    full: (p) => {
      // three leafy mounds in two greens (was one dark dome), three thick arching canes, a berry cluster hanging from each cane tip
      for (const [x, z, s, top] of [[-0.06, -0.04, 1, true], [0.08, -0.02, 0.85, false], [0, 0.08, 0.8, false]] as const) {
        leaves(p, x, 0.05 * s, z, 0.15 * s, 0.17 * s, top ? 5 : 4, Math.round(s * 20), !top);
      }
      for (let i = 0; i < 3; i++) berries(p, cane(p, around(i, 3, 0.5), 0.23, 0.25), 0.044);
    },
    produce: (p) => {
      for (const [x, y, z] of [[0, 0.05, 0], [0.08, 0.05, 0.02], [-0.07, 0.05, 0.04], [0.02, 0.05, 0.09], [0.03, 0.12, 0.03], [-0.04, 0.115, -0.03]] as const) {
        p.add(blob(0.05, 0.05, 0.05, 5, 4, { x, y, z }), (_c, n) => (n.y > 0.75 ? 'rose' : n.y < -0.4 ? 'plum' : 'magenta'));
      }
      addLeaf(p, 0.06, 0.12, { x: -0.02, y: 0.15, z: -0.02, tilt: 0.8, yaw: 2.4 }, L_FRESH, { curl: 0.6 });
    },
  },
  pumpkin: {
    sprout: (p) => sproutDicot(p),
    small: (p) => {
      groundLeaves(p, 3, 0.2, 0.4);
      p.add(stick([0, 0.01, 0], [0.04, 0.08, 0.02], 0.016, 0.012, 4), 'green');
      p.add(place(new THREE.ConeGeometry(0.05, 0.07, 5, 1, true).rotateX(Math.PI), { x: 0.05, y: 0.11, z: 0.025 }), tone('butter', 'gold', 'orange', 0.2));
    },
    full: (p) => {
      pumpkinGourd(p);
      addLeaf(p, 0.15, 0.25, { y: 0.015, tilt: 1.3, yaw: 2.3 }, L_DEEP, { curl: 0.3, fold: 0.2, seg: 2 });
      addLeaf(p, 0.13, 0.22, { y: 0.015, tilt: 1.3, yaw: 4.1 }, L_DEEP, { curl: 0.3, fold: 0.2, seg: 2 });
    },
    produce: (p) => {
      pumpkinGourd(p);
      addLeaf(p, 0.07, 0.11, { x: 0.07, y: 0.37, z: 0.03, tilt: 1.0, yaw: 1.2 }, L_FRESH, { curl: 0.5 });
    },
  },
  sunmelon: {
    sprout: (p) => sproutDicot(p),
    small: (p) => {
      groundLeaves(p, 3, 0.18, 1.1, L_FRESH);
      p.add(stick([0, 0.01, 0], [-0.03, 0.09, 0.02], 0.014, 0.011, 4), 'green');
      p.add(star(0.06, 0.018, { x: -0.035, y: 0.1, z: 0.02, yaw: 0.4 }), tone('butter', 'gold', 'gold', 0.2));
    },
    full: (p) => {
      p.add(blob(0.19, 0.17, 0.19, 10, 6, { y: 0.16 }), MELON);
      p.add(stick([0, 0.32, 0], [0.01, 0.36, 0], 0.018, 0.014, 4), 'green');
      p.add(star(0.07, 0.02, { x: 0.01, y: 0.37, z: 0, yaw: 0.4 }), tone('butter', 'gold', 'gold', 0.2));
      p.add(star(0.025, 0.02, { x: 0.01, y: 0.385, z: 0 }), 'orange');
      addLeaf(p, 0.13, 0.22, { y: 0.015, tilt: 1.3, yaw: 1.2 }, L_FRESH, { curl: 0.3, fold: 0.2 });
      addLeaf(p, 0.12, 0.2, { y: 0.015, tilt: 1.3, yaw: 3.3 }, L_FRESH, { curl: 0.3, fold: 0.2 });
    },
    produce: (p) => {
      p.add(blob(0.19, 0.17, 0.19, 10, 6, { y: 0.17 }), MELON);
      p.add(stick([0, 0.33, 0], [0.03, 0.38, 0], 0.018, 0.014, 4), 'green');
      addLeaf(p, 0.07, 0.11, { x: 0.03, y: 0.37, z: 0, tilt: 1.0, yaw: 0.6 }, L_FRESH, { curl: 0.5 });
    },
  },
  honey_root: {
    sprout: (p) => sproutDicot(p),
    small: (p) => honeyTop(p, 3, 0.27, 0.01),
    full: (p) => {
      honeyRoots(p, 0.19);
      honeyTop(p, 4, 0.24, 0.19);
    },
    produce: (p) => {
      honeyRoots(p, 0.26);
      honeyTop(p, 3, 0.17, 0.26);
    },
  },
  brown_cap: {
    sprout: (p) => sproutPins(p, tone('oak', 'walnut', 'walnut')),
    small: (p) => {
      for (const [x, z, s] of [[-0.04, 0.03, 1], [0.08, -0.06, 0.75]] as const) {
        p.add(new THREE.CylinderGeometry(0.025 * s, 0.03 * s, 0.07 * s, 6, 1, true).translate(x, 0.035 * s, z), 'cream');
        p.add(blob(0.065 * s, 0.05 * s, 0.065 * s, 6, 4, { x, y: 0.08 * s, z }), tone('oak', 'walnut', 'sand'));
      }
    },
    full: (p) => {
      mushroomCap(p, -0.05, 0.03, 0.17, 0.16, 0.1, BROWN_CAP, 'cream', 'white');
      mushroomCap(p, 0.13, -0.09, 0.11, 0.1, 0.065, BROWN_CAP, 'cream', 'white');
    },
    produce: (p) => {
      mushroomCap(p, -0.04, 0.02, 0.15, 0.16, 0.1, BROWN_CAP, 'cream', 'white');
      mushroomCap(p, 0.12, 0.08, 0.09, 0.09, 0.06, BROWN_CAP, 'cream', 'white');
    },
  },
  glowcap: {
    sprout: (p) => sproutPins(p, tone('orchid', 'plum', 'plum', 0.8)),
    small: (p) => {
      for (const [x, z, h] of [[-0.04, 0.02, 0.16], [0.06, -0.04, 0.12], [0.02, 0.08, 0.09]] as const) {
        p.add(new THREE.CylinderGeometry(0.016, 0.022, h, 5, 1, true).translate(x, h / 2, z), 'cream');
        p.add(blob(0.04, 0.035, 0.04, 6, 3, { x, y: h, z }), tone('orchid', 'plum', 'plum', 0.8));
      }
    },
    full: (p, glow) => glowcaps(p, glow),
    produce: (p) => glowcaps(p, p),
  },
  // MI-8 FIELD AND CASK
  barley: {
    sprout: (p) => sproutBlades(p),
    small: (p) => barleyBlades(p, 6, 0.2),
    full: (p) => {
      barleyBlades(p, 3, 0.16);
      for (let i = 0; i < 8; i++) barleyStalk(p, around(i, 8, 0.4), 0.1 + (i % 3) * 0.1, 0.32 - (i % 2) * 0.05, 0.085);
    },
    produce: (p) => {
      // a little sheaf: straws bundled by an oak band, the ears fanned on top
      for (let i = 0; i < 5; i++) barleyStalk(p, around(i, 5, 0.2), 0.08 + (i % 2) * 0.1, 0.3, 0.07);
      p.add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6, 1, true).translate(0, 0.1, 0), tone('oak', 'oak', 'walnut'));
    },
  },
  // THE KITCHEN CHAIN: wheat stands straight and dense, with long fat ears (barley nods).
  wheat: {
    sprout: (p) => sproutBlades(p),
    small: (p) => barleyBlades(p, 7, 0.26),
    full: (p) => {
      barleyBlades(p, 3, 0.2);
      // a full clump: twelve stalks, each with one long fat ear (two spindles per ear would cost four stalks)
      for (let i = 0; i < 12; i++) wheatStalk(p, around(i, 12, 0.3), 0.05 + (i % 3) * 0.12, 0.42 - (i % 3) * 0.05, 0.02 + (i % 3) * 0.035, [[0.09, 0.043, 0.115]]);
    },
    produce: (p) => {
      for (let i = 0; i < 5; i++) wheatStalk(p, around(i, 5, 0.2), 0.05 + (i % 2) * 0.09, 0.28);
      p.add(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 6, 1, true).translate(0, 0.12, 0), tone('red', 'crimson', 'crimson'));
    },
  },
  cabbage: {
    sprout: (p) => sproutDicot(p),
    small: (p) => {
      p.add(blob(0.05, 0.045, 0.05, 6, 3, { y: 0.04 }), CABBAGE);
      cabbageWrap(p, 5, 0.075, 0.13, 1.0, 0.02, 0.2);
    },
    full: (p) => {
      p.add(blob(0.13, 0.115, 0.13, 8, 5, { y: 0.11 }), CABBAGE);
      cabbageWrap(p, 5, 0.12, 0.18, 1.2, 0.02, 0.5);
      cabbageWrap(p, 2, 0.1, 0.13, 0.35, 0.05, 1.1);
    },
    produce: (p) => {
      p.add(blob(0.13, 0.115, 0.13, 8, 5, { y: 0.12 }), CABBAGE);
      cabbageWrap(p, 3, 0.1, 0.13, 0.6, 0.04, 0.3);
    },
  },
  parsnip: {
    sprout: (p) => sproutDicot(p),
    small: (p) => parsnipTop(p, 3, 0.15, 0, 0.85),
    full: (p) => {
      parsnipRoot(p, 0.085, 0.15, 0.05);
      parsnipTop(p, 4, 0.2, 0.06, 1);
    },
    produce: (p) => {
      parsnipRoot(p, 0.09, 0.36, 0.36);
      parsnipTop(p, 2, 0.1, 0.36, 0.7);
    },
  },
  butter_squash: {
    sprout: (p) => sproutDicot(p),
    small: (p) => {
      groundLeaves(p, 3, 0.19, 0.9);
      p.add(stick([0, 0.01, 0], [-0.04, 0.08, 0.02], 0.016, 0.012, 4), 'green');
      p.add(place(new THREE.ConeGeometry(0.05, 0.07, 5, 1, true).rotateX(Math.PI), { x: -0.05, y: 0.11, z: 0.025 }), tone('butter', 'butter', 'gold', 0.2));
    },
    full: (p) => {
      butterSquash(p, 0.02, 0.1, 0, 1, 0.5);
      addLeaf(p, 0.14, 0.24, { y: 0.015, tilt: 1.3, yaw: 2.6 }, L_DEEP, { curl: 0.3, fold: 0.2, seg: 2 });
      addLeaf(p, 0.12, 0.2, { y: 0.015, tilt: 1.3, yaw: 4.4 }, L_DEEP, { curl: 0.3, fold: 0.2, seg: 2 });
    },
    produce: (p) => butterSquash(p, 0, 0.1, 0, 1, 0),
  },
  hedge_plum: {
    sprout: (p) => sproutDicot(p, 'plum'),
    small: (p) => {
      p.add(stick([0, 0, 0], [0, 0.15, 0], 0.018, 0.014, 4), tone('oak', 'walnut', 'walnut'));
      leaves(p, 0, 0.16, 0, 0.14, 0.13, 6, 1);
      p.add(star(0.03, 0.018, { x: 0.07, y: 0.25, z: 0.03 }), tone('white', 'rose', 'rose'));
    },
    full: (p) => {
      plumTree(p, 1);
      // four plums hang OUT under the rim of the crown (readable from every side)
      for (const [a, y] of [[0.4, 0.24], [2.0, 0.22], [3.5, 0.25], [5.1, 0.21]] as const) p.add(blob(0.042, 0.048, 0.042, 5, 3, { x: Math.cos(a) * 0.15, y, z: Math.sin(a) * 0.15 }), PLUM);
    },
    produce: (p) => {
      for (const [x, z] of [[0, 0], [0.085, 0.03], [-0.03, 0.08]] as const) p.add(blob(0.05, 0.056, 0.05, 6, 4, { x, y: 0.056, z }), PLUM);
      p.add(stick([0.02, 0.1, 0.03], [0.0, 0.16, 0.0], 0.008, 0.006, 3), 'walnut');
      addLeaf(p, 0.05, 0.11, { x: 0, y: 0.15, z: 0, tilt: 1.0, yaw: 2.2 }, L_FRESH, { curl: 0.5 });
    },
  },
  emberroot: {
    sprout: (p) => sproutDicot(p, 'crimson'),
    small: (p) => emberLeaves(p, 4, 0.19, 0, 0.75),
    full: (p, glow) => {
      emberBulb(p, glow);
      emberLeaves(p, 4, 0.22, 0.23);
    },
    produce: (p) => {
      emberBulb(p, p);
      emberLeaves(p, 3, 0.18, 0.23);
    },
  },
};

function glowcaps(p: SoftPart, caps: SoftPart): void {
  for (const [x, z, h, r] of [[-0.04, 0.02, 0.32, 0.09], [0.1, -0.05, 0.24, 0.075], [0.02, 0.12, 0.17, 0.06]] as const) {
    p.add(new THREE.CylinderGeometry(0.022, 0.03, h, 5, 1, true).translate(x, h / 2, z), (_c, n) => (n.x - n.z > 0.2 ? 'white' : 'cream'));
    bellCap(caps, x, h - 0.01, z, r);
  }
}

/** The ripe crops with a glowing second mesh, and its glow tint + strength. */
export const GLOWING: Readonly<Record<string, readonly [PaletteName, number]>> = { 'glowcap:full': ['plum', 0.8], 'emberroot:full': ['orange', 0.7] };

/** The crop a seed grows, when it is one of the 19 modelled crops (splice seeds that grow a crop look like it too). */
export function cropOfSeedModel(seed: string): CropModelId | null {
  let id: string;
  try {
    id = seedProduct(seed as SeedId);
  } catch {
    return null;
  }
  return isCropModelId(id) ? id : null;
}

/** The crop model of a seed at a stage, or null when the seed does not grow a modelled crop (plants3d.ts keeps its old forms). */
export function cropModelForSeed(seed: string, stage: CropStage): THREE.Group | null {
  const id = cropOfSeedModel(seed);
  return id ? cropModel(id, stage) : null;
}

/** The crop model for one stage (y 0 = soil or block top), or null for an unknown id. Builds new geometry: cache it (plants3d.ts does).
 *  R2: the ripe model is drawn RIPE_GROW bigger (capped so it stays inside the cell). */
export function cropModel(id: string, stage: CropStage): THREE.Group | null {
  if (!isCropModelId(id)) return null;
  const art = ART[id];
  const p = new SoftPart();
  const glow = new SoftPart();
  /** Only the ripe glowcap's caps glow (the one crop with a second mesh). */
  const glowing = GLOWING[`${id}:${stage}`];
  if (stage === 'sprout') art.sprout(p);
  else art[stage](p, glow);
  const root = new THREE.Group();
  root.name = `crop:${id}:${stage}`;
  root.add(p.mesh(MAT(), SHADE));
  if (glowing) root.add(glow.mesh(cropGlow(glowing[0], glowing[1]), SHADE));
  if (stage === 'full') {
    const box = new THREE.Box3().setFromObject(root);
    const reach = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
    const s = Math.min(RIPE_GROW, RIPE_REACH / reach);
    root.traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).scale(s, s, s); });
  }
  return root;
}

/** FV3 / FV4: how the HARVESTED crop lies about (a pulled carrot with its top, a beet with its tail, a pepper pod, a berry cluster ...):
 *  the same parts as the ripe model, as the item. y 0 = its lowest point, centred on x / z. ONE mesh, the shared crop material (the
 *  glowcap's caps are painted, not glowing). icon = the still-picture pose (long produce diagonal). Builds new geometry: cache it. */
export function cropProduce(id: string, icon = false): THREE.Mesh | null {
  if (!isCropModelId(id)) return null;
  const p = new SoftPart();
  ART[id].produce(p);
  const mesh = p.mesh(MAT(), heightShade(0, 0.3, 0.86, 1.04));
  const g = mesh.geometry as THREE.BufferGeometry;
  const roll = (icon ? ICON_ROLL : PRODUCE_ROLL)[id];
  if (roll) g.rotateZ(roll);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  mesh.name = `produce:${id}`;
  return mesh;
}
/** Long produce LIES on its side (carrot, leek): a spinning drop then always shows its length (tilted half up, it went end-on). */
const PRODUCE_ROLL: Partial<Record<CropModelId, number>> = { carrot: 1.3, leek: -1.25, parsnip: 1.3, barley: -1.25, wheat: -1.25 };
/** FV4: in a still picture (icon, seed sack) they lean DIAGONAL, the classic carrot read. */
const ICON_ROLL: Partial<Record<CropModelId, number>> = { carrot: 0.75, leek: -0.8, parsnip: 0.75, barley: -0.8, wheat: -0.8 };
