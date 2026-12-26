// THE SHOP SET, second half (25 Dec, 'Stijlkeuring' package C): the scarecrow, the basket, the dice, the runner, the brass post, the step block, the
// feast table and its bench, the lantern sign and the claw cabinet in the oak, iron and cloth of models/shopCraft.ts. Ids, footprints, tops, seat
// heights and fire() spots are the old ones.
import * as THREE from 'three';
import { matLook } from '../kit.ts';
import { bl, bx, cy, fire, glass, glow, rod, type Build } from './common.ts';
import { fatCandle, sph } from './chunky.ts';
import { dot } from './chunky2.ts';
import { Craft, plainMug, type Tone } from './craft.ts';
import { planks } from './homeCraft.ts';
import { boarded, cloth, flatBand, skin, type SkinOpts, strap } from './shopCraft.ts';

type V3 = readonly [number, number, number];
const TAU = Math.PI * 2;

/** A soft ball of half sizes r round p. */
function blob(g: THREE.Object3D, p: V3, r: V3, tone: Tone | ((u: number) => Tone), cols = 10, rows = 6, o: SkinOpts = {}): void {
  skin(g, (u, v) => {
    const s = Math.sin(v * Math.PI);
    return [p[0] + r[0] * Math.cos(u * TAU) * s, p[1] + r[1] * Math.cos(v * Math.PI), p[2] + r[2] * Math.sin(u * TAU) * s];
  }, cols, rows, typeof tone === 'function' ? tone : () => tone, o);
}

/** Straw standing out of a sleeve or a collar: thin tapered stalks round `dir`. */
function straw(c: Craft, p: V3, dir: V3, n: number, len: number, spread: number): void {
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()));
  c.at(p, [e.x, e.y, e.z], 1, () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const l = len * (0.78 + ((i * 5) % 7) * 0.05);
      c.board(0.05, l, 0.045, i % 3 ? 'patch' : 'sack', Math.cos(a) * spread * 0.2, 0, Math.sin(a) * spread * 0.2, { edge: 0, grain: 'y', trim: true, taper: [0.35, 0.35], lean: [Math.cos(a) * spread, Math.sin(a) * spread] });
    }
  });
}

/** A scarecrow in the farmer's old clothes: an oak cross, a sack head with button eyes, a patched shirt, straw out of every hem, a bent straw hat. */
function scarecrow(g: THREE.Group): void {
  const c = new Craft();
  c.board(0.13, 1.5, 0.12, 'oak', 0, 0, -0.05, { grain: 'y', streaks: 2, cuts: 2 });
  c.board(1.3, 0.1, 0.1, 'castleOak', 0, 1.3, -0.05, { cuts: 2, streaks: 2, rot: [0, 0, 0.03] });
  // Oak wedges round its foot keep it upright.
  for (let i = 0; i < 4; i++) c.at([0, 0, -0.05], [0, (i / 4) * TAU, 0], 1, () => c.board(0.12, 0.2, 0.1, 'chestnut', 0, 0, 0.105, { edge: 0.016, taper: [0.8, 0.25], lean: [0, -0.035] }));
  // Straw first: at the hem, the cuffs and the neck.
  straw(c, [0, 0.86, 0], [0, -1, 0], 9, 0.26, 0.2);
  for (const s of [-1, 1]) straw(c, [s * 0.55, 1.33 + s * 0.02, -0.04], [s, -0.25, 0.1], 7, 0.2, 0.085);
  // A rope for a belt, with its two ends.
  c.turn([[0.232, 0], [0.262, 0.02], [0.262, 0.05], [0.226, 0.07]], 12, 'honey', 0, 0.93, 0, { trim: true });
  for (const s of [-1, 1]) c.beam([0.02, 0.96, 0.25], [0.02 + s * 0.05, 0.8, 0.285], 0.03, 0.03, 'honey', { edge: 0, trim: true });
  // The patches and three wooden buttons.
  c.board(0.15, 0.15, 0.02, 'patch', -0.1, 1.08, 0.205, { edge: 0, trim: true, rot: [-0.14, 0, 0.12] });
  c.board(0.13, 0.12, 0.02, 'woad', 0.45, 1.27, 0.075, { edge: 0, trim: true, rot: [0, 0, -0.1] });
  for (const y of [1.09, 1.2, 1.3]) c.stud([0.04, y, 0.196 - (y - 1.09) * 0.06], [0, 0, 1], 0.026, 'honey');
  // The head's rope collar, face and hat.
  c.band(0.1, 1.42, 1.47, 0.02, 10, 'honey', 0, 0, 0, 0.115);
  for (const s of [-1, 1]) {
    c.turn([[0, 0], [0.042, 0], [0.042, 0.018], [0, 0.022]], 8, 'dark', s * 0.082, 1.67, 0.178, { rot: [Math.PI / 2, 0, 0], trim: true });
    c.board(0.03, 0.05, 0.012, 'walnut', s * 0.05, 1.555, 0.186, { edge: 0, trim: true });
  }
  c.board(0.15, 0.018, 0.014, 'walnut', 0, 1.572, 0.188, { edge: 0, trim: true });
  c.board(0.018, 0.045, 0.02, 'onion', 0, 1.61, 0.196, { edge: 0, trim: true });
  c.at([0, 1.755, 0], [-0.08, 0, 0.09], 1, () => {
    c.turn([[0, 0], [0.24, 0], [0.4, -0.035], [0.405, -0.012], [0.225, 0.045], [0.19, 0.22], [0.12, 0.27], [0, 0.265]], 14, 'patch', 0, 0, 0, { staves: true, tones: ['sack', 'sack', 'sack', 'patch', 'patch', 'patch', 'patch'] });
    c.band(0.222, 0.05, 0.105, 0.014, 14, 'oxblood', 0, 0, 0, 0.21);
    c.beam([0.21, 0.08, 0.03], [0.32, 0.3, 0], 0.05, 0.012, 'moss', { edge: 0, trim: true, taper: [0.3, 1] });
  });
  straw(c, [0, 1.74, 0], [0, -1, 0.1], 8, 0.16, 0.2);
  c.finish(g);
  // Shirt and sleeves: loose cloth, wider at the hem.
  const folds = { shade: (i: number): number => (i % 2 ? 0.88 : 1.04) };
  skin(g, (u, v) => {
    const r = [0.12, 0.215, 0.235, 0.24, 0.29][Math.round(v * 4)]!;
    return [Math.cos(u * TAU) * r * 1.12, [1.45, 1.38, 1.18, 0.97, 0.79][Math.round(v * 4)]! + (v === 1 ? 0.03 * Math.cos(u * TAU * 5) : 0), Math.sin(u * TAU) * r * 0.82];
  }, 14, 4, () => 'wine', folds);
  for (const s of [-1, 1]) skin(g, (u, v) => {
    const j = Math.round(v * 4);
    const r = [0.1, 0.115, 0.12, 0.14, 0.02][j]!; // the last ring turns in behind the straw: no looking into an empty sleeve
    const x = [0.12, 0.277, 0.433, 0.59, 0.55][j]!;
    return [s * x, 1.35 + s * 0.02 - 0.05 * v + Math.cos(u * TAU * s) * r, -0.03 + Math.sin(u * TAU * s) * r * 0.9];
  }, 9, 4, () => 'wine', folds);
  blob(g, [0, 1.62, 0.0], [0.195, 0.19, 0.185], 'sack', 12, 7);
}

/** A round wicker basket with a thick plaited rim and a wine red cushion, and the cat asleep on it: nose under its tail. */
function petBasket(g: THREE.Group): void {
  const c = new Craft();
  const n = 18;
  const R = (y: number): number => 0.35 + y * 0.33;
  for (let i = 0; i < 4; i++) {
    const [y0, y1] = [0.015 + i * 0.062, 0.015 + (i + 1) * 0.062];
    const out = i % 2 ? 0.012 : 0;
    c.turn([[R(y0) + out - 0.008, y0], [R((y0 + y1) / 2) + out + 0.012, (y0 + y1) / 2], [R(y1) + out - 0.008, y1]], n, i % 2 ? 'oak' : 'honey', 0, 0, 0, { staves: true, grain: 'x' });
  }
  c.turn([[0.435, 0.262], [0.36, 0.18]], n, 'castleOak', 0, 0, 0, { staves: true, trim: true, grain: 'x' }); // the inside of the weave
  c.turn([[0, 0], [0.352, 0], [0.352, 0.02], [0, 0.02]], n, 'castleOak');
  // The plait: thick turns laid aslant round the rim.
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    c.at([Math.cos(a) * 0.43, 0.275, Math.sin(a) * 0.43], [0, -a, 0], 1, () => c.board(0.09, 0.085, 0.158, i % 2 ? 'honey' : 'oak', 0, -0.053, 0, { edge: 0.03, rot: [0.42, 0, 0], grain: 'z' }));
  }
  c.turn([[0.37, 0], [0.38, 0.05], [0.3, 0.095], [0, 0.08]], 16, 'wine', 0, 0.185, 0);
  // Ears and whisker side of the cat.
  for (const s of [-1, 1]) c.turn([[0.055, 0], [0, 0.1]], 4, 'copper', -0.13 + s * 0.075, 0.475, 0.135 - s * 0.03, { trim: true });
  for (const s of [-1, 1]) c.board(0.05, 0.012, 0.012, 'dark', -0.13 + s * 0.055, 0.425, 0.266 - s * 0.006, { edge: 0, trim: true, rot: [0, 0, s * 0.18] });
  c.board(0.026, 0.018, 0.014, 'rose', -0.13, 0.398, 0.298, { edge: 0, trim: true });
  c.tube(Array.from({ length: 8 }, (_, i): V3 => { const a = 0.05 + (i / 7) * 2.5; return [0.04 + Math.cos(a) * 0.29, 0.325 + (i === 7 ? 0.02 : 0), -0.02 + Math.sin(a) * 0.25]; }), 0.045, 'copper', 6);
  c.finish(g);
  blob(g, [0.05, 0.37, -0.05], [0.27, 0.15, 0.22], (u) => (Math.floor(u * 14) % 4 === 1 ? 'copper' : 'onion'), 14, 6);
  blob(g, [-0.13, 0.41, 0.15], [0.135, 0.11, 0.125], 'onion', 10, 6);
  blob(g, [-0.13, 0.385, 0.235], [0.065, 0.045, 0.055], 'cream', 8, 4);
}

/** A leather dice cup in iron and two bone dice. */
function diceCup(g: THREE.Group): void {
  const c = new Craft(0.05);
  c.turn([[0, 0], [0.155, 0], [0.165, 0.03], [0.185, 0.34], [0.15, 0.34], [0.13, 0.06], [0, 0.06]], 14, 'chestnut', -0.17, 0, -0.07, { staves: true, tones: ['walnut', 'chestnut', 'chestnut', 'honey', 'walnut', 'dark'] });
  c.band(0.163, 0.035, 0.085, 0.014, 14, 'castLit', -0.17, 0, -0.07, 0.167);
  c.band(0.178, 0.255, 0.305, 0.014, 14, 'castLit', -0.17, 0, -0.07, 0.182);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; c.stud([-0.17 + Math.cos(a) * 0.19, 0.28, -0.07 + Math.sin(a) * 0.19], [Math.cos(a), 0, Math.sin(a)], 0.016, 'castTop'); }
  const spots: Record<number, readonly (readonly [number, number])[]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
  const die = (x: number, z: number, turn: number, s: number, top: number, front: number): void => {
    c.at([x, 0, z], [0, turn, 0], 1, () => {
      c.board(s, s, s, 'wax', 0, 0, 0, { edge: 0.03 });
      const h = s / 2;
      const side = 7 - top === front ? 1 : [1, 2, 3, 4, 5, 6].find((n) => ![top, 7 - top, front, 7 - front].includes(n))!;
      const faces: [number, (u: number, v: number) => V3, V3][] = [
        [top, (u, v) => [u, s, v], [0, 1, 0]], [front, (u, v) => [u, h + v, h], [0, 0, 1]], [7 - front, (u, v) => [u, h + v, -h], [0, 0, -1]],
        [side, (u, v) => [h, h + v, u], [1, 0, 0]], [7 - side, (u, v) => [-h, h + v, u], [-1, 0, 0]],
      ];
      for (const [n, at, dir] of faces) for (const [u, v] of spots[n]!) c.stud(at(u * s * 0.25, v * s * 0.25), dir, s * 0.095, n === 1 ? 'oxblood' : 'dark');
    });
  };
  die(0.2, 0.12, 0.35, 0.21, 5, 3);
  die(0.0, 0.28, -0.5, 0.21, 2, 6);
  c.finish(g);
}

/** A woven stair runner held by two brass rods: a sea blue field in a dark border, straw-coloured cross lines, a fringe at both ends. */
function stairRunner(g: THREE.Group, w: number, d: number): void {
  const c = new Craft(0, 0.4);
  const L = d * 0.86;
  c.board(w * 0.84, 0.03, L, 'oxbloodDark', 0, 0, 0, { edge: 0.008, grain: 'z' });
  c.board(w * 0.64, 0.038, L - 0.14, 'wine', 0, 0, 0, { edge: 0.006, grain: 'z', streaks: 4 });
  for (const s of [-1, 1]) c.board(0.028, 0.042, L - 0.1, 'patch', s * w * 0.35, 0, 0, { edge: 0, grain: 'z' });
  // One bar of the pattern for every step it lies on: a dark band between two pale lines.
  const n = Math.max(2, Math.round(d * 2));
  for (let i = 0; i < n; i++) {
    const z = -(L - 0.14) / 2 + ((L - 0.14) * (i + 0.5)) / n;
    c.board(w * 0.634, 0.043, 0.12, 'oxbloodDark', 0, 0, z, { edge: 0 });
    for (const s of [-1, 1]) c.board(w * 0.634, 0.045, 0.022, 'patch', 0, 0, z + s * 0.085, { edge: 0 });
  }
  for (const e of [-1, 1]) {
    const z = e * (L / 2 - 0.035);
    c.tube([[-w * 0.44, 0.066, z], [w * 0.44, 0.066, z]], 0.026, 'brass', 8);
    for (const s of [-1, 1]) c.turn([[0, -0.045], [0.034, -0.03], [0.046, 0], [0.034, 0.03], [0, 0.045]], 8, 'brass', s * w * 0.455, 0.056, z, { rot: [0, 0, Math.PI / 2] });
    for (let k = -4; k <= 4; k++) c.board(0.04, 0.022, 0.1, 'cream', k * w * 0.095, 0, e * (L / 2 + 0.045), { edge: 0, grain: 'z', trim: true, rot: [0, ((k * 3) % 4) * 0.06, 0] });
  }
  c.finish(g);
}

/** A turned brass post on an oak foot, a dark glass ball on top, and a thick red rope that sags to its brass end. */
function brassPost(g: THREE.Group): void {
  const c = new Craft();
  c.board(0.48, 0.09, 0.48, 'chestnut', 0, 0, 0, { edge: 0.024, streaks: 3 });
  c.board(0.38, 0.07, 0.38, 'honey', 0, 0.085, 0, { edge: 0.022, streaks: 2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.stud([sx * 0.21, 0.09, sz * 0.21], [0, 1, 0], 0.022, 'castTop');
  c.turn([[0, 0], [0.155, 0], [0.155, 0.03], [0.1, 0.075], [0.075, 0.13], [0.1, 0.16], [0.1, 0.2], [0.066, 0.24], [0.058, 0.52], [0.09, 0.56], [0.09, 0.61], [0.066, 0.64], [0.12, 0.72], [0.12, 0.75], [0, 0.75]], 12, 'brass', 0, 0.15, 0, { tones: ['brassDark', 'brassDark'] });
  // The rope hangs from a hook ring under the ball.
  c.turn([[0.03, 0], [0.05, 0.02], [0.03, 0.04]], 8, 'brassDark', 0.115, 0.76, -0.02, { trim: true });
  const pts = Array.from({ length: 8 }, (_, i): V3 => { const t = i / 7; return [0.1 + t * 0.26, 0.79 - Math.sin(t * Math.PI * 0.8) * 0.36, -0.02 - t * 0.3]; });
  c.tube(pts, 0.052, 'wine', 9);
  c.turn([[0, 0], [0.06, 0.01], [0.066, 0.05], [0.04, 0.09], [0, 0.1]], 8, 'brass', pts[7]![0], pts[7]![1] - 0.04, pts[7]![2]);
  c.finish(g);
  sph(g, 0.155, glass('navy', 0.9), 0, 1.03, 0);
  dot(g, 0.034, 'white', -0.06, 1.12, 0.09);
}

/** Two steps of thick boards (0.3 and 0.6 high) on a boarded body, iron round the front corners, a banded back. */
function stepBlock(g: THREE.Group): void {
  const c = new Craft();
  c.at([0, 0, 0], [0, 0, 0], 1, () => boarded(c, 0.45, 0.45, 0, 0.235, 6, 6));
  c.at([0, 0, -0.235], [0, 0, 0], 1, () => boarded(c, 0.45, 0.215, 0.235, 0.3, 6, 3));
  for (const [y, z] of [[0.3, 0.255], [0.6, -0.23]] as const) {
    for (const s of [-1, 1]) c.board(0.97 - (s < 0 ? 0.02 : 0), 0.066, 0.235, s > 0 ? 'honey' : 'oak', 0, y - 0.066, z + s * 0.117, { grain: 'x', streaks: 2, edge: 0.022 });
    for (const s of [-1, 1]) c.stud([s * 0.4, y, z + 0.12], [0, 1, 0], 0.024, 'castTop');
  }
  for (const s of [-1, 1]) {
    strap(c, 0.45, 0.45, s, 1, 0, 0.232, 0.1);
    c.at([0, 0, -0.235], [0, 0, 0], 1, () => strap(c, 0.45, 0.215, s, 1, 0.31, 0.222, 0.1));
  }
  for (const y of [0.03, 0.43]) flatBand(c, 0.88, y, -0.45, -1, 5, 0.075);
  c.finish(g);
}

/** The foot of the feast set: a broad slab on a block, with an iron shoe. */
function slabFoot(c: Craft, x: number, h: number, d: number, t: number): void {
  c.board(t, h, d, 'castleOak', x, 0.05, 0, { grain: 'y', taper: [1, 0.84], streaks: 2 });
  c.board(t + 0.08, 0.1, d + 0.06, 'chestnut', x, 0, 0, { edge: 0.026 });
}
/** The feast table (4 x 1): three long boards on two slab feet with a pinned stretcher, a red runner, candles and mugs. Its top is 0.85. */
function feastLongTable(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  for (const s of [-1, 1]) {
    slabFoot(c, s * (w / 2 - 0.42), 0.6, d * 0.72, 0.17);
    c.board(0.3, 0.09, d * 0.84, 'chestnut', s * (w / 2 - 0.42), 0.61, 0, { edge: 0.022 });
    c.board(0.09, 0.2, 0.07, 'honey', s * (w / 2 - 0.29), 0.19, 0, { edge: 0.014 });
  }
  c.board(w - 0.66, 0.12, 0.1, 'oak', 0, 0.23, 0, { cuts: 2 });
  [-1, 0, 1].forEach((i) => c.board(w * 0.98 - (i ? 0 : 0.05), 0.125, d * 0.31, i ? 'honey' : 'oak', 0, 0.695, i * d * 0.312, { grain: 'x', streaks: 2, cuts: 2, edge: 0.026 }));
  for (const x of [-w * 0.44, w * 0.44]) {
    c.board(0.09, 0.016, d * 0.93, 'castLit', x, 0.814, 0, { edge: 0, trim: true });
    for (const s of [-1, 1]) { c.board(0.09, 0.1, 0.02, 'castLit', x, 0.72, s * d * 0.472, { edge: 0, trim: true }); c.stud([x, 0.775, s * (d * 0.472 + 0.01)], [0, 0, s], 0.024, 'castTop'); }
  }
  c.board(w * 0.8, 0.028, d * 0.46, 'wine', 0, 0.822, 0, { edge: 0, cuts: 2 });
  for (const s of [-1, 1]) c.board(w * 0.796, 0.031, 0.035, 'cream', 0, 0.822, s * d * 0.19, { edge: 0, trim: true });
  for (const x of [-w * 0.16, w * 0.17]) plainMug(c, x, 0.85, 0.07, x > 0 ? 'royal' : 'pewter', 0.95, x > 0 ? 2.4 : 0.5);
  // A round loaf with its cuts.
  c.turn([[0, 0], [0.15, 0], [0.165, 0.04], [0.12, 0.1], [0, 0.125]], 10, 'bread', w * 0.375, 0.85, -0.03);
  for (const z of [-0.05, 0, 0.05]) c.board(0.13, 0.02, 0.018, 'cream', w * 0.375, 0.955 - Math.abs(z) * 0.3, -0.03 + z, { edge: 0, trim: true, rot: [0, 0.4, 0] });
  c.finish(g);
  for (const x of [-w * 0.3, 0, w * 0.3]) fatCandle(g, x, 0.85, 0, 0.18, 0, 0.055);
}
/** Its bench: two boards on three slab feet, four red cushions. The seat top stays 0.54. */
function feastBench(g: THREE.Group, w: number): void {
  const c = new Craft();
  for (const x of [-w / 2 + 0.3, 0, w / 2 - 0.3]) slabFoot(c, x, 0.3, 0.42, 0.14);
  c.board(w - 0.5, 0.1, 0.09, 'oak', 0, 0.14, 0, { cuts: 3 });
  for (const s of [-1, 1]) c.board(w * 0.98 - (s < 0 ? 0.04 : 0), 0.12, 0.285, s > 0 ? 'honey' : 'oak', 0, 0.33, s * 0.145, { grain: 'x', streaks: 2, cuts: 3, edge: 0.026 });
  for (const x of [-w * 0.465, w * 0.465]) for (const s of [-1, 1]) {
    c.board(0.08, 0.1, 0.02, 'castLit', x, 0.34, s * 0.292, { edge: 0, trim: true });
    c.stud([x, 0.39, s * 0.302], [0, 0, s], 0.022, 'castTop');
  }
  for (let i = 0; i < 4; i++) {
    const x = -w * 0.363 + i * w * 0.242;
    c.board(w * 0.215, 0.1, 0.44, 'wine', x, 0.44, 0, { edge: 0.044, streaks: 1 });
    for (const s of [-1, 1]) c.stud([x + s * w * 0.055, 0.54, 0], [0, 1, 0], 0.03, 'cream');
  }
  c.finish(g);
}

/** The hanging lantern sign (wall): an iron arm with a brace, a plain boarded sign between two iron bands, the lit lantern beside it. */
function lanternSign(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const x0 = -w * 0.34;
  c.board(0.17, 0.42, 0.05, 'castLit', x0, 1.28, -0.035, { edge: 0.014 });
  for (const y of [1.33, 1.65]) c.stud([x0, y, -0.01], [0, 0, 1], 0.026, 'castTop');
  c.beam([x0, 1.6, -0.02], [x0, 1.6, 0.375], 0.074, 0.074, 'castLit');
  c.board(w * 0.68 + 0.07, 0.065, 0.065, 'castLit', 0, 1.568, 0.34, { edge: 0.014 });
  c.tube([[x0, 1.34, -0.01], [x0 + 0.05, 1.38, 0.13], [x0 + 0.02, 1.52, 0.27], [x0, 1.59, 0.31]], 0.024, 'castLit', 6);
  c.turn([[0, 0], [0.045, 0.02], [0.05, 0.05], [0, 0.1]], 8, 'castLit', w * 0.34 + 0.03, 1.62, 0.34);
  // The board: four standing planks with a stepped foot under a rail.
  const h = [0.46, 0.54, 0.54, 0.46];
  for (let i = 0; i < 4; i++) c.board(0.15, h[i]!, 0.06, i % 2 ? 'oak' : 'amber', -0.27 + i * 0.15, 1.42 - h[i]!, 0.34, { grain: 'y', streaks: 2, edge: 0.014 });
  c.board(0.66, 0.08, 0.1, 'honey', -0.045, 1.38, 0.34, { edge: 0.018 });
  for (const s of [-1, 1]) {
    c.board(0.61, 0.06, 0.018, 'castLit', -0.045, 1.06, 0.34 + s * 0.038, { edge: 0, trim: true });
    for (let i = 0; i < 4; i++) c.stud([-0.27 + i * 0.15, 1.09, 0.34 + s * 0.047], [0, 0, s], 0.02, 'castTop');
  }
  for (const x of [-0.27, 0.18]) for (let i = 0; i < 2; i++) c.turn([[0.022, 0], [0.034, 0.03], [0.022, 0.06]], 6, 'ironDark', x, 1.45 + i * 0.055, 0.34, { trim: true });
  // The lantern.
  const [x, z] = [w * 0.34, 0.34];
  for (let i = 0; i < 6; i++) c.turn([[0.014, 0], [0.026, 0.03], [0.014, 0.06]], 5, 'ironDark', x, 1.2 + i * 0.062, z, { trim: true });
  c.turn([[0, 0], [0.145, 0], [0.13, 0.03], [0.05, 0.11], [0.03, 0.15], [0, 0.15]], 4, 'castLit', x, 1.06, z, { rot: [0, 0, 0] });
  c.board(0.21, 0.04, 0.21, 'castLit', x, 0.825, z, { edge: 0.012 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.028, 0.21, 0.028, 'castLit', x + sx * 0.085, 0.86, z + sz * 0.085, { edge: 0 });
  c.finish(g);
  bx(g, 0.15, 0.2, 0.15, glow('butter', 1.1), x, 0.862, z, 0);
  fire(g, x, 0.93, z, 0.045, 0, 3);
}

// ---- the claw cabinet ----

/** Small felt versions of the mouse, frog, cat and tankard for the room. The close-up keeps the full prize models and the moving claw. */
function clawPrizes(m: THREE.Group): void {
  for (const [body, x, y, z] of [
    ['silver', -0.22, 1.18, 0.06], ['forest', 0.11, 1.23, -0.15], ['orange', 0.62, 1.2, -0.09],
  ] as const) {
    bl(m, 0.13, body, x, y + 0.1, z, 0);
    bl(m, 0.085, 'cream', x, y + 0.1, z + 0.07, 0);
    bl(m, 0.14, body, x, y + 0.25, z, 0);
    for (const s of [-1, 1]) {
      if (body === 'orange') cy(m, 0, 0.055, 0.11, body, x + s * 0.078, y + 0.32, z, 4);
      else bl(m, 0.062, body === 'forest' ? 'cream' : body, x + s * 0.095, y + 0.35, z, 0);
      const frog = body === 'forest';
      bl(m, 0.024, 'dusk', x + s * (frog ? 0.095 : 0.05), y + (frog ? 0.36 : 0.27), z + (frog ? 0.05 : 0.11), 0);
    }
  }
  for (const [i, x] of [-0.4, -0.32, -0.08, 0.04, 0.17, 0.27, 0.57, 0.72].entries()) bl(m, 0.08, i % 2 ? 'forest' : 'orange', x, 1.23, i % 2 ? 0.1 : -0.08, 0);
}

/** The tavern claw as a carpenter's cabinet: a boarded booth with iron corners, a control ledge, a glazed case under a boarded roof, a closed back. */
function claw(m: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const W = w * 0.94;
  const D = d * 0.8;
  const [hx, hz, z0] = [W * 0.475, D / 2, -0.05];
  const front = z0 + hz;
  c.at([0, 0, z0], [0, 0, 0], 1, () => {
    c.board(W, 0.13, D + 0.04, 'chestnut', 0, 0, 0, { edge: 0.022 });
    c.board(hx * 2 - 0.06, 0.84, D - 0.06, 'walnut', 0, 0.12, 0, { edge: 0 });
    planks(c, hx * 2, 0.85, 0, 0.12, hz - 0.02, 7, ['oak', 'castleOak', 'amber'], 0.04);
    planks(c, D - 0.08, 0.85, hx - 0.02, 0.12, 0, 3, ['castleOak', 'oak'], 0.04, true);
    planks(c, D - 0.08, 0.85, -hx + 0.02, 0.12, 0, 3, ['castleOak', 'oak'], 0.04, true);
    for (const s of [-1, 1]) strap(c, hx, hz, s, 1, 0.12, 0.84, 0.09, 3);
  });
  // The back goes up in one piece behind the case, with three iron bands.
  planks(c, hx * 2, 2.0, 0, 0.12, z0 - hz + 0.02, 7, ['oak', 'castleOak'], 0.04);
  for (const y of [0.2, 1.0, 1.9]) flatBand(c, hx * 2, y, z0 - hz, -1, 5, 0.08);
  // Prize flap and token slot, in brass frames.
  for (const [x, y, fw, fh] of [[-0.5, 0.32, 0.5, 0.44], [0.51, 0.42, 0.26, 0.3]] as const) c.board(fw, fh, 0.04, 'brass', x, y, front + 0.012, { edge: 0.012 });
  c.board(0.4, 0.34, 0.03, 'dark', -0.5, 0.37, front + 0.024, { edge: 0 });
  c.board(0.38, 0.17, 0.03, 'oxblood', -0.5, 0.53, front + 0.06, { edge: 0, rot: [-0.4, 0, 0] });
  c.board(0.05, 0.16, 0.03, 'dark', 0.51, 0.49, front + 0.028, { edge: 0 });
  // The ledge with the stick and the two buttons, inside its front lip.
  c.board(W, 0.09, 0.9, 'honey', 0, 0.965, 0.02, { edge: 0.026, streaks: 3, grain: 'x' });
  c.turn([[0, 0], [0.1, 0], [0.085, 0.04], [0, 0.04]], 8, 'castLit', -0.41, 1.053, 0.35);
  c.tube([[-0.41, 1.06, 0.35], [-0.37, 1.24, 0.37]], 0.022, 'castTop', 5);
  c.turn([[0, 0], [0.06, 0.02], [0.075, 0.07], [0.05, 0.125], [0, 0.14]], 8, 'oxblood', -0.37, 1.21, 0.37);
  for (const [x, r, t] of [[0.22, 0.11, 'woad'], [0.6, 0.08, 'moss']] as const) c.turn([[0, 0], [r, 0], [r, 0.022], [r * 0.72, 0.024], [r * 0.72, 0.05], [0, 0.05]], 10, 'castLit', x, 1.053, 0.35, { tones: ['castLit', 'castLit', 'castLit', t, t] });
  // The case: four posts, a felt bed, the chute, brass rails, a boarded roof.
  c.board(1.72, 0.12, 0.59, 'wine', 0, 1.052, -0.08, { edge: 0 });
  c.turn([[0, 0], [0.16, 0], [0.15, 0.03], [0.13, 0.03], [0.125, 0.022], [0, 0.022]], 10, 'brass', -0.61, 1.17, 0.02, { tones: ['brass', 'brass', 'brass', 'dark', 'dark'] });
  for (const s of [-1, 1]) {
    c.board(0.12, 1.08, 0.12, 'oak', s * 0.87, 1.05, 0.22, { grain: 'y' });
    c.board(0.12, 1.08, 0.12, 'oak', s * 0.87, 1.05, -0.35, { grain: 'y', edge: 0 });
    c.board(0.05, 0.05, 0.5, 'brass', s * 0.79, 2.02, -0.09, { edge: 0 });
  }
  c.board(1.62, 0.05, 0.07, 'brass', 0, 1.99, 0.02, { edge: 0 });
  c.board(0.16, 0.1, 0.12, 'oxblood', -0.17, 1.955, 0.02, { edge: 0 });
  c.board(W, 0.1, D + 0.04, 'chestnut', 0, 2.115, z0 - 0.0, { edge: 0.024 });
  for (const i of [-1, 0, 1]) c.board(W * 0.97, 0.05, D * 0.31, i ? 'honey' : 'oak', 0, 2.21, z0 + i * D * 0.315, { grain: 'x', edge: 0.014, streaks: 2 });
  // Fixed carriage and three hooked fingers above the mouse.
  c.tube([[-0.17, 1.96, 0.02], [-0.17, 1.78, 0.02]], 0.016, 'castTop', 5);
  c.turn([[0, 0], [0.095, 0], [0.065, 0.09], [0, 0.09]], 8, 'brass', -0.17, 1.74, 0.02);
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + Math.PI / 6;
    c.tube([[-0.17, 1.77, 0.02], [-0.17 + 0.18 * Math.cos(a), 1.68, 0.02 + 0.18 * Math.sin(a)], [-0.17 + 0.12 * Math.cos(a), 1.57, 0.02 + 0.12 * Math.sin(a)]], 0.022, 'castTop', 5);
  }
  c.finish(m);
  bx(m, 1.64, 0.9, 0.62, matLook('navy', { rough: 0.82, opacity: 0.12 }), 0, 1.18, -0.085, 0);
  bx(m, 1.6, 0.035, 0.05, glow('butter', 1.6), 0, 2.08, 0.18, 0);
  clawPrizes(m);
}

export const SHOP_CRAFT_MODELS_2: Record<string, Build> = {
  scarecrow,
  pet_basket: petBasket,
  dice_cup: diceCup,
  stair_runner: stairRunner,
  brass_post: brassPost,
  step_block: stepBlock,
  claw_cabinet: claw,
  feast_long_table: feastLongTable,
  feast_long_bench: (g, w) => feastBench(g, w),
  market_lantern_sign: (g, w) => lanternSign(g, w),
};
