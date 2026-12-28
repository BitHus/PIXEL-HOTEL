// The parts every table dish is made of (dishModels3d.ts): crockery, vegetables, fish, crusts and small garnishes. All low (a dish stays
// under 500 triangles), all from the same vocabulary as the bag icons (fx/dishCharms3d.ts): cream pottery bowl with a sky glaze band,
// iron pot, clay pie dish, coloured plate rims. Fish take their body numbers and colours from the bag fish (fx/fishCharms3d.ts).
import * as THREE from 'three';
import { C as CHARM, taper, WARE, withCharmDetail } from '../fx/charmGeo.ts';
import { FISH_CHARMS, fishBuildOf, fishLookOf } from '../fx/fishCharms3d.ts';
import { painted, put, skin, solid, sp, steam, type C, type Face, type Station } from './carryKit.ts';

type G = THREE.Object3D;
/** Places a part: x, y, z, then leaned about z, then turned about y (`rx` first: rolls a fish onto its side). */
export function set<T extends G>(o: T, x: number, y: number, z: number, turn = 0, lean = 0, rx = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, turn, lean, 'YZX');
  return o;
}
const group = (p: G): THREE.Group => {
  const g = new THREE.Group();
  p.add(g);
  return g;
};

/** White china and the painted line on it (26 Dec, sheet gerechten3d-1: one blue line, a fat white lip); a baked crust. */
const [CHINA, RIM, CRUST, CRUST_DARK] = [WARE.china, WARE.chinaLine, WARE.crust, WARE.crustDark].map((c) => solid(c, 0.85)) as [C, C, C, C];
// ---- crockery (never `contents`: it stays when the dish is eaten) ----
/** The height food stands on in a plate, on a board, and of the soup in a bowl / pot. */
export const PLATE_Y = 0.045;
export const BOARD_Y = 0.034;
export const SOUP_Y = 0.123;
/** A round, deep-bellied china bowl with a painted band under its fat lip, its soup just under the lip. */
export function bowl(g: G, soup: C, band: C = RIM, lip: C = CHINA, sides = 14): void {
  skin(g, [[0.084, 0], [0.13, 0.034], [0.155, 0.082], [0.16, 0.104], [0.163, 0.132], [0.152, 0.146], [0.135, 0.13], [0, 0.045]], sides,
    (b) => (b === 2 ? band : b === 4 || b === 5 ? lip : CHINA));
  put(g, new THREE.CircleGeometry(0.137, sides), soup, 0, SOUP_Y, 0, true).rotation.x = -Math.PI / 2;
}
/** The two round ears of a soup cup (left and right), on a bowl(). */
export function ears(g: G): void {
  for (const s of [-1, 1]) put(g, new THREE.TorusGeometry(0.036, 0.0145, 4, 5, 3.8), CHINA, s * 0.166, 0.092, 0).rotation.z = s > 0 ? -1.9 : Math.PI - 1.9;
}
/** The iron pot: a round belly, a steel lip, two ears; `body` / `lip` / `ear` recolour it, no `ear` = none (Puddock's frog pot). */
export function pot(g: G, soup: C, body: C = 'slate', lip: C = 'steel', ear: C | null = 'dusk'): void {
  skin(g, [[0.07, 0], [0.128, 0.03], [0.156, 0.075], [0.146, 0.112], [0.158, 0.128], [0.148, 0.141], [0.134, 0.13], [0.1, 0.05], [0, 0.04]], 12, (b) => (b === 3 || b === 4 || b === 5 ? lip : body));
  if (ear) for (const s of [-1, 1]) put(g, new THREE.TorusGeometry(0.03, 0.011, 3, 5, Math.PI), ear, s * 0.147, 0.09, 0).rotation.set(Math.PI / 2, 0, -s * Math.PI / 2);
  put(g, new THREE.CircleGeometry(0.132, 12), soup, 0, SOUP_Y, 0, true).rotation.x = -Math.PI / 2;
}
/** A round china plate: a fat white lip, the painted line (`rim`) just inside it, a flat well; `oval` = the fish platter. */
export function plate(g: G, rim: C = RIM, body: C = CHINA, oval = false, sides = 14): void {
  const o = oval ? 0.8 : 1;
  const st: Station[] = [[0.146, 0], [0.204, 0.048], [0.189, 0.064], [0.174, 0.058], [0.156, PLATE_Y], [0, PLATE_Y]].map(([r, y]): Station => [r!, y!, r! * o]);
  skin(g, st, sides, (b) => (b === 2 ? rim : body));
}
/** A round wooden board (tarts, the pasty). */
export function board(g: G, top: C = 'oak', side: C = 'walnut'): void {
  skin(g, [[0.17, 0], [0.198, 0.014], [0.19, BOARD_Y], [0, BOARD_Y]], 14, (b) => (b < 2 ? side : top));
}
/** The clay pie dish; its food starts at PIE_Y. */
export const PIE_Y = 0.078;
export function pieDish(g: G): void {
  skin(g, [[0.105, 0], [0.152, 0.062], [0.166, 0.074], [0.156, 0.086], [0.14, 0.076], [0.1, 0.02], [0, 0.016]], 12, (b) => (b === 1 || b === 2 || b === 3 ? 'rust' : 'clay'));
}
/** The long oven dish: china, a painted line, an ear at each end; the glaze lies at OVEN_Y. */
export const OVEN_Y = 0.07;
export function ovenDish(g: G, sauce: C): void {
  const st: Station[] = [[0.148, 0, 0.088], [0.17, 0.03, 0.108], [0.178, 0.056, 0.115], [0.19, 0.092, 0.126], [0.172, 0.092, 0.108], [0.16, 0.05, 0.098]];
  skin(g, st, 14, (b) => (b === 1 ? RIM : CHINA));
  for (const s of [-1, 1]) put(g, new THREE.TorusGeometry(0.034, 0.013, 4, 5, Math.PI), CHINA, s * 0.174, 0.078, 0).rotation.set(Math.PI / 2, 0, -s * Math.PI / 2);
  const glazed = put(g, new THREE.CircleGeometry(1, 14), sauce, 0, OVEN_Y, 0, true);
  glazed.rotation.x = -Math.PI / 2;
  glazed.scale.set(0.168, 0.104, 1);
}

// ---- small things ----
/** A soft curl of steam (see-through, no shadow). */
export function curl(g: G, y: number, x = 0, z = 0, h = 0.15): void {
  put(g, withCharmDetail(0.3, () => taper([[0, 0, 0, 0.012], [0.026, h * 0.3, 0.01, 0.02], [-0.02, h * 0.62, -0.008, 0.018], [0.014, h, 0, 0.004]], 24, 12)), steam(), x, y, z, true);
}
/** A flat-bottomed half ball (food lying on a plate: no triangles spent on the hidden side). */
export function dome(g: G, r: number, c: C, x: number, y: number, z: number, s: readonly [number, number, number], w = 8, h = 3): THREE.Mesh {
  const m = put(g, new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI / 2), c, x, y, z, true);
  m.scale.set(...s);
  return m;
}
/** A ball of its own shape. */
export function blob(g: G, r: number, c: C, x: number, y: number, z: number, s: readonly [number, number, number] = [1, 1, 1], w = 7, h = 4): THREE.Mesh {
  const m = sp(g, r, c, x, y, z, true, w, h);
  m.scale.set(...s);
  return m;
}
/** A lump cut from something bigger, turned so it never lies square. */
/** The liquid of a stew or a soup: thick browned broth in the dish's own shade (28 Dec: flat palette colours looked like paint). */
export const BROTH = {
  potato: solid('#8a5a35', 0.85), carrot: solid('#b36a34', 0.85), beet: solid('#6b2836', 0.85), leek: solid('#929659', 0.85), hotpot: solid('#7d4d30', 0.85),
  pepper: solid('#93452f', 0.85), loach: solid('#75794a', 0.85), chowder: solid('#cbb58d', 0.85), glowgill: solid('#bd9a58', 0.85), kelp: solid('#66744a', 0.85), root: solid('#8d5f74', 0.85),
} as const;
export function chunk(g: G, s: number, c: C, x: number, y: number, z: number, turn = 0, tilt = 0.25): THREE.Mesh {
  // Cut by hand (28 Dec): no two pieces the same size, never a neat cube.
  const u = Math.abs(Math.sin(x * 91 + z * 57 + turn * 5));
  const m = put(g, new THREE.CylinderGeometry(s * (0.42 + u * 0.1), s * 0.62, s * (0.62 + u * 0.22), 5).scale(1.1 + u * 0.25, 1, 0.9), c, x, y, z, true);
  m.rotation.set(tilt, turn, tilt * 0.6);
  return m;
}
/** A pointed leaf lying along its own x (8 triangles). */
export function leaf(g: G, c: C, x: number, y: number, z: number, turn = 0, lean = 0, l = 0.06, w = 0.5): THREE.Mesh {
  const m = put(g, new THREE.OctahedronGeometry(l), c, x, y, z, true);
  m.scale.set(1, 0.22, w);
  m.rotation.set(0, turn, lean, 'YXZ');
  return m;
}
/** Two herb leaves. */
export function herb(g: G, x: number, y: number, z: number, turn = 0): void {
  leaf(g, 'green', x, y, z, turn, 0.12, 0.05);
  leaf(g, 'lime', x + 0.03, y + 0.005, z + 0.02, turn + 1.5, 0.12, 0.042);
}
/** A cut ring (onion, leek). */
export function hoop(g: G, r: number, c: C, x: number, y: number, z: number, h = 0.018): void {
  skin(group(g), [[r, 0], [r * 0.82, h], [r * 0.5, 0]], 7, () => c, true).position.set(x, y, z);
}
export function flecks(g: G, y: number): void {
  for (const [x, z, d] of [[-0.15, 0.08, 0], [0.14, 0.1, 0.02], [-0.02, -0.14, 0.03]] as const) put(g, new THREE.OctahedronGeometry(0.018), solid(CHARM.butter, 0.4, 0.5), x, y + d, z, true);
}
/** The closed crust of a pie: a fluted golden edge over the dish's lip, a low lid, two steam cuts. `cut` = what shows in them. */
export function crust(g: G, a: C = CRUST, b: C = CRUST_DARK, cut: C = 'walnut', cuts = true): void {
  skin(g, [[0.15, PIE_Y - 0.004], [0.172, PIE_Y + 0.012], [0.152, PIE_Y + 0.032], [0.13, PIE_Y + 0.026], [0.075, PIE_Y + 0.05], [0, PIE_Y + 0.056]], 16, (i, k) => (i < 3 && k % 4 > 1 ? b : a), true, 0.035);
  if (cuts) for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.012, 0.01, 0.06), cut, s * 0.045, PIE_Y + 0.05, 0.055, true).rotation.set(0.18, s * 0.5, 0);
}
/** The height of the crust's top at its middle. */
export const CRUST_Y = PIE_Y + 0.05;
/** An open pie or tart: the fluted edge alone, and the filling inside it. `y` = its foot. */
export function openCrust(g: G, y: number, fill: C, a: C = 'sand', b: C = 'tan', r = 0.165): void {
  skin(g, [[r * 0.9, y], [r, y + 0.03], [r * 0.93, y + 0.05], [r * 0.8, y + 0.034]], 18, (_i, k) => (k % 2 ? a : b), true, 0.03);
  put(g, new THREE.CircleGeometry(r * 0.86, 14), fill, 0, y + 0.036, 0, true).rotation.x = -Math.PI / 2;
}
// ---- the cut open dishes (sheet gerechten3d-1) ----
const [GOLDEN, GOLDEN_DEEP, SEARED, CHARRED, PEEL_LIT, PEEL, PEEL_DARK] = ['#efb653', '#e2a03f', '#cf7f2e', '#a1501f', '#a24fa0', '#8f4190', '#7a357a'].map((c) => solid(c, 0.85)) as [C, C, C, C, C, C, C];
/** Half a roasted turnip of radius `r`: the round purple peel below and as a broad lip round the cut face, the cut face up (+y) with seared streaks and a charred edge. */
export function turnipHalf(g: G, r: number): THREE.Group {
  return skin(group(g), ([[0, -0.95], [0.74, -0.68], [1, -0.08], [0.84, 0.17], [0.62, 0.19], [0, 0.2]] as const).map(([a, y]): Station => [a * r, y * r]), 12,
    (b, k) => (b < 3 ? (b === 2 ? PEEL_LIT : b === 1 && k % 3 === 0 ? PEEL_DARK : PEEL) : b === 3 ? (k % 4 === 1 ? CHARRED : k % 4 === 2 ? SEARED : GOLDEN) : k % 6 === 4 ? GOLDEN_DEEP : GOLDEN), true);
}
/** A thick wedge of pumpkin pie on y = 0, its tip to -x: smooth filling on a thin base, a raised crust behind with a fat crimped edge. */
export function pieWedge(g: G): THREE.Group {
  const out = group(g);
  const [N, HALF, R, TOP, BASE] = [5, 0.44, 0.24, 0.096, 0.016];
  const pos: number[] = [];
  const v = (r: number, a: number, y: number): number => pos.push(-0.14 + r * Math.cos(a), y, -r * Math.sin(a)) / 3 - 1;
  const faces: Face[] = [];
  const quad = (c: C, a: number, b: number, d: number, e: number): void => void faces.push({ c, i: [a, b, d, a, d, e] });
  const [FILL, FILL_SIDE, WALL] = [solid('#f0811f', 0.85), solid('#ea7519', 0.85), solid('#b87a42', 0.85)];
  const row = (r: number, y: number): number[] => Array.from({ length: N + 1 }, (_, i) => v(r, -HALF + (2 * HALF * i) / N, y));
  const tip = [0, BASE, TOP - 0.014].map((y) => v(0, 0, y)) as [number, number, number];
  const [foot, base, top, rim, out0, out1] = [row(R, 0), row(R, BASE), row(R, TOP), row(R, TOP + 0.03), row(R + 0.012, 0), row(R + 0.034, TOP + 0.03)] as [number[], number[], number[], number[], number[], number[]];
  for (let i = 0; i < N; i++) {
    faces.push({ c: FILL, i: [tip[2], top[i]!, top[i + 1]!] });
    quad(CRUST, top[i]!, rim[i]!, rim[i + 1]!, top[i + 1]!);
    quad(CRUST, rim[i]!, out1[i]!, out1[i + 1]!, rim[i + 1]!);
    quad(WALL, out0[i]!, out0[i + 1]!, out1[i + 1]!, out1[i]!);
  }
  for (const [e, flip] of [[0, false], [N, true]] as const) {
    const side = (c: C, a: number, b: number, d: number, f: number): void => (flip ? quad(c, f, d, b, a) : quad(c, a, b, d, f));
    side(WALL, tip[0], foot[e]!, base[e]!, tip[1]);
    side(FILL_SIDE, tip[1], base[e]!, top[e]!, tip[2]);
    side(CRUST, foot[e]!, out0[e]!, out1[e]!, rim[e]!);
  }
  painted(out, pos, faces, true, true);
  for (let i = 0; i < 5; i++) {
    const a = -HALF + (2 * HALF * (i + 0.5)) / 5;
    const m = blob(out, 0.034, CRUST, -0.14 + (R + 0.012) * Math.cos(a), TOP + 0.036, -(R + 0.012) * Math.sin(a), [1.05, 0.9, 0.86], 9, 4);
    m.rotation.set(0, a + 0.45, 0);
  }
  return out;
}
/** A bone lying across a dish, its four knobs the read. */
export function boneIn(g: G, x: number, y: number, z: number, turn: number): void {
  const b = group(g);
  put(b, new THREE.CylinderGeometry(0.018, 0.018, 0.17, 6), 'cream', 0, 0, 0, true).rotation.z = Math.PI / 2;
  for (const [u, w] of [[-0.09, 0.022], [-0.09, -0.022], [0.09, 0.022], [0.09, -0.022]] as const) sp(b, 0.03, 'white', u, w, 0, true, 5, 3);
  set(b, x, y, z, turn, 0.5);
}

// ---- vegetables: root / foot at y 0, growing up; h = the height without the greens ----
export type Veg = 'turnip' | 'potato' | 'carrot' | 'parsnip' | 'onion' | 'beet' | 'leek' | 'honey_root' | 'emberroot' | 'pepper' | 'berry' | 'pumpkin' | 'sunmelon' | 'glowcap' | 'brown_cap' | 'barley' | 'wheat' | 'cabbage' | 'butter_squash' | 'hedge_plum';
/** A turned body: [radius, height] as shares of h. */
const turned = (g: G, h: number, st: readonly (readonly [number, number])[], sides: number, c: PaletteOf, wave = 0): void =>
  void skin(g, st.map(([r, y]): Station => [r * h, y * h]), sides, c, true, wave);
type PaletteOf = Parameters<typeof skin>[3];
/** A tuft of `n` leaves on top. */
function tuft(g: G, y: number, l: number, cs: readonly C[], spread = 0.45): void {
  cs.forEach((c, i) => {
    const a = (i / cs.length) * Math.PI * 2 + 0.6;
    const m = put(g, new THREE.OctahedronGeometry(l / 2), c, Math.cos(a) * l * spread * 0.45, y + l * 0.4, -Math.sin(a) * l * spread * 0.45, true);
    m.scale.set(0.42, 1, 0.2);
    m.rotation.set(0, a, -spread, 'YXZ');
  });
}
const GLOWCAP = solid('#a763c8', 0.85);
const CONE = [[0, 0], [0.09, 0.12], [0.17, 0.6], [0.2, 0.88], [0.13, 0.99], [0, 1]] as const;
export function veg(p: G, id: Veg, h: number, greens = true): THREE.Group {
  const g = group(p);
  const green = (cs: readonly C[], l: number, spread?: number): void => {
    if (greens) tuft(g, h * 0.97, l, cs, spread);
  };
  switch (id) {
    case 'turnip':
      turned(g, h, [[0, 0], [0.38, 0.14], [0.56, 0.45], [0.42, 0.82], [0, 0.98]], 8, (b) => (b < 2 ? 'cream' : 'orchid'));
      green(['green', 'lime', 'green'], h * 0.75);
      break;
    case 'beet':
      turned(g, h, [[0, 0], [0.4, 0.14], [0.55, 0.48], [0.36, 0.86], [0, 0.98]], 8, 'crimson');
      green(['green', 'plum', 'green'], h * 0.75);
      break;
    case 'potato':
      turned(g, h, [[0, 0], [0.42, 0.16], [0.56, 0.5], [0.44, 0.84], [0, 1]], 7, (b, k) => ((b * 3 + k) % 7 === 2 ? 'oak' : 'tan'));
      break;
    case 'carrot':
    case 'parsnip':
      turned(g, h, CONE, 6, id === 'carrot' ? (b, k) => ((b * 2 + k) % 5 === 0 && b < 4 ? 'clay' : 'orange') : (b, k) => ((b * 2 + k) % 5 === 0 && b < 4 ? 'sand' : 'cream'));
      green(['green', 'lime', 'green'], h * 0.42, 0.4);
      break;
    case 'honey_root': {
      turned(g, h, [[0, 0], [0.16, 0.14], [0.3, 0.55], [0.26, 0.86], [0, 0.98]], 6, (b) => (b < 1 ? 'orange' : 'gold'));
      for (const s of [-1, 1]) put(g, new THREE.ConeGeometry(h * 0.13, h * 0.5, 5), 'butter', 0, h * 0.44, s * h * 0.24, true).rotation.x = s * 2.4 - Math.PI;
      green(['lime', 'green'], h * 0.4);
      break;
    }
    case 'emberroot':
      turned(g, h, [[0, 0], [0.13, 0.12], [0.34, 0.46], [0.42, 0.74], [0.24, 0.96], [0, 1]], 8, (b, k) => (b < 1 ? 'gold' : b === 1 ? 'orange' : (b + k) % 4 === 0 ? 'orange' : 'red'));
      green(['orange', 'gold', 'orange'], h * 0.5, 0.35);
      break;
    case 'onion':
      turned(g, h, [[0, 0], [0.42, 0.12], [0.58, 0.4], [0.36, 0.68], [0.09, 0.84], [0, 1.02]], 8, (_b, k) => (k % 2 ? 'sand' : 'clay'));
      break;
    case 'leek':
      turned(g, h, [[0, 0], [0.1, 0.02], [0.1, 0.32], [0.11, 0.6], [0.13, 0.86], [0, 0.88]], 6, (b) => (b < 2 ? 'white' : b === 2 ? 'lime' : 'green'));
      green(['green', 'forest', 'green'], h * 0.5, 0.5);
      break;
    case 'pepper':
      turned(g, h, [[0, 0], [0.13, 0.1], [0.27, 0.5], [0.3, 0.8], [0.17, 0.96], [0, 0.92]], 7, (_b, k) => (k === 2 ? 'orange' : 'red'));
      if (greens) put(g, new THREE.CylinderGeometry(h * 0.04, h * 0.07, h * 0.2, 5), 'green', 0, h * 1.0, 0, true);
      break;
    case 'berry':
      for (const [x, y, z] of [[-0.3, 0.28, 0.12], [0.3, 0.28, 0.14], [0, 0.28, -0.34], [0, 0.7, 0]] as const) sp(g, h * 0.3, y > 0.5 ? 'red' : 'crimson', x * h, y * h, z * h, true, 6, 4);
      if (greens) leaf(g, 'green', h * 0.12, h * 1.03, 0, 0.4, 0.3, h * 0.36);
      break;
    case 'pumpkin':
    case 'sunmelon':
      turned(g, h, [[0, 0], [0.5, 0.12], [0.72, 0.48], [0.5, 0.88], [0, 0.86]], 12, id === 'pumpkin' ? (_b, k) => (k % 4 === 1 ? 'clay' : 'orange') : (_b, k) => (k % 4 < 2 ? 'gold' : 'green'), id === 'pumpkin' ? 0.05 : 0);
      if (greens) put(g, new THREE.CylinderGeometry(h * 0.05, h * 0.09, h * 0.26, 5), 'green', 0, h * 0.95, 0, true).rotation.z = 0.25;
      break;
    case 'glowcap': {
      // a fat stem under a round plum cap with white spots, like the crop and its picture
      const big = h > 0.12;
      const n = big ? 10 : 8;
      put(g, new THREE.CylinderGeometry(h * 0.15, h * 0.19, h * 0.56, 6, 1, true), 'cream', 0, h * 0.28, 0, true);
      turned(g, h, big ? [[0.13, 0.55], [0.46, 0.5], [0.43, 0.68], [0.25, 0.92], [0, 1]] : [[0.13, 0.55], [0.47, 0.5], [0.33, 0.86], [0, 1]], n, (b) => (b === 0 ? 'tan' : GLOWCAP));
      const spot = (a: number, r: number, y: number, tilt: number): void =>
        void put(g, new THREE.CircleGeometry(h * 0.09, big ? 6 : 4), 'white', h * (r + 0.012 * Math.sin(tilt)) * Math.cos(a), h * (y + 0.012), -h * (r + 0.012 * Math.sin(tilt)) * Math.sin(a), true).rotation.set(tilt - Math.PI / 2, a + Math.PI / 2, 0, 'YXZ');
      // each spot lies flat on the middle of a face
      for (const k of big ? [0, 2, 5, 7] : [0, 3, 5]) spot(((k + 0.5) / n) * Math.PI * 2, big ? 0.323 : 0.37, big ? 0.8 : 0.68, big ? 0.93 : 1.2);
      spot(0, 0, 1, 0);
      break;
    }
    case 'brown_cap': {
      put(g, new THREE.CylinderGeometry(h * 0.13, h * 0.17, h * 0.62, 6), 'cream', 0, h * 0.31, 0, true);
      turned(g, h, [[0.12, 0.52], [0.5, 0.5], [0.38, 0.84], [0, 1]], 8, (b) => (b === 0 ? 'cream' : 'walnut'));
      break;
    }
    case 'barley':
    case 'wheat':
      put(g, new THREE.CylinderGeometry(h * 0.03, h * 0.03, h * 0.5, 4), 'sand', 0, h * 0.25, 0, true);
      turned(g, h, [[0, 0.42], [0.13, 0.52], [0.09, 0.6], [0.14, 0.68], [0.08, 0.77], [0.11, 0.84], [0, 1.05]], 5, (b) => (b % 2 ? 'orange' : 'gold'));
      break;
    case 'cabbage':
      turned(g, h, [[0, 0], [0.4, 0.1], [0.56, 0.48], [0.38, 0.86], [0, 0.98]], 8, (b, k) => ((k + (b > 1 ? 1 : 0)) % 3 ? 'lime' : 'green'));
      break;
    case 'butter_squash':
      turned(g, h, [[0, 0], [0.32, 0.08], [0.38, 0.3], [0.2, 0.62], [0.2, 0.86], [0, 0.97]], 8, (_b, k) => (k % 4 === 0 ? 'gold' : 'butter'));
      if (greens) put(g, new THREE.CylinderGeometry(h * 0.04, h * 0.06, h * 0.16, 5), 'green', 0, h * 1.0, 0, true);
      break;
    case 'hedge_plum':
      turned(g, h, [[0, 0], [0.4, 0.14], [0.52, 0.5], [0.34, 0.86], [0, 0.94]], 8, (_b, k) => (k === 6 ? 'magenta' : 'plum'));
      if (greens) leaf(g, 'green', h * 0.16, h * 1.0, 0, 0.3, 0.35, h * 0.34);
      break;
  }
  return g;
}

// ---- fish ----
const flat = (pts: readonly (readonly [number, number])[], t: number): THREE.BufferGeometry =>
  new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2);
const TAILS = {
  fork: [[-0.12, 0.07], [0.42, 0.44], [0.26, 0], [0.42, -0.44], [-0.12, -0.07]],
  fan: [[-0.12, 0.08], [0.32, 0.5], [0.46, 0], [0.32, -0.5], [-0.12, -0.08]],
  round: [[-0.12, 0.08], [0.22, 0.34], [0.42, 0.12], [0.42, -0.12], [0.22, -0.34], [-0.12, -0.08]],
  shark: [[-0.12, 0.08], [0.54, 0.56], [0.32, 0.02], [0.28, -0.28], [-0.12, -0.08]],
} as const;
const DORSALS = {
  spiky: [[-0.42, 0], [-0.32, 0.32], [-0.18, 0.12], [-0.06, 0.34], [0.08, 0.12], [0.2, 0.28], [0.34, 0]],
  round: [[-0.4, 0], [-0.22, 0.27], [0.16, 0.27], [0.42, 0]],
  low: [[-0.3, 0], [-0.1, 0.18], [0.4, 0]],
  tiny: [[-0.16, 0], [0.04, 0.24], [0.2, 0]],
  back: [[0.1, -0.08], [0.32, 0.22], [0.52, -0.12]],
  plates: [],
} as const;
/** The whole length of a fish in its own units: the body, the tail fin, a long snout. */
const fishLen = (o: { len: number; snout?: string } | undefined): number => 1.2 * (o?.len ?? 1.2) + 0.42 + (o?.snout === 'pointed' ? 0.18 * o.len : 0);
/** Body stations nose to tail: [x share of the half length, share of the half height]. */
const BODY = [[-1, 0], [-0.88, 0.45], [-0.55, 0.88], [-0.1, 1], [0.38, 0.8], [0.78, 0.4], [1, 0]] as const;
/**
 * A fish `size` long, head at -x, back +y, centred on its body: its own silhouette (length, height, fins, tail, snout, whiskers) and
 * colours; stripes, spots and the belly are painted faces.
 */
export function fish(p: G, id: string, size: number): THREE.Group {
  const o = fishLookOf(id) ?? fishLookOf('mudfin')!;
  const k = FISH_CHARMS[id] ?? FISH_CHARMS.mudfin!;
  const build = fishBuildOf(id);
  const c = (h: string): C => solid(h, 0.85); // the kit's finish: a fish joins its plate's draw call
  const outer = group(p);
  const g = group(outer);
  const a = 0.6 * o.len;
  const b = 0.6 * o.h;
  const thick = 0.27;
  const accent = c(k.a ?? k.d);
  const finC = k.a && (build.marks === undefined || build.marks === 'stripes') ? accent : c(k.d);
  const st = BODY.map(([x, r], i): Station => {
    const w = i === 1 ? (o.snout === 'flat' ? 0.72 : o.snout === 'pointed' ? 0.28 : r) : r; // a blunt or a long snout
    const far = i === 0 ? (o.snout === 'pointed' ? 1.3 : o.snout === 'flat' ? 0.95 : 1) : 1;
    return [w * b, x * far * a, w * thick];
  });
  // the skin turns about +y; laid along x its side angle 0 (+x) becomes the back
  const body = skin(g, st, 8, (band, s) => {
    const side = s === 0 || s === 7 ? 0 : s === 1 || s === 6 ? 1 : s === 2 || s === 5 ? 2 : 3; // back, upper, lower, belly
    if (side === 3) return c(k.l);
    if (band >= 1) {
      if (build.marks === 'stripes' && (band === 2 || band === 4)) return c(k.d);
      if ((build.marks === 'spots' || build.marks === 'moss') && side === 1 && (band === 2 || band === 4)) return accent;
      if (build.marks === 'line' && side === 1 && band < 5) return accent;
      if (build.marks === 'band' && side === 1) return c(k.d);
    }
    return c(side === 0 ? k.d : k.m);
  }, true);
  body.quaternion.setFromAxisAngle(new THREE.Vector3(Math.SQRT1_2, Math.SQRT1_2, 0), Math.PI); // swaps x and y: the back up, the nose at -x
  put(g, flat(TAILS[o.tail], 0.07), finC, a, 0, 0, true);
  const fin = DORSALS[(build.dorsal ?? 'round') as keyof typeof DORSALS] ?? DORSALS.round;
  if (fin.length) put(g, flat(fin, 0.06), finC, -0.04, b * 0.76, 0, true);
  else for (let i = 0; i < 4; i++) put(g, new THREE.ConeGeometry(0.09, 0.2, 4), accent, a * (-0.45 + i * 0.3), b * (0.98 - Math.abs(i - 1.3) * 0.1), 0, true);
  put(g, flat([[-0.14, 0.04], [0.1, -0.22], [0.2, 0.04]], 0.06), finC, 0.1 * a, -b * 0.94, 0, true);
  // one eye: a dish shows its fish lying on its side
  const ex = -a * 0.64;
  const ez = thick * (o.snout === 'flat' ? 0.84 : 0.72);
  blob(g, 0.1, 'white', ex, b * 0.2, ez, [1, 1, 0.6], 5, 3);
  put(g, new THREE.OctahedronGeometry(0.072), 'outline', ex - 0.01, b * 0.2, ez + 0.035, true).scale.z = 0.7;
  for (let i = 0; i < Math.min(2, o.whiskers ?? 0); i++) {
    const w = put(g, new THREE.ConeGeometry(0.035, 0.34, 3), c(k.d), -a * 0.86 + 0.09, -b * 0.3 - 0.12, (i ? -1 : 1) * 0.12, true);
    w.rotation.set(i ? 0.3 : -0.3, 0, Math.PI + 0.6); // hanging back from the mouth
  }
  g.scale.setScalar(size / fishLen(o));
  g.position.x = (o.snout === 'pointed' ? 0.15 * a - 0.18 : -0.18) * g.scale.x; // the tail fin sticks out: centre the whole length
  return outer;
}
/** Half the thickness of a fish lying on its side (where its middle goes above the plate). */
export const fishHalf = (id: string, size: number): number => (0.27 * size) / fishLen(fishLookOf(id));
/** A whole fish lying on its side on a plate, its head to -x. */
export function lying(g: G, id: string, size: number, x: number, y: number, z: number, turn = 0): void {
  set(fish(g, id, size), x, y + fishHalf(id, size) * 0.86, z, turn, 0, -Math.PI / 2);
}
/** A small whole fish on its side, half sunk: floating in a soup, or baked into the top of a pie. */
export function sunk(g: G, id: string, y: number, x = 0, z = -0.005, size = 0.235): void {
  set(fish(g, id, size), x, y + fishHalf(id, size) * 0.2, z, 0.35, 0, -Math.PI / 2);
}
/** A flat PICTURE of a fish lying on a surface at height `y` (the badge of a fish pie): its own outline and colours, `size` long, about 60 triangles. */
export function fishPicture(g: G, id: string, size: number, y: number): void {
  const k = FISH_CHARMS[id] ?? FISH_CHARMS.mudfin!;
  const build = fishBuildOf(id);
  const o = fishLookOf(id) ?? fishLookOf('mudfin')!;
  // a shade deeper than the fish itself: candlelight falls straight on a flat picture and bleaches it
  const c = (h: string): C => solid(`#${new THREE.Color(h).multiplyScalar(0.62).getHexString()}`, 0.85);
  const p = group(g);
  p.scale.setScalar(size / fishLen(o));
  set(p, 0, y, 0, 0.35);
  const mid0 = id === 'moonscale_eel' ? 0 : -0.18; // the tail fin sticks out: centre the whole length
  let layer = 0;
  const lay = (pts: readonly (readonly [number, number])[], col: C, x = 0, up = 0): void => {
    const shape = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
    put(p, new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), col, x + mid0, 0.012 * layer++, -up, true);
  };
  if (id === 'moonscale_eel') {
    // an eel has no fish body: one S-shaped ribbon with a round head
    const n = 9;
    const mid = Array.from({ length: n }, (_, i): [number, number, number] => [-0.68 + i * 0.18, 0.2 * Math.sin(i * 0.85), i === 0 ? 0.17 : 0.21 - i * 0.019]);
    lay([...mid.map(([x, u, w]) => [x, u + w] as const), ...mid.slice().reverse().map(([x, u, w]) => [x, u - w] as const)], c(k.m));
    lay([...mid.slice(1).map(([x, u, w]) => [x, u - w * 0.3] as const), ...mid.slice(1).reverse().map(([x, u, w]) => [x, u - w] as const)], c(k.l));
    lay(Array.from({ length: 8 }, (_, i) => [0.24 * Math.cos((i / 8) * 6.283), 0.21 * Math.sin((i / 8) * 6.283)] as const), c(k.m), -0.7, 0.01);
    lay([[-0.045, 0], [0, -0.045], [0.045, 0], [0, 0.045]], 'outline', -0.74, 0.04);
    return;
  }
  const a = 0.6 * o.len;
  const b = 0.6 * o.h;
  const accent = c(k.a ?? k.d);
  const finC = k.a && (build.marks === undefined || build.marks === 'stripes') ? accent : c(k.d);
  const arc = (from: number, to: number, r = 1): [number, number][] => Array.from({ length: 7 }, (_, i) => [a * Math.cos(from + ((to - from) * i) / 6), b * r * Math.sin(from + ((to - from) * i) / 6)]);
  lay(TAILS[o.tail], finC, a * 0.94);
  const fin = DORSALS[(build.dorsal ?? 'round') as keyof typeof DORSALS] ?? DORSALS.round;
  lay(fin.length ? fin : [[-0.3, 0], [-0.22, 0.2], [-0.1, 0.08], [0, 0.22], [0.1, 0.08], [0.2, 0.18], [0.3, 0]], finC, -0.04, b * 0.76);
  lay([[-0.14, 0.04], [0.1, -0.22], [0.2, 0.04]], finC, 0.1 * a, -b * 0.88);
  lay([...arc(0, Math.PI), ...arc(Math.PI, Math.PI * 2).slice(1, -1)], c(k.m));
  lay([...arc(Math.PI, Math.PI * 2, 0.98), [0, -b * 0.35]], c(k.l));
  if (build.marks === 'stripes') for (const x of [-0.1, 0.3]) lay([[-0.06, -b * 0.5], [0.05, -b * 0.5], [0.05, b * 0.82], [-0.06, b * 0.82]], c(k.d), x * a);
  else if (build.marks === 'spots' || build.marks === 'moss') for (const [x, u] of [[-0.15, 0.4], [0.2, 0.1], [0.45, 0.4]] as const) lay([[-0.09, 0], [0, -0.09], [0.09, 0], [0, 0.09]], accent, x * a, u * b);
  else if (build.marks) lay([[-a * 0.4, 0], [a * 0.8, 0], [a * 0.7, b * 0.3], [-a * 0.4, b * 0.3]], build.marks === 'line' ? accent : c(k.d));
  lay([[-0.075, 0], [0, -0.075], [0.075, 0], [0, 0.075]], 'outline', -a * 0.64, b * 0.2);
}
