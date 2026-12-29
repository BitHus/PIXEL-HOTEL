// LANTERN-MOTH WINGS. REMADE 29 DEC to doll B's quality (kit: rugged/kit.ts): a forewing (root bone) and a hindwing with a tail (lower bone) a
// side, each a soft painted plate: honey cream at the root through butter and rose to orchid, a dark scalloped rim with pale flecks, ribs that
// fan out from the root and ringed eye spots, on a furry body. Every plate is thick in its middle (WINGS 10 DEC: never paper). Rank dress
// (legendary = radiant): the 'wing' material's own light with a shimmer (rarityFx.ts addWingGlow) and rising motes. The bones pose it
// (pose3d.ts wingPose). The one piece is slots.ts moth_wings.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BoneName } from '../rig3d.ts';
import { WING_LOW, type BlockyBuilder } from './builder.ts';
import { emberGeo } from './rarityFx.ts';
import { blend, lathe, painted, rgb, rich, steps, surface } from '../rugged/kit.ts';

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

/** One wing of the moth: a smooth painted plate, both faces, its ribs fanning out from the root (detail layer 'vein'). */
interface Plate {
  bone: 1 | 3;
  z: number;
  /** The edge, going round from the root; drawn as a soft line with scallops along the free side. */
  edge: readonly Pt[];
  mid: Pt;
  /** Corners round the edge at full detail. */
  n: number;
  /** Eye spots: place, size. */
  eyes: readonly (readonly [number, number, number])[];
}
const D = Math.PI / 180;
/** The right wing in the root bone's plane (x out, y up, the root at 0, 0). About 1.0 wide a side. */
const PLATES: readonly Plate[] = [
  {
    bone: 3, z: -0.035, mid: [0.34, -0.25], n: 18, eyes: [[0.5, -0.36, 0.085]],
    edge: [[0.0, 0.02], [0.3, 0.02], [0.6, -0.07], [0.76, -0.26], [0.72, -0.44], [0.6, -0.56], [0.52, -0.74], [0.4, -0.62], [0.2, -0.48], [0.05, -0.24]],
  },
  {
    bone: 1, z: 0.01, mid: [0.5, 0.17], n: 24, eyes: [[0.7, 0.29, 0.12]],
    edge: [[0.0, -0.1], [-0.01, 0.06], [0.18, 0.31], [0.46, 0.52], [0.8, 0.65], [1.04, 0.6], [1.03, 0.36], [0.92, 0.12], [0.76, -0.04], [0.52, -0.12], [0.24, -0.15]],
  },
];
const ORIGIN: Record<1 | 3, Pt> = { 1: [0, 0], 3: WING_LOW };
/** From the plate's middle to its edge: how far, how thick. It ends in a thin rim, so it holds from edge on. */
const ROWS = [[0, 0.05], [0.45, 0.044], [0.74, 0.034], [0.86, 0.028], [1, 0.012]] as const;
/** Honeyed cream at the root, butter, rose, orchid, a plum rim. */
const RUN = [[0, rgb('#fff3d6')], [0.2, rgb('#f7e08a')], [0.42, rgb('#f2a877')], [0.62, rgb('#e0708f')], [0.85, rgb('#a94fa0')], [1.1, rgb('#6f3a86')]] as const;
const RIM = rgb('#43224f');

/** Builds both wings, the furry body that carries them, the eye spots and motes (a fixed design: no player colours).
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
  // a fat furry body from the back to the wing roots, a ruff of white fur at its neck, gold rings round its tail
  const long = backZ - rootZ + 0.1;
  const fur = lathe([[0, -0.2], [0.05, -0.17], [0.072, -0.08], [0.1, 0.0], [0.115, 0.06], [0.09, 0.12], [0, 0.15]], steps(f, 9, 5), (j) => [0.7, 0.75, 1, 0.8, 1, 1, 1][j]!, (th, j) => 1 + (j === 4 ? 0.12 : 0.04) * Math.cos(th * 5));
  f.as('fur', () => f.add('chest', fur, 'cream', 0, rootY, rootZ - 0.02, { hex: '#f1e2c4', rx: 0.12 }));
  f.as('fur', () => f.ball('chest', 0.07, 'cream', 0, rootY, (backZ + rootZ) / 2, 1, 1, long / 0.14, 1, { hex: '#d9c08e' }));
  f.add('chest', gemGeo(0.05, 1.3), 'gold', 0, rootY + 0.03, rootZ - 0.135, { kind: 'wing' });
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
      const n = steps(f, pl.n, 8) & ~1;
      const line = new THREE.CatmullRomCurve3(pl.edge.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.6).getSpacedPoints(n);
      const grid = (side: 1 | -1, rows: readonly (readonly [number, number])[]): THREE.Vector3[][] => Array.from({ length: n }, (_, i) => {
        const e = line[i]!;
        const free = Math.min(1, Math.hypot(e.x, e.y) / 0.5);
        return rows.map(([k, h]) => {
          const q = k * (1 + (k === 1 ? (i % 2 ? -0.05 : 0.02) * free : 0));
          const p = loc([pl.mid[0] + (e.x - pl.mid[0]) * q, pl.mid[1] + (e.y - pl.mid[1]) * q]);
          return new THREE.Vector3(p[0], p[1], side * h);
        });
      });
      const size = pl.bone === 1 ? 1.05 : 0.82;
      const parts = (rows: readonly (readonly [number, number])[], colour: (i: number, j: number) => ReturnType<typeof rgb>): void => {
        for (const side of [1, -1] as const) {
          const g = surface(grid(side, rows), colour, (i, j) => {
            // ribs fan out from the root
            const e = line[i % n]!;
            const k = rows[j]![0];
            const [x, y] = [pl.mid[0] + (e.x - pl.mid[0]) * k + 0.12, pl.mid[1] + (e.y - pl.mid[1]) * k - (pl.bone === 1 ? -0.02 : 0.02)];
            return [(Math.atan2(y, x) / Math.PI) * 5, Math.hypot(x, y) * 1.1];
          }, { closed: true, flip: side * sx < 0 });
          painted(f, bones[pl.bone], g, 0, 0, pl.z, { kind, tex: 'vein' });
        }
      };
      const at = (i: number, k: number): number => Math.hypot(pl.mid[0] + (line[i]!.x - pl.mid[0]) * k, pl.mid[1] + (line[i]!.y - pl.mid[1]) * k) / size;
      const cloth = rich(f) ? ROWS.slice(0, 4) : [ROWS[0], ROWS[3]];
      parts(cloth, (i, j) => blend(RUN, at(i, cloth[j]![0])));
      // the dark velvet rim, a pale fleck on every other scallop
      parts(ROWS.slice(3), (i, j) => RIM);
      for (const [x, y, r] of pl.eyes) {
        const e = loc([x, y]);
        const m = steps(f, 12, 5);
        for (const [q, z, dome, c] of [[1, 0.041, 0.006, '#43224f'], [0.76, 0.047, 0.004, '#f7d774'], [0.52, 0.051, 0.006, '#2a1836'], [0.26, 0.057, 0.008, '#8ff0f5']] as const) {
          if (!rich(f) && (q === 1 || q === 0.26)) continue;
          f.add(bones[pl.bone], spotGeo(r * q, r * q * 1.12, m, z, dome), 'plum', e[0], e[1], pl.z, { kind, hex: c, tex: 'skin' });
        }
      }
    }
  }
  // motes rising off the wings (radiant)
  const MOTES: readonly (readonly [number, number, PaletteName])[] = [[-0.85, 0.3, 'butter'], [-0.6, -0.1, 'white'], [-0.45, 0.5, 'gold'], [-0.3, -0.3, 'butter'], [0.3, -0.25, 'white'], [0.5, 0.45, 'butter'], [0.62, -0.05, 'gold'], [0.88, 0.25, 'white']];
  MOTES.forEach(([x, y, c], i) => f.add('chest', emberGeo(0.026, i), c, x, rootY + y, rootZ - 0.25, { kind: 'ember' }));
}
