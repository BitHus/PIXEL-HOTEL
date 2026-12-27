// THE FISHER'S PIECES (27 Dec, sheet oudmodel8): the net hammock, the pearl table and the bait barrel, which were orange rods, a pink and cyan chequered
// board and a smooth bucket. Built on the bench of the set pieces (models/craft.ts): bleached driftwood, rope, mother of pearl in a brass rim, grey-brown
// staves in iron. Built in code: straight logs and turned work. Ids, footprints, the lie height, the table top and the live parts are the old ones.
import * as THREE from 'three';
import { pad } from './boneCraft.ts';
import { Craft, type Tone } from './craft.ts';
import { fieldStones } from './hearthCraft.ts';
import { TAU, type V3 } from './setCraft.ts';
import { pearlBall } from './shine.ts';
import { cloth, skin } from './shopCraft.ts';

/** A bleached log from a to b with a pale sawn end. */
function log(c: Craft, a: V3, b: V3, r: number, tone: Tone = 'drift', sides = 7): void {
  const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const len = va.distanceTo(vb);
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize()));
  c.at(a, [e.x, e.y, e.z], 1, () => c.turn([[0, 0], [r * 0.86, 0], [r * 1.04, 0.03], [r * 0.95, len * 0.5], [r, len - 0.03], [r * 0.82, len], [0, len]], sides, tone, 0, 0, 0, { tones: ['driftLit', 'driftLit', undefined, undefined, 'driftLit', 'driftLit'] }));
}
/** Rope wound `n` times round a log that runs along `dir`. */
function winding(c: Craft, p: V3, dir: V3, r: number, n: number, closed = false): void {
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()));
  c.at(p, [e.x, e.y, e.z], 1, () => { for (let i = 0; i < n; i++) c.turn([...(closed ? [[0, 0] as const] : []), [r, 0], [r + 0.03, 0.012], [r + 0.03, 0.036], [r, 0.048], ...(closed ? [[0, 0.048] as const] : [])], 8, 'sack', 0, (i - n / 2) * 0.05, 0, { trim: true }); });
}

// ---------- 1. the net hammock (1 x 3; the head lies at -z) ----------

/** `L` = the live part that sways, hung at `pivot` under the two frames. */
export function netHammockCraft(g: THREE.Group, L: THREE.Group, pivot: number): void {
  const c = new Craft();
  const ze = 1.345;
  for (const s of [-1, 1]) {
    for (const x of [-1, 1]) {
      log(c, [x * 0.36, 0.022, s * ze], [-x * 0.05, 1.33, s * (ze + x * 0.045)], 0.07);
      winding(c, [x * 0.33, 0.11, s * ze], [-x * 0.3, 1, 0], 0.07, 2);
    }
    log(c, [-0.32, 0.1, s * (ze - 0.09)], [0.32, 0.1, s * (ze - 0.09)], 0.055, 'driftDark');
    winding(c, [0, 1.17, s * ze], [0, 1, 0], 0.13, 3, true);
  }
  log(c, [0, 0.12, -ze - 0.02], [0, 0.12, ze + 0.02], 0.062, 'driftDark');
  c.finish(g);

  // The hanging part, in its own height: `up` turns a height in the room into one under the pivot.
  const n = new Craft(0, 0.5);
  const up = (y: number): number => y - pivot;
  const [zb, hx] = [0.98, 0.34];
  const bed = (x: number, z: number): number => 0.5 + 0.27 * (z / zb) ** 2 + 0.16 * (x / hx) ** 2;
  for (const s of [-1, 1]) {
    const yb = bed(hx, zb) + 0.012;
    n.turn([[0, 0], [0.026, 0], [0.034, 0.03], [0.034, 0.74], [0.026, 0.77], [0, 0.77]], 7, 'castleOakLit', 0.385, up(yb), s * zb, { rot: [0, 0, Math.PI / 2] });
    for (let i = -2; i <= 2; i++) n.beam([i * 0.15, up(yb), s * zb], [i * 0.012, up(1.17), s * (ze - 0.11)], 0.018, 0.018, 'sack', { edge: 0, trim: true });
    n.beam([0, up(1.13), s * (ze - 0.13)], [0, up(1.2), s * (ze - 0.02)], 0.06, 0.05, 'sack', { edge: 0.012 });
  }
  // The net: two families of ropes crossing in diamonds, a thicker rope along both edges.
  const rope = (pts: readonly (readonly [number, number])[], r: number, sides: number): void => { n.tube(pts.map(([x, z]): V3 => [x, up(bed(x, z)), z]), r, 'sack', sides); };
  for (const s of [-1, 1]) rope(Array.from({ length: 9 }, (_, i) => [s * hx, -zb + (i / 8) * zb * 2] as const), 0.022, 4);
  const slope = 0.62;
  for (const s of [-1, 1]) for (let k = 0; k < 11; k++) {
    const z0 = -zb - hx / slope + (k + 0.5) * 0.274;
    // Cut off at the two bars, so every rope ends on a bar or on an edge rope.
    const ends = [((-zb - z0) * slope * s) / hx, ((zb - z0) * slope * s) / hx].sort((a, b) => a - b);
    const [u0, u1] = [Math.max(-1, ends[0]!), Math.min(1, ends[1]!)];
    if (u1 - u0 > 0.15) rope(Array.from({ length: u1 - u0 > 1 ? 4 : 3 }, (_, i, a = u1 - u0 > 1 ? 3 : 2) => { const u = u0 + ((u1 - u0) * i) / a; return [u * hx, z0 + (s * u * hx) / slope] as const; }), 0.0125, 3);
  }
  n.finish(L);
  // A folded sea-blue blanket over the foot half, a pillow at the head.
  cloth(L, (u, v) => {
    const x = (0.5 - u) * 0.86;
    const over = Math.max(0, Math.abs(x) - hx + 0.01);
    const z = 0.08 + v * 0.62;
    const X = Math.max(-hx - 0.012, Math.min(hx + 0.012, x));
    return [X * (over ? 1.04 : 1), up(Math.min(0.606 + (Math.abs(x) / hx) ** 2 * 0.1, bed(X, z) + 0.045) + 0.012 - over * 2.4 + (Math.round(v * 4) % 2 ? 0.006 : 0)), z];
  }, 8, 4, () => 'seaBlue', 0.022);
  const pillow = new THREE.Group();
  pillow.position.set(0, up(0.585), -0.66);
  pillow.rotation.x = 0.16;
  L.add(pillow);
  pad(pillow, 0, 0, 0.25, 0.16, 0, 0.115, 'cream');
}

// ---------- 2. the pearl table (2 x 1, ultra rare) ----------

export function pearlTableCraft(g: THREE.Group): void {
  const c = new Craft();
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      c.tube([[sx * 0.52, 0.76, sz * 0.24], [sx * 0.6, 0.52, sz * 0.25], [sx * 0.68, 0.24, sz * 0.27], [sx * 0.76, 0.035, sz * 0.29]], 0.076, 'drift', 8);
      c.turn([[0, 0], [0.105, 0], [0.1, 0.05], [0.078, 0.13], [0, 0.13]], 8, 'driftDark', sx * 0.755, 0, sz * 0.29);
      c.tube([[sx * 0.61, 0.5, sz * 0.25], [sx * 0.74, 0.76, sz * 0.27]], 0.045, 'drift', 6);
    }
    log(c, [sx * 0.68, 0.27, -0.27], [sx * 0.68, 0.27, 0.27], 0.05, 'driftDark', 7);
  }
  log(c, [-0.7, 0.29, 0], [0.7, 0.29, 0], 0.055, 'drift', 7);
  // The top: a round-cornered slab in a brass rim, laid with large quiet pieces of shell.
  const rounded = (hx: number, hz: number, r: number): (readonly [number, number])[] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], q) => [0, 1, 2, 3].map((i) => { const a = ((q + i / 3) * Math.PI) / 2; return [sx! * (hx - r) + Math.cos(a) * r, sz! * (hz - r) + Math.sin(a) * r] as const; }));
  const flat = { rot: [-Math.PI / 2, 0, 0] as V3 };
  c.sawn(rounded(0.9, 0.39, 0.15), 0.06, 'driftDark', 0, 0.755, 0, { ...flat, grain: 'x', edge: 0 });
  c.sawn(rounded(0.94, 0.43, 0.17), 0.095, 'gold', 0, 0.825, 0, { ...flat, grain: 'x', edge: 0.022 });
  c.sawn(rounded(0.91, 0.4, 0.15), 0.012, 'silver', 0, 0.8715, 0, { ...flat, grain: 'x', edge: 0, trim: true });
  c.at([0, 0.8765, 0], [-Math.PI / 2, 0, 0], 1, () => c.at([0, -0.375, 0], [0, 0, 0], 1, () => fieldStones(c, 1.76, 0.75, 7, 3, 12, undefined, { tones: ['nacre', 'nacreBlue', 'nacre', 'nacrePink', 'nacre', 'nacreGreen', 'nacreBlue'], proud: 0.009, gap: 0.008 })));
  // The dish: an open shell, ten scallops, deep sea blue inside under a thick gold rim, so the white pearl stands out on the pale top.
  // (On a bench of its own: its shadow would crease the inlay under it.)
  c.finish(g);
  const d = new Craft(0, 0);
  d.turn([[0, 0], [0.105, 0], [0.09, 0.012], [0, 0.012]], 12, 'gold', 0, 0.872, 0);
  const lobes = 10;
  const cols = lobes * 3;
  const dish = (i: number, k: number): V3 => {
    const a = (i / cols) * TAU;
    const deep = i % 3 ? 1 : 0.88; // the groove between two scallops
    const r = [0, 0.155, 0.262][k]! * (k === 2 ? deep : 1);
    return [Math.cos(a) * r, 0.884 + [0.006, 0.02, 0.1][k]! - (k === 1 && i % 3 === 0 ? -0.008 : 0), Math.sin(a) * r];
  };
  d.tube(Array.from({ length: cols }, (_, i) => dish(i, 2)), 0.02, 'gold', 4, true);
  d.finish(g);
  const at = (rows: readonly number[], low: number) => (u: number, v: number): V3 => { const p = dish(Math.round(u * cols) % cols, rows[Math.round(v * (rows.length - 1))]!); return [p[0], p[1] - low, p[2]]; };
  skin(g, at([0, 1, 2], 0), cols, 2, () => 'tide', { shade: (i, j) => [0.6, 0.85, 1.25][j]! * (i % 3 ? 1.08 : 0.75) });
  skin(g, at([2, 1], 0.012), cols, 1, () => 'gold', { mat: 'gold', shade: (i) => (i % 3 ? 1 : 0.8) });
}
/** The great pearl that breathes in its dish. */
export const pearlOf = (p: THREE.Object3D): void => pearlBall(p, 0.136, 0, 0, 0, 19);

// ---------- 3. the bait barrel (1 x 1) ----------

export function baitBarrelCraft(g: THREE.Group): void {
  const c = new Craft();
  const [bx, bz] = [-0.06, -0.06];
  const line: readonly (readonly [number, number])[] = [[0.305, 0], [0.345, 0.2], [0.36, 0.42], [0.345, 0.64], [0.305, 0.84]];
  const r = (y: number): number => { const i = Math.max(1, line.findIndex((p) => p[1] >= y)); const [a, b] = [line[i - 1]!, line[i]!]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); };
  c.at([bx, 0, bz], [0, 0, 0], 1, () => {
    c.turn([[0, 0], ...line, [0.265, 0.84], [0.275, 0.72], [0, 0.72]], 16, 'setOak', 0, 0, 0, { staves: true, tones: ['setOakDark', undefined, undefined, undefined, undefined, 'setOakLit', 'setOakDark', 'tide'] });
    for (const y of [0.07, 0.36, 0.66]) {
      c.band(r(y), y, y + 0.085, 0.02, 16, 'setIron', 0, 0, 0, r(y + 0.085));
      for (let i = 0; i < 8; i++) { const a = ((i * 2) / 16) * TAU; const q = (r(y + 0.042) + 0.02) * Math.cos(Math.PI / 16); c.stud([Math.cos(a) * q, y + 0.042, Math.sin(a) * q], [Math.cos(a), 0, Math.sin(a)], 0.022, 'setIronLit'); }
    }
    // Rope handles.
    for (const s of [-1, 1]) c.tube([[s * 0.345, 0.7, -0.13], [s * 0.375, 0.58, -0.105], [s * 0.39, 0.5, 0], [s * 0.375, 0.58, 0.105], [s * 0.345, 0.7, 0.13]], 0.024, 'sack', 6);
    // Two heads and two tails above the water.
    const fish = (x: number, z: number, lean: number, turn: number): void => {
      c.at([x, 0.7, z], [0, turn, 0], 1, () => c.at([0, 0, 0], [0, 0, lean], 1, () => {
        c.turn([[0.075, -0.04], [0.08, 0.05], [0.06, 0.12], [0.024, 0.17], [0, 0.172]], 8, 'steel', 0, 0, 0, { tones: ['pewter', 'steel', 'pewter', 'pewter'] });
        for (const f of [-1, 1]) { c.turn([[0.022, 0], [0, 0.008]], 7, 'foam', 0.008, 0.085, f * 0.068, { rot: [(f * Math.PI) / 2, 0, 0], trim: true }); c.turn([[0.012, 0], [0, 0.006]], 6, 'dark', 0.008, 0.085, f * 0.074, { rot: [(f * Math.PI) / 2, 0, 0], trim: true }); }
      }));
    };
    fish(-0.13, 0.08, 0.35, 0.4);
    fish(0.07, 0.15, -0.3, 0.2);
    for (const [x, z, t] of [[0.02, -0.12, 0.3], [-0.14, -0.1, 1.2]] as const) c.at([x, 0.7, z], [0, t, 0.1], 1, () => {
      c.board(0.05, 0.1, 0.035, 'steel', 0, 0, 0, { edge: 0, taper: [0.8, 0.6] });
      for (const s of [-1, 1]) c.board(0.065, 0.11, 0.022, 'pewter', s * 0.036, 0.075, 0, { edge: 0, rot: [0, 0, -s * 0.55], taper: [1.35, 0.7], trim: true });
    });
    // The hand net leans in the corner.
    c.at([0.15, 0.6, -0.08], [0.1, -0.3, -0.24], 1, () => {
      c.turn([[0, 0], [0.022, 0], [0.022, 0.36], [0, 0.36]], 7, 'castleOakLit', 0, 0, 0);
      const ring = (k: number): V3 => [Math.sin((k / 10) * TAU) * 0.088, 0.455 + Math.cos((k / 10) * TAU) * 0.108, 0];
      c.tube(Array.from({ length: 10 }, (_, i) => ring(i)), 0.017, 'sack', 5, true);
      for (const [a, b, t] of [[1, 7, 0.01], [2, 6, 0.012], [9, 3, 0.014], [8, 4, 0.016], [0, 8, 0.018], [0, 2, 0.02]] as const) c.beam(ring(a), ring(b), 0.011, t, 'fleece', { edge: 0, trim: true });
    });
  });
  // The boarded lid stands against the barrel.
  c.at([0.222, 0.27, 0.287], [Math.PI / 2 - 0.2, 0.0, -0.45], 1, () => {
    c.turn([[0, 0], [0.24, 0], [0.25, 0.012], [0.25, 0.043], [0.24, 0.055], [0, 0.055]], 16, 'setOakLit', 0, -0.03, 0, { boards: 5, tones: ['setOak', 'setOak', 'setOakDark', 'setOak', 'setOakLit'] });
  });
  c.finish(g);
}
