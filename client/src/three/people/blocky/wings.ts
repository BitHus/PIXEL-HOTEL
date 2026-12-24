// LANTERN-MOTH WINGS. REMADE 24 DEC (sheet clothes-rare 'Moth Wings'): two round butterfly plates a side, a forewing (root bone) and a
// hindwing (lower bone), plum rim, orchid and rose toward the edge, lit butter and cream at the root, pale dots along the edge and one
// eye spot. Every plate is a solid wedge (WINGS 10 DEC: never paper), so it holds from behind and edge-on. Rank dress (legendary =
// radiant): the 'wing' material's own light with a shimmer (rarityFx.ts addWingGlow) and rising motes. The bones pose it (pose3d.ts
// wingPose). Pure geometry + placement; the one piece is slots.ts moth_wings.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BoneName } from '../rig3d.ts';
import { WING_LOW, type BlockyBuilder } from './builder.ts';
import { emberGeo } from './rarityFx.ts';

type Pt = readonly [number, number];
type Tri = [THREE.Vector3, THREE.Vector3, THREE.Vector3];

function geoOf(tris: Tri[], mid: THREE.Vector3): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const n = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (const t of tris) {
    n.crossVectors(e1.subVectors(t[1], t[0]), e2.subVectors(t[2], t[0])).normalize();
    c.copy(t[0]).add(t[1]).add(t[2]).multiplyScalar(1 / 3);
    // outward = away from the plate's middle
    const out = n.dot(c.clone().sub(mid)) >= 0;
    const order = out ? t : ([t[0], t[2], t[1]] as Tri);
    if (!out) n.negate();
    for (const v of order) {
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export interface PlateSpec {
  /** The outline, going round (either way); it must be seen whole from `mid`. */
  outline: readonly Pt[];
  mid: Pt;
  /** Half thickness at the edge, at the field's edge and at the middle. */
  edge: number;
  rise: number;
  top: number;
  /** The field's outline = the outline pulled this far toward the middle (the rest is the dark bevel). */
  inset: number;
}

/** One wing plate round z = 0: [margin = side wall + bevel on both faces (4N triangles), field fans per outline edge (2 each: front
 *  and back; one geometry per edge so edges can differ in colour)]. Flat shaded. */
export function plateGeo(o: PlateSpec): { margin: THREE.BufferGeometry; field: THREE.BufferGeometry[] } {
  const n = o.outline.length;
  const mid = new THREE.Vector3(o.mid[0], o.mid[1], 0);
  const V = (p: Pt, z: number): THREE.Vector3 => new THREE.Vector3(p[0], p[1], z);
  const inner = o.outline.map((p): Pt => [o.mid[0] + (p[0] - o.mid[0]) * (1 - o.inset), o.mid[1] + (p[1] - o.mid[1]) * (1 - o.inset)]);
  const margin: Tri[] = [];
  const field: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    const a = o.outline[i]!;
    const b = o.outline[k]!;
    margin.push([V(a, -o.edge), V(b, -o.edge), V(b, o.edge)], [V(a, -o.edge), V(b, o.edge), V(a, o.edge)]);
    const tris: Tri[] = [];
    for (const s of [-1, 1]) {
      margin.push([V(a, s * o.edge), V(b, s * o.edge), V(inner[k]!, s * o.rise)], [V(a, s * o.edge), V(inner[k]!, s * o.rise), V(inner[i]!, s * o.rise)]);
      tris.push([V(inner[i]!, s * o.rise), V(inner[k]!, s * o.rise), V(o.mid, s * o.top)]);
    }
    field.push(geoOf(tris, mid));
  }
  return { margin: geoOf(margin, mid), field };
}

/** A raised spot for both faces: two shallow cones of `sides` corners, their rims at z = +-z0, their points `dome` higher. */
export function spotGeo(rx: number, ry: number, sides: number, z0: number, dome: number, turn = 0): THREE.BufferGeometry {
  const tris: Tri[] = [];
  const at = (i: number, z: number): THREE.Vector3 => {
    const a = turn + (i / sides) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, z);
  };
  for (const s of [-1, 1]) for (let i = 0; i < sides; i++) tris.push([at(i, s * z0), at(i + 1, s * z0), new THREE.Vector3(0, 0, s * (z0 + dome))]);
  return geoOf(tris, new THREE.Vector3());
}

/** A glow gem: an eight-faced stone (8 triangles). */
export function gemGeo(r: number, tall = 1.4): THREE.BufferGeometry {
  const tris: Tri[] = [];
  const eq = [new THREE.Vector3(r, 0, 0), new THREE.Vector3(0, 0, r), new THREE.Vector3(-r, 0, 0), new THREE.Vector3(0, 0, -r)];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) tris.push([eq[i]!, eq[(i + 1) % 4]!, new THREE.Vector3(0, s * r * tall, 0)]);
  return geoOf(tris, new THREE.Vector3());
}

interface Plate {
  bone: 1 | 3;
  z: number;
  spec: PlateSpec;
  /** Field colour per outline edge (edge i runs from point i to i + 1). */
  tones: readonly PaletteName[];
  heart: { at: Pt; rx: number; ry: number; tone: PaletteName; turn?: number };
  /** Pale dots just inside the rim: place and size. */
  dots: readonly (readonly [number, number, number])[];
}

const D = Math.PI / 180;
const MARGIN: PaletteName = 'plum';
/** The right wing in the root bone's plane (x out, y up, the root at 0, 0). About 1.0 wide a side against the doll's 0.37 half head. */
const PLATES: readonly Plate[] = [
  {
    bone: 3, z: -0.035,
    spec: { outline: [[0.0, 0.02], [0.32, 0.0], [0.6, -0.08], [0.75, -0.28], [0.68, -0.52], [0.46, -0.64], [0.2, -0.5], [0.04, -0.24]], mid: [0.32, -0.24], edge: 0.016, rise: 0.034, top: 0.05, inset: 0.14 },
    tones: ['butter', 'butter', 'rose', 'orchid', 'orchid', 'rose', 'butter', 'cream'],
    heart: { at: [0.27, -0.2], rx: 0.17, ry: 0.11, tone: 'cream', turn: -0.6 },
    dots: [[0.6, -0.26, 0.034], [0.55, -0.44, 0.03]],
  },
  {
    bone: 1, z: 0.01,
    spec: { outline: [[0.0, -0.1], [-0.01, 0.06], [0.2, 0.3], [0.48, 0.53], [0.78, 0.62], [0.99, 0.49], [1.03, 0.22], [0.88, 0.02], [0.6, -0.11], [0.3, -0.16]], mid: [0.5, 0.18], edge: 0.018, rise: 0.038, top: 0.06, inset: 0.13 },
    tones: ['cream', 'butter', 'butter', 'rose', 'orchid', 'orchid', 'orchid', 'rose', 'butter', 'butter'],
    heart: { at: [0.36, 0.12], rx: 0.24, ry: 0.13, tone: 'cream', turn: 0.55 },
    dots: [[0.78, 0.47, 0.036], [0.87, 0.31, 0.04], [0.79, 0.13, 0.034]],
  },
];
const ORIGIN: Record<1 | 3, Pt> = { 1: [0, 0], 3: WING_LOW };

/** Builds both wings, the moth body that carries them, the eye spots, gems and motes (a fixed design: no player colours).
 *  `raise` (degrees) lifts the forewing about the root: the bag PICTURE uses it (fx/garmentCharms3d.ts), so the wide pair fills a
 *  square icon like a moth pinned open; the worn piece is 0 (the bones pose it). */
export function buildLanternWings(f: BlockyBuilder, raise = 0): void {
  const cr = Math.cos(raise * D);
  const sr = Math.sin(raise * D);
  const up = (p: Pt): Pt => [p[0] * cr - p[1] * sr, p[0] * sr + p[1] * cr];
  const P = f.P;
  const rootY = P.torsoH * 0.76;
  const rootZ = -Math.max(P.headD / 2 + 0.03, (P.torsoD * P.taper) / 2 + 0.1);
  const backZ = -(P.torsoD * P.taper) / 2;
  // the fuzzy moth body between the back and the wing roots, with a little butter tail
  f.ball('chest', 0.085, 'cream', 0, rootY, (backZ + rootZ) / 2 - 0.02, 1.1, 1.25, 1.5, 1);
  // sheet: a gold diamond where the four wings meet
  f.add('chest', gemGeo(0.085, 1.35), 'gold', 0, rootY, rootZ - 0.06, { kind: 'wing' });
  const kind = 'wing' as const;
  for (const sx of [-1, 1] as const) {
    const S = sx < 0 ? 'L' : 'R';
    const bones: Record<1 | 3, BoneName> = { 1: `wing${S}`, 3: `wing${S}3` };
    for (const pl of PLATES) {
      const o = ORIGIN[pl.bone];
      // into the bone's own space (the forewing raised for the icon), mirrored for the left wing
      const loc = (p: Pt): Pt => {
        const q = pl.bone === 3 ? p : up(p);
        return [(q[0] - o[0]) * sx, q[1] - o[1]];
      };
      const bone = bones[pl.bone];
      const g = plateGeo({ ...pl.spec, outline: pl.spec.outline.map(loc), mid: loc(pl.spec.mid) });
      f.add(bone, g.margin, MARGIN, 0, 0, pl.z, { kind });
      g.field.forEach((fg, i) => f.add(bone, fg, pl.tones[i]!, 0, 0, pl.z, { kind }));
      const h = loc(pl.heart.at);
      f.add(bone, spotGeo(pl.heart.rx, pl.heart.ry, 6, pl.spec.top - 0.004, 0.014, (pl.heart.turn ?? 0) * sx), pl.heart.tone, h[0], h[1], pl.z, { kind });
      for (const [x, y, r] of f.lean < 0.7 ? pl.dots.slice(0, 1) : pl.dots) {
        const at = loc([x, y]);
        f.add(bone, spotGeo(r, r, 5, pl.spec.rise + 0.004, 0.01), 'white', at[0], at[1], pl.z, { kind });
      }
    }
    // the eye spot on the forewing, on both faces
    const e = up([0.66, 0.3]);
    f.add(bones[1], spotGeo(0.095, 0.095, 7, 0.056, 0.01), MARGIN, e[0] * sx, e[1], 0.01, { kind });
    f.add(bones[1], spotGeo(0.055, 0.055, 6, 0.066, 0.012), 'cyan', e[0] * sx, e[1], 0.01, { kind });
  }
  // motes rising off the wings (radiant)
  const MOTES: readonly (readonly [number, number, PaletteName])[] = [[-0.85, 0.3, 'butter'], [-0.6, -0.1, 'white'], [-0.45, 0.5, 'gold'], [-0.3, -0.3, 'butter'], [0.3, -0.25, 'white'], [0.5, 0.45, 'butter'], [0.62, -0.05, 'gold'], [0.88, 0.25, 'white']];
  MOTES.forEach(([x, y, c], i) => f.add('chest', emberGeo(0.026, i), c, x, rootY + y, rootZ - 0.25, { kind: 'ember' }));
}
