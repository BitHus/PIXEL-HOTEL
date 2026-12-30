// THE MINE AND THE CRYPT IN THE PARK'S WOOD (owner 30 Dec 2026: "those entrances in your block world have to go"). Until then they were two holes
// in the player's land; now each has a door in the wood you walk to: the MINE in the rock above the ore glade (timber sets, rails, a cart of ore, a warm lantern), the CRYPT
// at the end of a side path (a mossy stone arch, steps into the dark, cold lanterns, graves and a bare tree). No boards and no words: the
// shape and the things beside it say what it is (sheet Bladen/ingang.png, without its signs). Where they stand and what they block:
// shared/data/woods.json `ways` and `solid`. Models only; what a tap does is parkWood3d.ts.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { WOODS, type WoodsWay } from '@pixel-hotel/shared';
import { BARK, trunk } from '../nature/foliage.ts';
import { addWood, type TriMesh, woodHash } from '../outdoors/woodlandKit.ts';
import type { WoodsLight } from './woodsLights.ts';
import { mixCol, pushGeo } from './woodsModels.ts';

type V3 = readonly [number, number, number];
const INK = mixCol('ink', 'night', 0.4);
const STONE = [mixCol('slate', 'steel', 0.12), mixCol('slate', 'steel', 0.5), mixCol('slate', 'steel', 0.95)] as const;
const MASON = [mixCol('slate', 'steel', 0.6), mixCol('steel', 'silver', 0.12), mixCol('steel', 'silver', 0.38)] as const;
const MOSS = mixCol('forest', 'green', 0.55);
const WOOD = [mixCol('walnut', 'oak', 0.3), mixCol('walnut', 'oak', 0.75), mixCol('oak', 'tan', 0.3)] as const;
const IRON = [mixCol('ink', 'slate', 0.55), mixCol('slate', 'steel', 0.35)] as const;
const COPPER = mixCol('orange', 'tan', 0.25);
const CRYSTAL = mixCol('sky', 'cyan', 0.5);

/** Builds into `t` round one door: local cells, y up, +z = out towards you. */
function maker(t: TriMesh, at: { x: number; y: number }) {
  const home = new THREE.Matrix4().makeTranslation(at.x, 0, at.y);
  const m = (p: V3, r: V3 = [0, 0, 0]): THREE.Matrix4 =>
    home.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')), new THREE.Vector3(1, 1, 1)));
  /** Light on top, dark below, a tone of its own; moss on the top of some. */
  const tone = (list: readonly THREE.Color[], seed: number, moss: number, dark: number) => {
    const own = 0.9 + 0.16 * woodHash(seed, 3, 7);
    const green = woodHash(seed, 5, 2) < moss;
    return (mid: THREE.Vector3, n: THREE.Vector3, i: number): THREE.Color => {
      const c = (n.y > 0.45 ? list[2]! : n.y > -0.2 ? list[1]! : list[0]!).clone();
      if (green && n.y > 0.4) c.lerp(MOSS, 0.55 + 0.35 * woodHash(i, seed, 4));
      c.multiplyScalar(own * (0.93 + 0.14 * woodHash(Math.round(n.x * 9), Math.round(n.z * 9), seed)) * (mid.y < 0.35 ? 0.86 : 1));
      return dark > 0 ? c.lerp(INK, dark) : c;
    };
  };
  /** A hewn block: a box with cut edges, no two alike. */
  const block = (p: V3, s: V3, seed: number, o: { list?: readonly THREE.Color[]; r?: V3; moss?: number; dark?: number; cut?: number } = {}): void => {
    const cut = o.cut ?? Math.min(0.06, Math.min(...s) * 0.2);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < 8; k++) {
      const sg = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1] as const;
      const c = sg.map((g, a) => g * (s[a]! / 2 - cut * 0.5 * woodHash(seed, k, a + 11)));
      for (let a = 0; a < 3; a++) pts.push(new THREE.Vector3(...(c.map((v, b) => (b === a ? v : v - sg[b]! * cut)) as [number, number, number])));
    }
    const g = new ConvexGeometry(pts);
    pushGeo(t, g, m(p, o.r), tone(o.list ?? MASON, seed, o.moss ?? 0, o.dark ?? 0), true);
    g.dispose();
  };
  /** A lump of broken rock about s wide, high and deep. */
  const crag = (p: V3, s: V3, seed: number, o: { list?: readonly THREE.Color[]; moss?: number; yaw?: number } = {}): void => {
    const pts = Array.from({ length: 26 }, (_v, k) => {
      const a = k * 2.4 + woodHash(seed, k, 1) * 0.8;
      const y = -1 + (2 * (k + 0.5)) / 26;
      const r = Math.min(1, Math.sqrt(1 - y * y) * 1.25) * (0.8 + 0.26 * woodHash(seed, k, 2));
      return new THREE.Vector3((Math.cos(a) * r * s[0]) / 2, (Math.max(-1, Math.min(1, y * 1.15)) * s[1]) / 2, (Math.sin(a) * r * s[2]) / 2);
    });
    const g = new ConvexGeometry(pts);
    pushGeo(t, g, m(p, [0, o.yaw ?? seed * 1.7, 0]), tone(o.list ?? STONE, seed, o.moss ?? 0.35, 0), true);
    g.dispose();
  };
  const plain = (geo: THREE.BufferGeometry, p: V3, c: THREE.Color, r?: V3): void => {
    pushGeo(t, geo, m(p, r), (_mid, n) => c.clone().multiplyScalar(n.y > 0.4 ? 1.12 : n.y < -0.3 ? 0.75 : 1), true);
    geo.dispose();
  };
  return { block, crag, plain };
}

/** THE MINE: a rock face with a timbered mouth, rails running out of it, a cart of ore. */
export function addMineDoor(t: TriMesh): void {
  const { block, crag, plain } = maker(t, WOODS.ways.mine);
  // The rock: high flanks, a brow over the mouth, a back that is as good to look at.
  const rocks: readonly (readonly [V3, V3])[] = [
    [[-2.45, 1.15, -0.55], [1.7, 2.9, 1.7]], [[-3.5, 0.7, -0.75], [1.6, 2.0, 1.7]], [[2.5, 1.2, -0.6], [1.7, 3.1, 1.8]], [[3.5, 0.75, -0.9], [1.6, 2.1, 1.7]],
    [[-1.5, 3.25, -0.95], [1.9, 1.35, 1.7]], [[0.1, 3.6, -1.0], [2.1, 1.6, 1.8]], [[1.6, 3.35, -1.05], [1.8, 1.4, 1.7]],
    [[-2.9, 1.5, -2.2], [2.0, 3.0, 2.0]], [[2.9, 1.5, -2.3], [2.0, 3.2, 2.0]], [[-1.3, 3.5, -2.3], [2.2, 1.5, 1.9]], [[0.9, 3.75, -2.4], [2.3, 1.7, 1.9]],
    [[-1.7, 1.4, -3.55], [2.3, 3.2, 1.5]], [[0.2, 1.6, -3.7], [2.4, 3.9, 1.5]], [[1.9, 1.3, -3.55], [2.1, 3.1, 1.5]], [[-3.4, 0.6, -3.1], [1.6, 1.8, 1.7]], [[3.5, 0.6, -3.1], [1.6, 1.8, 1.7]],
    [[-1.0, 3.2, -1.65], [2.2, 1.35, 1.9]], [[1.1, 3.25, -1.7], [2.2, 1.35, 1.9]], [[-2.1, 2.6, -1.6], [1.5, 1.7, 2.2]], [[2.1, 2.7, -1.6], [1.5, 1.7, 2.2]], [[-1.1, 3.0, -3.0], [2.2, 1.5, 1.4]], [[1.1, 3.0, -3.0], [2.2, 1.5, 1.4]],
    [[-2.7, 0.3, 0.45], [0.9, 0.8, 0.75]], [[-3.2, 0.2, 0.3], [0.6, 0.5, 0.6]], [[2.75, 0.3, 0.45], [0.9, 0.85, 0.75]], [[3.2, 0.16, 0.7], [0.5, 0.42, 0.5]],
  ];
  rocks.forEach(([p, s], i) => crag(p, s, i + 1));
  // Ore shows in the face beside the mouth.
  for (const [x, y, z, r, c] of [[-2.35, 1.75, 0.27, 0.26, COPPER], [-2.75, 1.1, 0.28, 0.2, COPPER], [2.45, 1.95, 0.27, 0.25, COPPER], [2.9, 1.25, 0.2, 0.19, COPPER]] as const) crag([x, y, z], [r * 1.5, r * 1.4, r], Math.round(x * 9), { list: [c, c, c], moss: 0 });
  for (const [x, z, h, lean] of [[2.45, 0.68, 0.5, 0.2], [2.62, 0.78, 0.34, 0.5], [2.3, 0.8, 0.3, -0.35]] as const) plain(new THREE.ConeGeometry(0.1, h, 5), [x, h / 2, z], CRYSTAL, [0.1, x * 7, -lean]);
  // The tunnel, darker each step in.
  for (let k = 0; k < 3; k++) {
    const z = -0.5 - k * 0.95;
    const dark = [0.35, 0.68, 0.9][k]!;
    for (const s of [-1, 1]) for (let r = 0; r < 3; r++) block([s * 1.68, 0.42 + r * 0.86, z], [0.34, 0.86, 0.98], k * 9 + r + (s > 0 ? 40 : 0), { list: STONE, dark, cut: 0.05 });
    block([0, 2.68, z], [3.3, 0.24, 0.98], k + 80, { list: STONE, dark: Math.min(1, dark + 0.15) });
    block([0, 0.0, z], [3.2, 0.06, 0.98], k + 90, { list: [WOOD[0], WOOD[0], WOOD[0]], dark, cut: 0.005 });
  }
  plain(new THREE.BoxGeometry(3.3, 2.7, 0.1), [0, 1.35, -2.98], INK);
  // The timber sets: a heavy one at the mouth, two inside.
  for (const [k, z] of [0.08, -1.15, -2.2].entries()) {
    const dark = [0, 0.42, 0.74][k]!;
    const w = k ? 0.26 : 0.38;
    for (const s of [-1, 1]) {
      block([s * 1.46, 1.22, z], [w, 2.5, w], k * 5 + (s > 0 ? 1 : 0), { list: WOOD, r: [0, 0, s * 0.045], dark, cut: 0.04 });
      block([s * 1.05, 2.12, z], [0.2, 0.95, 0.2], k * 5 + 7 + s, { list: WOOD, r: [0, 0, s * 0.85], dark, cut: 0.03 });
      if (!k) for (const y of [0.24, 2.18]) block([s * (1.5 - y * 0.045), y, z], [0.46, 0.15, 0.46], 60 + s + y, { list: [IRON[0], IRON[0], IRON[1]], r: [0, 0, s * 0.045], cut: 0.02 });
    }
    block([0, 2.62, z], [k ? 3.2 : 4.1, k ? 0.28 : 0.44, w + 0.08], k * 5 + 4, { list: WOOD, dark, r: [0, 0, k ? 0 : 0.015], cut: 0.05 });
  }
  // What the two lanterns hang from (wayLights).
  for (const [x, z, top] of [[0.95, 0.3, 2.42], [0.8, -1.2, 2.5]] as const) plain(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 5), [x, top - 0.12, z], IRON[0]);
  // Rails out of the dark to the cart.
  const RX = -0.98;
  for (let k = 0; k < 9; k++) block([RX, 0.05, -2.4 + k * 0.46], [0.86, 0.08, 0.17], k + 120, { list: WOOD, dark: Math.max(0, 0.75 - k * 0.15), cut: 0.015 });
  for (const s of [-1, 1]) plain(new THREE.BoxGeometry(0.07, 0.09, 4.0), [RX + s * 0.27, 0.13, -0.6], IRON[1]);
  // The cart: a splayed tub in irons on four wheels, heaped with ore.
  const cz = 0.5;
  for (const s of [-1, 1]) {
    for (let r = 0; r < 2; r++) {
      block([RX + s * (0.33 + r * 0.045), 0.46 + r * 0.24, cz], [0.07, 0.23, 0.92 + r * 0.06], 140 + r + s, { list: WOOD, r: [0, 0, -s * 0.19], cut: 0.015 });
      block([RX, 0.46 + r * 0.24, cz + s * (0.45 + r * 0.03)], [0.68 + r * 0.09, 0.23, 0.07], 150 + r + s, { list: WOOD, r: [s * 0.14, 0, 0], cut: 0.015 });
    }
    for (const q of [-1, 1]) {
      block([RX + s * 0.375, 0.6, cz + q * 0.475], [0.12, 0.56, 0.12], 160 + s + q, { list: [IRON[0], IRON[0], IRON[1]], r: [q * 0.14, 0, -s * 0.19], cut: 0.02 });
      plain(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 10).rotateZ(Math.PI / 2), [RX + s * 0.3, 0.26, cz + q * 0.27], IRON[0]);
      plain(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 6).rotateZ(Math.PI / 2), [RX + s * 0.3, 0.26, cz + q * 0.27], IRON[1]);
    }
  }
  plain(new THREE.BoxGeometry(0.62, 0.08, 0.86), [RX, 0.38, cz], WOOD[0]);
  for (const [x, y, z, r, ore] of [[-0.16, 0.8, -0.22, 0.4, 0], [0.16, 0.82, -0.1, 0.36, 1], [-0.1, 0.84, 0.18, 0.4, 0], [0.18, 0.78, 0.26, 0.3, 0], [0.0, 0.98, 0.0, 0.32, 1], [-0.24, 0.8, 0.02, 0.24, 1]] as const)
    crag([RX + x, y, cz + z], [r, r * 0.85, r], Math.round(x * 100 + 200), ore ? { list: [COPPER, COPPER, mixCol('orange', 'sand', 0.4)], moss: 0 } : { moss: 0 });
  // A pickaxe leans on the post.
  const lean: V3 = [-0.3, 0.3, 0];
  const up = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...lean, 'YXZ'));
  const on = (x: number, y: number): V3 => new THREE.Vector3(x, y, 0).applyMatrix4(up).add(new THREE.Vector3(1.82, 0, 0.72)).toArray() as unknown as V3;
  plain(new THREE.CylinderGeometry(0.045, 0.055, 1.25, 7), on(0, 0.62), WOOD[2], lean);
  plain(new THREE.BoxGeometry(0.18, 0.18, 0.16), on(0, 1.16), IRON[0], lean);
  for (const s of [-1, 1]) {
    plain(new THREE.BoxGeometry(0.28, 0.12, 0.11), on(s * 0.2, 1.17), IRON[1], [lean[0], lean[1], -s * 0.16]);
    plain(new THREE.ConeGeometry(0.065, 0.3, 4), on(s * 0.44, 1.09), IRON[1], [lean[0], lean[1], -s * 1.95]);
  }
}

/** THE CRYPT: a stone arch under a green mound, three steps up to a door into the dark, graves in the grass. */
export function addCryptDoor(t: TriMesh): void {
  const at = WOODS.ways.crypt;
  const { block, crag, plain } = maker(t, at);
  // The mound: grass over earth, lumpy, open where the door goes in.
  const N = 22;
  const rows = 9;
  const ground = (j: number, i: number): THREE.Vector3 => {
    const a = ((i % N) / N) * Math.PI * 2;
    const e = (j / rows) * (Math.PI / 2);
    const r = 0.94 + 0.13 * woodHash(j === rows ? 0 : i % N, j, 31);
    const p = new THREE.Vector3(Math.cos(a) * Math.cos(e) ** 0.8 * 2.75 * r, Math.sin(e) * 3.55 * r - 0.1, -2.75 + Math.sin(a) * Math.cos(e) ** 0.8 * 1.75 * r);
    if (p.y < 3.3) p.z = Math.min(p.z, -1.28);
    return p;
  };
  const shell: THREE.Vector3[] = [];
  const inDoor = (p: THREE.Vector3): boolean => Math.abs(p.x) < 1.08 && p.y < 2.95 && p.z > -2.05;
  for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) {
    const [a, b, c, d] = [ground(j, i), ground(j, i + 1), ground(j + 1, i + 1), ground(j + 1, i)];
    for (const tri of j === rows - 1 ? [[a, d, b]] : [[a, d, b], [b, d, c]]) if (!tri.some((p) => inDoor(p!)) && !inDoor(tri[0]!.clone().add(tri[1]!).add(tri[2]!).divideScalar(3))) shell.push(...(tri as THREE.Vector3[]));
  }
  const mound = new THREE.BufferGeometry().setFromPoints(shell);
  // Round light on it (no hard facets): the way out of the middle is the normal.
  mound.setAttribute('normal', new THREE.Float32BufferAttribute(shell.flatMap((p) => new THREE.Vector3(p.x / 2.75 ** 2, (p.y + 0.1) / 3.55 ** 2, (p.z + 2.75) / 1.75 ** 2).normalize().toArray()), 3));
  const [turf, deep, lit] = [mixCol('forest', 'walnut', 0.22), mixCol('forest', 'walnut', 0.45), mixCol('forest', 'green', 0.45)];
  pushGeo(t, mound, new THREE.Matrix4().makeTranslation(at.x, 0, at.y), (mid, n) => (n.y > 0.5 ? lit : turf).clone().lerp(deep, 0.5 * woodHash(Math.round(mid.x * 7), Math.round(mid.y * 7), 3)));
  mound.dispose();
  for (const [i, [p, s]] of ([[[-2.5, 0.35, -3.4], [1.0, 1.1, 0.9]], [[2.5, 0.35, -3.3], [1.1, 1.2, 1.0]], [[0.6, 0.4, -4.0], [1.2, 1.2, 0.7]], [[1.2, 2.5, -2.4], [0.7, 0.6, 0.7]], [[-1.4, 1.9, -3.2], [0.8, 0.7, 0.7]]] as const).entries()) crag(p, s, i + 310, { list: MASON, moss: 1 });
  // Steps, landing and the dark inside with its own steps down.
  for (let k = 0; k < 3; k++) {
    const h = 0.15 * (k + 1);
    for (let c = 0; c < 3; c++) block([(c - 1) * 0.72 + (k % 2 ? 0.06 : -0.04), h / 2, -0.17 - k * 0.3], [0.71, h, 0.34], k * 3 + c + 320, { moss: 0.12, cut: 0.03 });
  }
  block([0, 0.22, -1.2], [1.75, 0.45, 0.42], 330, { dark: 0.3, cut: 0.02 });
  for (let k = 0; k < 3; k++) block([0, 0.3 - k * 0.13 - 0.1, -1.5 - k * 0.2], [1.75, 0.2, 0.2], 331 + k, { dark: 0.5 + k * 0.17, cut: 0.015 });
  for (const s of [-1, 1]) for (let r = 0; r < 4; r++) block([s * 1.02, 0.36 + r * 0.62, -1.66], [0.36, 0.62, 0.95], 340 + r + s * 5, { dark: 0.55, cut: 0.03 });
  plain(new THREE.BoxGeometry(2.1, 2.9, 0.08), [0, 1.45, -2.08], INK);
  block([0, 2.9, -1.68], [2.2, 0.22, 0.9], 349, { dark: 0.85 });
  for (const s of [-1, 1]) {
    block([s * 0.62, 3.1, -1.55], [1.22, 0.34, 0.95], 347 + s, { moss: 1 });
    block([s * 1.38, 2.65, -1.62], [0.5, 0.95, 0.86], 344 + s, { moss: 1 });
  }
  // The piers, a capital, the ring of wedge stones and its keystone.
  for (const s of [-1, 1]) {
    for (let r = 0; r < 5; r++) block([s * (1.17 + (r % 2 ? 0.03 : -0.02)), 0.2 + r * 0.38, -1.12], [0.6 - (r % 2) * 0.06, 0.37, 0.66], 350 + r + s * 9, { moss: 0.1 });
    block([s * 1.17, 2.02, -1.1], [0.74, 0.2, 0.78], 362 + s, { moss: 0.5 });
  }
  for (let k = 0; k < 9; k++) {
    const a = (Math.PI * (k + 0.5)) / 9;
    const key = k === 4;
    const r = key ? 1.12 : 1.07;
    block([Math.cos(a) * r, 2.1 + Math.sin(a) * r, key ? -1.04 : -1.1], [key ? 0.58 : 0.44, 0.37, key ? 0.74 : 0.62], 370 + k, { r: [0, 0, a], moss: k > 2 && k < 6 ? 0.8 : 0.1 });
  }
  // The broken wall on both sides, lower and lower.
  for (const s of [-1, 1]) for (const [c, rows] of [[1.72, 6], [2.24, 4], [2.72, 2]] as const) for (let r = 0; r < rows - (s > 0 && c > 2 ? 1 : 0); r++)
    block([s * (c + (r % 2 ? 0.05 : -0.03)), 0.2 + r * 0.39, -1.28 + 0.04 * (r % 2)], [0.52, 0.38, 0.6 + 0.1 * woodHash(r, 7, c)], 400 + r + Math.round(c * 10) * s, { moss: r === rows - 1 ? 1 : 0.15 });
  // The two lantern posts beside the steps, and stones that fell.
  for (const s of [-1, 1]) {
    for (let r = 0; r < 2; r++) block([s * 1.36, 0.2 + r * 0.38, -0.34], [0.44, 0.38, 0.44], 430 + r + s * 3, { moss: 0.2 });
    block([s * 1.36, 0.82, -0.34], [0.56, 0.12, 0.56], 436 + s, {});
  }
  block([2.35, 0.17, -0.45], [0.5, 0.34, 0.4], 440, { r: [0.1, 0.7, 0.08], moss: 1 });
  block([-2.4, 0.15, -0.55], [0.42, 0.3, 0.46], 441, { r: [0, -0.5, 0.12], moss: 1 });
  // Bare gravestones, each sunk its own way (nothing written on them).
  const slab = (x: number, z: number, w: number, h: number, yaw: number, tilt: number, seed: number): void => {
    const shape = new THREE.Shape().moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, h - w / 2).absarc(0, h - w / 2, w / 2, 0, Math.PI, false).lineTo(-w / 2, 0);
    plain(new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 6 }), [x - at.x, -0.06, z - at.y], MASON[seed % 3]!, [tilt * 0.6, yaw, tilt]);
    block([x - at.x, 0.06, z - at.y + 0.06], [w + 0.22, 0.14, 0.36], seed + 450, { r: [0, yaw, 0], moss: 0.7 });
  };
  slab(9.5, 49.5, 0.58, 0.95, 0.35, 0.08, 1);
  slab(9.45, 51.45, 0.5, 0.72, 0.6, -0.14, 2);
  slab(14.5, 51.45, 0.6, 0.9, -0.35, 0.12, 0);
  // The bare tree beside the wall.
  const line = (pts: readonly (readonly [number, number, number, number])[], n: number, roots = 0): void => trunk(t, at.x - 2.45, -0.05, at.y - 0.15 - 1.9, { line: pts, n, roots, seed: 4 }, BARK.oak);
  line([[0, 0, 0, 0.3], [-0.12, 0.9, 0.08, 0.21], [0.1, 1.8, 0.12, 0.16], [-0.1, 2.7, 0, 0.1], [0.15, 3.5, 0.1, 0.03]], 7, 0.5);
  for (const b of [[[0.05, 1.7, 0.12, 0.11], [0.6, 2.2, 0.4, 0.07], [0.8, 2.8, 0.5, 0.02]], [[-0.05, 2.2, 0.05, 0.09], [-0.7, 2.6, 0.3, 0.06], [-1.0, 3.2, 0.2, 0.02]], [[-0.7, 2.6, 0.3, 0.05], [-1.15, 2.65, 0.65, 0.02]], [[0.0, 2.9, 0.02, 0.06], [0.5, 3.3, -0.4, 0.02]]] as const) line(b, 4);
  for (const [x, z, v] of [[-2.7, 0.05, 0], [2.75, -0.2, 1], [1.95, -0.55, 2]] as const) addWood(t, 'fern', v, at.x + x, 0, at.y + z, x * 3, 0.8);
}

/** Under the brow and under the arch no snow lies. */
export function wayDry(w: WoodsWay, x: number, y: number, z: number): boolean {
  const { x: ox, y: oz } = WOODS.ways[w];
  const [lx, lz] = [x - ox, z - oz];
  return w === 'mine' ? Math.abs(lx) < 1.9 && y < 2.4 && lz < 0.15 && lz > -3.1 : Math.abs(lx) < 1.0 && y < 2.9 && lz < -0.95 && lz > -2.15;
}

/** Their lanterns, the wood's own (woodsLights.ts): warm glass at the mine, cold at the crypt (the scene gives the glass). */
export function wayLights(w: WoodsWay): WoodsLight[] {
  const { x, y: z } = WOODS.ways[w];
  const at = (dx: number, y: number, dz: number, size: number): WoodsLight => ({ kind: 'lantern', x: x + dx, y, z: z + dz, yaw: dx, size });
  return w === 'mine' ? [at(0.95, 1.82, 0.3, 0.8), at(0.8, 1.68, -1.2, 0.8)] : [at(-1.36, 0.88, -0.34, 0.9), at(1.36, 0.88, -0.34, 0.9), at(0.45, 0.3, -1.4, 0.7)];
}
/** Where their light falls on the ground (cells). */
export const wayPools = (): { warm: (readonly [number, number])[]; cold: (readonly [number, number])[] } => {
  const { mine, crypt } = WOODS.ways;
  return { warm: [[mine.x + 0.8, mine.y + 0.7]], cold: [[crypt.x - 1.2, crypt.y + 0.3], [crypt.x + 1.2, crypt.y + 0.3]] };
};

/** What a tap on them hits: plain boxes round the rock and the arch (never ray tested triangles). */
export function wayBoxes(w: WoodsWay): THREE.Box3[] {
  const { x, y: z } = WOODS.ways[w];
  const b = (x0: number, z0: number, x1: number, z1: number, h: number): THREE.Box3 => new THREE.Box3(new THREE.Vector3(x + x0, 0, z + z0), new THREE.Vector3(x + x1, h, z + z1));
  return w === 'mine' ? [b(-1.9, -3, 1.9, 0.3, 3), b(-1.5, 0, -0.45, 1.1, 1.1)] : [b(-1.6, -2, 1.6, 0, 3.2)];
}
