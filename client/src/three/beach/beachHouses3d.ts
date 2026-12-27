// SOUTH BEACH, the houses and stalls of the shore (27 Dec, sheets strandhuizen and strandkramen): boathouse, smoke hut, keeper's cottage, Nella's
// stall, the fish stall and the net rack. One family: worn stones at the foot, crooked driftwood or squared timber, big shingles or sailcloth.
// Each stands inside its solid of southBeach.json, is finished on all four sides and wears its own snow. Parts: beachKit3d.ts. No rules here.
import * as THREE from 'three';
import { painted } from '../nature/paint3d.ts';
import { beam, block, lying, shade, stick, type T, type V3 } from '../square/stallKit3d.ts';
import { boxFaces, poly, type Tone } from '../square/townPieces3d.ts';
import {
  ballish, BLUE, boat, box3, cask, chimney, coil, DARK, DRIFT, DRIFT_D, DRIFT_L, driftPost, HEMP, IRON, net, PALE, plinth, pole, RED, type Roof, ROPE, roofAt, SAIL, sailRoof, sheet, shingles, SNOW, SNOW_D, snowPad, STONE,
  stone, TIMBER, TIMBER_L,
} from './beachKit3d.ts';

const GREYWOOD = shade('#8d7d70');
const GREYWOOD_D = shade('#75665b');
const TAR = shade('#514650');
const LIME = shade('#eeeae3');
const SLATE = [shade('#486a92'), shade('#53769f'), shade('#405f86')] as const;
const RUST = [shade('#a5553f'), shade('#b36349'), shade('#964a37')] as const;
const WINE = [shade('#a63c42'), shade('#b4494b'), shade('#97343b')] as const;
const FISH = shade('#6f86a3');
const CORAL = shade('#dc6a5c');
const WINDOW = new THREE.MeshStandardMaterial({ color: '#ffe4bd', emissive: '#ffe4bd', emissiveIntensity: 0.8 });

const at = (p: T, x: number, y: number, z: number, yaw = 0): THREE.Group => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  p.add(g);
  return g;
};
/** A wall of upright boards along x with a gable cut to the roof (`top` = the height at x), facing +z at z 0; boards differ a little. */
function boards(p: T, x0: number, x1: number, y: number, top: (x: number) => number, tone: readonly Tone[], seed = 0): void {
  const n = Math.max(1, Math.round((x1 - x0) / 0.32));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + i * w, x0 + (i + 1) * w];
    const o = ((i + seed) % 3) * 0.012;
    const c = tone[(i * 7 + seed) % tone.length]!;
    painted(poly(p, c, [[a, y, o], [b, y, o], [b, top(b), o], [a, top(a), o]], [0, 0, 1]), 'planks');
    if (i) poly(p, DARK, [[a - 0.012, y, 0.03], [a + 0.012, y, 0.03], [a + 0.012, top(a) - 0.01, 0.03], [a - 0.012, top(a) - 0.01, 0.03]], [0, 0, 1]);
  }
}
/** A plank door with two strap hinges, 0.1 thick, its foot at the group's origin. */
function door(p: T, w: number, h: number, c: Tone, lap: Tone, knob = false): void {
  const n = 3;
  for (let i = 0; i < n; i++) block(p, w / n - 0.012, h - (i % 2 ? 0 : 0.015), 0.1, i % 2 ? c : lap, -w / 2 + (w / n) * (i + 0.5), 0, 0);
  if (knob) return ballish(p, w * 0.32, h * 0.46, 0.09, 0.055, IRON);
  for (const y of [h * 0.18, h * 0.72]) block(p, w * 0.86, 0.12, 0.05, IRON, 0, y, 0.06);
}
/** A four-pane window with shutters laid back on the wall; warm behind the glass. */
function window4(p: T, s: number, shutter: Tone, wood: Tone = TIMBER_L, box = false, snow = false): void {
  boxFaces(p, s, s, 0.06, WINDOW, 0, 0, 0.0, [4]);
  for (const k of [-1, 1]) {
    stick(p, 0.08, s + 0.1, 0.1, wood, (k * s) / 2, -0.05, 0.03);
    for (let i = 0; i < 2; i++) block(p, 0.13, s + 0.04, 0.05, shutter, k * (s / 2 + 0.12 + i * 0.135), -0.02, 0.03 + i * 0.004);
    for (const y of [0.05, s - 0.13]) block(p, 0.25, 0.06, 0.03, shutter, k * (s / 2 + 0.19), y, 0.065);
  }
  block(p, s + 0.14, 0.08, 0.12, wood, 0, s, 0.03);
  block(p, s + 0.2, 0.08, 0.18, wood, 0, -0.1, 0.06);
  stick(p, 0.045, s, 0.05, wood, 0, 0, 0.03);
  block(p, s, 0.045, 0.05, wood, 0, s / 2 - 0.02, 0.03);
  if (!box) return;
  block(p, s + 0.26, 0.17, 0.24, TIMBER, 0, -0.28, 0.13);
  if (snow) return snowPad(p, 0, -0.13, 0.14, s + 0.22, 0.24, 0.13, 4, 0, 0.55);
  for (let i = 0; i < 4; i++) {
    ballish(p, -s / 2 - 0.02 + (i * (s + 0.06)) / 3, -0.09, 0.14, 0.115, shade(i % 2 ? '#4f8f45' : '#62a34c'), 1, 0.8, 1);
    ballish(p, -s / 2 + 0.02 + (i * (s - 0.02)) / 3, 0.0, 0.2, 0.055, i % 2 ? SAIL : shade('#f3d3d8'));
  }
}
/** The gable of a roof whose ridge runs along x, seen in the wall's own frame (x across the gable). */
const gable = (r: Roof, foot: number) => (x: number): number => Math.max(foot, roofAt(r, Math.min(r.run, Math.abs(x))) - 0.11);

/** THE BOATHOUSE: 4.7 x 3.5, eaves 1.85, ridge 3.4. Wide doors to the water, a boat on its rollers. */
export function boathouse(p: T, x: number, z: number, snow: boolean): void {
  const g = at(p, x, 0, z);
  const [W, D, H] = [4.5, 3.4, 1.95];
  const r: Roof = { half: 2.2, splay: 0.42, run: 2.12, ridge: 3.35, eave: 1.72, bell: 0.22, tiles: SLATE, under: shade('#31415e'), courses: 5, seed: 3 };
  const grey = [GREYWOOD, GREYWOOD_D, GREYWOOD, shade('#98877a')] as const;
  shingles(g, r, snow);
  plinth(g, W + 0.06, D + 0.06, 0.36, 11, [-1.08, 1.08]);
  // Back, both gables, and the front beside the opening.
  boards(at(g, 0, 0, -D / 2, Math.PI), -W / 2, W / 2, 0.15, () => H + 0.05, grey, 1);
  for (const s of [-1, 1]) {
    const e = at(g, (s * W) / 2, 0, 0, (s * Math.PI) / 2);
    boards(e, -D / 2, D / 2, 0.15, gable(r, 1), grey, 2 + s);
    block(e, D, 0.17, 0.14, TIMBER, 0, H - 0.17, 0.05);
    stick(e, 0.16, 1.15, 0.12, TIMBER, 0, H - 0.02, 0.05);
    if (s > 0) {
      window4(at(e, -0.35, 0.92, 0.05), 0.46, BLUE);
      for (const k of [0, 1]) {
        const o = at(e, 1.0 + k * 0.24, 0.05, 0.14);
        o.rotation.z = k ? -0.05 : 0.04;
        pole(o, [0, 0.4, 0], [0, 1.42, 0], 0.035, 0.035, PALE);
        block(o, 0.17, 0.5, 0.05, PALE, 0, 0, 0);
      }
    } else {
      // The west side: spare rollers and a coil on a peg.
      for (const [y, d] of [[0.14, 0.3], [0.38, 0.22]] as const) lying(e, 0.13, 1.5, TIMBER, 0.35, y, d, 'x', 8, PALE);
      const peg = at(e, -0.95, 1.12, 0.06);
      peg.rotation.x = Math.PI / 2;
      coil(peg, 0, 0, 0, 0.19, 2, HEMP, 0.04);
      pole(e, [-0.95, 1.29, 0], [-0.95, 1.31, 0.22], 0.035, 0.03, TIMBER_L);
    }
    boards(at(g, 0, 0, D / 2), s > 0 ? 1.02 : -W / 2, s > 0 ? W / 2 : -1.02, 0.15, () => H, grey, 4 + s);
    // Corner posts and the door posts.
    for (const zz of [-1, 1]) pole(g, [(s * W) / 2, 0.2, (zz * D) / 2], [(s * W) / 2, H, (zz * D) / 2], 0.155, 0.14, TIMBER, TIMBER, 0.02, 3 + s + zz, 7, 2);
    pole(g, [s * 1.06, 0, D / 2 + 0.02], [s * 1.06, H - 0.1, D / 2 + 0.02], 0.12, 0.11, TIMBER, TIMBER, 0, 1, 7);
    // The doors, folded back.
    const d = at(g, s * 1.62, 0.12, D / 2 + 0.16, s * 0.14);
    door(d, 0.92, 1.5, TIMBER, shade('#a37553'));
  }
  block(g, W + 0.2, 0.19, 0.2, TIMBER, 0, H - 0.27, D / 2);
  block(g, 2.44, 0.18, 0.2, TIMBER_L, 0, H - 0.36, D / 2 + 0.08);
  block(g, W + 0.2, 0.17, 0.16, TIMBER, 0, H - 0.25, -D / 2);
  // A dark floor and a dark back: deep, not empty.
  boxFaces(g, W - 0.1, 0.02, D - 0.1, shade('#5d4a42'), 0, 0.0, 0, [2]);
  for (const [w, dx, dz, yaw] of [[W, 0, -D / 2 + 0.04, 0], [D, -W / 2 + 0.04, 0, Math.PI / 2], [D, W / 2 - 0.04, 0, -Math.PI / 2]] as const) painted(boxFaces(at(g, dx, 0, dz, yaw), w - 0.05, H, 0.02, shade('#5a4840'), 0, 0, 0, [4]), 'planks');
  for (let i = 0; i < 3; i++) lying(g, 0.13, 2.5, TIMBER, -0.5 + i * 0.5, 0.13, 0.72, 'z', 8, PALE);
  const b = at(g, 0, 0.27, 0.42, -Math.PI / 2);
  boat(b, { len: 2.5, wide: 1.2, high: 0.52, hull: BLUE, strake: shade('#4d82b5'), oars: false });
}

/** THE SMOKE HUT: 2.5 x 2.4, a steep roof, a vent on the ridge, fish on the rail. The door looks to the sea. */
export function smokeHut(p: T, x: number, z: number, snow: boolean): void {
  const g = at(p, x, 0, z);
  const [W, D, H] = [2.4, 2.36, 1.75];
  const r: Roof = { half: 1.38, splay: 0.1, run: 1.55, ridge: 3.02, eave: 1.5, bell: 0.1, tiles: RUST, under: shade('#5f322b'), courses: 4, seed: 9 };
  const roof = at(g, 0, 0, 0, Math.PI / 2);
  shingles(roof, r, snow);
  plinth(g, W + 0.06, D + 0.06, 0.34, 21, [-0.42, 0.42]);
  const tar = [TAR, shade('#5b4f58'), TAR] as const;
  for (const s of [-1, 1]) {
    boards(at(g, 0, 0, (s * D) / 2, s > 0 ? 0 : Math.PI), -W / 2, W / 2, 0.12, gable(r, 1), tar, 3 + s);
    boards(at(g, (s * W) / 2, 0, 0, (s * Math.PI) / 2), -D / 2, D / 2, 0.12, () => H - 0.07, tar, 5 + s);
    for (const zz of [-1, 1]) pole(g, [(s * W) / 2, 0.18, (zz * D) / 2], [(s * W) / 2, H - 0.02, (zz * D) / 2], 0.14, 0.13, TIMBER, TIMBER, 0.02, 8 + s + zz, 7, 2);
    block(g, W + 0.1, 0.17, 0.17, TIMBER, 0, H - 0.2, (s * D) / 2 + s * 0.03);
    block(g, 0.17, 0.16, D + 0.1, TIMBER, (s * W) / 2, H - 0.22, 0);
  }
  door(at(g, 0, 0.04, D / 2 + 0.08), 0.8, 1.42, TIMBER, shade('#a37553'));
  for (const s of [-1, 1]) stick(g, 0.12, 1.55, 0.12, TIMBER_L, s * 0.47, 0, D / 2 + 0.06);
  // The rail with split fish on both long sides.
  for (const s of [1, -1]) {
    const e = at(g, (s * W) / 2 + s * 0.3, 0, 0, (s * Math.PI) / 2);
    pole(e, [-0.95, 1.3, 0], [0.95, 1.3, 0], 0.045, 0.045, TIMBER_L, PALE);
    for (const k of [-0.88, 0.88]) beam(e, [k, 1.26, 0], [k, 1.4, -0.3], 0.07, TIMBER);
    for (let i = 0; i < 4; i++) {
      const f = at(e, -0.6 + i * 0.4, 1.26, 0.02);
      stick(f, 0.02, 0.08, 0.02, HEMP, 0, -0.06, 0);
      const c = i % 2 ? shade('#b98a66') : shade('#c69c78');
      sheet(f, [[[0, -0.62, 0], [0, -0.62, 0], [0, -0.62, 0], [0, -0.62, 0], [0, -0.62, 0]], ring(0.045, -0.52), ring(0.1, -0.32), ring(0.085, -0.14), ring(0.02, -0.05)], c, (m) => [m.x, 0, m.z]);
      for (const k of [1, -1] as const) poly(f, c, [[0, -0.52, k * 0.006], [0.1, -0.66, k * 0.006], [0, -0.61, k * 0.006], [-0.1, -0.66, k * 0.006]], [0, 0, k]);
    }
  }
  // The vent with its own little roof, on the middle of the ridge.
  const v = at(g, 0, r.ridge + 0.12, 0.25);
  block(v, 0.5, 0.36, 0.52, TIMBER, 0, 0, 0);
  for (const [w, d, dx, dz] of [[0.36, 0.02, 0, 0.27], [0.36, 0.02, 0, -0.27], [0.02, 0.36, 0.26, 0], [0.02, 0.36, -0.26, 0]] as const) boxFaces(v, w, 0.17, d, DARK, dx, 0.12, dz, [0, 1, 4, 5]);
  for (const s of [-1, 1]) {
    const m = block(v, 0.5, 0.09, 0.78, snow ? SNOW : RUST[1], 0, 0, 0);
    m.position.set(s * 0.19, 0.48, 0);
    m.rotation.z = -s * 0.62;
  }
  pole(v, [0, 0.62, -0.43], [0, 0.62, 0.43], 0.07, 0.07, TIMBER, TIMBER_L, 0, 1, 6);
  chimney(g, 0.72, -0.62, 1.95, 3.35, snow, 5);
  // Firewood against the back wall.
  const w = at(g, 0.35, 0, -D / 2 - 0.18);
  for (const [n, y] of [[4, 0.13], [3, 0.35], [2, 0.57]] as const) for (let i = 0; i < n; i++) lying(w, 0.125, 0.34, TIMBER, (i - (n - 1) / 2) * 0.26, y, 0, 'z', 7, PALE);
  if (snow) snowPad(w, 0, 0.68, 0, 0.6, 0.36, 0.1, 3);
}
const ring = (r: number, y: number): V3[] => [[r, y, 0], [0, y, r * 0.4], [-r, y, 0], [0, y, -r * 0.4], [r, y, 0]];

/** THE KEEPER'S COTTAGE: limewashed, grey corner stones, a blue door under a hood, one window with flowers. */
export function keeperCottage(p: T, x: number, z: number, snow: boolean): void {
  const g = at(p, x, 0, z);
  const [W, D] = [2.6, 2.5];
  const r: Roof = { half: 1.42, splay: 0.1, run: 1.62, ridge: 2.98, eave: 1.5, bell: 0.12, tiles: WINE, under: shade('#5e2a33'), courses: 4, seed: 17 };
  shingles(at(g, 0, 0, 0, Math.PI / 2), r, snow);
  plinth(g, W + 0.08, D + 0.08, 0.32, 31, [-0.92, -0.18]);
  for (const s of [-1, 1]) {
    const f = at(g, 0, 0, (s * D) / 2, s > 0 ? 0 : Math.PI);
    const top = gable(r, 1);
    const xs = [-W / 2, -W / 4, 0, W / 4, W / 2];
    for (let i = 0; i < 4; i++) painted(poly(f, LIME, [[xs[i]!, 0.1, 0], [xs[i + 1]!, 0.1, 0], [xs[i + 1]!, top(xs[i + 1]!), 0], [xs[i]!, top(xs[i]!), 0]], [0, 0, 1]), 'plaster');
    painted(boxFaces(at(g, (s * W) / 2, 0, 0, (s * Math.PI) / 2), D, 1.52, 0.02, LIME, 0, 0.1, 0, [4]), 'plaster');
    // Corner stones, long and short by turns.
    for (const zz of [-1, 1]) for (let i = 0; i < 4; i++) stone(g, (s * W) / 2 - s * 0.05, 0.3 + i * 0.35, (zz * D) / 2 - zz * 0.05, i % 2 ? 0.44 : 0.32, 0.37, i % 2 ? 0.32 : 0.44, 40 + i + s * 3 + zz * 7, 0, undefined, 0.5);
  }
  // The door, its step and its hood.
  const d = at(g, -0.55, 0.06, D / 2 + 0.05);
  door(d, 0.7, 1.32, BLUE, shade('#4d82b5'), true);
  for (const s of [-1, 1]) stick(d, 0.1, 1.4, 0.13, TIMBER, s * 0.4, -0.06, 0.02);
  block(d, 0.94, 0.12, 0.15, TIMBER, 0, 1.33, 0.02);
  stone(g, -0.55, 0, D / 2 + 0.24, 0.86, 0.1, 0.34, 6, 0, STONE, 0.5);
  for (const s of [-1, 1]) beam(d, [s * 0.42, 1.2, 0.02], [s * 0.42, 1.43, 0.34], 0.08, TIMBER);
  const hood = block(d, 1.08, 0.09, 0.52, snow ? SNOW : WINE[1], 0, 0, 0);
  hood.position.set(0, 1.56, 0.2);
  hood.rotation.x = 0.42;
  if (!snow) for (let i = 0; i < 3; i++) {
    const t = block(d, 0.33, 0.06, 0.26, WINE[i % 3]!, 0, 0, 0);
    t.position.set(-0.36 + i * 0.36, 1.55, 0.31);
    t.rotation.x = 0.42;
  }
  window4(at(g, 0.6, 0.86, D / 2 + 0.02), 0.44, BLUE, TIMBER_L, true, snow);
  window4(at(g, W / 2 + 0.02, 0.9, 0.05, Math.PI / 2), 0.46, BLUE, TIMBER_L, true, snow);
  window4(at(g, 0, 0.9, -D / 2 - 0.02, Math.PI), 0.44, BLUE);
  window4(at(g, -W / 2 - 0.02, 0.9, 0, -Math.PI / 2), 0.4, BLUE);
  chimney(g, -0.72, -0.6, 1.95, 3.3, snow, 25);
}

/** The high board wall behind a stall's goods; `h` high, uneven tops, both sides planked. */
function backWall(g: T, w: number, h: number, z: number): void {
  const n = Math.round(w / 0.5);
  for (let i = 0; i < n; i++) painted(block(g, w / n - 0.02, h - 0.05 * ((i * 3) % 4), 0.09, i % 2 ? DRIFT_D : shade('#8a7565'), -w / 2 + (w / n) * (i + 0.5), 0.02, z), 'planks');
  for (const y of [0.22, h - 0.34]) block(g, w, 0.1, 0.05, DRIFT, 0, y, z - 0.06);
}
/** The four posts, the high ridge pole at the back and the low one in front, and the cloth between them. */
function clothFrame(g: T, w: number, zb: number, zf: number, hb: number, hf: number, a: Tone, stripes: number, snow: boolean, seed: number): void {
  for (const s of [-1, 1]) {
    driftPost(g, (s * w) / 2, zb, hb + 0.14, seed + s, hb - 0.2, 0.13, -s * 0.06);
    driftPost(g, (s * w) / 2, zf, hf + 0.1, seed + 4 + s, hf - 0.2, 0.13, -s * 0.04);
    pole(g, [(s * w) / 2 - s * 0.05, hb - 0.12, zb], [(s * w) / 2 - s * 0.04, hf - 0.1, zf], 0.06, 0.06, DRIFT_D, DRIFT_L, 0, 1, 6);
    if (snow) for (const [z, h] of [[zb, hb + 0.14], [zf, hf + 0.1]] as const) snowPad(g, (s * w) / 2 - s * 0.05, h, z, 0.3, 0.3, 0.12, seed + z);
  }
  pole(g, [-w / 2 - 0.22, hb + 0.0, zb + 0.04], [w / 2 + 0.22, hb + 0.0, zb + 0.04], 0.085, 0.085, DRIFT, DRIFT_L, 0.04, seed, 7);
  pole(g, [-w / 2 - 0.1, hf - 0.1, zf], [w / 2 + 0.1, hf - 0.1, zf], 0.07, 0.07, DRIFT, DRIFT_L, 0.02, seed + 2, 7);
  sailRoof(g, w - 0.3, [0, hb + 0.1, zb + 0.02], [0, hf + 0.1, zf + 0.2], stripes, a, SAIL, snow, seed);
}
/** A round basket with a handle. */
function basket(p: T, x: number, y: number, z: number): void {
  const row = (r: number, h: number): V3[] => Array.from({ length: 9 }, (_, k): V3 => [x + Math.cos((k / 8) * Math.PI * 2) * r, y + h, z + Math.sin((k / 8) * Math.PI * 2) * r]);
  const [a, b] = [shade('#b98a55'), shade('#a27447')];
  sheet(p, [row(0.15, 0), row(0.2, 0.12), row(0.21, 0.24), row(0.23, 0.27), row(0.18, 0.27), row(0.12, 0.12)], (r, c) => (r === 2 ? a : (r + c) % 2 ? a : b), (m) => [(m.x - x) * (Math.hypot(m.x - x, m.z - z) > 0.17 ? 1 : -1), m.y > y + 0.25 ? 1 : 0.2, (m.z - z) * (Math.hypot(m.x - x, m.z - z) > 0.17 ? 1 : -1)]);
  let last: V3 = [x - 0.2, y + 0.25, z];
  for (let i = 1; i <= 5; i++) {
    const q: V3 = [x - Math.cos((i / 5) * Math.PI) * 0.2, y + 0.25 + Math.sin((i / 5) * Math.PI) * 0.2, z];
    pole(p, last, q, 0.024, 0.024, b, b, 0, 1, 5);
    last = q;
  }
}

/** NELLA'S STALL: a counter made of half a boat, shells, a rope and a basket on it; red and cream sailcloth. */
export function nellaStall(p: T, x: number, z: number, snow: boolean): void {
  const g = at(p, x, 0, z);
  clothFrame(g, 3.6, -1.2, 1.22, 2.65, 2.12, RED, 8, snow, 5);
  backWall(g, 3.3, 1.15, -1.2);
  net(g, -1.2, 1.2, 1.02, -1.1, 0.5, HEMP, [RED, SAIL, BLUE]);
  // The counter: a half hull, bow to the left, its flat side to the seller.
  const [x0, x1, zc] = [-1.5, 1.5, 0.92];
  const out = (t: number): number => 0.52 * Math.min(1, Math.sin(Math.min(1, (0.06 + t) * 1.35) * (Math.PI / 2)) ** 0.8);
  const ts = [0, 0.1, 0.25, 0.45, 0.7, 1];
  const ys = [[0.03, 0.5], [0.24, 0.74], [0.46, 0.9], [0.68, 0.98], [0.88, 1]] as const;
  const tones = [DRIFT_D, TIMBER, shade('#8a6248'), TIMBER] as const;
  sheet(g, ys.map(([y, k]) => ts.map((t): V3 => [x0 + (1 - k) * 0.5 * (1 - t) + (x1 - x0 - (1 - k) * 0.3 * t * (t > 0.9 ? 1 : 0)) * t * (1 - ((1 - k) * 0.5 * (1 - t)) / 3), y, zc + out(t) * k])), (r) => tones[r]!, () => [-0.4, 0, 1], 'planks');
  painted(boxFaces(g, x1 - x0 - 0.3, 0.84, 0.04, DRIFT_D, 0.1, 0.04, zc, [5]), 'planks');
  painted(boxFaces(g, 0.04, 0.84, out(1), DRIFT_D, x1, 0.04, zc + out(1) / 2, [0]), 'planks');
  pole(g, [x0 + 0.24, 0.03, zc + 0.08], [x0 - 0.02, 0.98, zc + 0.05], 0.06, 0.065, TIMBER, TIMBER_L, 0, 1, 6);
  const edge = ts.map((t): V3 => [x0 - 0.08 + (x1 - x0 + 0.16) * t, 0.99, zc + out(t) + 0.09]);
  sheet(g, [edge.map(([a, b]): V3 => [a, b, zc - 0.12]), edge], TIMBER_L, () => [0, 1, 0], 'planks');
  sheet(g, [edge, edge.map(([a, , c]): V3 => [a, 0.87, c - 0.02])], shade('#a77c57'), () => [-0.3, 0, 1]);
  sheet(g, [edge.map(([a]): V3 => [a, 0.99, zc - 0.12]), edge.map(([a]): V3 => [a, 0.87, zc - 0.12])], shade('#a77c57'), () => [0, 0, -1]);
  // Three big shells, a coil of rope, a basket.
  const top = 0.99;
  const shell1 = shade('#e9cdb4');
  for (const [i, r] of [[0, 0.15], [1, 0.11], [2, 0.07], [3, 0.035]] as const) ballish(g, -1.12 + i * 0.1, top + 0.11 + i * 0.05, zc + 0.2, r, i % 2 ? SAIL : shell1, 0.8, 1, 1);
  for (let i = -2; i <= 2; i++) pole(g, [-0.55, top + 0.04, zc + 0.24], [-0.55 + i * 0.085, top + 0.29 - Math.abs(i) * 0.025, zc + 0.16], 0.03, 0.055, i % 2 ? shade('#f0c9b9') : SAIL, SAIL, 0, 1, 6);
  ballish(g, -0.02, top + 0.13, zc + 0.2, 0.14, shell1, 1, 1, 0.7);
  ballish(g, 0.02, top + 0.15, zc + 0.27, 0.085, SAIL, 1, 1, 0.7);
  ballish(g, 0.16, top + 0.05, zc + 0.24, 0.07, shell1, 1.4, 0.8, 1);
  coil(g, 0.52, top, zc + 0.2, 0.14, 2, ROPE, 0.045);
  basket(g, 1.08, top, zc + 0.2);
}

/** THE FISH STALL: three crates of ice on a slant over two barrels, a bucket beside; blue and cream sailcloth. */
export function fishStall(p: T, x: number, z: number, snow: boolean): void {
  const g = at(p, x, 0, z);
  clothFrame(g, 2.75, -0.82, 0.82, 2.4, 1.95, BLUE, 6, snow, 13);
  backWall(g, 2.5, 0.85, -0.82);
  for (const k of [-0.72, 0.72]) cask(g, k, 0, 0.35, 0.8);
  const t = at(g, 0, 0.66, 0.3);
  t.rotation.x = 0.3;
  block(t, 2.4, 0.08, 1.0, TIMBER, 0, -0.06, 0);
  for (let i = -1; i <= 1; i++) {
    const c = at(t, i * 0.79, 0.02, 0);
    for (const s of [-1, 1]) {
      block(c, 0.76, 0.18, 0.07, TIMBER_L, 0, 0, s * 0.45);
      block(c, 0.07, 0.18, 0.86, TIMBER_L, s * 0.345, 0, 0);
    }
    boxFaces(c, 0.64, 0.02, 0.84, shade('#e4edf6'), 0, 0.09, 0, [2]);
    for (let k = 0; k < 6; k++) ballish(c, -0.24 + (k % 3) * 0.24, 0.11, k < 3 ? -0.36 : 0.36, 0.085, k % 2 ? SNOW : SNOW_D, 1.1, 0.6, 0.8);
    const tone = i === 0 ? CORAL : FISH;
    for (const s of [-1, 1]) {
      ballish(c, 0.03, 0.17, s * 0.15, 0.13, tone, 1.65, 0.6, 0.8);
      const f = at(c, -0.23, 0.17, s * 0.15);
      for (const q of [-1, 1]) block(f, 0.11, 0.05, 0.09, tone, -0.02, -0.02, q * 0.045).rotation.y = q * 0.5;
      ballish(c, 0.19, 0.215, s * 0.15 + 0.045, 0.022, DARK);
    }
  }
  // The bucket stands inside the stall's own cells.
  const b = at(g, 1.12, 0, 0.72);
  const row = (r: number, h: number): V3[] => Array.from({ length: 9 }, (_, k): V3 => [Math.cos((k / 8) * Math.PI * 2) * r, h, Math.sin((k / 8) * Math.PI * 2) * r]);
  sheet(b, [row(0.15, 0), row(0.2, 0.34)], (_r, c) => (c % 2 ? TIMBER : TIMBER_L), (m) => [m.x, 0, m.z]);
  sheet(b, [row(0.2, 0.34), row(0.16, 0.34), row(0.15, 0.22)], TIMBER_L, (m) => [-m.x, m.y > 0.33 ? 9 : 0, -m.z]);
  sheet(b, [row(0.16, 0.24), row(0, 0.24)], shade('#5fa9c9'), () => [0, 1, 0]);
  sheet(b, [row(0.176, 0.1), row(0.187, 0.16)], IRON, (m) => [m.x, 0, m.z]);
}

/** THE NET RACK, along z: three posts, a rail, a green net with cork floats on the side of the path and one on the other. */
export function netRack(p: T, x: number, z: number, snow: boolean): void {
  const g = at(p, x, 0, z, Math.PI / 2);
  const green = shade('#5d8a72');
  const cork = shade('#e0803f');
  for (const [i, k] of [-1.25, 0, 1.25].entries()) driftPost(g, k, 0, 1.72, 60 + i, 1.4, 0.115);
  pole(g, [-1.5, 1.6, 0.02], [1.5, 1.6, 0.02], 0.08, 0.075, DRIFT, DRIFT_L, 0.03, 4, 7);
  net(g, -1.12, 0.0, 1.55, 0.13, 0.95, green, [cork, cork, cork]);
  net(g, 0.0, 1.12, 1.55, 0.13, 0.95, green, [cork, cork]);
  if (snow) for (const k of [-0.62, 0.62]) snowPad(g, k, 1.66, 0.02, 0.95, 0.2, 0.1, k * 9);
}
/** Goods on the quay: crates and casks, one on top. */
export function quayGoods(p: T, snow: boolean): void {
  box3(p, 5.5, 0, 16.5, 0.8, 0.2);
  box3(p, 6.45, 0, 16.55, 0.7, -0.15, snow);
  box3(p, 5.6, 0.82, 16.5, 0.58, 0.5, snow);
  cask(p, 5.4, 0, 17.45, 1, snow);
  cask(p, 6.2, 0, 17.5, 0.9, snow);
}
