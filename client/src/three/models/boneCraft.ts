// BONES AND THE SEA BED (27 Dec, sheets oudmodel4 and oudmodel5): the bone chair, the coffin table, the bone throne, the driftwood bench and the sunken
// throne, which were smooth orange or flat green toys. Built on the bench of the set pieces (models/craft.ts): knuckled ivory bones, hide on a dark frame,
// weathered planks in iron, bleached driftwood, wet sea stone under one great shell. Straight and turned work, so built in code; what is stuffed or
// grown is one bent skin. Ids, footprints, seat heights and the table top are the old ones. No marks on any piece.
import * as THREE from 'three';
import { dot } from './chunky2.ts';
import { glow } from './common.ts';
import { Craft, type Tone } from './craft.ts';
import { clip, type P2 } from './hearthCraft.ts';
import { shoe, TAU, type V3 } from './setCraft.ts';
import { cloth, skin } from './shopCraft.ts';

// ---------- parts ----------

/** A soft ball, wider or flatter by `h` (half its height). */
export function ball(c: Craft, x: number, y: number, z: number, r: number, tone: Tone, sides = 7, h = r): void {
  c.turn([[0, -h], [r * 0.588, -h * 0.809], [r * 0.951, -h * 0.309], [r * 0.951, h * 0.309], [r * 0.588, h * 0.809], [0, h]], sides, tone, x, y, z);
}

/** A bone from a to b: a waisted shaft, two knuckles on the ends that show ('a', 'b' or both). r = the shaft. */
export function bone(c: Craft, a: V3, b: V3, r: number, ends: 'a' | 'b' | 'ab' | '' = 'ab', sides = 7): void {
  const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const len = va.distanceTo(vb);
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize()));
  c.at(a, [e.x, e.y, e.z], 1, () => {
    c.turn([[0, -r * 0.5], [r * 1.3, 0], [r * 0.94, len * 0.5], [r * 1.3, len], [0, len + r * 0.5]], sides, 'bone');
    for (const [k, y] of [['a', 0], ['b', len]] as const) if (ends.includes(k)) for (const s of [-1, 1]) ball(c, s * r * 0.95, y, 0, r * 1.32, 'bone', sides);
  });
}

/** A round friendly skull looking along +z, its chin at y. `eyes` = a glowing pair instead of dark hollows. */
export function skullOf(c: Craft, g: THREE.Object3D, x: number, y: number, z: number, r: number, eyes = false): void {
  const m = y + r * 1.2;
  ball(c, x, m, z, r, 'bone', r > 0.15 ? 10 : 8);
  c.board(r * 1.12, r * 0.6, r * 1.02, 'bone', x, y, z + r * 0.24, { edge: r * 0.16, grain: 'x' });
  for (const s of [-1, 1]) {
    const d = new THREE.Vector3(s * 0.4, -0.08, 0.91).normalize();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
    c.at([x + d.x * r, m + d.y * r, z + d.z * r], [e.x, e.y, e.z], 1, () => c.turn([[r * 0.33, -r * 0.09], [r * 0.29, r * 0.035], [0, r * 0.012]], 8, 'dark', 0, 0, 0, { trim: true, tones: ['boneShade', 'dark'] }));
    if (eyes) dot(g, r * 0.19, glow('cyan', 1.3), x + d.x * r * 1.0, m + d.y * r, z + d.z * r * 1.0);
  }
  c.board(r * 0.15, r * 0.2, r * 0.05, 'dark', x, m - r * 0.55, z + r * 0.8, { edge: 0, trim: true, taper: [0.4, 1], rot: [-0.18, 0, 0] });
  for (const k of [-1, 0, 1]) c.board(r * 0.05, r * 0.2, r * 0.04, 'boneShade', x + k * r * 0.24, y + r * 0.07, z + r * 0.745, { edge: 0, trim: true });
}

/** A stuffed cushion on (x, z), its round sides down to `low`; `buttons` = the grid corners (column, row) that are pulled in. */
export function pad(g: THREE.Object3D, x: number, z: number, hw: number, hd: number, low: number, top: number, tone: Tone, buttons: readonly (readonly [number, number])[] = []): void {
  const X = [-1, -0.93, -0.5, 0, 0.5, 0.93, 1];
  const Z = [-1, -0.92, -0.42, 0.42, 0.92, 1];
  const pulled = (i: number, j: number): boolean => buttons.some(([a, b]) => a === i && b === j);
  const rim = (i: number, j: number): number => (i === 0 || i === 6 || j === 0 || j === 5 ? 0 : i === 1 || i === 5 || j === 1 || j === 4 ? 1 : 2);
  skin(g, (u, v) => {
    const [i, j] = [Math.round(u * 6), Math.round(v * 5)];
    const corner = (i < 2 || i > 4) && (j < 2 || j > 3) ? 0.95 : 1;
    const y = [low, low + (top - low) * 0.8, top][rim(i, j)]! - (pulled(i, j) ? (top - low) * 0.3 : 0);
    return [x - X[i]! * hw * corner, y, z + Z[j]! * hd * corner];
  }, 6, 5, () => tone, { shade: (i, j) => (pulled(i, j) ? 0.6 : [0.68, 1.1, 1][rim(i, j)]!) });
}

/** An iron ring hanging on an end that looks along x (s = -1 or 1). */
const ringPull = (c: Craft, s: number, x: number, y: number, z: number, r: number): void => {
  c.board(0.03, 0.11, 0.13, 'setIron', x, y - 0.03, z, { edge: 0 });
  c.tube(Array.from({ length: 9 }, (_, i): V3 => [x + s * 0.03, y - r * 0.8 + Math.sin((i / 9) * TAU) * r, z + Math.cos((i / 9) * TAU) * r]), 0.018, 'setIronLit', 5, true);
};

// ---------- 1. the bone chair (1 x 1) ----------

export function boneChairCraft(g: THREE.Group): void {
  const c = new Craft();
  const [px, pz] = [0.27, -0.27];
  for (const sx of [-1, 1]) {
    for (const z of [-0.25, 0.27]) bone(c, [sx * 0.25, 0.082, z], [sx * 0.25, 0.36, z], 0.062, 'a');
    bone(c, [sx * px, 0.56, pz], [sx * px, 1.2, pz], 0.058, 'a');
    // The crossed pair, one before the other.
    bone(c, [sx * 0.23, 0.66, pz - sx * 0.028], [-sx * 0.23, 1.13, pz - sx * 0.028], 0.04, '');
  }
  bone(c, [-0.29, 1.24, pz], [0.29, 1.24, pz], 0.066);
  skullOf(c, g, 0, 1.2, pz + 0.05, 0.17);
  // The seat: four dark rails, hide laced over them.
  for (const s of [-1, 1]) {
    c.board(0.74, 0.12, 0.11, 'setOakDark', 0, 0.335, 0.01 + s * 0.295, { edge: 0.016 });
    c.board(0.11, 0.12, 0.48, 'setOakDark', s * 0.315, 0.335, 0.01, { edge: 0 });
  }
  c.board(0.54, 0.06, 0.5, 'hide', 0, 0.39, 0.01, { edge: 0 });
  const lace = (x: number, z: number, turn: number): void => {
    c.at([x, 0, z], [0, turn, 0], 1, () => c.tube([[0, 0.49, -0.05], [0, 0.475, 0.016], [0, 0.36, 0.018], [0, 0.325, -0.02]], 0.016, 'sack', 4));
  };
  for (const k of [-0.21, 0, 0.21]) { lace(k, 0.36, 0); for (const s of [-1, 1]) lace(s * 0.37, 0.03 + k, (s * Math.PI) / 2); }
  c.finish(g);
  pad(g, 0, 0.01, 0.355, 0.34, 0.44, 0.53, 'hide');
}

// ---------- 2. the coffin table (2 x 1) ----------

/** The six-sided lid, long along x; k = its share of the full size. */
const lidPts = (L: number, W: number): P2[] => [[-L / 2, -W * 0.31], [-L * 0.22, -W / 2], [L / 2, -W * 0.33], [L / 2, W * 0.33], [-L * 0.22, W / 2], [-L / 2, W * 0.31]];
export function coffinTableCraft(g: THREE.Group): void {
  const c = new Craft();
  const slab = (L: number, W: number, y: number, h: number, tones: readonly Tone[], edge: number): void => {
    const n = tones.length;
    tones.forEach((t, i) => {
      const [z0, z1] = [-W / 2 + (W * i) / n, -W / 2 + (W * (i + 1)) / n];
      const part = clip(clip(lidPts(L, W), 0, 1, z0), 0, -1, -z1);
      c.sawn(part, h, t, 0, y + h / 2, 0, { rot: [-Math.PI / 2, 0, 0], grain: 'x', edge });
    });
  };
  slab(1.78, 0.82, 0.44, 0.15, ['graveOakDark'], 0.02);
  slab(1.86, 0.9, 0.575, 0.08, ['graveOak'], 0.022);
  slab(1.76, 0.78, 0.645, 0.075, ['graveOakLit', 'graveOak', 'graveOakLit', 'graveOak'], 0.009);
  // Two iron straps over the lid and down its sides.
  for (const [x, half] of [[-0.4, 0.435], [0.42, 0.385]] as const) {
    c.board(0.13, 0.018, half * 2 + 0.012, 'setIron', x, 0.713, 0, { edge: 0 });
    for (const s of [-1, 1]) {
      c.board(0.13, 0.17, 0.03, 'setIron', x, 0.55, s * (half + 0.012), { edge: 0, rot: [0, s * (x < 0 ? -0.0 : 0.2), 0] });
      c.stud([x, 0.62, s * (half + 0.03)], [0, 0, s], 0.028, 'setIronLit');
      c.stud([x, 0.73, s * 0.26], [0, 1, 0], 0.028, 'setIronLit');
    }
  }
  for (const s of [-1, 1]) ringPull(c, s, s * 0.9, 0.545, 0, 0.085);
  // Two sawhorses in iron shoes.
  for (const s of [-1, 1]) {
    const x = s * 0.56;
    c.board(0.24, 0.12, 0.6, 'setOak', x, 0.335, 0, { edge: 0.016, grain: 'z' });
    for (const f of [-1, 1]) for (const k of [-1, 1]) {
      c.board(0.12, 0.38, 0.13, 'setOakLit', x + k * 0.15, 0.03, f * 0.29, { edge: 0.012, grain: 'y', lean: [-k * 0.09, -f * 0.09] });
      shoe(c, x + k * 0.142, 0, f * 0.282, 0.165, 0.12, [[k, 0, 0], [0, 0, f]], 0.175, 0.012);
    }
    c.board(0.08, 0.075, 0.46, 'setOak', x, 0.17, 0, { edge: 0 });
  }
  c.finish(g);
}

// ---------- 3. the bone throne (2 x 2) ----------

export function boneThroneCraft(g: THREE.Group): void {
  const c = new Craft();
  // Two steps of dressed stone, the seat block, a pointed back slab.
  c.board(1.84, 0.17, 1.84, 'fieldDark', 0, 0, 0, { edge: 0.035 });
  c.board(1.56, 0.16, 1.5, 'field', 0, 0.16, -0.06, { edge: 0.032 });
  c.board(1.0, 0.25, 1.0, 'fieldDark', 0, 0.31, 0.0, { edge: 0.03 });
  c.sawn([[-0.64, 0.3], [0.64, 0.3], [0.64, 1.28], [0.36, 1.68], [0, 1.88], [-0.36, 1.68], [-0.64, 1.28]], 0.2, 'field', 0, 0, -0.66, { edge: 0.035 });
  // The fan of seven bones, longest in the middle.
  const [py, bz] = [0.2, -0.47];
  for (let k = -3; k <= 3; k++) {
    const a = k * 0.17;
    const L = 1.9 - k * k * 0.036;
    const at = (r: number): V3 => [Math.sin(a) * r, py + Math.cos(a) * r, bz + (k % 2 ? 0.025 : 0)];
    bone(c, at(0.42), at(L), 0.076, 'b', 6);
  }
  // One iron band across them.
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * 0.18;
    c.at([Math.sin(a) * 1.2, py + Math.cos(a) * 1.2, bz + 0.115 + (i % 2) * 0.005], [0, 0, -a], 1, () => {
      c.board(0.235, 0.15, 0.05, 'setIron', 0, -0.075, 0, { edge: 0 });
      c.stud([0, 0, 0.025], [0, 0, 1], 0.032, 'setIronLit');
    });
  }
  skullOf(c, g, 0, 1.2, bz + 0.18, 0.21, true);
  // The arms: a standing bone in front, two ribs that sweep back from it, a small skull on the end.
  for (const s of [-1, 1]) {
    const x = s * 0.6;
    bone(c, [x, 0.4, 0.5], [x, 0.76, 0.5], 0.07, 'a', 6);
    for (const [y, r, back] of [[0.98, 0.066, 0.86], [0.7, 0.05, 0.6]] as const) c.tube([[x, y - 0.14, 0.52], [x, y - 0.02, 0.42], [x, y + 0.03, 0.2], [x, y, -0.14], [x, back, -0.44], [s * 0.57, back - 0.06, -0.6]], r, 'bone', 5);
    skullOf(c, g, x, 0.74, 0.5, 0.14);
  }
  c.finish(g);
  // Plum velvet: the seat keeps its height (0.64), the back pad leans on the bones.
  pad(g, 0, 0.06, 0.48, 0.44, 0.53, 0.64, 'plumWool', [[2, 1], [4, 1], [2, 4], [4, 4]]);
  const back = new THREE.Group();
  back.position.set(0, 0.92, bz + 0.05);
  back.rotation.x = Math.PI / 2 - 0.02;
  g.add(back);
  pad(back, 0, 0, 0.31, 0.32, 0, 0.13, 'plumWool', [[2, 2], [4, 2], [3, 3]]);
}

// ---------- 4. the driftwood bench (2 x 1) ----------

export function driftwoodBenchCraft(g: THREE.Group): void {
  const c = new Craft();
  // Two stumps, a rope wound twice round each.
  for (const s of [-1, 1]) {
    const x = s * 0.6;
    c.turn([[0, 0], [0.235, 0], [0.215, 0.12], [0.195, 0.36], [0, 0.36]], 10, 'driftDark', x, 0, 0.03, { staves: true, tones: ['driftDark', 'driftDark', 'drift'] });
    for (const y of [0.15, 0.215]) c.turn([[0.2, 0], [0.24, 0.015], [0.24, 0.05], [0.2, 0.065]], 10, 'sack', x, y, 0.03, { trim: true });
  }
  // The seat: two split logs, flat side up, pale rings on the sawn ends.
  const log = (z: number, half: number, long: number, x: number, tone: Tone): void => {
    const pts: P2[] = [[-half, 0.2], [half, 0.2], ...Array.from({ length: 5 }, (_, i): P2 => { const a = (i / 4) * Math.PI; return [Math.cos(a) * half * 1.02, 0.13 - Math.sin(a) * 0.14]; })];
    c.sawn(pts.map(([a, y]): P2 => [a * 0.97, y]), long, tone, x, 0.32, z, { rot: [0, -Math.PI / 2, 0], edge: 0.03, grain: 'z' });
    for (const s of [-1, 1]) for (const [r, t] of [[0.082, 'driftLit'], [0.05, 'drift'], [0.024, 'driftDark']] as const) {
      c.turn([[r, 0], [r * 0.94, 0.012 - r * 0.06], [0, 0.012 - r * 0.06]], 8, t, x + (s * long) / 2, 0.418, z, { rot: [0, 0, (-s * Math.PI) / 2], trim: true });
    }
  };
  log(0.215, 0.18, 1.84, 0.01, 'driftLit');
  log(-0.15, 0.18, 1.78, -0.02, 'drift');
  // The back: one bent branch on three crooked posts.
  for (const [x, y] of [[-0.62, 0.99], [0.02, 0.93], [0.6, 0.98]] as const) c.tube([[x, 0.36, -0.29], [x, 0.6, -0.325], [x, y, -0.39]], 0.062, 'drift', 7);
  const branch: readonly V3[] = [[-0.93, 1.05, -0.39], [-0.72, 1.0, -0.39], [-0.42, 1.03, -0.39], [-0.12, 0.97, -0.39], [0.18, 0.93, -0.39], [0.46, 1.0, -0.39], [0.72, 1.0, -0.39], [0.93, 0.93, -0.39]];
  c.tube(branch, 0.082, 'driftLit', 8);
  for (const s of [0, branch.length - 1]) c.turn([[0.06, 0], [0.055, 0.008], [0, 0.008]], 8, 'driftDark', branch[s]![0], branch[s]![1], -0.39, { rot: [0, 0, s ? -Math.PI / 2 - 0.25 : Math.PI / 2 - 0.23], trim: true });
  // A tuft of sea grass at one foot.
  for (let i = 0; i < 6; i++) { const a = i * 1.05; c.board(0.05, 0.2 + (i % 3) * 0.05, 0.02, i % 2 ? 'leaf' : 'leafDark', -0.85 + Math.cos(a) * 0.035, 0, 0.18 + Math.sin(a) * 0.035, { edge: 0, trim: true, taper: [0.2, 1], lean: [Math.cos(a) * 0.055, Math.sin(a) * 0.07] }); }
  c.finish(g);
}

// ---------- 5. the sunken throne (1 x 1) ----------

export function sunkenThroneCraft(g: THREE.Group): void {
  const c = new Craft();
  c.board(0.92, 0.12, 0.86, 'seaDark', 0, 0, 0.01, { edge: 0.024 });
  c.board(0.62, 0.12, 0.3, 'sea', 0, 0.11, 0.27, { edge: 0.022 });
  c.board(0.6, 0.35, 0.56, 'seaPale', 0, 0.11, -0.06, { edge: 0.022 });
  // The arms and the back in three courses.
  for (const s of [-1, 1]) {
    for (const [y, h, d, t] of [[0.11, 0.24, 0.72, 'sea'], [0.35, 0.2, 0.7, 'seaPale'], [0.55, 0.19, 0.68, 'sea']] as const) c.board(0.18, h, d, t, s * 0.355, y, -0.01, { edge: 0.018 });
    c.turn([[0, 0], [0.085, 0], [0.105, 0.035], [0.1, 0.06], [0.07, 0.05], [0, 0.05]], 9, 'moss', s * 0.355, 0.73, 0.23, { tones: ['moss', 'moss', 'leafPale', 'moss', 'moss'] });
    ball(c, s * 0.355, 0.855, 0.23, 0.095, 'pearl', 10);
  }
  for (const [y, h, w, t] of [[0.11, 0.26, 0.9, 'seaPale'], [0.37, 0.24, 0.88, 'sea'], [0.61, 0.22, 0.86, 'seaPale']] as const) c.board(w, h, 0.15, t, 0, y, -0.35, { edge: 0.018 });
  // What grew on it: barnacles and a starfish on the step.
  for (const [x, y, z, r, turn] of [[-0.31, 0.24, 0.35, 0.052, 0], [-0.39, 0.3, 0.35, 0.04, 0], [-0.32, 0.335, 0.345, 0.034, 0], [0.37, 0.22, 0.35, 0.048, 0], [0.32, 0.3, 0.35, 0.036, 0], [0.3, 0.22, -0.425, 0.05, Math.PI], [0.22, 0.28, -0.425, 0.036, Math.PI]] as const) {
    c.turn([[r, -0.01], [r * 0.6, r * 0.75], [r * 0.34, r * 0.6], [0, r * 0.35]], 6, 'bone', x, y, z, { rot: [turn ? -Math.PI / 2 : Math.PI / 2, 0, 0], trim: true, tones: ['bone', 'boneShade', 'dark'] });
  }
  c.at([0.12, 0.236, 0.34], [0.12, 0.5, 0], 1, () => { for (let i = 0; i < 5; i++) c.at([0, 0, 0], [0, (i / 5) * TAU, 0], 1, () => c.board(0.055, 0.03 + i * 0.002, 0.1, 'starfish', 0, 0, 0.04, { edge: 0.01, trim: true, grain: 'z' })); });
  c.finish(g);
  pad(g, 0, 0.09, 0.262, 0.27, 0.45, 0.54, 'seaWool');
  // The great shell: nine ribs from a hinge as wide as the back, sunk in its top course, to a scalloped rim, dished to the front.
  const ribs = 9;
  const rim = (u: number): readonly [number, number] => {
    const a = (u - 0.5) * 2 * 2.3;
    const lobe = Math.round(u * ribs * 3) % 3 ? 1 : 0.9;
    return [Math.sin(a) * 0.47 * lobe, 1.5 + Math.cos(a) * 0.67 * lobe];
  };
  const dish = [-0.33, -0.36, -0.32, -0.22];
  const at = (u: number, v: number): V3 => {
    const [x, y] = rim(u);
    const j = Math.round(v * 3);
    const out = [0, 0.36, 0.74, 1][j]!;
    const rib = [-0.022, 0.018, 0.018][Math.round(u * ribs * 3) % 3]! * (j === 0 ? 0 : 0.5 + v * 0.5);
    const foot = (u - 0.5) * 0.74;
    return [foot + (x - foot) * out, 0.74 + (y - 0.74) * out, dish[j]! - rib];
  };
  skin(g, at, ribs * 3, 3, () => 'shell', { thick: 0.045, shade: (i, j) => [0.9, 0.98, 1.08, 1.16][j]! * (i % 3 ? 1.04 : 0.8) });
  const k = new Craft(0, 0);
  k.tube(Array.from({ length: ribs * 3 + 1 }, (_, i): V3 => { const p = at(i / (ribs * 3), 1); return [p[0], p[1], p[2] - 0.022]; }), 0.026, 'shellPale', 5);
  k.finish(g);
  // Kelp up both sides.
  for (const s of [-1, 1]) for (const [z, h, n] of [[-0.2, 0.86, 0], [-0.34, 1.02, 2]] as const) {
    cloth(g, (u, v) => {
      const w = 0.05 * (1 - v * 0.55);
      const y = h * (1 - v);
      return [s * (0.468 + 0.012 * Math.sin(v * 9 + n)), y, z + Math.sin(v * 8 + n + s) * 0.045 + (s > 0 ? 0.5 - u : u - 0.5) * 2 * (0.02 + w * (v < 0.1 ? 0.3 : 1))];
    }, 1, 7, () => (n ? 'kelpDark' : 'kelp'), 0.014);
  }
}
