// GIANT CROPS, their own shapes (28 Dec): a mushroom, berry, squash or root enlarged four times shows its few flat sides, so these five
// giants are modelled at full size with the crop kit (blocks/cropSheet3d.ts). World units: y 0 = the soil top, about 2.4 wide (their 3 x 3),
// at most 2.7 high (the GIANT! tag hangs above). Code, not Blender: turned bodies, beads and leaves. Giants are few: one mesh each (a second
// for a glowing part), shared by every giant of that crop. Pumpkin and sunmelon keep the enlarged ripe crop. Draws only: no rules.
import * as THREE from 'three';
import { cropMeshes, cropOfSeedModel } from '../blocks/cropModels3d.ts';
import {
  BEET_LEAF, BRAMBLE, BROWN, type Col, col, EMBER, FRILL, GLOWCAP, leaf, LOBED, mix, ring, Skin, stalk, turned, type Vec, VINE, VINE_GREEN,
} from '../blocks/cropSheet3d.ts';

/** Triangle budget of one giant. */
export const GIANT_TRI_BUDGET = 2400;

/** An outline to turn: from the bottom ring up. */
type Prof = readonly (readonly [r: number, y: number])[];

/** A cap: `prof` from the rim to the crown, a gilled underside of pale and dark wedges, round spots lying on it. */
function cap(s: Skin, at: Vec, prof: Prof, n: number, low: Col, top: Col, glows: boolean, spots: readonly (readonly [yaw: number, row: number, size: number])[]): void {
  const part = new Skin();
  const [x, y, z] = at;
  const rows = prof.length - 1;
  turned(part, prof.map(([r, h]) => [r, y + h] as const), n, (row) => mix(low, top, row / rows), { x, z });
  const [rim, h0] = prof[0]!;
  // the gills: from the rim in and up to the stem, light and dark by turns
  turned(s, [[0, y + h0 + 0.16], [rim * 0.34, y + h0 + 0.14], [rim * 0.955, y + h0 + 0.012]], n * 2, (_row, i) => (i % 2 ? col('cream', 'tan', 0.55) : col('cream', 'white', 0.3)), { x, z });
  for (const [yaw, row, size] of spots) {
    // a low round button on the cap, facing the way the cap faces there
    const [r0, y0] = prof[row]!;
    const [r1, y1] = prof[row + 1]!;
    const out = new THREE.Vector3(Math.cos(yaw) * (y1 - y0), r0 - r1, Math.sin(yaw) * (y1 - y0)).normalize();
    const mid = new THREE.Vector3(x + (Math.cos(yaw) * (r0 + r1)) / 2, y + (y0 + y1) / 2, z + (Math.sin(yaw) * (r0 + r1)) / 2);
    const side = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw));
    const up = side.clone().cross(out);
    const v: Vec[] = [];
    const k: Col[] = [];
    const tris: number[] = [];
    const m = 9;
    for (let i = 0; i < m; i++) {
      const a = ring(i, m);
      for (const [d, lift] of [[size, -0.03], [size * 0.8, 0.05]] as const) {
        const p = mid.clone().addScaledVector(side, Math.cos(a) * d).addScaledVector(up, Math.sin(a) * d).addScaledVector(out, lift);
        v.push([p.x, p.y, p.z]);
        k.push(glows ? col('cyan', 'white', 0.45) : col('cream', 'sand', 0.25));
      }
    }
    const c = mid.clone().addScaledVector(out, 0.07);
    v.push([c.x, c.y, c.z]);
    k.push(glows ? col('white', 'cyan', 0.2) : col('cream', 'white', 0.4));
    for (let i = 0; i < m; i++) {
      const [a, b] = [i * 2, ((i + 1) % m) * 2];
      tris.push(a, a + 1, b, b, a + 1, b + 1, a + 1, m * 2, b + 1);
    }
    part.piece(v, k, tris);
  }
  const to = glows ? s.glow : s.soup;
  to.pos.push(...part.soup.pos);
  to.nrm.push(...part.soup.nrm);
  to.col.push(...part.soup.col);
}
const PALE = col('white', 'cream', 0.55);
const FOOT = col('cream', 'sand', 0.45);
function stem(s: Skin, prof: Prof, x = 0, z = 0): void {
  turned(s, prof, 14, (row) => mix(FOOT, PALE, row / 2), { x, z });
}

/** Brown cap: one broad umbrella on a fat stem with a skirt, small ones at its foot. */
function brownCap(s: Skin): void {
  const [low, top] = BROWN;
  stem(s, [[0.5, -0.02], [0.46, 0.18], [0.34, 0.55], [0.31, 1.3]]);
  turned(s, [[0.33, 0.93], [0.56, 0.84], [0.32, 1.02]], 14, (row) => (row === 1 ? FOOT : PALE)); // the skirt
  cap(s, [0, 1.2, 0], [[1.22, 0], [1.24, 0.12], [1.12, 0.38], [0.86, 0.63], [0.48, 0.8], [0, 0.87]], 22, low, mix(top, col('sand'), 0.15), false, [[0.5, 2, 0.17], [1.9, 1, 0.13], [2.7, 3, 0.15], [3.8, 2, 0.16], [4.9, 1, 0.12], [5.6, 3, 0.13]]);
  for (const [a, d, h, r] of [[0.9, 0.98, 0.42, 0.36], [2.6, 0.92, 0.3, 0.27], [4.6, 1.0, 0.36, 0.31]] as const) {
    const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
    stem(s, [[r * 0.5, -0.02], [r * 0.38, h * 0.5], [r * 0.34, h + 0.06]], x, z);
    cap(s, [x, h, z], [[r, 0], [r * 0.94, r * 0.3], [r * 0.56, r * 0.58], [0, r * 0.7]], 12, low, top, false, []);
  }
}

/** Glowcap: three tall glowing bells on slim stems, each its own height. */
function glowCap(s: Skin): void {
  const [low, top] = GLOWCAP;
  for (const [i, [x, z, h, r]] of ([[-0.12, 0.05, 1.45, 0.72], [0.68, -0.38, 0.92, 0.5], [0.3, 0.78, 0.6, 0.42], [-0.86, -0.55, 0.42, 0.33]] as const).entries()) {
    stem(s, [[r * 0.36, -0.02], [r * 0.24, h * 0.35], [r * 0.2, h + 0.1]], x, z);
    // a bell: the hem flares out, then steep sides and a round crown
    cap(s, [x, h, z], [[r * 1.12, 0], [r * 0.98, r * 0.22], [r * 0.88, r * 0.62], [r * 0.68, r * 1.05], [r * 0.38, r * 1.36], [0, r * 1.48]], 16, low, top, true, [0, 1, 2, 3, 4].map((k) => [ring(k, 5, i), k % 2 ? 3 : 1, r * (k % 2 ? 0.13 : 0.17)] as const));
  }
}

/** Bramble berry: ONE berry as big as a cart, built of beads, with its green star and a stalk on top. */
function berry(s: Skin): void {
  const [hi, lo] = [col('red', 'rose', 0.45), col('crimson', 'red', 0.25)];
  const [R, H, Y] = [0.92, 1.02, 0.96];
  turned(s, [[0.3, 0], [0.8, 0.5], [0.86, 1.1], [0.55, 1.75], [0, 1.9]], 12, () => col('crimson')); // the dark between the beads
  const rows = 7;
  for (let j = 0; j < rows; j++) {
    const up = -1.05 + (j / (rows - 1)) * 2.25;
    const wide = Math.cos(up) * R * (up < 0 ? 0.96 : 1);
    const n = Math.max(5, Math.round((wide * Math.PI * 2) / 0.5));
    for (let i = 0; i < n; i++) {
      const a = ring(i + (j % 2) / 2, n);
      const d = new THREE.Vector3(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up));
      bead(s, [Math.cos(a) * wide, Y + Math.sin(up) * H, Math.sin(a) * wide], d, 0.285, lo, hi);
    }
  }
  for (let i = 0; i < 6; i++) leaf(s, FRILL, BRAMBLE, { at: [0, 2.2, 0], yaw: ring(i, 6, 0.3), lean: 1.1, curl: 1.15, len: 0.95, w: 0.27, cup: -0.1, rib: [0.4, 0.75], face: 0.8 });
  stalk(s, [[0, 2.0, 0], [0.04, 2.36, 0.02], [0.2, 2.62, 0.08]], 0.09, 0.07, VINE_GREEN, VINE_GREEN, 7);
  for (let i = 0; i < 4; i++) leaf(s, FRILL, BRAMBLE, { at: [Math.cos(ring(i, 4, 0.8)) * 0.6, 0.02, Math.sin(ring(i, 4, 0.8)) * 0.6], yaw: ring(i, 4, 0.8), lean: 1.05, curl: 0.7, len: 0.78, w: 0.28, cup: 0.05, rib: [0.4, 0.75], face: 0.8 });
}
/** Half a ball looking out along `d`: light in the middle, dark at its foot. */
function bead(s: Skin, at: Vec, d: THREE.Vector3, r: number, lo: Col, hi: Col): void {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  const v: Vec[] = [];
  const nrm: Vec[] = [];
  const k: Col[] = [];
  const n = 7;
  for (const [w, h, c] of [[1, -0.1, 0], [0.78, 0.62, 0.7], [0, 1, 1]] as const) {
    for (let i = 0; i < (w ? n : 1); i++) {
      const p = new THREE.Vector3(Math.cos(ring(i, n)) * w, h, Math.sin(ring(i, n)) * w).applyQuaternion(q);
      v.push([at[0] + p.x * r, at[1] + p.y * r, at[2] + p.z * r]);
      nrm.push([p.x, p.y, p.z]);
      k.push(mix(lo, hi, c));
    }
  }
  const tris: number[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tris.push(i, i + n, j, j, i + n, j + n, i + n, n * 2, j + n);
  }
  s.piece(v, k, tris, nrm);
}

/** Butter squash: a bottle as tall as a door, fat below, a long neck, soft ribs, vine leaves at its foot. */
function butterSquash(s: Skin): void {
  const [body, light, groove] = [col('gold', 'clay', 0.35), col('gold', 'sand', 0.45), col('clay', 'gold', 0.35)];
  const n = 24;
  turned(s, [[0.62, -0.02], [0.96, 0.22], [1.08, 0.58], [1.0, 0.92], [0.72, 1.24], [0.54, 1.52], [0.5, 1.84], [0.5, 2.06], [0.36, 2.22], [0, 2.26]], n,
    (row, i) => (i % 4 === 0 ? mix(groove, light, row / 14) : mix(body, light, Math.min(1, row / 5 + (i % 4 === 2 ? 0.25 : 0)))),
    { rad: (row, i) => (i % 4 === 0 ? (row < 5 ? 0.92 : 0.95) : 1) });
  stalk(s, [[0, 2.18, 0], [0.03, 2.42, 0.02], [0.2, 2.58, 0.1]], 0.15, 0.11, VINE_GREEN, VINE_GREEN, 7);
  for (const yaw of [2.2, 5.1]) leaf(s, LOBED, VINE, { at: [0, 2.24, 0], yaw, lean: 0.75, curl: 1.35, len: 0.8, w: 0.4, cup: -0.12, rib: [0.3, 0.65], face: 0.8 });
  for (const [i, yaw] of [0.5, 1.9, 3.3, 4.7].entries()) {
    const at: Vec = [Math.cos(yaw) * 0.88, 0.42 + (i % 2) * 0.14, Math.sin(yaw) * 0.88];
    stalk(s, [[Math.cos(yaw) * 0.7, 0, Math.sin(yaw) * 0.7], at], 0.07, 0.05, VINE_GREEN, VINE_GREEN, 5);
    leaf(s, LOBED, VINE, { at, yaw, lean: 0.75, curl: 1.2, len: 0.66, w: 0.42, cup: -0.1, rib: [0.3, 0.65], face: 0.8 });
  }
}

/** Emberroot: a red root heaving out of the soil on thick side roots, forked cracks that glow all round, a crown of dark leaves. */
function emberRoot(s: Skin): void {
  const top = col('red', 'crimson', 0.1);
  const prof: Prof = [[1.0, -0.02], [1.1, 0.3], [1.04, 0.66], [0.8, 0.98], [0.44, 1.18], [0, 1.24]];
  turned(s, prof, 20, (row) => mix(EMBER, top, row / 4));
  for (let i = 0; i < 5; i++) {
    const a = ring(i, 5, 0.35);
    const p = (d: number, y: number, turn = 0): Vec => [Math.cos(a + turn) * d, y, Math.sin(a + turn) * d];
    stalk(s, [p(0.8, 0.5), p(1.12, 0.36), p(1.32, 0.14, 0.12), p(1.42, -0.06, 0.24)], 0.24, 0.07, EMBER, col('crimson', 'plum', 0.35), 7);
  }
  // the cracks lie a hair outside the skin: a trunk from the crown that forks twice
  const hot = col('orange', 'gold', 0.45);
  const skinR = (y: number): number => {
    for (let i = 1; i < prof.length; i++) {
      const [[r0, y0], [r1, y1]] = [prof[i - 1]!, prof[i]!];
      if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
    return 0;
  };
  const on = (a: number, y: number): Vec => [Math.cos(a) * (skinR(y) + 0.012), y, Math.sin(a) * (skinR(y) + 0.012)];
  const crack = (a0: number, y0: number, a1: number, y1: number, w0: number, w1: number): void => {
    const steps = 3;
    const v: Vec[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = a0 + (a1 - a0) * t;
      const y = y0 + (y1 - y0) * t;
      const w = (w0 + (w1 - w0) * t) / Math.max(0.3, skinR(y));
      const o = w1 === 0 && i === steps ? 0 : w;
      const bump = (Math.abs(y1 - y0) < 0.2 ? 0.05 : 0) * (w0 / 0.1);
      v.push(on(a - o, y - bump), on(a + o, y + bump));
    }
    const tris = Array.from({ length: steps }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat();
    s.piece(v, v.map(() => hot), tris, v.map((p) => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l] as const; }), s.glow);
  };
  for (let i = 0; i < 5; i++) {
    const a = ring(i, 5, 1.0);
    crack(a, 1.08, a + 0.16, 0.78, 0.03, 0.065);
    crack(a + 0.16, 0.78, a - 0.12, 0.44, 0.065, 0.055);
    crack(a - 0.12, 0.44, a + 0.06, 0.14, 0.055, 0);
    crack(a + 0.16, 0.78, a + 0.46, 0.5, 0.05, 0);
  }
  for (let i = 0; i < 7; i++) {
    const yaw = ring(i, 7, 0.4);
    const lean = i % 2 ? 0.32 : 0.7;
    const p = (d: number): Vec => [Math.cos(yaw) * Math.sin(lean) * d, 1.16 + Math.cos(lean) * d, Math.sin(yaw) * Math.sin(lean) * d];
    stalk(s, [p(0), p(0.42)], 0.08, 0.055, col('crimson'), col('crimson', 'red', 0.3), 5);
    leaf(s, FRILL, BEET_LEAF, { at: p(0.4), yaw, lean: lean + 0.1, curl: 1.15, len: 0.95, w: 0.3, cup: 0.06, rib: [0.35, 0.7], vein: col('crimson', 'red', 0.25) });
  }
}

export const GIANT_SHAPES: Readonly<Record<string, (s: Skin) => void>> = {
  brown_cap_seed: brownCap,
  glowcap_spore: glowCap,
  berry_seed: berry,
  butter_squash_seed: butterSquash,
  emberroot_seed: emberRoot,
};

const built = new Map<string, THREE.Group>();
/** The giant's own model at world size, or null (the crop has none: the caller enlarges its ripe model). Clones share the geometry. */
export function giantShape(seed: string): THREE.Group | null {
  const draw = GIANT_SHAPES[seed];
  if (!draw) return null;
  let g = built.get(seed);
  if (!g) {
    const s = new Skin();
    draw(s);
    g = new THREE.Group();
    g.name = `giant:${seed}`;
    g.add(...cropMeshes(s.soup, s.glow, cropOfSeedModel(seed) ?? ''));
    built.set(seed, g);
  }
  return g.clone();
}
