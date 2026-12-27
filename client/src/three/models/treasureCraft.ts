// COINS, GOLD BAR AND GEODE (27 Dec, sheet goud1): the coin displays, the coin bag, the gold bar and stack and the split geode, whose metal looked painted and
// whose stone read as two eggs. Built on the bench (models/craft.ts) with the shared shine (models/shine.ts). Coins and bars stay plain.
import type * as THREE from 'three';
import { glow } from './common.ts';
import { Craft, type Tone } from './craft.ts';
import { aim, coin, polish, slices, Soup } from './craftShapes.ts';
import { disc } from './chunky2.ts';
import { planks } from './homeCraft.ts';
import { OAKS, TAU, type V3 } from './setCraft.ts';
import { skin } from './shopCraft.ts';

// ---------- 1. one great coin on its stand ----------

export function coinStandCraft(g: THREE.Group, tone: Tone, lit: Tone, r: number): void {
  const c = new Craft(0.05);
  const [Z, y] = [-0.06, 0.045];
  // The stand: a low bar between two round-topped cheeks, the coin sunk in its groove.
  c.board(r * 2, 0.105, 0.15, 'castleOak', 0, 0, Z, { edge: 0.012 });
  for (const s of [-1, 1]) c.sawn([[-0.085, 0], [0.085, 0], [0.085, 0.13], [0.06, 0.172], [0, 0.19], [-0.06, 0.172], [-0.085, 0.13]], 0.095, 'castleOak', s * (r + 0.012), 0, Z, { rot: [0, -Math.PI / 2, 0], edge: 0.014 });
  const t = 0.037;
  c.at([0, y + r, Z - t], [Math.PI / 2, 0, 0], 1, () => coin(c, r, t * 2, tone, 28, true));
  // Three small ones in a pile, one leaning on it.
  const q = r * 0.44;
  for (const [i, x] of [-0.075, -0.066, -0.079].entries()) c.at([x, i * 0.034, 0.125], [0, i * 0.7, 0], 1, () => coin(c, q, 0.033, i === 1 ? lit : tone));
  c.at([0.055, q * 0.91, 0.135], [0, 0.3, -1.12], 1, () => coin(c, q, 0.03, lit));
  c.finish(g);
  polish(g);
}

// ---------- 2. the coin bag ----------

export function coinBagCraft(g: THREE.Group): void {
  const c = new Craft(0.05);
  const Z = -0.05;
  // One skin of linen: a fat body, folds drawn in at the neck, an open collar.
  const line = [[0.12, 0, 0], [0.185, 0.018, 0], [0.218, 0.075, 0.01], [0.215, 0.14, 0.02], [0.175, 0.21, 0.05], [0.112, 0.265, 0.09], [0.094, 0.288, 0.06], [0.125, 0.33, 0.1], [0.165, 0.372, 0.09], [0.15, 0.368, 0.09], [0.1, 0.325, 0.05]] as const;
  const cols = 20;
  skin(g, (u, v) => {
    const [r, y, fold] = line[Math.round(v * (line.length - 1))]!;
    const i = Math.round(u * cols) % cols;
    const k = r * (1 + fold * (i % 2 ? 0.8 : -0.8));
    return [Math.cos(-u * TAU) * k, y + (y > 0.32 ? Math.sin(u * TAU * 5) * 0.012 : 0), Z + Math.sin(-u * TAU) * k];
  }, cols, line.length - 1, () => 'linen', { shade: (i, j) => (j > 9 ? 0.5 : [0.62, 0.8, 1, 1.04, 1, 0.86, 0.6, 0.86, 1.1, 1][j]! * (j > 3 && i % 2 === 0 ? 0.86 : 1)) });
  c.tube(Array.from({ length: 14 }, (_, i): V3 => [Math.cos((i / 14) * TAU) * 0.108, 0.288, Z + Math.sin((i / 14) * TAU) * 0.108]), 0.021, 'oxblood', 6, true);
  c.turn([[0, -0.034], [0.032, -0.02], [0.036, 0.008], [0.022, 0.032], [0, 0.036]], 8, 'oxblood', 0, 0.284, Z + 0.128);
  for (const s of [-1, 1]) {
    c.tube([[0, 0.285, Z + 0.135], [s * 0.035, 0.262, Z + 0.162], [s * 0.05, 0.215, Z + 0.192], [s * 0.052, 0.18, Z + 0.216]], 0.016, 'oxblood', 6);
    c.turn([[0, 0], [0.022, 0], [0.022, 0.035], [0, 0.035]], 8, 'goldLit', s * 0.052, 0.148, Z + 0.222, { rot: [-0.2, 0, 0] });
  }
  // Coins stand up out of the mouth, five lie in front.
  c.turn([[0.12, 0.33], [0, 0.35]], 10, 'gold', 0, 0, Z, { trim: true });
  for (const [x, z, y, a, lean] of [[-0.05, 0.035, 0.385, 0.25, 1.15], [0.055, 0.045, 0.375, -0.35, 1.0], [0.01, -0.035, 0.4, 0.05, 1.35], [-0.075, -0.045, 0.38, 0.7, 1.1], [0.075, -0.04, 0.385, -0.6, 1.25]] as const)
    c.at([x, y, Z + z], [lean, a, 0], 1, () => c.at([0, -0.012, 0], [0, 0, 0], 1, () => coin(c, 0.066, 0.024, x > 0 ? 'goldBright' : 'goldLit', 10)));
  for (const [x, z, y] of [[-0.13, 0.19, 0], [0.0, 0.235, 0], [0.125, 0.18, 0], [0.225, 0.11, 0], [-0.06, 0.2, 0.027]] as const) c.at([x, y, z], [0, x * 9, 0], 1, () => coin(c, 0.066, 0.026, y ? 'goldLit' : 'goldBright', 10));
  c.finish(g);
  polish(g);
}

// ---------- 3. the gold bar and the stack ----------

/** A plain bar along x, y = its foot: wide cut edges and a shallow hollow in its top. */
function bar(c: Craft, x: number, y: number, z: number, l: number, w: number, h: number, tone: Tone): void {
  const [a, b] = [l / 2, w / 2];
  const e = h * 0.13;
  slices(c, [[a - e * 0.6, b - e * 0.6, 0], [a, b, e * 0.8], [a * 0.84, b * 0.7, h - e], [a * 0.84 - e, b * 0.7 - e, h], [a * 0.84 - e * 2.1, b * 0.7 - e * 2.1, h], [a * 0.84 - e * 2.8, b * 0.7 - e * 2.8, h - e * 0.6]], e * 1.1, tone, x, y, z, 0.5);
}
export function goldBarCraft(g: THREE.Group): void {
  const c = new Craft(0.05);
  slices(c, [[0.305, 0.205, 0], [0.32, 0.22, 0.014], [0.32, 0.22, 0.066], [0.305, 0.205, 0.08]], 0.03, 'castleOak');
  slices(c, [[0.25, 0.15, 0.07], [0.288, 0.19, 0.088], [0.3, 0.2, 0.115], [0.29, 0.19, 0.145], [0.25, 0.15, 0.165], [0.1, 0.06, 0.168]], 0.05, 'oxblood', 0, 0, 0, 1);
  const [hx, hz, k] = [0.297, 0.197, 0.045];
  c.tube([[hx, hz - k], [hx - k, hz], [k - hx, hz], [-hx, hz - k], [-hx, k - hz], [k - hx, -hz], [hx - k, -hz], [hx, k - hz]].map(([x, z]): V3 => [x!, 0.1, z!]), 0.015, 'goldLit', 6, true);
  bar(c, 0, 0.155, 0, 0.49, 0.29, 0.2, 'goldBright');
  c.finish(g);
  polish(g);
}
export function goldStackCraft(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const W = Math.min(w, d) * 0.88;
  for (const x of [-1, 1]) c.board(0.13, 0.07, W * 0.84, 'castleOakDark', x * W * 0.34, 0, 0, { edge: 0.014, grain: 'z' });
  c.at([0, 0, 0], [-Math.PI / 2, 0, 0], 1, () => planks(c, W, W * 0.86, 0, -W * 0.43, 0.09, 4, OAKS, 0.05));
  let y = 0.115;
  for (const n of [3, 2, 1]) {
    for (let i = 0; i < n; i++) c.at([(i - (n - 1) / 2) * 0.262, y, 0], [0, Math.PI / 2, 0], 1, () => bar(c, 0, 0, 0, 0.56, 0.255, 0.15, (i + n) % 2 ? 'goldBright' : 'goldLit'));
    y += 0.148;
  }
  c.at([W * 0.4, 0.115, W * 0.36], [0, 0, 0], 1, () => coin(c, 0.05, 0.022, 'goldLit', 10));
  c.finish(g);
  polish(g);
}

// ---------- 4. the split geode ----------

const noise = (a: number, b: number): number => { const s = Math.sin(a * 91.7 + b * 47.3) * 9631.7; return s - Math.floor(s); };
/** One half: a bowl of rock that opens along z, a white rim, a hollow full of six-sided crystals. */
function half(c: Craft, seed: number, deep: Tone, tones: readonly Tone[]): void {
  const n = 12;
  const R = 0.205;
  const at = (i: number, r: number, z: number, k: number): V3 => { const a = (((i % n) + (k % 2) * 0.5) / n) * TAU; const q = r * (1 + (noise((i % n) + seed, k) - 0.5) * 0.13); return [Math.cos(a) * q, Math.sin(a) * q, z * (1 + (noise((i % n) + seed, k + 9) - 0.5) * 0.12)]; };
  const rock = new Soup();
  const rows = [[R * 0.97, 0.03], [R * 1.02, -0.055], [R * 0.8, -0.135], [R * 0.42, -0.18]] as const;
  const on = (i: number, j: 0 | 1 | 2 | 3): V3 => at(i, rows[j][0], rows[j][1], j);
  for (let i = 0; i < n; i++) {
    const tone: Tone = (['geodeRock', 'geodeRockLit', 'geodeRock', 'geodeRockDark'] as const)[Math.floor(noise(i, seed) * 4)]!;
    for (const [j, k] of [[0, 1], [1, 2], [2, 3]] as const) {
      const [a, b, d, e] = [on(i, j), on(i + 1, j), on(i + 1, k), on(i, k)];
      const [u, v] = [0.84 + noise(i, j + seed) * 0.3, 0.84 + noise(i + 3, j + seed) * 0.3];
      if (j % 2) rock.tri(a, e, d, tone, u).tri(a, d, b, tone, v);
      else rock.tri(a, e, b, tone, u).tri(b, e, d, tone, v);
    }
    rock.tri(on(i, 3), [0, 0, -0.192], on(i + 1, 3), tone);
  }
  c.shape(rock.geo(), 'geodeRock');
  // The rim: a white crust with teeth into the hollow, then the coloured bowl.
  const rim = new Soup();
  const bowl = new Soup();
  for (let i = 0; i < n; i++) {
    const inner = (k: number): V3 => { const a = (k / (n * 2)) * TAU; const q = R * (k % 2 ? 0.85 : 0.76); return [Math.cos(a) * q, Math.sin(a) * q, 0.022]; };
    const [a, b] = [on(i, 0), on(i + 1, 0)];
    const [p, q, s] = [inner(i * 2), inner(i * 2 + 1), inner((i * 2 + 2) % (n * 2))];
    rim.tri(a, q, p, 'crust', 0.92).tri(a, b, q, 'crust', 1.04).tri(b, s, q, 'crust', 0.84);
    const low = (v: V3): V3 => [v[0] * 0.72, v[1] * 0.72, -0.07];
    bowl.quad(p, q, low(q), low(p), deep, 1.25).quad(q, s, low(s), low(q), deep, 1);
    bowl.tri([0, 0, -0.1], low(p), low(q), deep, 0.75).tri([0, 0, -0.1], low(q), low(s), deep, 0.75);
  }
  c.shape(rim.geo(), 'crust', 0, 0, 0, undefined, true);
  c.shape(bowl.geo(), deep, 0, 0, 0, undefined, true);
  // The crystals grow up from the floor of the bowl and lean out of it.
  const grow = [[0, 0.0, 0.043, 0.215, 0.0], [-0.075, -0.02, 0.034, 0.15, 0.22], [0.078, -0.015, 0.034, 0.145, -0.24], [-0.034, -0.062, 0.031, 0.115, 0.08], [0.044, -0.066, 0.03, 0.1, -0.1], [-0.108, -0.04, 0.022, 0.075, 0.45], [0.112, -0.035, 0.022, 0.078, -0.45]] as const;
  grow.forEach(([x, y, r, h, lean], i) => c.at([x, y - 0.068, i < 1 ? -0.02 : i < 3 ? 0.002 : 0.026], [0.24, i * 0.5, lean], 1, () => {
    const s = new Soup();
    const p = (k: number, q: number, v: number): V3 => [Math.cos((k / 6) * TAU) * r * q, v, Math.sin((k / 6) * TAU) * r * q];
    const tone = tones[i % tones.length]!;
    for (let k = 0; k < 6; k++) {
      s.quad(p(k, 0.86, 0), p(k, 1, h * 0.7), p(k + 1, 1, h * 0.7), p(k + 1, 0.86, 0), tone, 0.86 + (k % 3) * 0.14);
      s.tri(p(k, 1, h * 0.7), [0, h, 0], p(k + 1, 1, h * 0.7), tone, 1.15 + (k % 2) * 0.25);
    }
    c.shape(s.geo(), tone, 0, 0, 0, undefined, true);
  }));
}
/** `lamp` = the two small lights at the bottom of the bowls (the piece can be switched on). */
export function splitGeodeCraft(g: THREE.Group): void {
  const c = new Craft(0.04);
  slices(c, [[0.37, 0.145, 0.045], [0.385, 0.16, 0.057], [0.385, 0.16, 0.085], [0.372, 0.147, 0.098]], 0.045, 'castleOak');
  for (const x of [-1, 1]) for (const z of [-1, 1]) c.turn([[0, 0], [0.034, 0], [0.047, 0.022], [0.034, 0.05], [0, 0.05]], 9, 'castleOakDark', x * 0.29, 0, z * 0.1);
  for (const s of [-1, 1]) aim(c, [s * 0.205, 0.285, 0.005], [-s * 0.24, 0.3, 1], [0, 1, 0], 1, () => half(c, s > 0 ? 5 : 1, s > 0 ? 'aquaDeep' : 'amethystDeep', s > 0 ? ['aqua', 'aquaLit', 'aqua'] : ['amethyst', 'amethystLit', 'amethyst']));
  c.finish(g);
  polish(g);
  for (const s of [-1, 1]) disc(g, 0.02, 0.01, glow(s > 0 ? 'cyan' : 'orchid', 0.7), s * 0.215, 0.262, -0.048, 8);
}
