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
import { bean, heightShade, SoftPart, softMat, type Paint } from '../models/softBake.ts';

export type CropStage = 'sprout' | 'small' | 'full';
export const CROP_MODEL_IDS = ['turnip', 'potato', 'carrot', 'beet', 'onion', 'leek', 'pepper', 'berry', 'pumpkin', 'sunmelon', 'honey_root', 'brown_cap', 'glowcap'] as const;
export type CropModelId = (typeof CROP_MODEL_IDS)[number];
export const isCropModelId = (id: string): id is CropModelId => (CROP_MODEL_IDS as readonly string[]).includes(id);
/** Triangle budget per crop and stage (FV2). */
export const CROP_TRI_BUDGET = 200;

const SHADE = heightShade(0, 0.45, 0.74, 1.06);
const MAT = (): THREE.MeshStandardMaterial => softMat(0.85, 0);
let glowMat: THREE.MeshStandardMaterial | null = null;
/** The glowcap's cap material: vertex colours plus a soft cyan glow (the one second draw call of a crop). */
function capGlow(): THREE.MeshStandardMaterial {
  return (glowMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: new THREE.Color(hex('cyan')), emissiveIntensity: 0.45 }));
}

// ---------- paint ----------
/** Up / side / down tones by the face normal. */
const tone = (up: PaletteName, side: PaletteName, down: PaletteName, k = 0.4): Paint => (_c, n) => (n.y > k ? up : n.y < -0.3 ? down : side);
const LEAF = tone('lime', 'green', 'forest');
const DARK_LEAF = tone('green', 'forest', 'pine');

// ---------- geometry helpers (each returns a geometry already placed in the crop frame) ----------
interface Place { x?: number; y?: number; z?: number; tilt?: number; yaw?: number; roll?: number }
function place(g: THREE.BufferGeometry, p: Place): THREE.BufferGeometry {
  if (p.roll) g.rotateZ(p.roll);
  if (p.tilt) g.rotateX(p.tilt);
  if (p.yaw) g.rotateY(p.yaw);
  g.translate(p.x ?? 0, p.y ?? 0, p.z ?? 0);
  return g;
}

/** A chunky lozenge leaf (8 triangles): base at the origin, tip at +y, widest at `mid` of the length, `t` thick. tilt leans it to +z. */
function leaf(w: number, len: number, t: number, mid: number, p: Place): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.OctahedronGeometry(1, 0);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g); // shared corners: smooth normals, a soft puffy leaf instead of a hard kite
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setXYZ(i, pos.getX(i) * w, y > 0.5 ? len : y < -0.5 ? 0 : len * mid, pos.getZ(i) * t);
  }
  g.computeVertexNormals();
  return place(g, p);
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
  for (const yaw of [0, Math.PI]) p.add(leaf(0.07, 0.12, 0.018, 0.55, { y: 0.115, tilt: 1.1, yaw: yaw + 0.3 }), LEAF);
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
interface CropArt { sprout: (p: SoftPart) => void; small: Build; full: Build }

function turnipLeaves(p: SoftPart, n: number, len: number, y: number): void {
  for (let i = 0; i < n; i++) p.add(leaf(0.06 * (len / 0.3), len, 0.018, 0.66, { y, tilt: 0.75 + (i % 2) * 0.2, yaw: around(i, n, 0.4) }), LEAF);
}

function carrotStem(p: SoftPart, yaw: number, tilt: number, len: number, tufts: number): void {
  const dir = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const tip = dir.clone().multiplyScalar(len).add(new THREE.Vector3(0, 0.05, 0));
  p.add(stick([0, 0.05, 0], [tip.x, tip.y, tip.z], 0.013, 0.008, 3), 'green');
  for (let k = 0; k < tufts; k++) {
    const f = 1 - k * 0.28;
    const at = dir.clone().multiplyScalar(len * f).add(new THREE.Vector3(0, 0.05, 0));
    const s = 1 - k * 0.15;
    p.add(star(0.062 * s, 0.03 * s, { x: at.x, y: at.y, z: at.z, yaw: yaw + k * 0.7, tilt: tilt * 0.6 }), LEAF);
  }
}

function beetLeaf(p: SoftPart, yaw: number, s: number): void {
  const tilt = 0.5;
  const dir = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const end = dir.clone().multiplyScalar(0.13 * s).add(new THREE.Vector3(0, 0.08, 0));
  p.add(stick([0, 0.08, 0], [end.x, end.y, end.z], 0.016 * s, 0.012 * s, 3), 'crimson');
  // red at the base of the blade (the veins), dark green above
  const base = end.y + 0.07 * s;
  p.add(leaf(0.085 * s, 0.25 * s, 0.022, 0.55, { x: end.x, y: end.y, z: end.z, tilt: tilt + 0.1, yaw }), (c, n) => (c.y < base ? (n.y < -0.2 ? 'plum' : 'crimson') : n.y > 0.3 ? 'green' : n.y < -0.3 ? 'forest' : 'green'));
}

function onionTubes(p: SoftPart, n: number, h: number, y: number): void {
  const tubeTone: Paint = (_c, nn) => (nn.y > 0.4 ? 'lime' : nn.x - nn.z > 0.2 ? 'lime' : 'green');
  for (let i = 0; i < n; i++) {
    const a = around(i, n, 0.5);
    const hh = h * (1 - (i % 3) * 0.12);
    p.add(place(new THREE.ConeGeometry(0.02, hh, 4), { x: Math.cos(a) * 0.025, y: y + hh / 2, z: Math.sin(a) * 0.025, roll: Math.cos(a) * 0.14, tilt: Math.sin(a) * 0.14 }), tubeTone);
  }
}

function leekStalk(p: SoftPart, x: number, z: number, h: number, r: number, blades: number, yaw: number): void {
  const shaft = new THREE.CylinderGeometry(r, r * 1.1, h, 6, 3, false);
  shaft.translate(x, h / 2, z);
  p.add(shaft, (c, n) => (c.y < h * 0.4 ? (n.y > 0.5 ? 'white' : 'white') : c.y < h * 0.75 ? 'lime' : n.y > 0.5 ? 'lime' : 'green'));
  for (let i = 0; i < blades; i++) {
    const side = i % 2 ? Math.PI : 0;
    p.add(leaf(0.042, 0.3 * (h / 0.32) * (1 - Math.floor(i / 2) * 0.2), 0.01, 0.3, { x, y: h - 0.03, z, tilt: 0.45 + Math.floor(i / 2) * 0.45, yaw: yaw + side }), tone('lime', 'green', 'forest', 0.3));
  }
}

function cane(p: SoftPart, yaw: number, len: number, h: number): THREE.Vector3 {
  const out = (d: number, y: number): number[] => [Math.cos(yaw) * d, y, Math.sin(yaw) * d];
  const mid = out(len * 0.45, h);
  const tip = out(len, h * 0.55);
  p.add(stick([0, 0, 0], mid, 0.018, 0.015, 3), tone('orchid', 'plum', 'plum'));
  p.add(stick(mid, tip, 0.015, 0.01, 3), tone('orchid', 'plum', 'plum'));
  return new THREE.Vector3(mid[0], mid[1], mid[2]);
}

function groundLeaves(p: SoftPart, n: number, len: number, off: number, paint: Paint = DARK_LEAF): void {
  for (let i = 0; i < n; i++) p.add(leaf(len * 0.55, len, 0.025, 0.5, { y: 0.015, tilt: 1.3, yaw: around(i, n, off) }), paint);
}

function mushroomCap(p: SoftPart, x: number, z: number, stemH: number, capR: number, capH: number, cap: Paint, gill: PaletteName, stemTone: PaletteName): void {
  p.add(new THREE.CylinderGeometry(capR * 0.28, capR * 0.34, stemH, 6, 1, true).translate(x, stemH / 2, z), stemTone);
  p.add(new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(capR, capH, capR).translate(x, stemH - 0.01, z), cap);
  p.add(new THREE.CircleGeometry(capR, 8).rotateX(Math.PI / 2).translate(x, stemH - 0.01, z), gill);
}

/** A bell cap (glowcap): lathe profile, 6 sides; the gill disc under it. */
function bellCap(p: SoftPart, x: number, y: number, z: number, r: number): void {
  const pts = [[r, 0], [r * 0.78, r * 0.55], [r * 0.35, r * 1.0], [0, r * 1.1]].map(([a, b]) => new THREE.Vector2(a, b));
  const g = new THREE.LatheGeometry(pts, 6);
  g.translate(x, y, z);
  p.add(g, (c, n) => (n.y > 0.75 ? 'white' : n.y > 0.3 ? 'cyan' : 'sky'));
  p.add(new THREE.CircleGeometry(r, 6).rotateX(Math.PI / 2).translate(x, y, z), 'sky');
}

/** Pseudo-random speckle by a triangle's centre (stable). */
const speckle = (c: THREE.Vector3, rate: number): boolean => (Math.abs(Math.sin(c.x * 91.7 + c.z * 47.3 + c.y * 13.1)) % 1) < rate;

const ART: Record<CropModelId, CropArt> = {
  turnip: {
    sprout: (p) => sproutDicot(p),
    small: (p) => turnipLeaves(p, 4, 0.25, 0),
    full: (p) => {
      p.add(blob(0.13, 0.12, 0.13, 8, 5, { y: 0.09 }), (c, n) => (c.y > 0.125 ? (n.y > 0.8 ? 'rose' : 'orchid') : n.y < -0.3 ? 'silver' : 'white'));
      turnipLeaves(p, 5, 0.3, 0.17);
    },
  },
  potato: {
    sprout: (p) => sproutDicot(p, 'forest'),
    small: (p) => {
      p.add(blob(0.14, 0.1, 0.14, 7, 4, { y: 0.08 }), DARK_LEAF);
      for (let i = 0; i < 5; i++) p.add(leaf(0.07, 0.15, 0.022, 0.5, { y: 0.08, tilt: 0.7, yaw: around(i, 5) }), LEAF);
    },
    full: (p) => {
      p.add(blob(0.2, 0.13, 0.2, 7, 4, { y: 0.1 }), DARK_LEAF);
      for (let i = 0; i < 6; i++) p.add(leaf(0.08, 0.17, 0.025, 0.5, { y: 0.09, tilt: 1.05, yaw: around(i, 6) }), LEAF);
      for (let i = 0; i < 3; i++) p.add(leaf(0.07, 0.15, 0.022, 0.5, { y: 0.17, tilt: 0.55, yaw: around(i, 3, 0.5) }), LEAF);
      p.add(star(0.04, 0.022, { x: 0.05, y: 0.29, z: -0.03 }), tone('white', 'silver', 'silver'));
      p.add(star(0.035, 0.02, { x: -0.07, y: 0.26, z: 0.05, yaw: 0.6 }), tone('white', 'silver', 'silver'));
      p.add(blob(0.065, 0.045, 0.05, 6, 3, { x: 0.2, y: 0.025, z: 0.12, yaw: 0.5 }), tone('sand', 'tan', 'oak'));
      p.add(blob(0.055, 0.04, 0.045, 6, 3, { x: -0.13, y: 0.02, z: 0.2, yaw: 2.1 }), tone('sand', 'tan', 'oak'));
    },
  },
  carrot: {
    sprout: (p) => {
      p.add(stick([0, 0, 0], [0, 0.11, 0], 0.012, 0.009, 3), 'green');
      for (const yaw of [0.3, 0.3 + Math.PI]) p.add(leaf(0.025, 0.1, 0.01, 0.5, { y: 0.1, tilt: 0.9, yaw }), LEAF);
    },
    small: (p) => {
      for (let i = 0; i < 3; i++) carrotStem(p, around(i, 3, 0.3), 0.3, 0.26, 2);
    },
    full: (p) => {
      const shoulder = new THREE.CylinderGeometry(0.085, 0.02, 0.17, 7, 2, false);
      shoulder.translate(0, -0.045, 0); // mostly in the soil: only the orange shoulder shows
      p.add(shoulder, (c, n) => (n.y > 0.5 ? 'orange' : c.y > 0.02 ? 'orange' : 'clay'));
      const tilts = [0.18, 0.38, 0.42, 0.3];
      const lens = [0.56, 0.46, 0.44, 0.5];
      for (let i = 0; i < 4; i++) carrotStem(p, around(i, 4, 0.2), tilts[i]!, lens[i]!, 3);
    },
  },
  beet: {
    sprout: (p) => sproutDicot(p, 'crimson'),
    small: (p) => {
      for (let i = 0; i < 4; i++) beetLeaf(p, around(i, 4, 0.3), 0.72);
    },
    full: (p) => {
      p.add(blob(0.11, 0.09, 0.11, 7, 4, { y: 0.04 }), tone('crimson', 'plum', 'outline'));
      for (let i = 0; i < 5; i++) beetLeaf(p, around(i, 5, 0.2), 1);
    },
  },
  onion: {
    sprout: (p) => sproutBlades(p),
    small: (p) => {
      p.add(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 5, 1, true).translate(0, 0.025, 0), 'white');
      onionTubes(p, 3, 0.22, 0.04);
    },
    full: (p) => {
      const pts = [[0.012, 0], [0.11, 0.03], [0.135, 0.1], [0.075, 0.18], [0.026, 0.225]].map(([a, b]) => new THREE.Vector2(a, b));
      p.add(new THREE.LatheGeometry(pts, 8), (c, n) => {
        if (c.y < 0.025) return 'rust';
        if (n.y > 0.55) return 'cream';
        const seg = Math.floor(((Math.atan2(c.z, c.x) + Math.PI) / (Math.PI * 2)) * 8);
        return seg % 3 === 0 ? 'clay' : 'sand';
      });
      onionTubes(p, 5, 0.34, 0.2);
    },
  },
  leek: {
    sprout: (p) => sproutBlades(p),
    small: (p) => leekStalk(p, 0, 0, 0.18, 0.03, 2, 0.4),
    full: (p) => {
      leekStalk(p, -0.06, 0.04, 0.32, 0.05, 4, 0.4);
      leekStalk(p, 0.09, -0.06, 0.24, 0.04, 3, 1.3);
    },
  },
  pepper: {
    sprout: (p) => sproutDicot(p),
    small: (p) => {
      p.add(stick([0, 0, 0], [0, 0.2, 0], 0.018, 0.014, 4), tone('oak', 'oak', 'walnut'));
      p.add(blob(0.11, 0.08, 0.11, 7, 4, { y: 0.24 }), DARK_LEAF);
      p.add(star(0.03, 0.018, { x: 0.09, y: 0.3, z: 0.03 }), tone('white', 'silver', 'silver'));
      p.add(star(0.028, 0.016, { x: -0.06, y: 0.31, z: -0.06 }), tone('white', 'silver', 'silver'));
    },
    full: (p) => {
      // a squat bush: short woody stem, a WIDE leaf crown, five fat red pods hanging below its rim (they read from every side)
      p.add(stick([0, 0, 0], [0, 0.24, 0], 0.024, 0.018, 4), tone('oak', 'oak', 'walnut'));
      for (let i = 0; i < 2; i++) p.add(leaf(0.06, 0.13, 0.02, 0.5, { y: 0.08, tilt: 1.0, yaw: around(i, 2, 0.9) }), DARK_LEAF);
      p.add(blob(0.18, 0.1, 0.18, 7, 4, { y: 0.33 }), DARK_LEAF);
      p.add(blob(0.1, 0.07, 0.1, 6, 3, { x: 0.03, y: 0.41, z: -0.03 }), LEAF);
      const pods: [number, PaletteName][] = [[0.2, 'red'], [1.45, 'crimson'], [2.7, 'red'], [3.95, 'red'], [5.2, 'crimson']];
      for (const [a, col] of pods) {
        const pod = new THREE.ConeGeometry(0.052, 0.17, 5).rotateX(Math.PI);
        p.add(place(pod, { x: Math.cos(a) * 0.17, y: 0.22, z: Math.sin(a) * 0.17 }), (_c, n) => (n.y > 0.5 ? 'green' : n.x - n.z > 0.3 ? 'rose' : col));
      }
    },
  },
  berry: {
    sprout: (p) => sproutDicot(p, 'plum'),
    small: (p) => {
      p.add(blob(0.15, 0.1, 0.15, 7, 4, { y: 0.07 }), DARK_LEAF);
      for (let i = 0; i < 2; i++) cane(p, around(i, 2, 0.6), 0.21, 0.16);
      p.add(star(0.03, 0.018, { x: 0.05, y: 0.17, z: 0.04 }), tone('white', 'silver', 'silver'));
    },
    full: (p) => {
      // a low wide bramble dome; the canes arch out of it and the berry clusters sit ON its surface
      p.add(blob(0.2, 0.14, 0.2, 7, 4, { y: 0.1 }), DARK_LEAF);
      p.add(blob(0.12, 0.09, 0.12, 6, 4, { x: 0.06, y: 0.19, z: -0.05 }), LEAF);
      for (let i = 0; i < 3; i++) {
        const yaw = around(i, 3, 0.2);
        if (i < 2) cane(p, yaw + 1, 0.27, 0.22);
        const bx = Math.cos(yaw) * 0.17;
        const bz = Math.sin(yaw) * 0.17;
        for (const [dx, dy, dz] of [[0, 0, 0], [0.04, -0.025, 0.02], [-0.025, -0.035, 0.035]] as const) {
          p.add(star(0.04, 0.04, { x: bx + dx, y: 0.19 + dy, z: bz + dz, yaw: 0.4 }), tone('magenta', 'magenta', 'plum', 0.3));
        }
      }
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
      // four fat lobes round the middle: the grooves between them are the ribs
      for (let i = 0; i < 4; i++) {
        const a = around(i, 4, Math.PI / 4);
        p.add(blob(0.12, 0.155, 0.15, 7, 4, { x: Math.cos(a) * 0.11, y: 0.15, z: Math.sin(a) * 0.11, yaw: -a }), (_c, n) => (n.y > 0.6 ? 'gold' : n.y < -0.35 ? 'rust' : 'orange'));
      }
      p.add(stick([0, 0.27, 0], [0.015, 0.35, 0.01], 0.028, 0.022, 4), 'walnut');
      p.add(stick([0.015, 0.35, 0.01], [0.07, 0.38, 0.03], 0.022, 0.014, 4), tone('oak', 'walnut', 'walnut'));
      p.add(leaf(0.14, 0.25, 0.025, 0.5, { y: 0.015, tilt: 1.4, yaw: 2.3 }), DARK_LEAF);
      p.add(leaf(0.12, 0.22, 0.025, 0.5, { y: 0.015, tilt: 1.4, yaw: 4.1 }), DARK_LEAF);
    },
  },
  sunmelon: {
    sprout: (p) => sproutDicot(p),
    small: (p) => {
      groundLeaves(p, 3, 0.18, 1.1, LEAF);
      p.add(stick([0, 0.01, 0], [-0.03, 0.09, 0.02], 0.014, 0.011, 4), 'green');
      p.add(star(0.06, 0.018, { x: -0.035, y: 0.1, z: 0.02, yaw: 0.4 }), tone('butter', 'gold', 'gold', 0.2));
    },
    full: (p) => {
      p.add(blob(0.19, 0.17, 0.19, 10, 6, { y: 0.16 }), (c, n) => {
        if (n.y > 0.82) return 'butter';
        if (n.y < -0.5) return 'orange';
        const seg = Math.floor(((Math.atan2(c.z, c.x) + Math.PI) / (Math.PI * 2)) * 10);
        return seg % 2 === 0 ? 'lime' : 'gold';
      });
      p.add(stick([0, 0.32, 0], [0.01, 0.36, 0], 0.018, 0.014, 4), 'green');
      p.add(star(0.07, 0.02, { x: 0.01, y: 0.37, z: 0, yaw: 0.4 }), tone('butter', 'gold', 'gold', 0.2));
      p.add(star(0.025, 0.02, { x: 0.01, y: 0.385, z: 0 }), 'orange');
      p.add(leaf(0.12, 0.22, 0.025, 0.5, { y: 0.015, tilt: 1.4, yaw: 1.2 }), LEAF);
      p.add(leaf(0.11, 0.2, 0.025, 0.5, { y: 0.015, tilt: 1.4, yaw: 3.3 }), LEAF);
    },
  },
  honey_root: {
    sprout: (p) => sproutDicot(p),
    small: (p) => {
      for (let i = 0; i < 3; i++) {
        const a = around(i, 3, 0.5);
        const top = [Math.cos(a) * 0.06, 0.18 + (i % 2) * 0.04, Math.sin(a) * 0.06];
        p.add(stick([0, 0, 0], top, 0.012, 0.009, 3), 'green');
        p.add(leaf(0.08, 0.11, 0.02, 0.35, { x: top[0], y: top[1], z: top[2], tilt: 0.9, yaw: a + Math.PI / 2 }), LEAF);
      }
    },
    full: (p) => {
      const gold = tone('butter', 'gold', 'orange', 0.45);
      // one gnarled root: knuckles that overlap into each other, long along the chain, plus a knob on top
      p.add(blob(0.1, 0.065, 0.075, 6, 4, { x: -0.11, y: 0.045, z: 0.03, yaw: 0.35 }), gold);
      p.add(blob(0.1, 0.085, 0.09, 6, 4, { x: 0, y: 0.07, z: -0.01 }), gold);
      p.add(blob(0.085, 0.055, 0.065, 6, 4, { x: 0.11, y: 0.045, z: 0.04, yaw: -0.45 }), gold);
      p.add(blob(0.045, 0.05, 0.045, 5, 3, { x: 0.03, y: 0.14, z: 0.01 }), gold);
      for (const [a, h] of [[0.9, 0.34], [3.6, 0.3]] as const) {
        const top = [Math.cos(a) * 0.08, h, Math.sin(a) * 0.08];
        p.add(stick([0, 0.12, 0], top, 0.013, 0.009, 3), 'green');
        p.add(leaf(0.1, 0.14, 0.022, 0.35, { x: top[0], y: top[1], z: top[2], tilt: 0.9, yaw: a + Math.PI / 2 }), LEAF);
      }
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
      const cap: Paint = (c, n) => (n.y > 0.55 ? (speckle(c, 0.25) ? 'cream' : 'oak') : 'walnut');
      mushroomCap(p, -0.05, 0.03, 0.17, 0.16, 0.1, cap, 'cream', 'white');
      mushroomCap(p, 0.13, -0.09, 0.11, 0.1, 0.065, cap, 'cream', 'white');
    },
  },
  glowcap: {
    sprout: (p) => sproutPins(p, tone('sky', 'slate', 'slate')),
    small: (p) => {
      for (const [x, z, h] of [[-0.04, 0.02, 0.16], [0.06, -0.04, 0.12], [0.02, 0.08, 0.09]] as const) {
        p.add(new THREE.CylinderGeometry(0.016, 0.022, h, 5, 1, true).translate(x, h / 2, z), 'silver');
        p.add(blob(0.04, 0.035, 0.04, 6, 3, { x, y: h, z }), tone('sky', 'slate', 'dusk'));
      }
    },
    full: (p, glow) => {
      for (const [x, z, h, r] of [[-0.04, 0.02, 0.32, 0.09], [0.1, -0.05, 0.24, 0.075], [0.02, 0.12, 0.17, 0.06]] as const) {
        p.add(new THREE.CylinderGeometry(0.022, 0.03, h, 5, 1, true).translate(x, h / 2, z), (_c, n) => (n.x - n.z > 0.2 ? 'white' : 'silver'));
        bellCap(glow, x, h - 0.01, z, r);
      }
    },
  },
};

const GLOWING = new Set(['glowcap:full']);

/** The crop a seed grows, when it is one of the 13 modelled crops (splice seeds that grow a crop look like it too). */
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

/** The crop model for one stage (y 0 = soil or block top), or null for an unknown id. Builds new geometry: cache it (plants3d.ts does). */
export function cropModel(id: string, stage: CropStage): THREE.Group | null {
  if (!isCropModelId(id)) return null;
  const art = ART[id];
  const p = new SoftPart();
  const glow = new SoftPart();
  /** Only the ripe glowcap's caps glow (the one crop with a second mesh). */
  const glowing = GLOWING.has(`${id}:${stage}`);
  if (stage === 'sprout') art.sprout(p);
  else art[stage](p, glow);
  const root = new THREE.Group();
  root.name = `crop:${id}:${stage}`;
  root.add(p.mesh(MAT(), SHADE));
  if (glowing) root.add(glow.mesh(capGlow(), SHADE));
  return root;
}
