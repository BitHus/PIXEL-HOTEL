// EI-A2 r4 SOFT CLOTH AND WINGS (owner 9 Dec: the wings were 'very flat, tall and strange'; the manager: the wings read as
// ping-pong paddles, the short cape as a tray with a gold rim). Capes were tapered BOXES (hard plates) and the wings puffed
// polygons. Both are now curved SHEETS (shapes.ts sheet): a cape hangs from the shoulders as a cone of cloth whose folds grow
// toward a wavy hem, with a lining on its inside; a wing is a fan of ribs from ONE root, cupped and fluted, in colour bands.
// Pure geometry (grids of points); the pieces are placed by clothes.ts and slots.ts.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BoneName, MatKind } from '../rig3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { sheet } from './shapes.ts';

type Pt = readonly [number, number];
type Grid = THREE.Vector3[][];

// ---------- cloth ----------
/** One ring of a drape: half widths (x, z) and the height. */
export interface DrapeRing {
  rx: number;
  rz: number;
  y: number;
}
export interface DrapeSpec {
  /** The arc round the body in radians, 0 = straight behind, + = toward the figure's +x; a0 < a1. */
  a0: number;
  a1: number;
  top: DrapeRing;
  hem: DrapeRing;
  /** Fold waves along the arc and how deep they are at the hem (they start flat at the top). */
  folds: number;
  depth: number;
  /** Where the body's middle is (the rings are centred there), in the bone's space. */
  cz?: number;
  /** Row heights as shares 0..1 from top to hem (colour bands cut here); default [0, 1]. */
  rows?: readonly number[];
  /** The cloth bellies out by this much halfway down (needs a middle row to show). */
  billow?: number;
  /** Instead of folds: the column angles themselves (a closed cloth repeats its first angle at the end) ... */
  ths?: readonly number[];
  /** ... and how the HEM differs at an angle: k scales its half widths, dy moves it up (a blanket's corners and sagging edges). */
  hemAt?: (th: number) => { k: number; dy: number };
}

/** How thick a cloth is (the lining lies this far inside the outside: zero and the sheet shadows itself in stripes). */
const CLOTH_T = 0.03;
/** Along the arc every fold is a broad LOBE (flat between two crests, this share of the fold) and a tight crease after it. */
const LOBE = 0.62;

/** The points of a hanging cloth: grid[i][j], i along the arc, j down the rows. Per fold three columns (lobe start, lobe end, the
 *  crease before the next lobe), so a cloth of n folds has 3n - 2 quads per row strip; `inset` moves it toward the body (the lining). */
export function drapeGrid(o: DrapeSpec, inset = 0): Grid {
  const rows = o.rows ?? [0, 1];
  const n = Math.max(1, Math.round(o.folds));
  // [share along the arc, wave]: 1 = a crest (the lobe), -1 = a crease
  const cols: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    cols.push([k / n, 1], [(k + LOBE) / n, 1]);
    if (k < n - 1) cols.push([(k + (1 + LOBE) / 2) / n, -1]);
  }
  // the lobes fill the whole arc: stretch the last lobe's end to 1
  const span = (n - 1 + LOBE) / n;
  const at: [number, number][] = o.ths ? o.ths.map((th) => [th, 0]) : cols.map(([s, wave]) => [o.a0 + ((o.a1 - o.a0) * s) / span, wave]);
  return at.map(([th, wave]) => {
    const h = o.hemAt?.(th) ?? { k: 1, dy: 0 };
    return rows.map((v) => {
      const out = o.depth * v * wave + (o.billow ?? 0) * Math.sin(Math.PI * v) - inset;
      const rx = o.top.rx + (o.hem.rx * h.k - o.top.rx) * v + out;
      const rz = o.top.rz + (o.hem.rz * h.k - o.top.rz) * v + out;
      // the hem rises a little into every crease: a scalloped edge, not a ruled line
      const y = o.top.y + (o.hem.y + h.dy - o.top.y) * v + o.depth * 0.5 * v * v * (1 - wave) * 0.5;
      return new THREE.Vector3(Math.sin(th) * rx, y, (o.cz ?? 0) - Math.cos(th) * rz);
    });
  });
}

/** Adds a hanging cloth in colour BANDS: bands[k] colours the outside between rows k and k + 1 (a band may name a material
 *  kind); the inside and the side edges are in `lining`. A cloth without a belly is straight between its top and hem, so its
 *  inside needs only those two rows. Triangles: 2 x quads per row strip x (bands + inside strips) + the edges. */
export function addDrapeBands(f: BlockyBuilder, bone: BoneName, o: DrapeSpec, bands: readonly (PaletteName | readonly [PaletteName, MatKind])[], lining: PaletteName): void {
  const g = drapeGrid(o);
  const last = g[0]!.length - 1;
  // neighbouring bands of one colour and kind are one piece
  for (let j = 0; j < last; ) {
    const [c, kind] = typeof bands[j] === 'string' ? [bands[j] as PaletteName, 'matte' as MatKind] : (bands[j] as readonly [PaletteName, MatKind]);
    let k = j + 1;
    while (k < last && bands[k] === bands[j]) k++;
    f.add(bone, sheet(g, j, k), c, 0, 0, 0, { kind });
    j = k;
  }
  const keep = (j: number): boolean => j === 0 || j === last || (!!o.billow && Math.abs((o.rows ?? [0, 1])[j]! - 0.5) < 0.2);
  const inner = drapeGrid(o, CLOTH_T).map((col) => col.filter((_, j) => keep(j)));
  const n = inner[0]!.length - 1;
  f.add(bone, sheet(inner, 0, n, true), lining, 0, 0, 0);
  // the two side edges (the cloth's thickness); a closed cloth has none
  if (g[0]![last]!.distanceTo(g[g.length - 1]![last]!) < 1e-6) return;
  const outer = g.map((col) => col.filter((_, j) => keep(j)));
  for (const i of [0, g.length - 1]) f.add(bone, sheet([outer[i]!, inner[i]!], 0, n, i === 0), lining, 0, 0, 0);
}

/** A hanging cloth in one colour `c` with its last row strip as a `trim` hem (needs 3 rows or more). */
export function addDrape(f: BlockyBuilder, bone: BoneName, o: DrapeSpec, c: PaletteName, lining: PaletteName, trim?: PaletteName, trimKind?: MatKind): void {
  const strips = (o.rows ?? [0, 1]).length - 1;
  const bands: (PaletteName | readonly [PaletteName, MatKind])[] = Array.from({ length: strips }, () => c);
  if (trim && strips >= 2) bands[strips - 1] = trimKind ? [trim, trimKind] : trim;
  addDrapeBands(f, bone, o, bands, lining);
}

/** How far out the cloth is straight behind the figure at row share v (to pin a badge on its middle lobe; odd fold counts). */
export function drapeBackZ(o: DrapeSpec, v: number): number {
  const g = drapeGrid({ ...o, rows: [v] });
  return g[Math.floor(g.length / 2)]![0]!.z;
}

// ---------- wings ----------
export interface WingForm {
  /** Cup: the wing curves back by cup x (x^2 + 0.3 y^2) from the root, mostly along its span, so it is never a flat board. */
  cup: number;
  /** Flute: every other rib is raised / sunk by this much at the margin (soft ridges, a ruffled edge). */
  flute: number;
  /** Lean: the part above the root curls back by lean x y^2 (a bowl: seen edge-on from the side it is a crescent, not a line). */
  lean?: number;
}
/** How a wing curves at (x, y) from its root. */
export const wingZ = (x: number, y: number, form: WingForm): number => -form.cup * (x * x + 0.3 * y * y) - (form.lean ?? 0) * Math.max(0, y) ** 2;

/** A wing as a FAN of ribs from its root at (0, 0): `ribs` = the outline from the leading to the trailing edge (right wing, x
 *  out, y up), `bands` = shares along every rib where the colour changes (0 .. 1). sx -1 mirrors it (the left wing). */
export function wingGrid(ribs: readonly Pt[], bands: readonly number[], form: WingForm, sx: number): Grid {
  return ribs.map(([x, y], i) =>
    bands.map((t) => new THREE.Vector3(x * t * sx, y * t, wingZ(x * t, y * t, form) + form.flute * t * (i % 2 ? 1 : -1))),
  );
}

/** A round spot lying ON a wing at c (both faces: one disc just in front of the sheet, one just behind), n corners. */
export function wingSpot(c: Pt, rx: number, ry: number, n: number, form: WingForm, sx: number, off: number): THREE.BufferGeometry[] {
  return [off, -off].map((dz) => {
    const z = (x: number, y: number): number => wingZ(x, y, form) + dz;
    const grid: Grid = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = c[0] + Math.cos(a) * rx;
      const y = c[1] + Math.sin(a) * ry;
      grid.push([new THREE.Vector3(c[0] * sx, c[1], z(c[0], c[1])), new THREE.Vector3(x * sx, y, z(x, y))]);
    }
    return sheet(grid);
  });
}
