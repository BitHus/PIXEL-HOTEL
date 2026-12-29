// THE SOUTH EDGE (27 Dec, owner: "no old blocky or flat models anywhere"): what stands outside the south wall, rebuilt with the town's and the
// beach's own kits: the windmill on its hill (whitewashed tower on fieldstone, a round slate cap, sails that turn), the boathouse of sheet
// Desktop/Bladen/strandhuizen.png in a lean far cut, the farm terraces (earth ridges with cabbages, grain, pumpkins; in winter soft heaps of snow,
// sheet sneeuwdak.png), rounded boats and the small things on the dock. Bent sheets with soft normals, baked by RingBuilder.prop into the ring's
// own bins; only triangles count. Seen from the town and the big world's road, never walked. No rules here.
import * as THREE from 'three';
import { mat } from '../kit.ts';
import { painted, type Pattern } from '../nature/paint3d.ts';
import { addSoup } from '../nature/plants3d.ts';
import { leafDome, leafTone, type Soup } from '../nature/foliage.ts';
import { BLUE, PALE, pole, RED, rnd, SAIL, sheet, SNOW, SNOW_D, TIMBER, TIMBER_L } from '../beach/beachKit3d.ts';
import { block, chunk, IRON, lid, shade, STONE, STONE_D, stick, type T, type V3 } from './stallKit3d.ts';
import { tileTone } from './roofTone.ts';
import { gableSnow, ringSnow } from './snowCap3d.ts';
import { bakeHide } from './squareBake.ts';
import { boxFaces, plate, poly, type Tone } from './townPieces3d.ts';

const TAU = Math.PI * 2;
const LIME = shade('#ebe7df');
const SLATE = tileTone('slate');
const SLATE_D = tileTone('slate', 0.3);
const GREYWOOD = shade('#8d7d70');
const EARTH = shade('#7b5a49');
const EARTH_D = shade('#6a4c40');
/** Ripe grain: a dry beige, never yellow. */
const GRAIN = shade('#c9b283');
const GRASS = shade('#5da54c');
const LIT = (): THREE.Material => mat('orange', 1.05);

const at = (p: T, x: number, y: number, z: number, yaw = 0): THREE.Group => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  p.add(g);
  return g;
};
/** A round body from [radius, height] rows, foot first; soft all over. */
function turn(p: T, rows: readonly (readonly [number, number])[], n: number, c: Tone | ((row: number) => Tone), pat: Pattern = 'none', wob?: (k: number, row: number) => number): void {
  const pts = rows.map(([r, y], q) => Array.from({ length: n + 1 }, (_v, k): V3 => {
    const a = ((k % n) / n) * TAU + Math.PI / n;
    const f = r * (wob ? wob(k % n, q) : 1);
    return [Math.sin(a) * f, y, Math.cos(a) * f];
  }));
  const low = rows[0]![1];
  sheet(p, pts, c, (m) => [m.x, (m.y - low) * 0.05 + 0.01, m.z], pat);
}

// ---- THE WINDMILL ----
/** The hub of the sails in the mill's own frame, and how far they reach. */
export const MILL = { x: -2.4, z: 43.2, yaw: 0.55, hubY: 5.55, out: 1.75, reach: 2.45 } as const;
/** The hill's top. */
const HILL = 1.15;

/** The hill, the tower, the cap (origin on the ground, front to +z). */
export function mill(p: T, snow: boolean): void {
  turn(p, [[4.3, -0.05], [3.5, 0.45], [2.5, 1.0], [1.7, HILL], [0, HILL + 0.02]], 14, snow ? SNOW : GRASS, 'none', (k, q) => (q < 3 ? 0.88 + rnd(k * 3 + 2) * 0.22 : 1));
  const g = at(p, 0, HILL - 0.05, 0);
  // Fieldstone foot, whitewashed body, two timber belts, the round slate cap with a thick eave.
  turn(g, [[1.62, 0], [1.5, 0.95]], 12, 'steel', 'stone');
  turn(g, [[1.56, 0.93], [1.5, 1.06], [1.36, 1.08]], 12, STONE);
  turn(g, [[1.4, 1.02], [1.16, 2.7], [1.0, 3.95]], 12, LIME, 'plaster');
  turn(g, [[1.2, 2.62], [1.24, 2.7], [1.16, 2.8]], 12, TIMBER);
  turn(g, [[1.02, 3.78], [1.26, 3.84], [1.26, 3.98]], 12, TIMBER);
  // Courses of slate, each stepping out over the next.
  ([[1.46, 3.84, 1.36, 4.2], [1.42, 4.16, 1.14, 4.56], [1.22, 4.52, 0.78, 4.92], [0.86, 4.88, 0, 5.2]] as const).slice(0, snow ? 1 : 4).forEach(([r0, y0, r1, y1], i) => turn(g, [[r0 - 0.05, y0 - 0.07], [r0, y0], [r1, y1]], 12, (q) => (q === 0 ? SLATE_D : i % 2 ? shade('#5a80a9') : SLATE)));
  if (snow) ringSnow(g, {
    sides: 6, seed: 5, thick: 0.2, mid: 0.6, tip: 0.96, notch: 0.86,
    at: (t, k) => { const a = t * TAU; const r = 1.38 * Math.sin((k * Math.PI) / 2); return [Math.sin(a) * r, 3.95 + 1.25 * Math.cos((k * Math.PI) / 2), Math.cos(a) * r]; },
  });
  else turn(at(g, 0, 5.12, 0), [[0.1, 0], [0.15, 0.14], [0, 0.32]], 6, PALE);
  // The axle comes out of a small hood.
  pole(g, [0, MILL.hubY - HILL, 0.8], [0, MILL.hubY - HILL, MILL.out - 0.05], 0.19, 0.15, TIMBER, TIMBER_L, 0, 1, 7);
  chunk(g, 0.62, 0.5, 0.5, TIMBER, 0, MILL.hubY - HILL - 0.28, 1.0, 0.1);
  // A door on both sides (a mill needs one the sails do not sweep), windows with a stone sill round the tower.
  for (const [yaw, r] of [[0, 1.55], [Math.PI, 1.55]] as const) {
    const f = at(g, 0, 0, 0, yaw);
    arch(f, 0.86, 1.02, r - 0.03, STONE, 0.13);
    arch(f, 0.6, 1.0, r + 0.01, TIMBER_L, 0);
    for (const y of [0.32, 0.86]) plate(f, 0.46, 0.07, IRON, -0.04, y, r + 0.03);
    chunk(f, 1.1, 0.12, 0.5, STONE_D, 0, 0, r + 0.16, 0.04);
  }
  for (const [yaw, y] of [[1.25, 1.7], [-1.25, 1.7], [0, 2.95], [Math.PI, 2.95]] as const) {
    const r = 1.42 - (y - 1.02) * 0.135;
    const f = at(g, 0, y, 0, yaw);
    plate(f, 0.52, 0.6, TIMBER, 0, -0.06, r + 0.0);
    plate(f, 0.36, 0.46, LIT(), 0, 0.0, r + 0.015);
    plate(f, 0.05, 0.46, TIMBER, 0, 0, r + 0.03);
    block(f, 0.66, 0.1, 0.2, snow ? SNOW : STONE, 0, -0.14, r + 0.03);
  }
  // Two flour sacks lean by the door (in winter they stand inside).
  if (!snow) for (const [x, s] of [[0.95, 1], [1.28, 0.8]] as const) turn(at(g, x, 0.02, 1.42 - (s < 1 ? 0.28 : 0)), [[0.19 * s, 0], [0.22 * s, 0.2 * s], [0.08 * s, 0.38 * s], [0.12 * s, 0.46 * s]], 6, shade('#d9cfbd'));
  bakeHide(g, 'down');
}
/** A flat round-headed panel on the plane z. */
function arch(p: T, w: number, h: number, z: number, c: Tone, foot: number): void {
  const r = w / 2;
  const pts: V3[] = [[-r, 0, z], [r, 0, z]];
  for (let i = 0; i <= 6; i++) pts.push([Math.cos((i / 6) * Math.PI) * r, h - r * 0.4 + Math.sin((i / 6) * Math.PI) * r * 0.8 + foot, z]);
  for (let i = 1; i + 1 < pts.length; i++) painted(poly(p, c, [pts[0]!, pts[i]!, pts[i + 1]!], [0, 0, 1]), foot ? 'stone' : 'planks');
}
/** The four sails round local z (hub in the origin): a spar, laths, and cloth that bellies in the wind; finished on both sides. */
export function millSails(p: T): void {
  const R = MILL.reach;
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Group();
    a.rotation.z = (i * Math.PI) / 2 + 0.35;
    p.add(a);
    boxFaces(a, 0.12, R, 0.11, TIMBER, 0, 0, 0, [0, 1, 2, 4, 5]);
    const row = (x: number, s: number): V3[] => [0.55, 1.2, 1.8, R - 0.06].map((y, k): V3 => [x + (x > 0.3 && k === 0 ? -0.1 : 0), y, s * 0.015 + (x > 0.1 && x < 0.5 ? 0.1 : 0.03)]);
    for (const s of [1, -1]) sheet(a, [row(0.06, s), row(0.34, s), row(0.66, s)], SAIL, () => [0, 0, s]);
    for (const y of [0.62, 1.48, R - 0.08]) for (const s of [1, -1]) {
      const b = plate(a, 0.66, 0.065, TIMBER_L, 0.36, y - 0.03, s > 0 ? 0.16 : -0.02);
      if (s < 0) b.rotation.y = Math.PI;
    }
    boxFaces(a, 0.06, R - 0.55, 0.06, TIMBER_L, 0.68, 0.55, 0.03, [0, 1, 4, 5]);
  }
  pole(p, [0, 0, -0.1], [0, 0, 0.22], 0.24, 0.2, TIMBER, IRON, 0, 1, 8);
}

// ---- THE BOATHOUSE ----
/** 4.5 x 3.4 like its big brother on South Beach: grey boards between round posts, a hanging slate roof, open doors to the sea with a boat inside. */
export function boathouse(p: T, snow: boolean): void {
  const [W, D, H, RIDGE] = [4.5, 3.4, 1.95, 3.35];
  const [half, splay, run, eave] = [2.2, 0.42, 2.15, 1.72];
  const roofY = (u: number): number => { const t = u / run; return RIDGE - (RIDGE - eave) * (t + 0.22 * t * (1 - t)); };
  const wide = (u: number): number => half + splay * (u / run);
  // Boards: the back, both gables, the front beside the opening.
  const g = at(p, 0, 0, 0);
  painted(plate(at(g, 0, 0, 0, Math.PI), W, H, GREYWOOD, 0, 0, D / 2), 'planks');
  for (const s of [-1, 1]) {
    const e = at(g, 0, 0, 0, (s * Math.PI) / 2);
    painted(poly(e, GREYWOOD, [[-D / 2, 0, W / 2], [D / 2, 0, W / 2], [D / 2, H, W / 2], [-D / 2, H, W / 2]], [0, 0, 1]), 'planks');
    painted(poly(e, GREYWOOD, [[-D / 2, H, W / 2], [D / 2, H, W / 2], [0, RIDGE - 0.1, W / 2]], [0, 0, 1]), 'planks');
    block(e, D, 0.17, 0.12, TIMBER, 0, H - 0.17, W / 2 + 0.05);
    // A window with blue shutters on each gable; two oars lean on the east one.
    const f = at(e, s > 0 ? -0.4 : 0, 0.92, W / 2);
    plate(f, 0.62, 0.62, TIMBER_L, 0, -0.08, 0.02);
    plate(f, 0.46, 0.46, LIT(), 0, 0, 0.035);
    plate(f, 0.05, 0.46, TIMBER_L, 0, 0, 0.05);
    plate(f, 0.46, 0.05, TIMBER_L, 0, 0.2, 0.05);
    for (const k of [-1, 1]) block(f, 0.27, 0.56, 0.06, BLUE, k * 0.45, -0.05, 0.03);
    block(f, 0.74, 0.09, 0.18, snow ? SNOW : TIMBER_L, 0, -0.14, 0.06);
    if (s > 0) for (const k of [0, 1]) {
      const o = at(e, 0.95 + k * 0.27, 0, W / 2 + 0.16);
      o.rotation.z = k ? -0.07 : 0.05;
      stick(o, 0.07, 1.0, 0.07, PALE, 0, 0.45, 0);
      block(o, 0.18, 0.52, 0.05, PALE, 0, 0, 0);
    }
    painted(plate(g, W / 2 - 1.02, H, GREYWOOD, s * (W / 4 + 0.51), 0, D / 2), 'planks');
    for (const z of [-1, 1]) {
      pole(g, [(s * W) / 2, 0.1, (z * D) / 2], [(s * W) / 2, H, (z * D) / 2], 0.17, 0.15, TIMBER, TIMBER, 0, 1, 6);
      chunk(g, 0.56, 0.42, 0.56, z > 0 ? STONE : STONE_D, (s * W) / 2, 0, (z * D) / 2, 0.12);
    }
    pole(g, [s * 1.06, 0, D / 2 + 0.03], [s * 1.06, H - 0.1, D / 2 + 0.03], 0.13, 0.12, TIMBER, TIMBER, 0, 1, 6);
    // The door, folded back on its iron straps.
    const d = at(g, s * 1.63, 0.1, D / 2 + 0.16, s * 0.14);
    painted(block(d, 0.92, 1.5, 0.1, shade('#a37553'), 0, 0, 0), 'planks');
    for (const y of [0.25, 1.08]) plate(d, 0.8, 0.12, IRON, 0, y, 0.06);
  }
  // A worn stone foot on three sides, beams, the dark inside.
  for (const [w, x, z, yaw] of [[W - 0.4, 0, -D / 2, 0], [D - 0.4, -W / 2, 0, Math.PI / 2], [D - 0.4, W / 2, 0, Math.PI / 2]] as const) painted(chunk(at(g, x, 0, z, yaw), w, 0.32, 0.24, STONE, 0, 0, 0, 0.08), 'stone');
  block(g, W + 0.2, 0.2, 0.2, TIMBER, 0, H - 0.27, D / 2 + 0.02);
  boxFaces(g, W - 0.1, 0.02, D + 0.1, shade('#5d4a42'), 0, 0.07, 0.05, [2]);
  painted(plate(g, W - 0.1, H, shade('#5a4840'), 0, 0, -D / 2 + 0.05), 'planks');
  // The roof: courses of slates that step over each other, a round-toothed eave, a fat ridge log.
  const courses = 4;
  const step = run / courses;
  for (const s of [1, -1] as const) {
    for (let i = snow ? 2 : 0; i < courses; i++) {
      const [u0, u1] = [i * step - (i ? 0.05 : 0), (i + 1) * step];
      const last = i === courses - 1;
      const [xa, xb] = [wide(u0), wide(u1) + 0.02];
      const [y0, y1] = [roofY(u0) + 0.02, roofY(u1) + 0.12];
      const tone = i % 2 ? SLATE : tileTone('slate', -0.08);
      painted(poly(g, tone, [[-xa, y0, s * u0], [xa, y0, s * u0], [xb, y1, s * u1], [-xb, y1, s * u1]], [0, 1, s]), 'tiles');
      const n = last ? 8 : 1;
      for (let k = 0; k < n; k++) {
        const [a, b] = [-xb + (k * xb * 2) / n, -xb + ((k + 1) * xb * 2) / n];
        if (!last) poly(g, SLATE_D, [[a, y1, s * u1], [b, y1, s * u1], [b, y1 - 0.12, s * u1], [a, y1 - 0.12, s * u1]], [0, 0, s]);
        else {
          // Each slate of the eave hangs down with a round lip.
          const q = (b - a) * 0.13;
          const [zl, yl] = [s * (u1 + 0.17), y1 - 0.1];
          poly(g, tone, [[a, y1, s * u1], [b, y1, s * u1], [b - q, yl, zl], [a + q, yl, zl]], [0, 1, s]);
          poly(g, SLATE_D, [[a + q, yl, zl], [b - q, yl, zl], [b - q, yl - 0.1, zl], [a + q, yl - 0.1, zl]], [0, 0, s]);
        }
      }
    }
    for (const e of [-1, 1]) for (const [u0, u1] of [[0, run / 2], [run / 2, run + 0.1]] as const) {
      // Verge boards follow the hanging slope and close the courses' ends.
      const q = (u: number, dy: number, o: number): V3 => [e * (wide(u) + o), roofY(u) + dy, s * u];
      poly(g, TIMBER, [q(u0, 0.12, 0.05), q(u1, 0.12, 0.05), q(u1, -0.12, 0.05), q(u0, -0.12, 0.05)], [e, 0, 0]);
      poly(g, TIMBER_L, [q(u0, 0.12, 0.05), q(u1, 0.12, 0.05), q(u1, 0.12, -0.12), q(u0, 0.12, -0.12)], [0, 1, 0]);
    }
  }
  pole(g, [-half - 0.2, RIDGE + 0.08, 0], [half + 0.2, RIDGE + 0.08, 0], 0.16, 0.16, TIMBER, TIMBER_L, 0, 1, 7);
  if (snow) gableSnow(g, { len: half * 2 + 0.35, run, yAt: (u) => roofY(u) + 0.08, seed: 21, thick: 0.24, lobe: 1.6, tip: 0.86, notch: 0.74 });
  // The slip and the boat on it.
  for (const x of [-0.45, 0.45]) pole(g, [x, 0.1, -0.6], [x, 0.1, D / 2 + 0.75], 0.13, 0.13, TIMBER, PALE, 0, 1, 6);
  boat(at(g, 0, 0.2, 0.65, -Math.PI / 2), { len: 2.3, hull: BLUE });
  bakeHide(g, 'down');
}

/** A small round-bellied boat along x (bow to +x), y 0 = its keel. `sail` = a mast with a bellied cloth; `over` = keel up. */
export function boat(p: T, o: { len: number; hull: Tone; sail?: Tone; over?: boolean; snow?: boolean }): void {
  const L = o.len;
  const [B, H] = [L * 0.42, L * 0.22];
  // Stations from stern to bow: place, half width, rim height, keel height.
  const st = [[0, 0.36, 1.05, 0.05], [0.32, 0.5, 1, 0], [0.68, 0.42, 1.08, 0], [0.9, 0.18, 1.3, 0.2], [1, 0.02, 1.5, 0.7]] as const;
  const prof = [[1, 1], [0.88, 0.45], [0.42, 0], [-0.42, 0], [-0.88, 0.45], [-1, 1]] as const;
  const g = at(p, 0, o.over ? H * 1.25 : 0, 0);
  if (o.over) g.rotation.x = Math.PI - 0.12;
  const skin = st.map(([t, b, r, k]) => prof.map(([w, u]): V3 => [(t - 0.5) * L, H * (k + (r - k) * u), w * b * B]));
  sheet(g, skin, (_r, c) => (o.over && c % 4 === 0 ? PALE : o.hull), (m) => [0, (m.y - H * 0.8) * 0.8, m.z], o.over ? 'none' : 'planks');
  sheet(g, [skin[0]!, skin[0]!.map((): V3 => [-L / 2, H * 0.6, 0])], o.hull, () => [-1, 0, 0], 'planks');
  if (o.over) {
    // Keel up: the keel lath and the strakes' laps are what you see.
    for (let i = 0; i < 4; i++) {
      const [a, b] = [st[i]!, st[i + 1]!];
      pole(g, [(a[0] - 0.5) * L, H * a[3] - 0.03, 0], [(b[0] - 0.5) * L, H * b[3] - 0.03, 0], 0.06, 0.06, TIMBER, PALE, 0, 1, 4);
    }
    return;
  }
  // The pale rim, the inside of the planks and the bottom boards.
  const rim = (s: number, w: number, dy: number): V3[] => st.map(([t, b, r]): V3 => [(t - 0.5) * L, H * r + dy, s * Math.max(0, b * B + w)]);
  for (const s of [1, -1]) {
    sheet(g, [rim(s, 0.05, -0.02), rim(s, 0.0, 0.05), rim(s, -0.09, 0.02)], PALE, () => [0, 1, 0]);
    sheet(g, [rim(s, -0.09, 0.02), st.map(([t, b]): V3 => [(t - 0.5) * L, H * 0.42, s * Math.max(0, b * B * 0.7 - 0.05)])], TIMBER, () => [0, 0.2, -s]);
  }
  sheet(g, [1, -1].map((s) => st.map(([t, b]): V3 => [(t - 0.5) * L, H * 0.42, s * Math.max(0, b * B * 0.7 - 0.05)])), o.snow ? SNOW_D : TIMBER_L, () => [0, 1, 0], o.snow ? 'none' : 'planks');
  block(g, L * 0.1, 0.07, B * 0.9, o.snow ? SNOW : PALE, -L * 0.22, H * 0.78, 0);
  if (!o.sail) return void block(g, L * 0.1, 0.07, B * 0.78, o.snow ? SNOW : PALE, L * 0.14, H * 0.78, 0);
  pole(g, [L * 0.12, H * 0.3, 0], [L * 0.12, L * 1.12, 0], 0.075, 0.045, TIMBER, PALE, 0, 1, 5);
  // A lug sail across the boat, bellied to the bow, laced to its yard.
  const row = (y: number, half: number, deep: number): V3[] => [-1, -0.4, 0.4, 1].map((k): V3 => [L * 0.12 + 0.07 + deep * (1 - k * k), y * L, k * half * L]);
  const cloth = [row(0.42, 0.33, 0.12), row(0.72, 0.31, 0.3), row(1.02, 0.24, 0.05)];
  for (const s of [1, -1]) sheet(g, s > 0 ? cloth : cloth.map((r) => r.map(([x, y, z]): V3 => [x - 0.02, y, z])), o.sail, () => [s, 0, 0]);
  pole(g, [L * 0.12 + 0.06, 1.03 * L, -0.27 * L], [L * 0.12 + 0.06, 1.03 * L, 0.27 * L], 0.045, 0.045, TIMBER, PALE, 0, 1, 4);
}

/** A cask with a belly and two iron hoops, standing. */
export function smallCask(p: T, x: number, y: number, z: number, snow: boolean): void {
  const g = at(p, x, y, z);
  turn(g, [[0.27, 0], [0.335, 0.2], [0.35, 0.28], [0.35, 0.46], [0.335, 0.54], [0.28, 0.74]], 7, (r) => (r === 1 || r === 3 ? IRON : TIMBER));
  lid(g, 0.28, snow ? SNOW : PALE, 0, 0.74, 0, 7);
}

// ---- THE FARM TERRACES ----
/** A long soft heap along x (4 or 6 sides seen): earth, a hedge of leaves, a stand of grain, snow. `n` pieces. */
function heap(p: T, len: number, r: number, h: number, c: Tone, pat: Pattern, n: number, seed: number, fat = 0.72, wob = 0.14): void {
  const xs = [0, 0.05, ...Array.from({ length: n - 1 }, (_v, i) => (i + 1) / n), 0.95, 1];
  const rows = xs.map((t, i) => {
    const end = i === 0 || i === xs.length - 1;
    const k = end ? 0 : 1 + (rnd(seed + i * 3) - 0.5) * wob * 2;
    return ([[-1, 0], [-fat, 0.8], [fat, 0.8], [1, 0]] as const).map(([w, u]): V3 => [(t - 0.5) * len, u * h * k, w * r * (end ? 0.75 : 0.94 + rnd(seed + i * 5) * 0.12)]);
  });
  sheet(p, rows, c, (m) => [0, 1, m.z * 2], pat);
}
export type Crop = 'cabbage' | 'sheaf' | 'greens' | 'pumpkin' | 'beet' | 'earth';
/** One field of 5 x 3 with three broad ridges and its crop; asleep under snow in winter, a few cabbages looking out. */
export function field(p: T, crop: Crop, seed: number, snow: boolean): void {
  const s: Soup = { pos: [], nrm: [], col: [] };
  for (let i = 0; i < 3; i++) {
    const g = at(p, 0, 0, (i - 1) * 0.98);
    if (snow) {
      heap(g, 4.9, 0.44, 0.27, SNOW, 'snow', 2, seed + i * 11, 0.55, 0.22);
      if (crop === 'cabbage') leafDome(s, (rnd(seed + i) - 0.5) * 3.6, 0.3, (i - 1) * 0.98, { rx: 0.27, ry: 0.27, n: 5, yaw: i, seed: seed + i, open: true, droop: 0.02, cut: 0.12 }, leafTone('forest', 'green', 'lime'));
      continue;
    }
    heap(g, 4.9, 0.5, 0.17, i % 2 ? EARTH : EARTH_D, 'none', 2, seed + i, 0.5);
    // Reaped grain: tied sheaves standing on the stubble.
    if (crop === 'sheaf') for (let k = 0; k < 2; k++) {
      const q = at(g, -1.25 + k * 2.3 + (rnd(seed + i * 5 + k) - 0.5) * 0.8, 0.1, 0, i + k);
      turn(q, [[0.34, 0], [0.15, 0.4], [0.34, 0.74], [0, 0.66]], 6, (row) => (row === 0 ? shade('#b79c70') : GRAIN), 'thatch', (j, row) => (row === 2 ? 0.8 + (j % 2) * 0.35 : 1));
      turn(at(q, 0, 0.36, 0), [[0.19, 0], [0.18, 0.09]], 6, shade('#8a5f43'));
    }
    if (crop === 'greens' || crop === 'beet') heap(at(g, 0, 0.1, 0), 4.5, 0.32, 0.34, crop === 'beet' ? shade('#8d4058') : shade(i % 2 ? '#6fae4c' : '#5f9f46'), 'leaves', 4, seed + i * 7, 0.5, 0.34);
    if (crop === 'cabbage') for (let k = 0; k < 3; k++) leafDome(s, -1.6 + k * 1.6 + (i % 2) * 0.3 - 0.15 + (rnd(seed + i * 4 + k) - 0.5) * 0.2, 0.2, (i - 1) * 0.98, { rx: 0.42, ry: 0.36, n: 5, yaw: k + i, seed: seed + k, open: true, droop: 0.02, cut: 0.12 }, leafTone('forest', 'green', 'lime'));
    if (crop === 'pumpkin') {
      heap(at(g, 0, 0.08, 0), 4.3, 0.36, 0.2, shade('#5f9f46'), 'leaves', 4, seed + i * 7, 0.5, 0.5);
      for (let k = 0; k < 2; k++) {
        const q = at(g, -1.2 + k * 2.2 + (rnd(seed + i * 5 + k) - 0.5) * 0.9, 0.12, 0.06);
        turn(q, [[0.16, 0], [0.33, 0.18], [0.24, 0.38], [0, 0.36]], 7, shade('#cf7d42'), 'none', (j) => (j % 2 ? 0.94 : 1.03));
        stick(q, 0.07, 0.14, 0.07, shade('#5c7a3e'), 0, 0.34, 0);
      }
    }
  }
  if (s.pos.length) addSoup(p, s);
}
/** A raised plot with soft grass banks: `w` x `d`, its top at y; the middle in the origin. */
export function bank(p: T, w: number, d: number, y: number, c: Tone): void {
  const ring = (grow: number, yy: number): V3[] => Array.from({ length: 13 }, (_v, k): V3 => {
    const a = ((k % 12) / 12) * TAU + TAU / 24;
    const [cs, sn] = [Math.cos(a), Math.sin(a)];
    return [Math.sign(cs) * Math.abs(cs) ** 0.3 * (w / 2 + grow), yy, Math.sign(sn) * Math.abs(sn) ** 0.3 * (d / 2 + grow)];
  });
  sheet(p, [ring(0.75, -0.04), ring(0.1, y - 0.03), ring(-0.4, y), ring(0, y).map((): V3 => [0, y, 0])], c, () => [0, 1, 0]);
}
/** A low dry-stone wall along x with a worn, uneven top; white on top in winter. */
export function dryWall(p: T, len: number, h: number, snow: boolean, seed: number): void {
  const n = Math.round(len / 2.3);
  const cut = ([[0.3, 0], [0.25, 0.78], [0.12, 1], [-0.12, 1], [-0.25, 0.78], [-0.3, 0]] as const).map(([z, u]) => Array.from({ length: n + 1 }, (_v, i): V3 => [(i / n - 0.5) * len, u * h * (0.88 + rnd(seed + i * 3) * 0.24), z]));
  sheet(p, cut, (r) => (snow && r > 0 && r < 4 ? SNOW : STONE), (m) => [0, m.y > h * 0.85 ? 1 : 0.1, m.z * 3], 'stone');
  for (const e of [-1, 1]) chunk(p, 0.62, h * 1.25, 0.66, snow ? SNOW_D : STONE, (e * len) / 2, 0, 0, 0.14);
}
/** Posts and two rails along x, the wood of the town's own fences; a cap of snow on each post. */
export function railFence(p: T, len: number, snow: boolean, seed: number): void {
  const n = Math.max(1, Math.round(len / 2.4));
  const wood = snow ? shade('#8f7663') : shade('#96704f');
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * len;
    const m = stick(p, 0.16, 0.74, 0.16, shade('#6f5243'), x, -0.04, 0);
    m.rotation.y = (rnd(seed + i) - 0.5) * 0.4;
    const top = snow ? 0.16 : 0.07;
    const c = new THREE.Mesh(new THREE.ConeGeometry(snow ? 0.19 : 0.13, top, 5, 1, true), snow ? (SNOW as THREE.Material) : (shade('#6f5243') as THREE.Material));
    c.position.set(x, 0.68 + top / 2, 0);
    p.add(c);
  }
  for (const y of [0.24, 0.5]) painted(boxFaces(p, len, 0.1, 0.07, wood, 0, y, 0.0, [2, 4, 5]), 'planks');
}
/** The scarecrow: a straw-stuffed coat on a cross, a sack head under a wide hat. */
export function scarecrow(p: T, snow: boolean): void {
  pole(p, [0, 0, 0], [0, 1.2, 0], 0.07, 0.06, TIMBER, PALE, 0, 1, 5);
  turn(at(p, 0, 0.5, 0), [[0.34, 0], [0.26, 0.35], [0.12, 0.66]], 7, BLUE);
  for (const s of [-1, 1]) pole(p, [s * 0.12, 1.02, 0], [s * 0.56, 1.04, 0], 0.13, 0.11, BLUE, GRAIN, 0, 1, 6);
  turn(at(p, 0, 1.12, 0), [[0.1, 0], [0.21, 0.16], [0.16, 0.36]], 7, shade('#d9cfbd'));
  turn(at(p, 0, 1.4, 0), [[0.4, 0], [0.19, 0.05], [0.15, 0.22], [0, 0.26]], 8, snow ? SNOW : GRAIN);
}

// ---- SMALL THINGS BY THE DOCK ----
/** A net hung to dry between round posts. */
export function netRack(p: T): void {
  for (const x of [-1.2, 0, 1.2]) pole(p, [x, 0, 0], [x, 1.62, 0], 0.09, 0.075, TIMBER, PALE, 0, 1, 6);
  pole(p, [-1.4, 1.5, 0], [1.4, 1.5, 0], 0.06, 0.06, TIMBER_L, PALE, 0, 1, 5);
  // Swags of net between the posts, seen from both sides.
  const row = (y: number, sag: number): V3[] => Array.from({ length: 7 }, (_v, i): V3 => [-1.2 + i * 0.4, y - (i % 3 ? sag : 0), 0.05]);
  for (const s of [1, -1]) sheet(p, [row(1.46, 0.02), row(0.9, 0.06), row(0.42, 0.16)], shade('#8f9a90'), () => [0, 0, s], 'thatch');
}
/** A fire ring of round stones with leaning logs; `flames` go to the glow. */
export function firePit(p: T): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    turn(at(p, Math.sin(a) * 0.52, -0.02, Math.cos(a) * 0.52), [[0.19, 0], [0.18, 0.14], [0, 0.23]], 5, i % 3 ? STONE : STONE_D);
  }
  for (let i = 0; i < 3; i++) pole(p, [Math.sin(i * 2.1) * 0.3, 0.04, Math.cos(i * 2.1) * 0.3], [Math.sin(i * 2.1) * -0.05, 0.42, Math.cos(i * 2.1) * -0.05], 0.07, 0.06, shade('#4f3b35'), TIMBER, 0, 1, 5);
  turn(at(p, 0, 0.1, 0), [[0.14, 0], [0.17, 0.14], [0, 0.55]], 6, mat('orange', 1.2));
}
/** The post lantern of the ring: a flaring foot, an iron cage with warm glass, a pointed cap. */
export function ringLamp(p: T, h: number, snow: boolean): void {
  turn(p, [[0.15, 0], [0.09, 0.4], [0.075, h]], 6, TIMBER);
  block(p, 0.36, 0.07, 0.36, IRON, 0, h, 0);
  boxFaces(p, 0.25, 0.32, 0.25, shade('#ffe6b8', 0.9), 0, h + 0.07, 0, [0, 1, 4, 5]);
  turn(at(p, 0, h + 0.38, 0), [[0.29, 0], [0, 0.26]], 6, snow ? SNOW : IRON);
}
/** A starfish: five round arms on the sand (10 triangles). */
export function starfish(p: T): void {
  const rim = Array.from({ length: 11 }, (_v, i): V3 => { const r = i % 2 ? 0.13 : 0.36; const a = (i / 10) * TAU; return [Math.sin(a) * r, i % 2 ? 0.03 : 0.0, Math.cos(a) * r]; });
  sheet(p, [rim, rim.map((): V3 => [0, 0.14, 0])], shade('#cf7a5a'), () => [0, 1, 0]);
}
/** A cockle: a ribbed fan with a small hinge (14 triangles). */
export function cockle(p: T, c: Tone): void {
  const rim = Array.from({ length: 8 }, (_v, i): V3 => { const a = -1.75 + (i / 7) * 3.5; const r = i % 2 ? 0.34 : 0.3; return [Math.sin(a) * r, 0, Math.cos(a) * r]; });
  sheet(p, [rim, rim.map(([x, , z], i): V3 => [x * 0.55, i % 2 ? 0.2 : 0.15, z * 0.5]), rim.map((): V3 => [0, 0.06, -0.14])], c, () => [0, 1, 0]);
}
/** An old boot, half sunk. */
export function boot(p: T): void {
  const c = shade('#6a4a40');
  turn(at(p, 0, -0.02, 0), [[0.2, 0], [0.16, 0.3], [0.21, 0.62], [0.15, 0.6]], 7, (r) => (r === 2 ? shade('#8a6552') : c));
  pole(p, [0.02, 0.12, 0], [0.42, 0.09, 0], 0.17, 0.14, c, c, 0, 1, 7);
}
