// KERMIS 25 DEC (sheet Bladen/kermis.png): THE BIG STRIPED TENT, the fair's eye-catcher at the end of the main path, and the six stalls, each with
// a shape of its own that says from every side what you do there: darts = a pointed tent open to the front with a big round board, mugs = a
// barrel-roofed cart, bowling = steps with fat pins under a slanting cloth, the bard = a round bandstand, the claw = a tall glass cabinet, prizes =
// a long tent on two masts. Footprints are the data's (3 x 2 and 4 x 2 cells, shared carnival.json); nothing stands outside them. The
// keepers are living dolls (carnivalFolk3d.ts). No rules here.
import * as THREE from 'three';
import type { CarnivalBooth } from '@pixel-hotel/shared';
import { painted } from '../nature/paint3d.ts';
import { boxFaces, cone, disc, plate, shell, type Tone, tube } from '../square/townPieces3d.ts';
import {
  ballProfile, beam, BERRY, BLUE, bulb, bulbAt, clothOf, CORAL, counter, CREAM, DARK, hem, HEMP, HONEY, IRON, keg, lineEdge, MINT, type P, PLUM, post, type Profile, ringEdge, roundCloth, Sheet, SNOW,
  STONE_LIGHT, turnedThing, type V3, wallCloth, WOOD, WOOD_DARK, WOOD_LIGHT,
} from './carnivalKit3d.ts';

const BALLS: readonly Tone[] = [CORAL, MINT, CREAM, BLUE, HONEY, PLUM];
/** A ball in a heap: the foot it rests on is never seen and is left out. */
const heapBall = (p: P, r: number, tone: Tone, x: number, y: number, z: number): THREE.Group => turnedThing(p, ballProfile(r).slice(1), x, y, z, tone, 7);
const ball = (p: P, r: number, tone: Tone, x: number, y: number, z: number, n = 7): THREE.Group => turnedThing(p, ballProfile(r), x, y, z, tone, n);

/** A turned wooden knob on a mast. */
function finial(p: P, x: number, y: number, z: number, s = 1): void {
  turnedThing(p, [[0.09 * s, 0], [0.09 * s, 0.2 * s], [0.2 * s, 0.24 * s], [0.2 * s, 0.34 * s], [0.13 * s, 0.4 * s], [0.13 * s, 0.56 * s], [0.001, 0.6 * s]], x, y, z, WOOD_LIGHT, 8, 'planks');
}

// ---------- the big tent ----------

/** Its middle (cells), its half width on the ground and its height without the knob: 5 cells wide, 3 dolls high. */
export const BIG_TENT = { x: 25.5, z: 7, r: 2.5, h: 3.9 } as const;
const STRIPES = 12;

/** The entrance looks at the main path (west, -x): half a stripe either side of it is cloth drawn aside. */
export function bigTent(p: P, snow: boolean): void {
  const { x, z, r, h } = BIG_TENT;
  const west = -Math.PI / 2;
  const slice = (Math.PI * 2) / STRIPES;
  // Two stripes are the way in.
  const a0 = west + slice;
  const a1 = west - slice + Math.PI * 2;
  const wall: Profile = [[r, 0], [r - 0.1, 1.1], [r - 0.25, 2.06]];
  roundCloth(p, wall, x, z, STRIPES - 2, [CREAM, BERRY], { a0, a1, steps: 3 });
  roundCloth(p, wall.map(([q, y]) => [q - 0.05, y] as const), x, z, STRIPES - 2, [DARK], { a0, a1, steps: 2, inside: true });
  // The roof sags like cloth between the mast and the poles.
  const roof: Profile = [[r + 0.3, 2.0], [r - 0.45, 2.42], [r - 1.25, 2.92], [0.62, 3.42], [0.14, h]];
  roundCloth(p, roof, x, z, STRIPES, [BERRY, CREAM], { a0: west - slice, a1: west - slice + Math.PI * 2, steps: 3 });
  roundCloth(p, [[r + 0.28, 1.97], [0.2, 3.2]], x, z, STRIPES, [DARK], { steps: 1, inside: true });
  hem(p, ringEdge(x, z, r + 0.27, 2.0, west - slice, west - slice + Math.PI * 2), STRIPES, [BERRY, CREAM], 0.4, 0.09, 4);
  if (snow) roundCloth(p, [[1.0, 3.17], [0.65, 3.45], [0.17, h + 0.04]], x, z, STRIPES, [SNOW], { a0: west - slice, a1: west - slice + Math.PI * 2, steps: 3 });
  finial(p, x, h - 0.06, z, 1.1);
  // The way in: two fat poles, cloth drawn aside to each, a dark inside with a ring and a warm lamp.
  const at = (a: number, q: number, y: number): V3 => [x + Math.sin(a) * q, y, z + Math.cos(a) * q];
  for (const s of [-1, 1]) {
    const pole = west + s * slice;
    beam(p, at(pole, r - 0.02, 0), at(pole, r - 0.2, 2.05), 0.16, WOOD);
    const c = new Sheet();
    const wide = [0.98, 0.86, 0.52, 0.3, 0.4, 0.46];
    const ys = [1.98, 1.7, 1.2, 0.86, 0.45, 0];
    for (let i = 0; i + 1 < ys.length; i++) for (let k = 0; k < 3; k++) {
      const q = (i0: number, t: number): V3 => at(pole - s * slice * wide[i0]! * t, r - 0.02 - 0.18 * (ys[i0]! / 2) + (t === 0 || t === 1 ? 0 : 0.07), ys[i0]!);
      const nn: V3 = [Math.sin(pole - s * slice * wide[i]! * ((k + 0.5) / 3)), 0, Math.cos(pole - s * slice * wide[i]! * ((k + 0.5) / 3))];
      c.both(q(i, k / 3), q(i, (k + 1) / 3), q(i + 1, (k + 1) / 3), q(i + 1, k / 3), nn);
    }
    c.mesh(p, CREAM);
    beam(p, at(pole + s * slice * 0.06, r + 0.03, 0.86), at(pole - s * slice * 0.33, r + 0.03, 0.86), 0.1, HONEY, 'none', 0.13);
  }
  painted(plate(p, 2 * r - 0.5, 2 * r - 1.4, DARK, x, 0.012, z, 'y'), 'none');
  painted(tube(p, 1.0, 1.05, 0.26, CORAL, x + 0.5, 0, z, 14), 'none');
  const top = painted(disc(p, 1.0, CREAM, x + 0.5, 0.26, z, 14), 'none');
  top.rotation.x = -Math.PI / 2;
  ball(p, 0.36, BLUE, x + 0.3, 0.26, z + 0.1, 10);
  for (const [dx, dz] of [[-1.35, -0.7], [-1.35, 0.7]] as const) ball(p, 0.13, bulb(), x + dx, 1.62, z + dz, 6);
  // Ropes to pegs, not across the way in; a patch in the cloth like on the sheet.
  for (let k = 0; k < STRIPES; k++) {
    const a = west + slice * (k + 0.5) + slice;
    if (k > STRIPES - 4) continue;
    beam(p, at(a, r + 0.3, 1.96), at(a, r + 0.95, 0.1), 0.035, WOOD_DARK, 'none');
    beam(p, at(a, r + 0.88, 0), at(a, r + 1.02, 0.3), 0.1, WOOD_LIGHT);
  }
  const patch = new Sheet();
  const pa = 0.42;
  for (let k = 0; k < 2; k++) {
    const [a, b] = [pa + k * 0.13, pa + (k + 1) * 0.13];
    patch.quad(at(a, r - 0.02, 0.55), at(b, r - 0.02, 0.5), at(b, r - 0.055, 1.06), at(a, r - 0.055, 1.02), [Math.sin(a), 0, Math.cos(a)]);
  }
  patch.mesh(p, MINT);
  // Warm bulbs under the hem, seen from the whole field.
  for (let k = 0; k < STRIPES * 2; k++) {
    const q = at(west + (slice * k) / 2, r + 0.42, 2.06);
    bulbAt(p, ...q);
  }
}

// ---------- the stalls (local frame: x 0 to 3, z 0 to 2, the front at +z) ----------

/** THE DARTS: a pointed tent, open to the front, with the big round board on its back wall and bright balls to aim at. */
function dartsStall(p: P, a: Tone, c: Tone, snow: boolean): void {
  const [ridge, eave] = [2.95, 1.8];
  const slope = (x: number): number => ridge - (Math.abs(x - 1.5) / 1.5) * (ridge - eave);
  for (const [x, z] of [[0.12, 0.14], [2.88, 0.14], [0.12, 1.86], [2.88, 1.86]] as const) post(p, x, z, 1.78, 0.17);
  // The two slopes in stripes from front to back.
  [a, c].forEach((tone, ti) => {
    const sh = new Sheet();
    for (let k = 0; k < 5; k++) {
      if (k % 2 !== ti) continue;
      const [z0, z1] = [-0.08 + k * 0.43, -0.08 + (k + 1) * 0.43];
      for (const s of [-1, 1]) sh.quad([1.5, ridge, z0], [1.5, ridge, z1], [1.5 + s * 1.62, eave - 0.09, z1], [1.5 + s * 1.62, eave - 0.09, z0], [s * 0.6, 0.8, 0]);
    }
    sh.mesh(p, tone);
  });
  for (const s of [-1, 1]) hem(p, s < 0 ? lineEdge(-0.12, -0.08, -0.12, 2.07, eave - 0.08) : lineEdge(3.12, 2.07, 3.12, -0.08, eave - 0.08), 5, [a, c], 0.26, s < 0 ? -0.06 : -0.06);
  // Front: the peak with a wavy lower edge; back: the whole wall.
  wallCloth(p, lineEdge(0, 2.02, 3, 2.02, 0), 6, [c, a], 1.98, (u) => Math.max(1.99, slope(u * 3) - 0.02));
  hem(p, lineEdge(0, 1.99, 3, 1.99, 2.0), 6, [c, a], 0.27, 0.06);
  wallCloth(p, lineEdge(0.05, 0.14, 2.95, 0.14, 0), 6, [a, c], 0, (u) => slope(0.05 + u * 2.9) - 0.03);
  for (const x of [0.1, 2.9]) wallCloth(p, lineEdge(x, 0.14, x, 1.86, 0), 3, [c, a], 0, () => 0.95);
  beam(p, [1.5, ridge + 0.02, -0.16], [1.5, ridge + 0.02, 2.16], 0.12, WOOD);
  if (snow) beam(p, [1.5, ridge + 0.1, -0.14], [1.5, ridge + 0.1, 2.14], 0.16, SNOW, 'none', 0.07);
  for (const z of [-0.18, 2.2]) ball(p, 0.11, WOOD_LIGHT, 1.5, ridge - 0.08, z);
  // The board: thick, straw-pale and red rings.
  for (const [r, z, tone] of [[0.62, 0.3, WOOD], [0.54, 0.325, CREAM], [0.38, 0.345, CORAL], [0.24, 0.365, CREAM], [0.11, 0.385, BLUE]] as const) disc(p, r, tone, 1.5, 1.42, z, 18);
  const rim = painted(tube(p, 0.62, 0.62, 0.14, WOOD_DARK, 0, 0, 0, 18), 'planks');
  rim.rotation.x = Math.PI / 2;
  rim.position.set(1.5, 1.42, 0.23);
  [[0.45, 1.75, 0], [0.55, 1.3, 1], [2.5, 1.7, 3], [2.42, 1.25, 4]].forEach(([x, y, k]) => ball(p, 0.17, BALLS[k!]!, x!, y! - 0.17, 0.34));
  counter(p, 1.5, 1.62, 2.7, 0.5, 0.82, a);
  // Three fat darts lie ready.
  for (const x of [0.55, 0.85, 1.15]) {
    beam(p, [x, 0.87, 1.76], [x, 0.87, 1.5], 0.06, IRON, 'none');
    beam(p, [x, 0.88, 1.52], [x, 0.88, 1.4], 0.13, CORAL, 'none', 0.03);
  }
  keg(p, 2.45, 1.62, 0.14, 0.3, WOOD, 0.82);
}

/** THE MUG TOWER: a cart under a round barrel roof, big wheels at its ends, a pyramid of fat mugs on the counter. */
function mugStall(p: P, a: Tone, c: Tone, snow: boolean): void {
  const N = 8;
  const arc = (k: number, lift = 0): [number, number] => {
    const t = (k / N) * Math.PI;
    return [1 - Math.cos(t) * (1.08 + lift), 1.92 + Math.sin(t) * (0.86 + lift)];
  };
  const roof = (tone: Tone, x0: number, x1: number, lift: number, from = 0, to = N): void => {
    const sh = new Sheet();
    for (let k = from; k < to; k++) {
      const n = (i: number): V3 => [0, Math.sin((i / N) * Math.PI), -Math.cos((i / N) * Math.PI)];
      const [q, r] = [arc(k, lift), arc(k + 1, lift)];
      sh.quad([x0, q[1], q[0]], [x1, q[1], q[0]], [x1, r[1], r[0]], [x0, r[1], r[0]], [n(k), n(k), n(k + 1), n(k + 1)]);
    }
    sh.mesh(p, tone);
  };
  const w = 3.1 / 5;
  for (let k = 0; k < 5; k++) roof(k % 2 ? c : a, -0.05 + k * w, -0.05 + (k + 1) * w, 0);
  if (snow) roof(SNOW, 0.02, 2.98, 0.035, 3, 5);
  hem(p, lineEdge(-0.05, 2.06, 3.05, 2.06, 1.94), 5, [a, c], 0.28, 0.07);
  hem(p, lineEdge(3.05, -0.06, -0.05, -0.06, 1.94), 5, [a, c], 0.28, 0.07);
  // The round ends: boards under the bow.
  for (const [x, s] of [[0.02, -1], [2.98, 1]] as const) {
    const sh = new Sheet();
    for (let k = 0; k < N; k++) {
      const [q, r] = [arc(k), arc(k + 1)];
      sh.both([x, 1.9, q[0]], [x, 1.9, r[0]], [x, r[1] - 0.02, r[0]], [x, q[1] - 0.02, q[0]], [s, 0, 0]);
    }
    sh.mesh(p, CREAM);
    beam(p, [x, 1.9, 0], [x, 1.9, 2], 0.12, WOOD);
  }
  for (const [x, z] of [[0.12, 0.14], [2.88, 0.14], [0.12, 1.82], [2.88, 1.82]] as const) post(p, x, z, 1.85, 0.16, WOOD, 0.1);
  // The cart's body: a boarded box, a back wall with a shelf of kegs, wheels on both ends.
  painted(shell(p, 2.86, 0.62, 1.5, a, 1.5, 0.26, 0.98), 'planks');
  painted(shell(p, 2.7, 1.1, 0.1, WOOD, 1.5, 0.84, 0.16), 'planks');
  counter(p, 1.5, 1.6, 2.86, 0.6, 0.86, a);
  for (const [x, s] of [[-0.02, -1], [3.02, 1]] as const) {
    const g = new THREE.Group();
    g.position.set(x, 0.42, 1);
    g.rotation.y = (s * Math.PI) / 2;
    p.add(g);
    painted(tube(g, 0.42, 0.42, 0.1, WOOD_DARK, 0, 0, 0, 14), 'planks').rotation.x = Math.PI / 2;
    disc(g, 0.42, WOOD_DARK, 0, 0, 0.05, 14);
    disc(g, 0.33, DARK, 0, 0, 0.056, 14);
    for (let k = 0; k < 4; k++) {
      const m = plate(g, 0.07, 0.68, WOOD_LIGHT, 0, 0, 0.062);
      m.position.y = 0;
      m.rotation.z = (k * Math.PI) / 4;
    }
    disc(g, 0.1, IRON, 0, 0, 0.075, 8);
  }
  const mug = (x: number, y: number, z: number, tone: Tone): void => {
    turnedThing(p, [[0.15, 0], [0.165, 0.27], [0.12, 0.27], [0.1, 0.22], [0.001, 0.22]], x, y, z, tone, 7, 'planks');
    roundCloth(p, [[0.166, y + 0.05], [0.17, y + 0.1]], x, z, 7, [IRON], { steps: 1 });
    painted(shell(p, 0.05, 0.18, 0.1, tone, x + 0.19, y + 0.05, z), 'planks');
  };
  [[0.75, 1.15, 1.55, 1.95], [0.95, 1.35, 1.75], [1.15, 1.55], [1.35]].forEach((row, lv) => row.forEach((x, i) => mug(x, 0.86 + lv * 0.275, 1.62, (lv + i) % 2 ? WOOD_LIGHT : WOOD)));
}

/** THE BOWLING: steps with fat white pins under a cloth that slants up to the front, a fence of logs, three little barrels to roll. */
function bowlingStall(p: P, a: Tone, c: Tone, snow: boolean): void {
  for (const [x, h] of [[0.1, 2.0], [2.9, 2.0]] as const) post(p, x, 0.14, h, 0.17);
  for (const x of [0.1, 2.9]) post(p, x, 1.6, 2.38, 0.17);
  const y = (z: number): number => 2.02 + ((z + 0.1) / 1.95) * 0.6 - Math.sin(((z + 0.1) / 1.95) * Math.PI) * 0.1;
  [a, c].forEach((tone, ti) => {
    const sh = new Sheet();
    for (let k = 0; k < 7; k++) {
      if (k % 2 !== ti) continue;
      const [x0, x1] = [-0.1 + (k * 3.2) / 7, -0.1 + ((k + 1) * 3.2) / 7];
      for (let i = 0; i < 4; i++) {
        const [z0, z1] = [-0.1 + i * 0.49, -0.1 + (i + 1) * 0.49];
        sh.quad([x0, y(z0), z0], [x1, y(z0), z0], [x1, y(z1), z1], [x0, y(z1), z1], [0, 1, -0.3]);
        sh.quad([x0, y(z0) - 0.03, z0], [x1, y(z0) - 0.03, z0], [x1, y(z1) - 0.03, z1], [x0, y(z1) - 0.03, z1], [0, -1, 0.3]);
      }
    }
    sh.mesh(p, tone);
  });
  hem(p, lineEdge(-0.1, 1.86, 3.1, 1.86, y(1.86)), 7, [a, c], 0.28, 0.06);
  hem(p, lineEdge(3.1, -0.1, -0.1, -0.1, y(-0.1)), 7, [a, c], 0.26, 0.06);
  if (snow) boxFaces(p, 3.16, 0.05, 0.3, SNOW, 1.5, y(0) - 0.01, 0.02, [0, 1, 2, 4, 5]);
  // Three steps down to the front, a boarded back.
  for (const [z, d, h] of [[0.4, 0.44, 1.12], [0.8, 0.44, 0.8], [1.2, 0.44, 0.48]] as const) painted(shell(p, 2.5, h, d, z === 0.8 ? WOOD : WOOD_LIGHT, 1.35, 0, z), 'planks');
  painted(shell(p, 2.9, 1.5, 0.1, WOOD, 1.5, 0, 0.14), 'planks');
  const pin: Profile = [[0.09, 0], [0.15, 0.14], [0.13, 0.26], [0.06, 0.38], [0.085, 0.47], [0.06, 0.55], [0.001, 0.57]];
  const pins = (z: number, h: number, xs: readonly number[]): void => xs.forEach((x) => {
    turnedThing(p, pin, x, h, z, CREAM, 6);
    roundCloth(p, [[0.09, h + 0.34], [0.084, h + 0.4]], x, z, 6, [CORAL], { steps: 1 });
  });
  pins(0.4, 1.12, [0.45, 0.95, 1.45, 1.95]);
  pins(0.8, 0.8, [0.7, 1.2, 1.7]);
  pins(1.2, 0.48, [0.95, 1.45]);
  // Log kerbs and the barrels on the front plank.
  painted(shell(p, 2.9, 0.34, 0.3, a, 1.5, 0, 1.72), 'planks');
  painted(boxFaces(p, 2.96, 0.08, 0.36, WOOD_LIGHT, 1.5, 0.34, 1.72, [0, 1, 2, 4, 5]), 'planks');
  for (const x of [0.4, 0.95, 1.5]) {
    const g = new THREE.Group();
    g.position.set(x + 0.2, 0.57, 1.72);
    g.rotation.z = Math.PI / 2;
    p.add(g);
    keg(g, 0, 0, 0.15, 0.36);
  }
}

/** THE BARD: a round bandstand, two steps up, six turned posts and a round peaked roof; drums and a chest beside it. */
function bardStall(p: P, a: Tone, c: Tone, snow: boolean): void {
  const [x, z] = [1.5, 1];
  roundCloth(p, [[1.0, 0], [1.0, 0.24]], x, z, 12, [WOOD], { steps: 1 });
  roundCloth(p, [[1.02, 0.2], [1.02, 0.3], [0.001, 0.3]], x, z, 12, [WOOD_LIGHT], { steps: 1 });
  for (let k = 0; k < 6; k++) {
    const q = Math.PI / 6 + (k * Math.PI) / 3;
    const [px, pz] = [x + Math.sin(q) * 0.88, z + Math.cos(q) * 0.88];
    turnedThing(p, [[0.09, 0], [0.09, 0.2], [0.055, 0.3], [0.055, 1.5], [0.09, 1.6], [0.09, 1.72]], px, 0.3, pz, CREAM, 6);
    // A rail between the posts, open to the front.
    if (k === 5) continue;
    const r = q + Math.PI / 3;
    beam(p, [px, 0.75, pz], [x + Math.sin(r) * 0.88, 0.75, z + Math.cos(r) * 0.88], 0.08, a, 'none');
  }
  roundCloth(p, [[1.16, 1.98], [0.8, 2.2], [0.42, 2.58], [0.1, 3.02]], x, z, 12, [a, c], { steps: 2 });
  roundCloth(p, [[1.14, 1.95], [0.1, 2.5]], x, z, 12, [DARK], { steps: 1, inside: true });
  hem(p, ringEdge(x, z, 1.13, 1.98), 12, [a, c], 0.26, 0.06, 3);
  if (snow) roundCloth(p, [[0.46, 2.57], [0.13, 3.05]], x, z, 12, [SNOW], { steps: 2 });
  finial(p, x, 2.98, z, 0.6);
  // The drums on the ground at its left, a big one and a little one; a stool of a keg at its right.
  for (const [dx, dz, r, h] of [[0.36, 1.62, 0.28, 0.5], [0.3, 0.4, 0.22, 0.66]] as const) {
    turnedThing(p, [[r, 0], [r * 1.06, h / 2], [r, h], [0.001, h]], dx, 0, dz, CORAL, 10);
    for (const y of [0, h - 0.08]) roundCloth(p, [[r * 1.08, y], [r * 1.08, y + 0.09], [r * 0.9, y + 0.09]], dx, dz, 10, [CREAM], { steps: 1 });
  }
  keg(p, 2.72, 1.68, 0.22, 0.5);
  keg(p, 2.7, 0.34, 0.25, 0.6, WOOD_DARK);
}

/** THE CLAW (28 Dec: a prize bin, no arcade box): old oak with iron straps, a forged claw on a hemp rope over a heap of balls, a rope winch on its side, a crank; glass panes = their own mesh. */
export const CLAW_GLASS = { x: 1.12, z: 1, w: 1.5, d: 1.36, y0: 0.86, y1: 2.28 } as const;
function clawStall(p: P, a: Tone, snow: boolean): void {
  const { x, z, w, d, y0, y1 } = CLAW_GLASS;
  painted(shell(p, w + 0.2, 0.16, d + 0.2, WOOD_DARK, x, 0, z), 'planks');
  painted(shell(p, w + 0.06, y0 - 0.16, d + 0.06, WOOD, x, 0.16, z), 'planks');
  for (const y of [0.24, 0.68]) shell(p, w + 0.1, 0.07, d + 0.1, IRON, x, y, z);
  painted(boxFaces(p, w + 0.2, 0.1, d + 0.2, WOOD, x, y0 - 0.06, z, [0, 1, 2, 3, 4, 5]), 'planks');
  for (const s of [-1, 1]) for (const q of [-1, 1]) painted(boxFaces(p, 0.13, y1 - y0, 0.13, WOOD_DARK, x + s * (w / 2 - 0.02), y0, z + q * (d / 2 - 0.02), [0, 1, 4, 5]), 'planks');
  painted(shell(p, w + 0.26, 0.24, d + 0.26, WOOD_DARK, x, y1, z), 'planks');
  painted(boxFaces(p, w + 0.1, 0.05, d + 0.1, DARK, x, y1 - 0.05, z, [3]), 'none');
  // A round hipped cap with a knob.
  const cap = new THREE.Group();
  cap.position.set(x, y1 + 0.24, z);
  p.add(cap);
  roundCloth(cap, [[1.08, 0], [0.92, 0.2], [0.52, 0.36], [0.001, 0.42]], 0, 0, 4, [snow ? SNOW : a], { steps: 1, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 });
  ball(p, 0.13, IRON, x, y1 + 0.6, z);
  // The heap and the claw.
  [[-0.45, -0.4, 0], [-0.15, -0.42, 1], [0.18, -0.4, 2], [0.48, -0.38, 3], [-0.48, -0.08, 4], [0.47, -0.06, 1], [-0.46, 0.25, 3], [-0.14, 0.24, 2], [0.18, 0.26, 4], [0.48, 0.28, 5], [-0.3, 0.45, 0], [0.32, 0.46, 1]].forEach(([dx, dz, k]) => heapBall(p, 0.17, BALLS[k!]!, x + dx!, y0, z + dz!));
  [[-0.3, -0.24, 2], [0.04, -0.24, 0], [0.32, -0.2, 1], [-0.28, 0.12, 1], [0.05, 0.1, 3]].forEach(([dx, dz, k]) => heapBall(p, 0.17, BALLS[k!]!, x + dx!, y0 + 0.25, z + dz!));
  tube(p, 0.035, 0.035, 0.44, HEMP, x + 0.05, y1 - 0.44, z, 5);
  // The winch: a drum of rope on two arms at the right side, its rope up over the head.
  const wx = x + w / 2 + 0.2;
  for (const s of [-1, 1]) beam(p, [x + w / 2, 0.98, z + s * 0.28], [wx + 0.08, 0.98, z + s * 0.28], 0.08, WOOD_DARK);
  beam(p, [wx, 0.98, z - 0.34], [wx, 0.98, z + 0.34], 0.09, WOOD_LIGHT);
  beam(p, [wx, 0.98, z - 0.18], [wx, 0.98, z + 0.18], 0.2, HEMP, 'none');
  beam(p, [wx + 0.02, 1.04, z], [wx - 0.04, y1 + 0.26, z], 0.045, HEMP, 'none');
  beam(p, [wx - 0.04, y1 + 0.26, z], [x + 0.05, y1 + 0.5, z], 0.045, HEMP, 'none');
  beam(p, [wx, 0.98, z + 0.34], [wx, 1.2, z + 0.34], 0.05, IRON, 'none');
  turnedThing(p, [[0.05, 0], [0.14, 0.05], [0.14, 0.13], [0.05, 0.17]], x + 0.05, y1 - 0.58, z, IRON, 8);
  for (let k = 0; k < 3; k++) {
    const q = (k * Math.PI * 2) / 3 + 0.4;
    const at = (r: number, y: number): V3 => [x + 0.05 + Math.sin(q) * r, y, z + Math.cos(q) * r];
    beam(p, at(0.1, y1 - 0.5), at(0.24, y1 - 0.68), 0.05, IRON, 'none');
    beam(p, at(0.24, y1 - 0.66), at(0.11, y1 - 0.86), 0.05, IRON, 'none');
  }
  // The crank on its front, the chute, a little counter at the side with a keg of balls.
  beam(p, [x + 0.35, 0.56, z + d / 2], [x + 0.35, 0.56, z + d / 2 + 0.24], 0.09, IRON, 'none');
  beam(p, [x + 0.35, 0.56, z + d / 2 + 0.22], [x + 0.55, 0.7, z + d / 2 + 0.22], 0.08, WOOD_LIGHT);
  painted(shell(p, 0.46, 0.34, 0.06, DARK, x - 0.32, 0.26, z + d / 2 + 0.03), 'none');
  counter(p, 2.46, 1.68, 0.96, 0.44, 0.8, a);
  ball(p, 0.14, MINT, 2.3, 0.8, 1.68);
  ball(p, 0.11, CORAL, 2.62, 0.8, 1.7);
  keg(p, 2.72, 0.32, 0.24, 0.56);
  for (const [dx, k] of [[-0.08, 1], [0.09, 2]] as const) ball(p, 0.12, BALLS[k]!, 2.72 + dx, 0.5, 0.32, 6);
}

/** THE PRIZES (4 x 2): a long tent on two masts, open to the front, with steps full of toys; the toys are plain shapes. */
export function prizeTent(p: P, a: Tone, c: Tone, snow: boolean): void {
  const [z, eave, top] = [1, 1.86, 2.95];
  const masts = [1.02, 2.98] as const;
  const prof: Profile = [[1.08, eave], [0.72, 2.12], [0.36, 2.48], [0.07, top]];
  // Round ends, a straight middle whose ridge sags between the masts.
  roundCloth(p, prof, masts[0], z, 6, [a, c], { a0: Math.PI, a1: Math.PI * 2, steps: 2 });
  roundCloth(p, prof, masts[1], z, 6, [c, a], { a0: 0, a1: Math.PI, steps: 2 });
  const mid = 4;
  const w = (masts[1] - masts[0]) / mid;
  [a, c].forEach((tone, ti) => {
    const sh = new Sheet();
    for (let k = 0; k < mid; k++) {
      if (k % 2 !== ti) continue;
      for (const s of [-1, 1]) for (let i = 0; i + 1 < prof.length; i++) {
        const sag = (x: number, j: number): number => prof[j]![1] - (j === prof.length - 1 ? Math.sin(((x - masts[0]) / (masts[1] - masts[0])) * Math.PI) * 0.34 : j === prof.length - 2 ? Math.sin(((x - masts[0]) / (masts[1] - masts[0])) * Math.PI) * 0.1 : 0);
        const [x0, x1] = [masts[0] + k * w, masts[0] + (k + 1) * w];
        // The two sides meet on the ridge.
        const out = (j: number): number => z + s * (j === prof.length - 1 ? 0 : prof[j]![0]);
        sh.quad([x0, sag(x0, i), out(i)], [x1, sag(x1, i), out(i)], [x1, sag(x1, i + 1), out(i + 1)], [x0, sag(x0, i + 1), out(i + 1)], [0, 0.7, s * 0.7]);
      }
    }
    sh.mesh(p, tone);
  });
  hem(p, ringEdge(masts[0], z, 1.06, eave, Math.PI, Math.PI * 2), 6, [a, c], 0.26, 0.06);
  hem(p, ringEdge(masts[1], z, 1.06, eave, 0, Math.PI), 6, [c, a], 0.26, 0.06);
  hem(p, lineEdge(masts[0], z + 1.06, masts[1], z + 1.06, eave), mid, [a, c], 0.26, 0.06);
  hem(p, lineEdge(masts[1], z - 1.06, masts[0], z - 1.06, eave), mid, [a, c], 0.26, 0.06);
  // Walls round the back and the ends.
  roundCloth(p, [[0.98, 0], [0.94, eave]], masts[0], z, 4, [c, a], { a0: Math.PI, a1: Math.PI * 1.75, steps: 2 });
  roundCloth(p, [[0.98, 0], [0.94, eave]], masts[1], z, 4, [a, c], { a0: Math.PI * 0.25, a1: Math.PI, steps: 2 });
  for (const m of masts) roundCloth(p, [[0.94, 0], [0.9, eave]], m, z, 3, [DARK], m < 2 ? { a0: Math.PI, a1: Math.PI * 1.75, inside: true } : { a0: Math.PI * 0.25, a1: Math.PI, inside: true });
  wallCloth(p, lineEdge(masts[1], z - 0.96, masts[0], z - 0.96, 0), mid, [c, a], 0, () => eave);
  for (const x of [0.36, 3.64]) post(p, x, 1.68, 1.86, 0.15);
  masts.forEach((x, i) => {
    if (snow) roundCloth(p, [[0.39, 2.48], [0.1, top + 0.03]], x, z, 6, [SNOW], { steps: 2, a0: i === 0 ? Math.PI : 0, a1: i === 0 ? Math.PI * 2 : Math.PI });
    finial(p, x, top - 0.05, z, 0.62);
  });
  // The steps with toys, then the counter.
  for (const [dz, d, h, w] of [[0.36, 0.36, 1.12, 2.3], [0.68, 0.32, 0.8, 2.7]] as const) painted(shell(p, w, h, d, h > 1 ? BLUE : MINT, 2, 0, dz), 'planks');
  counter(p, 2, 1.6, 3.1, 0.48, 0.82, a);
  bunny(p, 1.25, 1.12, 0.38, CREAM);
  ball(p, 0.2, CORAL, 1.85, 1.12, 0.38, 9);
  bunny(p, 2.45, 1.12, 0.38, PLUM);
  ball(p, 0.17, MINT, 3.0, 1.12, 0.38, 9);
  painted(shell(p, 0.26, 0.26, 0.26, CORAL, 0.95, 0.8, 0.68), 'none');
  ball(p, 0.15, HONEY, 1.42, 0.8, 0.68, 8);
  painted(cone(p, 0.2, 0.34, BLUE, 2.75, 0.8, 0.68, 8), 'none');
  ball(p, 0.16, CREAM, 3.15, 0.8, 0.68, 8);
  // Wrapped parcels on the counter: a surprise.
  for (const [x, s, wrap, tie] of [[0.85, 0.3, BLUE, CREAM], [1.25, 0.22, CORAL, CREAM], [2.95, 0.32, PLUM, HONEY]] as const) {
    painted(shell(p, s, s * 0.86, s, wrap, x, 0.82, 1.6), 'none');
    painted(shell(p, s + 0.02, s * 0.86 + 0.012, 0.07, tie, x, 0.82, 1.6), 'none');
    painted(shell(p, 0.07, s * 0.86 + 0.012, s + 0.02, tie, x, 0.82, 1.6), 'none');
  }
}

/** A plush rabbit, sitting. */
function bunny(p: P, x: number, y: number, z: number, tone: Tone): void {
  turnedThing(p, [[0.1, 0], [0.17, 0.1], [0.14, 0.24], [0.08, 0.3]], x, y, z, tone, 8);
  turnedThing(p, ballProfile(0.14), x, y + 0.24, z + 0.02, tone, 8);
  for (const s of [-1, 1]) {
    const ear = turnedThing(p, [[0.03, 0], [0.05, 0.12], [0.03, 0.24], [0.001, 0.27]], x + s * 0.06, y + 0.46, z, tone, 5);
    ear.rotation.z = -s * 0.22;
    plate(p, 0.035, 0.045, 'outline', x + s * 0.05, y + 0.38, z + 0.158);
  }
}

/** A stall on its footprint; one that is still setting up is covered with a plain cloth. */
export function stall(root: P, b: CarnivalBooth, snow: boolean): void {
  const g = new THREE.Group();
  g.position.set(b.col, 0, b.row);
  root.add(g);
  const [a, c] = [clothOf(b.tent[0]), clothOf(b.tent[1])];
  if (!b.open) {
    painted(shell(g, 2.6, 0.95, 1.5, STONE_LIGHT, 1.5, 0, 1), 'none');
    for (const x of [0.2, 2.8]) post(g, x, 1, 1.7);
    return;
  }
  if (b.game === 'darts') dartsStall(g, a, c, snow);
  else if (b.game === 'mug_tower') mugStall(g, a, c, snow);
  else if (b.game === 'bowling') bowlingStall(g, a, c, snow);
  else if (b.game === 'bard_beat') bardStall(g, a, c, snow);
  else clawStall(g, a, snow);
}

/** Where a stall's keeper stands (local cells) and how high. */
export const KEEPER_AT: Readonly<Record<CarnivalBooth['game'], readonly [number, number, number]>> = {
  darts: [2.2, 1.0, 0], mug_tower: [2.35, 0.95, 0], bowling: [2.72, 1.25, 0], bard_beat: [1.5, 1.3, 0.3], claw: [2.45, 1.1, 0],
};
