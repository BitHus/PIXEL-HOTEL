// HEARTH AND STALL (27 Dec, sheet oudmodel1): the stone fireplace, the brick pillar, the long stall table and the Starcanopy bed, which were smooth
// orange or bright blue toy boxes. Built on the bench of the set pieces (models/craft.ts): grey field stone in pale mortar, real brick courses, dark neutral
// oak boards in blue-grey iron, wool and linen. Straight work, so built in code; the cloth is one bent skin.
// Ids, footprints, the lie seat, fire() spots and the drifting live part are the old ones. No marks on any piece.
import * as THREE from 'three';
import { fatCandle } from './chunky.ts';
import { bx, fire, glass, glow } from './common.ts';
import { Craft, plainMug, type Tone } from './craft.ts';
import { jarOf, planks } from './homeCraft.ts';
import { OAKS, out, shoe, TAU, type V3 } from './setCraft.ts';
import { cheese, cloth, skin } from './shopCraft.ts';

// ---------- masonry ----------

export type P2 = readonly [number, number];
/** Keeps the part of a convex outline where a x + b y >= k. */
export function clip(poly: readonly P2[], a: number, b: number, k: number): P2[] {
  const side = (p: P2): number => a * p[0] + b * p[1] - k;
  return poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const [s, t] = [side(p), side(q)];
    const cut: P2[] = s * t < 0 ? [[p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)]] : [];
    return s >= 0 ? [p, ...cut] : cut;
  });
}
const noise = (a: number, b: number): number => { const s = Math.sin(a * 91.7 + b * 47.3) * 9631.7; return s - Math.floor(s); };
const FIELD: readonly Tone[] = ['field', 'fieldPale', 'field', 'fieldDark', 'field', 'fieldPale', 'fieldDark'];
/**
 * Field stones on a wall of w x h (x round 0, y from 0, looking along +z): every stone takes the room nearest to it, so they always fit with one joint
 * between them. `mouth` = [half width, where its round part begins]: no stone comes inside that arch. `look` = other shades, a flatter face, a thinner joint.
 */
export function fieldStones(c: Craft, w: number, h: number, cols: number, rows: number, seed: number, mouth?: P2, look: { tones?: readonly Tone[]; proud?: number; gap?: number } = {}): void {
  const { tones = FIELD, proud = 0.034, gap = 0.013 } = look;
  const spots: P2[] = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols + (r % 2); i++) {
    const n = r * 17 + i + seed;
    spots.push([((i + (r % 2 ? 0 : 0.5) + (noise(n, 1) - 0.5) * 0.5) / cols - 0.5) * w, ((r + 0.5 + (noise(n, 2) - 0.5) * 0.5) / rows) * h]);
  }
  spots.forEach((s, k) => {
    let cell: P2[] = [[-w / 2 + gap, gap], [w / 2 - gap, gap], [w / 2 - gap, h - gap], [-w / 2 + gap, h - gap]];
    spots.forEach((o, m) => {
      if (m === k || cell.length < 3) return;
      const [dx, dy] = [s[0] - o[0], s[1] - o[1]];
      const l = Math.hypot(dx, dy);
      cell = clip(cell, dx / l, dy / l, (dx * (s[0] + o[0]) + dy * (s[1] + o[1])) / (2 * l) + gap);
    });
    if (mouth) {
      const [r, y] = mouth;
      const up = Math.max(0, s[1] - y);
      const l = Math.hypot(s[0], up);
      if (l < r * 0.9) return;
      cell = clip(cell, s[0] / l, up / l, r + (up / l) * y);
    }
    if (cell.length < 3) return;
    const [xs, ys] = [cell.map((p) => p[0]), cell.map((p) => p[1])];
    if (Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 0.07) return;
    // The corners are knocked off, so a stone is never a tile.
    const round = cell.flatMap((p, i): P2[] => {
      const [a, b] = [cell[(i + cell.length - 1) % cell.length]!, cell[(i + 1) % cell.length]!];
      const [u, v] = [[a[0] - p[0], a[1] - p[1]], [b[0] - p[0], b[1] - p[1]]] as const;
      const [lu, lv] = [Math.hypot(...u), Math.hypot(...v)];
      if (lu < 0.05 || lv < 0.05) return [p];
      if ((u[0] * v[0] + u[1] * v[1]) / (lu * lv) < -0.35) return [p];
      const t = Math.min(0.05, lu * 0.3, lv * 0.3);
      return [[p[0] + (u[0] / lu) * t, p[1] + (u[1] / lu) * t], [p[0] + (v[0] / lv) * t, p[1] + (v[1] / lv) * t]];
    });
    c.pillow(round, proud, proud * 0.88, tones[(k * 3 + seed) % tones.length]!);
  });
}

const BRICKS: readonly Tone[] = ['brickRed', 'brick', 'brickRed', 'brickDeep', 'brickRed', 'brickRedLit', 'brick', 'brickSmoked', 'brickRed'];
const brickTone = (n: number): Tone => BRICKS[(n + BRICKS.length) % BRICKS.length]!;

// ---------- 1. the stone fireplace (2 x 1) ----------

const HEARTH = { w: 1.84, y0: 0.15, y1: 1.28, back: -0.45, front: 0.27, r: 0.41, spring: 0.47 } as const;
export function fireplaceCraft(g: THREE.Group, w: number): void {
  const c = new Craft();
  const { w: W, y0, y1, back, front, r, spring } = HEARTH;
  const h = y1 - y0;
  const deep = 0.36;
  // The raised hearth: three dressed slabs.
  for (const [x, l] of [[-0.655, 0.65], [0, 0.65], [0.655, 0.65]] as const) c.board(l, y0, 0.94, 'dressed', x, 0, 0.02, { edge: 0.028 });
  // The mortar body round a real hollow.
  c.board(W, h, front - deep - back, 'mortar', 0, y0, (front - deep + back) / 2, { edge: 0 });
  for (const s of [-1, 1]) {
    c.board(W / 2 - r, h, deep, 'mortar', s * (W / 4 + r / 2), y0, front - deep / 2, { edge: 0 });
    c.board(0.02, spring - y0, deep - 0.01, 'soot', s * (r - 0.01), y0, front - deep / 2 - 0.005, { edge: 0, trim: true });
  }
  c.arch(r, r, deep, 'mortar', 0, spring, front, 8, [r, y1 - spring]);
  c.arch(r - 0.02, r + 0.01, deep - 0.01, 'soot', 0, spring, front - 0.005, 8);
  c.board(r * 2, spring + r - y0, 0.02, 'soot', 0, y0, front - deep + 0.008, { edge: 0, trim: true });
  c.board(r * 2 - 0.02, 0.014, deep, 'ironDark', 0, y0, front - deep / 2, { edge: 0, trim: true });
  // Field stones on all four sides.
  c.at([0, y0, front], [0, 0, 0], 1, () => fieldStones(c, W, h, 5, 5, 3, [r + 0.1, spring - y0]));
  c.at([0, y0, back], [0, Math.PI, 0], 1, () => fieldStones(c, W, h, 4, 3, 8));
  for (const s of [-1, 1]) c.at([(s * W) / 2, y0, (front + back) / 2], [0, (s * Math.PI) / 2, 0], 1, () => fieldStones(c, front - back, h, 2, 3, 20 + s * 5));
  // The arch: seven wedges on two dressed blocks a side, standing proud.
  const n = 7;
  const mid = r + 0.075;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI;
    c.at([Math.cos(a) * mid, spring + Math.sin(a) * mid, front - 0.03], [0, 0, a - Math.PI / 2], 1, () => c.board(0.172, 0.17, 0.18, i % 3 === 1 ? 'fieldPale' : 'dressed', 0, -0.085, 0, { edge: 0.02, taper: [1.3, 1] }));
  }
  for (const s of [-1, 1]) for (const k of [0, 1]) c.board(0.17 + k * 0.012, 0.155, 0.18, k ? 'dressed' : 'fieldPale', s * mid, y0 + 0.003 + k * 0.158, front - 0.03, { edge: 0 });
  // Two corbels under a thick oak beam; behind the beam the wall runs on.
  for (const s of [-1, 1]) c.board(0.2, 0.22, 0.2, 'dressed', s * 0.72, y1 - 0.22, front + 0.05, { edge: 0, grain: 'y', taper: [1.1, 1.25] });
  c.board(w * 0.995, 0.17, 0.76, 'setOakDark', 0, y1 - 0.01, 0.08, { edge: 0.03, grain: 'x' });
  for (const [x, l, t] of [[-0.625, 0.61, 'field'], [0, 0.62, 'fieldPale'], [0.625, 0.61, 'fieldDark']] as const) c.board(l, 0.165, 0.16, t, x, y1 - 0.01, -0.385, { edge: 0 });
  // The chimney: three courses of brick in running bond, a stone cap.
  const [cw, cd, cz, y] = [0.84, 0.46, -0.2, 1.44];
  const ch = 0.215;
  c.board(cw - 0.03, ch * 3, cd - 0.03, 'mortar', 0, y - 0.01, cz, { edge: 0 });
  for (let row = 0; row < 3; row++) {
    const cuts = row % 2 ? [0, 1 / 6, 1 / 2, 5 / 6, 1] : [0, 1 / 3, 2 / 3, 1];
    for (let i = 0; i + 1 < cuts.length; i++) for (const s of [-1, 1]) {
      const [a, b] = [cuts[i]! * cw, cuts[i + 1]! * cw];
      c.board(b - a - 0.016, ch - 0.016, cd / 2 - 0.008, brickTone(row * 5 + i * 2 + s), (a + b) / 2 - cw / 2, y + row * ch, cz + (s * cd) / 4, { edge: 0 });
    }
  }
  c.board(cw + 0.12, 0.13, cd + 0.12, 'dressed', 0, y + ch * 3 - 0.012, cz, { edge: 0.03 });
  // The logs, and a pewter mug.
  for (const [ly, lz, turn, l] of [[y0 + 0.075, 0.02, 0.06, 0.56], [y0 + 0.075, 0.18, -0.08, 0.52], [y0 + 0.185, 0.1, 0.16, 0.48]] as const) {
    c.turn([[0, 0], [0.066, 0], [0.066, l], [0, l]], 7, 'castleOakDark', (-l / 2) * Math.cos(turn), ly, lz + (l / 2) * Math.sin(turn), { rot: [0, turn, -Math.PI / 2], tones: ['honey', 'castleOakDark', 'honey'] });
  }
  plainMug(c, -w / 2 + 0.26, 1.44, 0.14, 'pewter', 1.1, 2.6);
  c.finish(g);
  // Embers under the logs.
  for (const [x, z, s] of [[-0.12, 0.1, 0.15], [0.06, 0.12, 0.19], [0.17, 0.06, 0.11]] as const) bx(g, s, 0.06, 0.12, glow('orange', 1.4), x, y0 + 0.012, z, 0);
  fatCandle(g, w / 2 - 0.24, 1.44, 0.14, 0.16, 0, 0.055);
  fire(g, 0, 0.4, 0.2, 0.15, 3, 4.5);
}

// ---------- 2. the brick pillar (1 x 1) ----------

/** Eight courses of four bricks each, laid round a mortar core and turned every course, so each side shows a running bond. */
export function brickPillarCraft(g: THREE.Group): void {
  const c = new Craft();
  c.board(0.94, 0.18, 0.94, 'dressed', 0, 0, 0, { edge: 0.035 });
  c.board(0.82, 0.16, 0.82, 'fieldPale', 0, 0.17, 0, { edge: 0.03 });
  const [W, B, H, y0, gap] = [0.7, 0.23, 0.175, 0.33, 0.018];
  const L = W - B;
  c.board(W - 0.036, H * 8, W - 0.036, 'mortar', 0, y0, 0, { edge: 0 });
  for (let r = 0; r < 8; r++) for (let q = 0; q < 4; q++) {
    const m = r % 2 ? 1 : -1;
    c.at([0, y0 + r * H + gap / 2, 0], [0, (q * Math.PI) / 2, 0], 1, () => c.board(L - gap, H - gap, B - gap, brickTone(r * 7 + q * 4 + (r >> 1)), (m * B) / 2, 0, (W - B) / 2 + gap / 2, { edge: 0.012 }));
  }
  // A flat iron tie half way.
  const yb = y0 + H * 4 - 0.055;
  c.board(W + 0.05, 0.11, W + 0.05, 'setIron', 0, yb, 0, { edge: 0.012 });
  for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) for (const k of [-0.24, 0, 0.24]) c.stud([dx * (W / 2 + 0.025) + dz * k, yb + 0.055, dz * (W / 2 + 0.025) + dx * k], [dx, 0, dz], 0.028, 'setIronLit');
  const top = y0 + H * 8;
  c.board(0.82, 0.13, 0.82, 'fieldPale', 0, top - 0.005, 0, { edge: 0.03 });
  c.board(0.94, 0.19, 0.94, 'dressed', 0, top + 0.115, 0, { edge: 0.035 });
  c.board(0.76, 0.12, 0.76, 'fieldPale', 0, top + 0.295, 0, { edge: 0.03 });
  c.finish(g);
}

// ---------- 3. the long stall table (3 x 2) ----------

const TOP = 0.82;
export function stallTableCraft(g: THREE.Group, w: number): void {
  const c = new Craft();
  const [hx, hz] = [w / 2 - 0.2, 0.55];
  // A dark body with standing boards in front and at the sides; its back stands against the wall of boards below.
  c.board(hx * 2 - 0.06, TOP - 0.1, hz * 2 + 0.06, 'walnut', 0, 0.02, -0.06, { edge: 0 });
  planks(c, hx * 2, TOP - 0.15, 0, 0.06, hz - 0.02, 9, OAKS, 0.04);
  for (const s of [-1, 1]) planks(c, hz * 2 + 0.06, TOP - 0.15, s * (hx - 0.02), 0.06, -0.07, 4, OAKS, 0.04, true);
  c.board(hx * 2, 0.1, 0.05, 'setOakLit', 0, 0, hz + 0.012, { edge: 0 });
  for (const sx of [-1, 1]) for (const y of [0, TOP - 0.29]) shoe(c, sx * (hx - 0.05), y, hz - 0.05, 0.2, 0.19, out(sx, 1), 0.2, 0);
  // The counter: four thick boards.
  for (let i = 0; i < 4; i++) c.board(w * 0.965 - (i % 2 ? 0.03 : 0), 0.11, 0.33, i % 2 ? 'setOak' : 'setOakLit', 0, TOP - 0.11, -0.45 + i * 0.33, { edge: 0.022, grain: 'x' });
  // The tall posts behind in iron caps, the short ones on the counter, and the rails that carry the cloth.
  const [px, pz, fz] = [w / 2 - 0.14, -0.72, 0.3];
  for (const s of [-1, 1]) {
    c.board(0.19, 2.1, 0.19, 'setOakLit', s * px, 0.02, pz, { edge: 0.024, grain: 'y' });
    shoe(c, s * px, 0, pz, 0.24, 0.22, [[s, 0, 0], [0, 0, -1]], 0.24, 0);
    shoe(c, s * px, 2.0, pz, 0.24, 0.2, [[s, 0, 0], [0, 0, 1], [0, 0, -1]], 0.24, 0);
    c.board(0.14, 0.92, 0.14, 'setOak', s * (px - 0.06), TOP - 0.01, fz, { edge: 0, grain: 'y' });
    c.beam([s * (px - 0.06), 2.07, pz + 0.06], [s * (px - 0.06), 1.69, fz + 0.04], 0.09, 0.09, 'setOak', { edge: 0 });
  }
  c.board(px * 2 - 0.16, 0.11, 0.11, 'setOak', 0, 2.02, pz, { edge: 0 });
  c.board(px * 2, 0.1, 0.1, 'setOak', 0, 1.62, fz, { edge: 0 });
  // The back: a low boarded wall behind the goods, a shelf on two brackets with three jars.
  planks(c, px * 2 - 0.18, 1.14, 0, 0.08, pz + 0.02, 9, OAKS, 0.06);
  c.board(px * 2 - 0.18, 0.09, 0.12, 'setOakLit', 0, 1.18, pz + 0.02, { edge: 0 });
  c.board(px * 2 - 0.3, 0.05, 0.24, 'setOakLit', 0, 0.62, pz - 0.12, { edge: 0 });
  for (const x of [-0.7, 0.7]) c.board(0.07, 0.16, 0.16, 'setOakDark', x, 0.47, pz - 0.08, { edge: 0, taper: [1, 1.2] });
  jarOf(c, -0.78, 0.665, pz - 0.13, 'sack', 0.09, 0.2);
  jarOf(c, 0.05, 0.665, pz - 0.13, 'navy', 0.085, 0.19);
  jarOf(c, 0.78, 0.665, pz - 0.13, 'clay', 0.08, 0.17);
  // Three slatted crates that lean to the buyer.
  const crate = (x: number, fill: () => void): void => {
    c.board(0.5, 0.17, 0.09, 'setOakDark', x, TOP - 0.01, 0.0, { edge: 0 });
    c.at([x, TOP + 0.085, 0.2], [0.3, 0, 0], 1, () => {
      c.board(0.6, 0.03, 0.5, 'setOakDark', 0, 0, 0, { edge: 0 });
      for (const s of [-1, 1]) {
        c.board(0.62, 0.15, 0.035, 'honey', 0, -0.01, s * 0.25, { edge: 0 });
        c.board(0.035, 0.15, 0.47, 'honey', s * 0.295, -0.01, 0, { edge: 0 });
      }
      fill();
    });
  };
  const sprout = (x: number, z: number): void => {
    c.turn([[0, 0], [0.11, 0.01], [0.15, 0.1], [0.12, 0.2], [0, 0.24]], 8, 'leaf', x, 0.02, z, { tones: ['leafDark', 'leafDark', 'leaf', 'leafPale'], staves: true });
    for (let i = 0; i < 3; i++) c.at([x, 0.04, z], [0, i * 2.1 + x * 3, 0], 1, () => c.board(0.16, 0.17, 0.02, 'moss', 0, 0, 0.14, { edge: 0, trim: true, grain: 'y', rot: [0.12, 0, 0], taper: [0.7, 1] }));
  };
  crate(-0.92, () => { for (let i = 0; i < 6; i++) c.turn([[0, 0.02], [0.098, 0.08], [0.075, 0.16], [0, 0.145]], 7, i % 2 ? 'oxblood' : 'russet', -0.18 + (i % 3) * 0.18, 0.015, i < 3 ? 0.11 : -0.1); });
  crate(-0.22, () => { for (const s of [-1, 1]) sprout(s * 0.14, s * 0.02); });
  crate(0.48, () => {
    for (const [x, z, y, t] of [[-0.15, 0, 0.03, 0.1], [0.02, 0.01, 0.03, -0.08], [0.18, -0.01, 0.03, 0.12]] as const) {
      c.at([x, y, z], [0, t, 0], 1, () => {
        c.board(0.16, 0.14, 0.38, 'bread', 0, 0, 0, { edge: 0.05, grain: 'z' });
        for (const k of [0.04]) c.board(0.1, 0.012, 0.025, 'pale', 0, 0.136, k, { edge: 0, trim: true, rot: [0, 0.5, 0] });
      });
    }
  });
  cheese(c, 1.06, TOP, 0.3, 1.25, -0.2);
  c.finish(g);
  // The awning: one cloth over the back rail, sagging to the front rail, a wavy hem on both ends.
  const n = 7;
  const line: readonly V3[] = [[1.78, pz - 0.075, 0], [2.145, pz - 0.07, 0], [2.15, pz + 0.05, 0], [1.99, -0.25, 0.03], [1.8, 0.32, 0.01], [1.5, 0.92, 0]];
  cloth(g, (u, v) => {
    const j = Math.round(v * (line.length - 1));
    const [y, z, sag] = line[j]!;
    const hem = j === 0 || j === line.length - 1 ? 0.06 * Math.abs(Math.sin(Math.PI * u * n)) : 0;
    const wide = w * (j < 3 ? 0.81 : 0.81 + 0.06 * (j - 2));
    return [(0.5 - u) * wide, y - hem - sag * Math.sin(Math.PI * u), z];
  }, n * 2, line.length - 1, (u) => (Math.floor(u * n) % 2 ? 'flour' : 'russet'), 0.02);
}

// ---------- 4. the Starcanopy bed (2 x 3) ----------

/** `drift` = the live part: a brass ring with five glass bead lamps on cords, turning slowly on its rod under the oak cross rail. */
export function starcanopyCraft(g: THREE.Group, w: number, d: number, drift: THREE.Group): void {
  const c = new Craft();
  const [px, pz, H] = [w / 2 - 0.15, d / 2 - 0.15, 2.72];
  const edge = -0.1; // where the wool ends; the foot half stays open
  // The posts: square behind the drapes, turned at the foot; iron shoes, thick oak caps.
  for (const s of [-1, 1]) {
    c.board(0.19, H, 0.19, 'setOakLit', s * px, 0.02, -pz, { edge: 0, grain: 'y' });
    c.board(0.19, 0.72, 0.19, 'setOakLit', s * px, 0.02, pz, { edge: 0, grain: 'y' });
    c.turn([[0.1, 0.72], [0.065, 0.79], [0.115, 0.92], [0.07, 1.1], [0.075, 1.78], [0.112, 1.97], [0.06, 2.12], [0.088, 2.2]], 7, 'setOakLit', s * px, 0, pz);
    c.board(0.19, H - 2.18, 0.19, 'setOakLit', s * px, 2.19, pz, { edge: 0, grain: 'y' });
    for (const z of [-pz, pz]) {
      shoe(c, s * px, 0, z, 0.25, 0.23, out(s, Math.sign(z)), 0.25, 0);
      c.board(0.26, 0.13, 0.26, 'setOakDark', s * px, H, z, { edge: 0.035 });
    }
    // Side board and top rail.
    c.board(0.09, 0.3, pz * 2 - 0.18, 'setOak', s * px, 0.2, 0, { edge: 0, grain: 'z' });
    c.board(0.11, 0.14, pz * 2 - 0.18, 'setOak', s * px, H - 0.17, 0, { edge: 0, grain: 'z' });
  }
  for (const z of [-pz, edge - 0.07, pz]) c.board(px * 2 - 0.1, 0.14, 0.11, 'setOak', 0, H - 0.17, z, { edge: 0 });
  // Foot board and head board under an arched rail.
  planks(c, px * 2 - 0.16, 0.42, 0, 0.18, pz, 5, OAKS, 0.07);
  c.board(px * 2 - 0.16, 0.1, 0.13, 'setOakLit', 0, 0.58, pz, { edge: 0 });
  const bow = (k: number): number => 1.22 + 0.26 * Math.cos((k * Math.PI) / 2);
  planks(c, px * 2 - 0.16, 0, 0, 0.18, -pz, 6, OAKS, 0.07, false, (i) => bow((i - 2.5) / 3) - 0.2);
  const arc = Array.from({ length: 6 }, (_, i) => -1 + i / 2.5);
  c.sawn([...arc.map((k): P2 => [k * (px - 0.08), bow(k)]), ...[...arc].reverse().map((k): P2 => [k * (px - 0.08), bow(k) - 0.16])], 0.13, 'setOakLit', 0, 0, -pz, { grain: 'x' });
  // The bed: linen, two pillows, the turned hem.
  c.board(px * 2 - 0.09, 0.27, pz * 2 - 0.08, 'cream', 0, 0.26, 0, { edge: 0 });
  for (const s of [-1, 1]) c.board(0.68, 0.17, 0.42, 'foam', s * 0.38, 0.5, -pz + 0.36, { edge: 0.06, rot: [0.16, s * 0.05, 0] });
  c.board(px * 2 - 0.08, 0.03, 0.72, 'foam', 0, 0.525, -0.95 + 0.07, { edge: 0 });
  c.board(px * 2 - 0.11, 0.05, 0.22, 'foam', 0, 0.535, -0.46, { edge: 0 });
  c.finish(g);
  // The quilt, stitched in squares; its top stays under BED_TOP.
  const [cols, rows] = [8, 8];
  skin(g, (u, v) => {
    const [i, j] = [Math.round(u * cols), Math.round(v * rows)];
    return [(0.5 - u) * (px * 2 - 0.085), 0.545 + (i % 2 && j % 2 ? 0.045 : 0), -0.44 + v * (pz + 0.38)];
  }, cols, rows, () => 'nightWool', { shade: (i, j) => (i % 2 && j % 2 ? 1.45 : i % 2 || j % 2 ? 1.05 : 0.62) });
  // The half canopy: one wool cloth up the back, over the rails, down in a scalloped edge; a brass cord along it.
  const X = w / 2 - 0.022;
  const zb = -d / 2 + 0.022;
  const lap = H + 0.002;
  const wave = (u: number, n: number): number => 0.09 * Math.abs(Math.sin(Math.PI * u * n));
  const roof: readonly P2[] = [[1.86, zb], [lap - 0.05, zb], [lap, zb + 0.07], [lap, edge - 0.05], [lap - 0.05, edge], [2.44, edge + 0.02]];
  cloth(g, (u, v) => {
    const j = Math.round(v * (roof.length - 1));
    const [y, z] = roof[j]!;
    return [(0.5 - u) * 2 * (px - 0.1), y - (j === 0 || j === roof.length - 1 ? wave(u, 4) : 0), z];
  }, 8, roof.length - 1, () => 'nightWool');
  const k = new Craft(0, 0);
  k.tube(Array.from({ length: 9 }, (_, i): V3 => [(0.5 - i / 8) * 2 * (px - 0.1), 2.445 - wave(i / 8, 4), edge + 0.034]), 0.018, 'brass', 3);
  // The narrow side falls, outside the rails.
  for (const s of [-1, 1]) {
    const run = (u: number): number => (s > 0 ? u : 1 - u);
    const z = (u: number): number => -pz + 0.12 + run(u) * (edge + pz - 0.12);
    cloth(g, (u, v) => [s * (v < 0.4 ? px - 0.1 + v * 0.42 : X - 0.05 + v * 0.03), v < 0.2 ? lap : v < 0.6 ? lap - 0.02 : 2.44 - wave(u, 3), z(u)], 6, 2, () => 'nightWool');
    k.tube(Array.from({ length: 7 }, (_, i): V3 => [s * (X - 0.002), 2.445 - wave(i / 6, 3), z(i / 6)]), 0.016, 'brass', 3);
    // A drape at the head post, gathered by a brass cord.
    skin(g, (u, v) => {
      const j = Math.round(v * 4);
      const [y, r] = ([[H - 0.1, 0.15], [1.9, 0.13], [1.22, 0.07], [0.95, 0.12], [0.62, 0.15]] as const)[j]!;
      const e = Math.round(u * 10);
      const a = u * TAU;
      const q = r * (e % 2 ? 1.12 : 0.8);
      return [s * (px - 0.12) + Math.cos(a) * q * 0.62, y, -pz + 0.24 + Math.sin(a) * q * (j < 2 ? 1.5 : 1)];
    }, 10, 4, () => 'nightWoolLit', { shade: (i) => (i % 2 ? 1.05 : 0.66) });
    k.turn([[0.055, 0], [0.085, 0], [0.085, 0.05], [0.055, 0.05]], 7, 'brass', s * (px - 0.12), 1.19, -pz + 0.24, { trim: true });
  }
  k.finish(g);

  // The lamps. y = 0 of the live part is the ring; its rod runs up into the cross rail, further than the ring ever sinks.
  const l = new Craft(0, 0);
  l.tube([[0, 0.02, 0], [0, 0.33, 0]], 0.016, 'brass', 5);
  l.turn([[0, -0.04], [0.045, -0.01], [0.045, 0.03], [0, 0.06]], 7, 'brass');
  l.tube(Array.from({ length: 8 }, (_, i): V3 => [Math.cos((i / 8) * TAU) * 0.35, 0, Math.sin((i / 8) * TAU) * 0.35]), 0.018, 'brass', 4, true);
  for (const a of [0, Math.PI / 2]) l.board(0.68, 0.018, 0.022, 'brass', 0, -0.009, 0, { edge: 0, trim: true, rot: [0, a, 0] });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const [x, z, y] = [Math.cos(a) * 0.34, Math.sin(a) * 0.34, -0.17 - (i % 2) * 0.13];
    l.board(0.014, -y - 0.05, 0.014, 'brass', x, y + 0.06, z, { edge: 0, trim: true });
    l.turn([[0.045, 0], [0.02, 0.045], [0, 0.045]], 5, 'brass', x, y + 0.055, z, { trim: true });
    bx(drift, 0.05, 0.07, 0.05, glow('butter', 1.6), x, y - 0.035, z, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 4), glass('white', 0.3));
    bulb.position.set(x, y, z);
    drift.add(bulb);
  }
  l.finish(drift);
}
