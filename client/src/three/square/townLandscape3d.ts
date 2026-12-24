// TOWN LANDSCAPE (owner 4 Dec: "the land OUTSIDE the town wall is empty"). What lies past the backdrop's roofs and fields: rolling hills,
// distant mountains, a castle on a hill in the haze, a winding river with a mill and two bridges, orchards, forest edges with round, pine and
// birch trees, hedgerows, a winding road with cart tracks, and a small fairground (tents and bunting) beside the east road. Everything is
// cheap code-built art: flat ribbons, squat cones, thin boxes; baked by townBackdrop3d.ts into a few meshes (no shadows). No rules here.
// The backdrop's own houses, fields and trees ask `landBlocked` so nothing stands in the river, the fairground or on a hill.
import * as THREE from 'three';
import { seasonLeaf } from './townSeason3d.ts'; // SQ6: tree crowns follow the season
import type { PaletteName } from '@pixel-hotel/shared';
import { hash2 } from '../outdoors/outdoorKit.ts';

/** What the landscape needs from the backdrop (its haze-tinted materials), passed in so the two files do not import each other. */
export interface ScapeKit {
  tint: (name: PaletteName, haze: number, snow: boolean) => THREE.Material;
  hazeAt: (v: number) => number;
  snow: boolean;
}

interface Pt { x: number; z: number }

/** Distance (cells) from the town's rectangle: 0 inside it. */
const vOf = (x: number, z: number, w: number, h: number): number => Math.max(0, -x, x - w, -z, z - h);

/** The river's waypoints: from the north-west mountains round the west side, under the south wall, away east. Always 16+ cells off the walls. */
function riverWaypoints(w: number, h: number): Pt[] {
  return [
    { x: -62, z: -16 }, { x: -46, z: -4 }, { x: -34, z: 8 }, { x: -27, z: 22 }, { x: -25, z: h + 4 },
    { x: -16, z: h + 17 }, { x: 0, z: h + 21 }, { x: 18, z: h + 18 }, { x: 36, z: h + 22 }, { x: w + 14, z: h + 20 },
    { x: w + 38, z: h + 26 }, { x: w + 62, z: h + 22 },
  ];
}

/** The river sampled every ~3.5 cells with a gentle meander (cached per size). */
const riverCache = new Map<string, Pt[]>();
export function riverPath(w: number, h: number): Pt[] {
  const key = `${w}x${h}`;
  let out = riverCache.get(key);
  if (out) return out;
  out = [];
  const wp = riverWaypoints(w, h);
  for (let i = 0; i + 1 < wp.length; i++) {
    const a = wp[i]!;
    const b = wp[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.round(len / 4.6));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const wob = Math.sin((i * 5 + k) * 1.7) * 0.5;
      out.push({ x: a.x + (b.x - a.x) * t - ((b.z - a.z) / len) * wob, z: a.z + (b.z - a.z) * t + ((b.x - a.x) / len) * wob });
    }
  }
  out.push(wp[wp.length - 1]!);
  riverCache.set(key, out);
  return out;
}

/** Distance from (x, z) to the river's centre line. */
export function distToRiver(x: number, z: number, w: number, h: number): number {
  const p = riverPath(w, h);
  let best = 99;
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i]!;
    const b = p[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
  }
  return best;
}

/** How far a road sways off its straight line `v` cells past the wall: 0 near the roofs, then a lazy S-bend. */
/** The sway seed of an exit's road. */
export const roadSeed = (e: { col: number; row: number }): number => e.col * 0.37 + e.row * 0.11;
export function roadSway(v: number, seed: number): number {
  return 3.1 * Math.sin((v - 9) * 0.15 + seed) * Math.max(0, Math.min(1, (v - 9) / 9));
}

interface Hill { x: number; z: number; r: number; h: number }
const RECTS = (w: number, h: number): { x0: number; z0: number; x1: number; z1: number }[] => [
  { x0: w + 14, z0: 19, x1: w + 33, z1: 33 }, // the fairground (east of town, south of the east road)
  { x0: -22, z0: 3, x1: -13, z1: 12 }, // the west orchard
  { x0: 38, z0: h + 27, x1: 49, z1: h + 36 }, // the south orchard
  { x0: 4, z0: h + 11, x1: 12, z1: h + 18 }, // the mill
];
const CASTLE_HILL = { x: -42, z: -36, r: 10 };

const hillCache = new Map<string, Hill[]>();
function hillsOf(w: number, h: number, exits: readonly { dir: string; col: number; row: number }[]): Hill[] {
  const key = `${w}x${h}`;
  let out = hillCache.get(key);
  if (out) return out;
  out = [];
  const R = 58;
  for (let gx = -R; gx < w + R; gx += 20) {
    for (let gz = -R; gz < h + R; gz += 20) {
      const x = gx + hash2(gx, gz, 3) * 12;
      const z = gz + hash2(gz, gx, 4) * 12;
      const v = vOf(x, z, w, h);
      if (v < 20 || v > 54) continue;
      const r = 5.5 + hash2(gx, gz, 5) * 5.5;
      if (distToRiver(x, z, w, h) < r + 2.5) continue;
      if (Math.hypot(x - CASTLE_HILL.x, z - CASTLE_HILL.z) < r + CASTLE_HILL.r) continue;
      if (RECTS(w, h).some((q) => x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r)) continue;
      let onRoad = false;
      for (const e of exits) {
        if (e.dir === 'up') continue;
        for (let rv = 6; rv < 62; rv += 4) {
          const p = roadPoint(e, rv, w, h);
          if (Math.hypot(x - p.x, z - p.z) < r * 0.8 + 2) onRoad = true;
        }
      }
      if (onRoad) continue;
      out.push({ x, z, r, h: r * (0.22 + hash2(gx, gz, 6) * 0.14) });
    }
  }
  hillCache.set(key, out);
  return out;
}

/** The road's centre `rv` cells out of an exit (swaying). */
function roadPoint(e: { dir: string; col: number; row: number }, rv: number, w: number, h: number): Pt {
  const sway = roadSway(rv, roadSeed(e));
  if (e.dir === 'down') return { x: e.col + sway, z: h + 0.9 + rv };
  if (e.dir === 'up') return { x: e.col, z: -1.3 - rv };
  if (e.dir === 'left') return { x: -0.9 - rv, z: e.row + sway };
  return { x: w + 0.9 + rv, z: e.row + sway };
}

/** True when something the backdrop would put at (x, z) (a house, a field corner, a tree) would sit in the river, the fairground, the mill,
 *  an orchard or on a hill. `m` = a margin (cells). */
export function landBlocked(x: number, z: number, w: number, h: number, exits: readonly { dir: string; col: number; row: number }[], m = 0): boolean {
  if (distToRiver(x, z, w, h) < 3.4 + m) return true;
  if (RECTS(w, h).some((q) => x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m)) return true;
  if (Math.hypot(x - CASTLE_HILL.x, z - CASTLE_HILL.z) < CASTLE_HILL.r + m) return true;
  for (const hl of hillsOf(w, h, exits)) if (Math.hypot(x - hl.x, z - hl.z) < hl.r * 0.9 + m) return true;
  return false;
}

// ---------------------------------------------------------------- shape helpers (all low poly, no shadows)

function ribbon(t: THREE.Object3D, a: Pt, b: Pt, wa: number, wb: number, m: THREE.Material, y: number): void {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  const nx = -dz / len;
  const nz = dx / len;
  const v = [
    a.x + nx * wa, y, a.z + nz * wa, b.x + nx * wb, y, b.z + nz * wb, b.x - nx * wb, y, b.z - nz * wb,
    a.x + nx * wa, y, a.z + nz * wa, b.x - nx * wb, y, b.z - nz * wb, a.x - nx * wa, y, a.z - nz * wa,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 1, 0]).flat(), 3));
  t.add(new THREE.Mesh(g, m));
}

/** The unit side normal at point i of a path: the mean of the two pieces that meet there (a mitre), the piece's own at either end. */
function jointNormal(p: readonly Pt[], i: number): Pt {
  const side = (a: Pt, b: Pt): Pt => {
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: -(b.z - a.z) / len, z: (b.x - a.x) / len };
  };
  const before = i > 0 ? side(p[i - 1]!, p[i]!) : null;
  const after = i + 1 < p.length ? side(p[i]!, p[i + 1]!) : null;
  if (!before) return after!;
  if (!after) return before;
  const mx = before.x + after.x;
  const mz = before.z + after.z;
  const len = Math.hypot(mx, mz) || 1;
  // Keep the band its width through the bend (1 / cos of half the turn), never more than 1.6x.
  const k = Math.min(1.6, 1 / Math.max(0.01, (mx / len) * after.x + (mz / len) * after.z));
  return { x: (mx / len) * k, z: (mz / len) * k };
}

/** Piece i of a band along path p (half width hw), its ends on the mitred joints, so neighbouring pieces meet without gaps or overlaps. */
function joinedRibbon(t: THREE.Object3D, p: readonly Pt[], i: number, hw: number, m: THREE.Material, y: number): void {
  const a = p[i]!;
  const b = p[i + 1]!;
  const na = jointNormal(p, i);
  const nb = jointNormal(p, i + 1);
  const v = [
    a.x + na.x * hw, y, a.z + na.z * hw, b.x + nb.x * hw, y, b.z + nb.z * hw, b.x - nb.x * hw, y, b.z - nb.z * hw,
    a.x + na.x * hw, y, a.z + na.z * hw, b.x - nb.x * hw, y, b.z - nb.z * hw, a.x - na.x * hw, y, a.z - na.z * hw,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 1, 0]).flat(), 3));
  t.add(new THREE.Mesh(g, m));
}

function slab(t: THREE.Object3D, w: number, hh: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0): void {
  const q = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m);
  q.position.set(x, y + hh / 2, z);
  q.rotation.y = ry;
  t.add(q);
}

function cone(t: THREE.Object3D, r: number, hh: number, sides: number, m: THREE.Material, x: number, y: number, z: number, ry = 0): void {
  const q = new THREE.Mesh(new THREE.ConeGeometry(r, hh, sides, 1, true), m);
  q.position.set(x, y + hh / 2, z);
  q.rotation.y = ry;
  t.add(q);
}

/** An open prism (no caps): a tent wall, a tower, a trunk. */
function prism(t: THREE.Object3D, rTop: number, rBot: number, hh: number, sides: number, m: THREE.Material, x: number, y: number, z: number): void {
  const q = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, hh, sides, 1, true), m);
  q.position.set(x, y + hh / 2, z);
  t.add(q);
}

/** A round crown seen from far: a flat-topped lump of 13 triangles, `sx` half wide, `sy` half high (its underside is never seen). */
function lumpGeometry(): THREE.BufferGeometry {
  const n = 5;
  const at = (i: number, r: number, y: number): [number, number, number] => [Math.sin((i / n) * Math.PI * 2) * r, y, Math.cos((i / n) * Math.PI * 2) * r];
  const pos: number[] = [];
  for (let i = 1; i + 1 < n; i++) pos.push(...at(0, 0.6, 0.85), ...at(i, 0.6, 0.85), ...at(i + 1, 0.6, 0.85));
  for (let i = 0; i < n; i++) pos.push(...at(i, 0.6, 0.85), ...at(i + 0.5, 1, -0.35), ...at(i + 1, 0.6, 0.85), ...at(i + 1, 0.6, 0.85), ...at(i + 0.5, 1, -0.35), ...at(i + 1.5, 1, -0.35));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
let lump: THREE.BufferGeometry | null = null;
function crown(t: THREE.Object3D, sx: number, sy: number, m: THREE.Material, x: number, y: number, z: number, turn: number): void {
  const q = new THREE.Mesh((lump ??= lumpGeometry()), m);
  q.scale.set(sx, sy, sx);
  q.position.set(x, y, z);
  q.rotation.y = turn;
  t.add(q);
}

const FOREST: readonly PaletteName[] = ['forest', 'pine', 'green', 'forest'];

/** A tree for the forest edges and orchards: 'pine' (two stacked cones), 'round' (a squat crown) or 'birch' (white trunk, tall pale crown). */
function landTree(t: THREE.Object3D, kind: 'pine' | 'round' | 'birch', x: number, z: number, s: number, k: ScapeKit, f: number, i: number): void {
  const trunk = (c: PaletteName, hh: number, r: number): void => prism(t, r * s, r * 1.4 * s, hh * s, 4, k.tint(c, f, k.snow), x, 0, z);
  if (kind === 'pine') {
    const c = k.tint(k.snow && i % 2 ? 'white' : seasonLeaf(FOREST[i % FOREST.length]!), f, k.snow);
    cone(t, 0.78 * s, 1.5 * s, 6, c, x, 0.5 * s, z, i);
    cone(t, 0.55 * s, 1.3 * s, 6, c, x, 1.4 * s, z, i + 1);
  } else if (kind === 'birch') {
    trunk(k.snow ? 'silver' : 'white', 1.0, 0.07);
    crown(t, 0.52 * s, 0.95 * s, k.tint(k.snow ? 'white' : seasonLeaf(i % 2 ? 'lime' : 'green'), f, k.snow), x, 1.45 * s, z, i);
  } else {
    trunk('walnut', 0.7, 0.1);
    crown(t, 0.78 * s, 0.7 * s, k.tint(k.snow ? 'white' : seasonLeaf(i % 3 === 0 ? 'lime' : 'green'), f, k.snow), x, 1.05 * s, z, i);
  }
}

/** Builds the whole landscape into one template group `t` (world units = cells). */
export function buildLandscape(t: THREE.Group, w: number, h: number, exits: readonly { dir: string; col: number; row: number }[], k: ScapeKit): void {
  const { tint, hazeAt, snow } = k;
  const hz = (x: number, z: number): number => hazeAt(vOf(x, z, w, h));

  // ---- MOUNTAINS: a ring of five-sided peaks in the haze with pale caps (10 triangles each).
  const peak = (x: number, z: number, r: number, hh: number, i: number): void => {
    const f = Math.min(0.9, hz(x, z) + 0.12);
    cone(t, r, hh, 5, tint(i % 2 ? 'slate' : 'steel', f, snow), x, 0, z, i);
    cone(t, r * 0.36, hh * 0.36, 5, tint('white', Math.max(0, f - 0.15), snow), x, hh * 0.64, z, i);
  };
  let pi = 0;
  const ring = (x0: number, z0: number, x1: number, z1: number, n: number): void => {
    for (let n_ = 0; n_ < n; n_++) {
      const tt = (n_ + 0.5) / n;
      const x = x0 + (x1 - x0) * tt + (hash2(n_, pi, 41) - 0.5) * 6;
      const z = z0 + (z1 - z0) * tt + (hash2(pi, n_, 42) - 0.5) * 6;
      peak(x, z, 8 + hash2(n_, pi, 43) * 7, 9 + hash2(pi, n_, 44) * 9, pi++);
    }
  };
  ring(-58, -58, w + 58, -58, 8); // north
  ring(-58, -50, -58, h + 50, 5); // west
  ring(w + 58, -50, w + 58, h + 50, 5); // east
  ring(-50, h + 58, w + 50, h + 58, 7); // south

  // ---- THE CASTLE ON ITS HILL (north-west, deep in the haze).
  {
    const c = CASTLE_HILL;
    const f = hz(c.x, c.z);
    cone(t, c.r, 4.6, 8, tint('green', f + 0.1, snow), c.x, 0, c.z);
    const wallM = tint('silver', f + 0.05, snow);
    slab(t, 5.2, 1.5, 4.2, wallM, c.x, 4.4, c.z);
    slab(t, 2.2, 3.0, 2.2, tint('steel', f + 0.05, snow), c.x, 5.6, c.z);
    cone(t, 1.7, 1.4, 4, tint(snow ? 'white' : 'plum', f + 0.05, snow), c.x, 8.6, c.z, Math.PI / 4);
    for (const [dx, dz] of [[-2.7, -2.3], [2.7, -2.3], [-2.7, 2.3], [2.7, 2.3]] as const) {
      prism(t, 0.5, 0.55, 2.6, 6, wallM, c.x + dx, 4.4, c.z + dz);
      cone(t, 0.75, 0.9, 6, tint(snow ? 'white' : 'crimson', f + 0.05, snow), c.x + dx, 7.0, c.z + dz);
    }
  }

  // ---- ROLLING HILLS: squat seven-sided mounds (7 triangles each) in greens that pale with distance.
  hillsOf(w, h, exits).forEach((hl, i) => {
    const f = hz(hl.x, hl.z) + 0.04;
    const col: PaletteName = snow ? (i % 2 ? 'white' : 'silver') : i % 3 === 0 ? 'lime' : i % 3 === 1 ? 'green' : 'forest';
    cone(t, hl.r, hl.h, 7, tint(col, i % 3 === 0 ? f + 0.08 : f, snow), hl.x, 0, hl.z, i);
  });

  // ---- THE WINDING ROAD, its cart tracks and a lane to the mill.
  for (const e of exits) {
    if (e.dir === 'up') continue;
    let prev = roadPoint(e, -0.6, w, h);
    for (let rv = 2.5; rv <= 56; rv += 4.4) {
      const p = roadPoint(e, rv, w, h);
      const f = hazeAt(rv);
      ribbon(t, prev, p, 1.15, 1.15, tint(snow ? 'silver' : 'tan', f, snow), 0.011);
      ribbon(t, prev, p, 0.5, 0.5, tint(snow ? 'white' : 'sand', f, snow), 0.013);
      if (rv < 30 && e.dir === 'down') for (const s of [-0.34, 0.34]) {
        const o = (q: Pt, d: number): Pt => (e.dir === 'down' || e.dir === 'up' ? { x: q.x + d, z: q.z } : { x: q.x, z: q.z + d });
        ribbon(t, o(prev, s), o(p, s), 0.07, 0.07, tint(snow ? 'steel' : 'oak', f, snow), 0.015);
      }
      prev = p;
    }
    // A bridge where the road meets the river.
    for (let rv = 8; rv < 58; rv += 1) {
      const p = roadPoint(e, rv, w, h);
      if (distToRiver(p.x, p.z, w, h) < 0.7) {
        const along = e.dir === 'down' || e.dir === 'up';
        const f = hazeAt(rv);
        slab(t, along ? 3.2 : 4.4, 0.16, along ? 4.4 : 3.2, tint('oak', f, snow), p.x, 0.02, p.z);
        for (const s of [-1.5, 1.5]) slab(t, along ? 0.14 : 4.4, 0.4, along ? 4.4 : 0.14, tint('walnut', f, snow), p.x + (along ? s : 0), 0.1, p.z + (along ? 0 : s));
        break;
      }
    }
  }
  {
    const south = exits.find((e) => e.dir === 'down');
    if (south) {
      // the lane: leaves the south road at 7 cells and runs to the mill.
      const a = roadPoint(south, 7, w, h);
      const lane: Pt[] = [a, { x: a.x - 6, z: a.z + 2.2 }, { x: 11, z: h + 11 }];
      for (let i = 0; i + 1 < lane.length; i++) ribbon(t, lane[i]!, lane[i + 1]!, 0.32, 0.32, tint(snow ? 'silver' : 'tan', 0.05, snow), 0.012);
    }
  }

  // ---- THE RIVER: a pale bank and the water on it, a little paler with distance.
  {
    // TOWN 10 DEC (tester L5): ONE water colour (it alternated cyan / sky per piece: hard blocks of two blues) and the pieces meet on a
    // shared mitred joint, so the river bends as one band instead of overlapping rectangles.
    const p = riverPath(w, h);
    for (let i = 0; i + 1 < p.length; i++) {
      const mid = { x: (p[i]!.x + p[i + 1]!.x) / 2, z: (p[i]!.z + p[i + 1]!.z) / 2 };
      const f = hz(mid.x, mid.z);
      joinedRibbon(t, p, i, 1.75, tint(snow ? 'white' : 'sand', f * 0.9, snow), 0.007);
      joinedRibbon(t, p, i, 1.15, tint(snow ? 'steel' : 'sky', f * 0.9 + 0.04, snow), 0.009);
    }
  }

  // ---- THE MILL on the north bank: a tall cream house, a low red roof, a water wheel dipping into the river.
  {
    const mx = 8;
    const mz = h + 14.2;
    const f = hz(mx, mz);
    slab(t, 2.6, 2.4, 2.2, tint(snow ? 'white' : 'cream', f, snow), mx, 0, mz);
    cone(t, 2.1, 1.4, 4, tint(snow ? 'white' : 'rust', f, snow), mx, 2.4, mz, Math.PI / 4);
    slab(t, 0.5, 0.9, 0.5, tint('slate', f, snow), mx + 0.7, 2.4, mz - 0.4);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.3, 8, 1), tint('walnut', f, snow));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(mx + 1.55, 1.2, mz + 0.3);
    t.add(wheel);
    slab(t, 5.4, 0.1, 1.8, tint('tan', f, snow), mx + 0.2, 0.018, mz + 3.6); // the yard to the water
    slab(t, 0.5, 0.5, 0.5, tint('oak', f, snow), mx - 1.9, 0, mz + 1.1); // sacks
  }

  // ---- ORCHARDS: rows of small round trees (16 triangles each) on a grass patch.
  const orchard = (q: { x0: number; z0: number; x1: number; z1: number }, seed: number): void => {
    const f = hz((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2);
    const cx = (q.x0 + q.x1) / 2;
    const cz = (q.z0 + q.z1) / 2;
    const q2 = new THREE.Mesh(new THREE.PlaneGeometry(q.x1 - q.x0, q.z1 - q.z0).rotateX(-Math.PI / 2), tint(snow ? 'silver' : 'lime', f + 0.1, snow));
    q2.position.set(cx, 0.006, cz);
    t.add(q2);
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        const x = q.x0 + 1.5 + a * ((q.x1 - q.x0 - 3) / 2) + (hash2(a, b, seed) - 0.5) * 0.5;
        const z = q.z0 + 1.5 + b * ((q.z1 - q.z0 - 3) / 2) + (hash2(b, a, seed + 1) - 0.5) * 0.5;
        landTree(t, 'round', x, z, 0.85, k, f, a + b + seed);
      }
  };
  const rects = RECTS(w, h);
  orchard(rects[1]!, 51);
  orchard(rects[2]!, 61);

  // ---- FOREST EDGES: clumps of pine, round and birch trees thickest in the middle.
  const clump = (cx: number, cz: number, rx: number, rz: number, n: number, seed: number): void => {
    for (let i = 0; i < n; i++) {
      const a = hash2(i, seed, 71) * Math.PI * 2;
      const rr = Math.sqrt(hash2(seed, i, 72));
      const x = cx + Math.cos(a) * rx * rr;
      const z = cz + Math.sin(a) * rz * rr;
      if (landBlocked(x, z, w, h, exits, 0.8)) continue;
      const kind = hash2(i, seed, 73);
      const f = hz(x, z) + 0.05;
      landTree(t, kind < 0.55 ? 'pine' : kind < 0.8 ? 'birch' : 'round', x, z, 0.95 + hash2(i, seed, 74) * 0.6, k, f, i + seed);
    }
  };
  [[-14, -26, 9, 4, 5], [26, -30, 11, 4, 5], [w + 8, -24, 8, 5, 4], [w + 26, 4, 5, 9, 4], [-34, 14, 5, 8, 3], [-30, h + 30, 8, 5, 2], [18, h + 34, 9, 5, 2], [w + 24, h + 34, 7, 5, 2]].forEach(([cx, cz, rx, rz, n], i) =>
    clump(cx!, cz!, rx!, rz!, n!, i + 1));

  // ---- HEDGEROWS: long low green boxes that cut the land into plots.
  [[-20, -18, 12, 0], [14, -22, 10, 0], [w + 6, -14, 12, 0], [w + 22, -2, 11, 1], [w + 20, 38, 12, 1], [-44, 30, 10, 1], [-18, h + 30, 12, 0], [30, h + 28, 10, 0], [-48, -6, 10, 1], [w + 30, 14, 10, 1]].forEach(([x, z, len, turn], i) => {
    if (landBlocked(x!, z!, w, h, exits, 1.2) || vOf(x!, z!, w, h) < 14) return;
    slab(t, turn ? 0.5 : len!, 0.5, turn ? len! : 0.5, tint(snow ? 'silver' : i % 2 ? 'forest' : 'green', hz(x!, z!) + 0.08, snow), x!, 0, z!);
  });

  // ---- THE FAIRGROUND (the future carnival), small: trodden ground, striped tents, poles with bunting.
  {
    const q = rects[0]!;
    const f = hz(q.x0, (q.z0 + q.z1) / 2);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(q.x1 - q.x0, q.z1 - q.z0).rotateX(-Math.PI / 2), tint(snow ? 'silver' : 'tan', f, snow));
    g.position.set((q.x0 + q.x1) / 2, 0.008, (q.z0 + q.z1) / 2);
    t.add(g);
    const tentCol: PaletteName[] = ['red', 'gold', 'sky', 'orchid', 'lime'];
    const tents: [number, number, number][] = [[q.x0 + 4, q.z0 + 4, 1.0], [q.x0 + 10, q.z0 + 3.5, 0.8], [q.x1 - 4, q.z0 + 5, 1.1], [q.x0 + 5, q.z1 - 4, 0.8], [q.x1 - 5, q.z1 - 3.5, 0.9]];
    tents.forEach(([x, z, s], i) => {
      const a = tint(tentCol[i % tentCol.length]!, f, snow);
      prism(t, 1.25 * s, 1.25 * s, 1.0 * s, 6, tint('cream', f, snow), x, 0, z);
      cone(t, 1.55 * s, 1.2 * s, 6, a, x, 1.0 * s, z, i);
    });
    // the big top in the middle with a flag
    const bx = (q.x0 + q.x1) / 2 + 0.5;
    const bz = (q.z0 + q.z1) / 2;
    prism(t, 2.6, 2.6, 1.8, 8, tint('cream', f, snow), bx, 0, bz);
    cone(t, 3.1, 2.4, 8, tint('crimson', f, snow), bx, 1.8, bz);
    slab(t, 0.08, 1.3, 0.08, tint('walnut', f, snow), bx, 4.2, bz);
    const flag = new THREE.BufferGeometry();
    flag.setAttribute('position', new THREE.Float32BufferAttribute([bx, 5.2, bz, bx + 0.9, 5.0, bz, bx, 4.8, bz], 3));
    flag.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    t.add(new THREE.Mesh(flag, tint('gold', f, snow)));
    // bunting between four poles
    const poles: Pt[] = [{ x: q.x0 + 1, z: q.z0 + 1 }, { x: q.x1 - 1, z: q.z0 + 1 }, { x: q.x1 - 1, z: q.z1 - 1 }, { x: q.x0 + 1, z: q.z1 - 1 }];
    const flags = ['red', 'gold', 'sky', 'lime'] as const;
    poles.forEach((a, i) => {
      slab(t, 0.1, 1.9, 0.1, tint('walnut', f, snow), a.x, 0, a.z);
      const b = poles[(i + 1) % 4]!;
      for (let n = 1; n <= 6; n++) {
        const tt = n / 7;
        const x = a.x + (b.x - a.x) * tt;
        const z = a.z + (b.z - a.z) * tt;
        const sag = 1.75 - Math.sin(tt * Math.PI) * 0.25;
        const tri = new THREE.BufferGeometry();
        const dx = (b.x - a.x) / 7 / 2.4;
        const dz = (b.z - a.z) / 7 / 2.4;
        tri.setAttribute('position', new THREE.Float32BufferAttribute([x - dx, sag, z - dz, x + dx, sag, z + dz, x, sag - 0.4, z], 3));
        tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
        t.add(new THREE.Mesh(tri, tint(snow ? 'white' : flags[(n + i) % 4]!, f, snow)));
      }
    });
  }
}
