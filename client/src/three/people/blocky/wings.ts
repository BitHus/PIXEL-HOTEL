// WINGS 10 DEC r2 (manager review of the first try, a fan of separate blades on gold arms: "crystal blades on two sticks, paddles /
// thrusters, not wings"; r4's strength was ONE moth-wing outline with a dark margin and eye spots, its weakness was paper thinness).
// A wing is now ONE CONNECTED SURFACE of three thick overlapping PLATES: the inner forewing (root bone), the outer forewing with the
// scalloped edge (wrist bone: it hinges under the EYE SPOT, which hides the joint) and the hindwing with a short tail (lower bone).
// Every plate is a solid: a dark plum side wall and bevel all round (the margin that lifts it off a red floor), a field that rises
// to a blunt middle on BOTH faces (warm gradient: butter and gold at the root, orange, red and magenta at the edge) and a raised
// heart. Edge-on it is a wedge 0.12 thick, never a line. Rank dress (legendary = radiant): cyan eye spots, glow gems on the scallop
// points and the tail, rising motes, and the 'wing' material's own light with a shimmer (rarityFx.ts addWingGlow). The bones pose it
// (pose3d.ts wingPose). Pure geometry + placement; the one piece is slots.ts moth_wings.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BoneName } from '../rig3d.ts';
import { WING_LOW, WING_WRIST, type BlockyBuilder } from './builder.ts';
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
  bone: 1 | 2 | 3;
  z: number;
  spec: PlateSpec;
  /** Field colour per outline edge (edge i runs from point i to i + 1). */
  tones: readonly PaletteName[];
  heart: { at: Pt; rx: number; ry: number; tone: PaletteName; turn?: number };
  /** Glow gems on these outline points. */
  gems?: readonly (readonly [number, PaletteName, number])[];
}

const D = Math.PI / 180;
const MARGIN: PaletteName = 'plum';
/** LANTERN-MOTH WINGS, right wing in the root bone's plane (x out, y up, the root at 0, 0). About 1.0 wide a side against the doll's
 *  0.37 half head, the tips a little over the head top: big from the front and from behind. */
const PLATES: readonly Plate[] = [
  // hindwing: red to magenta, a short tail with a cyan gem
  {
    bone: 3, z: -0.035,
    spec: { outline: [[0.0, 0.04], [0.3, 0.02], [0.56, -0.08], [0.7, -0.28], [0.6, -0.42], [0.56, -0.66], [0.36, -0.52], [0.04, -0.3]], mid: [0.32, -0.24], edge: 0.016, rise: 0.034, top: 0.052, inset: 0.2 },
    tones: ['orange', 'orange', 'red', 'magenta', 'magenta', 'magenta', 'red', 'orange'],
    heart: { at: [0.26, -0.18], rx: 0.13, ry: 0.1, tone: 'gold', turn: -0.5 },
    gems: [[5, 'cyan', 0.04]],
  },
  // inner forewing: butter and gold
  {
    bone: 1, z: 0,
    spec: { outline: [[-0.02, 0.05], [0.0, -0.1], [0.22, -0.16], [0.46, -0.1], [0.54, 0.12], [0.48, 0.4], [0.28, 0.32], [0.1, 0.18]], mid: [0.26, 0.1], edge: 0.02, rise: 0.04, top: 0.06, inset: 0.18 },
    tones: ['gold', 'gold', 'orange', 'orange', 'orange', 'gold', 'gold', 'gold'],
    heart: { at: [0.2, 0.08], rx: 0.14, ry: 0.1, tone: 'butter', turn: 0.4 },
  },
  // outer forewing: orange to red, the scalloped edge with glow gems on its points
  {
    bone: 2, z: 0.03,
    spec: { outline: [[0.26, 0.12], [0.54, -0.18], [0.74, -0.14], [0.78, -0.03], [0.93, 0.0], [0.94, 0.15], [1.05, 0.3], [1.0, 0.52], [0.8, 0.62], [0.54, 0.54]], mid: [0.66, 0.22], edge: 0.018, rise: 0.036, top: 0.056, inset: 0.17 },
    tones: ['orange', 'red', 'red', 'magenta', 'red', 'magenta', 'red', 'red', 'orange', 'orange'],
    heart: { at: [0.72, 0.3], rx: 0.15, ry: 0.11, tone: 'gold', turn: 0.5 },
    gems: [[2, 'butter', 0.03], [4, 'butter', 0.03], [6, 'butter', 0.034]],
  },
];
const ORIGIN: Record<1 | 2 | 3, Pt> = { 1: [0, 0], 2: WING_WRIST, 3: WING_LOW };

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
  f.add('chest', gemGeo(0.05, 2.2), 'butter', 0, rootY - 0.12, rootZ + 0.03, { kind: 'wing' });
  const kind = 'wing' as const;
  for (const sx of [-1, 1] as const) {
    const S = sx < 0 ? 'L' : 'R';
    const bones: Record<1 | 2 | 3, BoneName> = { 1: `wing${S}`, 2: `wing${S}2`, 3: `wing${S}3` };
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
      f.add(bone, spotGeo(pl.heart.rx, pl.heart.ry, 5, pl.spec.top + 0.004, 0.012, (pl.heart.turn ?? 0) * sx), pl.heart.tone, h[0], h[1], pl.z, { kind });
      for (const [i, tone, r] of pl.gems ?? []) {
        const at = loc(pl.spec.outline[i]!);
        f.add(bone, gemGeo(r), tone, at[0], at[1], pl.z, { kind });
      }
    }
    // the EYE SPOT on the wrist hinge (plum ring, cyan iris, white spark), on both faces; a small one on the hindwing
    const w = up(WING_WRIST);
    const ex = (w[0] - WING_WRIST[0] + 0.04) * sx;
    const ey = w[1] - WING_WRIST[1] - 0.02;
    f.add(bones[2], spotGeo(0.125, 0.125, 7, 0.066, 0.008), MARGIN, ex, ey, 0.03, { kind });
    f.add(bones[2], spotGeo(0.085, 0.085, 6, 0.076, 0.012), 'cyan', ex, ey, 0.03, { kind });
    f.add(bones[2], spotGeo(0.034, 0.034, 4, 0.09, 0.008), 'white', ex - 0.02 * sx, ey + 0.02, 0.03, { kind });
    const lx = (0.5 - WING_LOW[0]) * sx;
    const ly = -0.3 - WING_LOW[1];
    f.add(bones[3], spotGeo(0.075, 0.075, 6, 0.05, 0.006), MARGIN, lx, ly, -0.035, { kind });
    f.add(bones[3], spotGeo(0.045, 0.045, 5, 0.057, 0.01), 'cyan', lx, ly, -0.035, { kind });
  }
  // motes rising off the wings (radiant)
  const MOTES: readonly (readonly [number, number, PaletteName])[] = [[-0.85, 0.3, 'butter'], [-0.6, -0.1, 'white'], [-0.45, 0.5, 'gold'], [-0.3, -0.3, 'butter'], [0.3, -0.25, 'white'], [0.5, 0.45, 'butter'], [0.62, -0.05, 'gold'], [0.88, 0.25, 'white']];
  MOTES.forEach(([x, y, c], i) => f.add('chest', emberGeo(0.026, i), c, x, rootY + y, rootZ - 0.25, { kind: 'ember' }));
}
