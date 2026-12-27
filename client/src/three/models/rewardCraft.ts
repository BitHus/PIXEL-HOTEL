// REWARDS AND LAMPS (27 Dec, sheets oudmodel2 and oudmodel3): the copper still, the gilded cask, the vault chest, the lantern post in its plain and its
// winter coat and the glass lamp, which were smooth orange toys. Built on the bench of the set pieces (models/craft.ts): hammered copper on grey stone,
// dark staves under gold hoops, oak boards in blue-grey iron, clear glass with a candle in it.
// Ids, footprints and the light values are the old ones. No marks on any piece.
import type * as THREE from 'three';
import { matLook } from '../kit.ts';
import { cy, fire } from './common.ts';
import { rb } from './chunky.ts';
import { Craft, type Tone } from './craft.ts';
import { planks } from './homeCraft.ts';
import { OAKS, shoe, TAU, type V3 } from './setCraft.ts';

const ALL: readonly V3[] = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
/** A hoop round a turned body with n rivets on it. */
function hoop(c: Craft, r0: number, r1: number, y0: number, y1: number, sides: number, n: number, tone: Tone, rivet: Tone, t = 0.022): void {
  c.band(r0, y0, y1, t, sides, tone, 0, 0, 0, r1);
  const r = ((r0 + r1) / 2 + t) * Math.cos(Math.PI / sides);
  for (let i = 0; i < n; i++) {
    const a = (Math.floor((i / n) * sides) / sides) * TAU;
    c.stud([Math.cos(a) * r, (y0 + y1) / 2, Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], 0.024, rivet);
  }
}

// ---------- 1. the copper showpiece still (2 x 1) ----------

export function copperStillCraft(g: THREE.Group): void {
  const c = new Craft();
  const [kx, tx] = [-0.47, 0.54];
  // The hearth: two courses of grey blocks and a small iron door.
  const stones: readonly Tone[] = ['dressed', 'field', 'fieldPale', 'field', 'dressed'];
  c.board(0.92, 0.5, 0.86, 'mortar', kx, 0, 0, { edge: 0 });
  for (const [r, cuts] of [[0, [0, 0.36, 0.7, 1]], [1, [0, 0.52, 1]]] as const) for (let i = 0; i + 1 < cuts.length; i++) for (const s of [-1, 1]) {
    const [a, b] = [cuts[i]! * 0.96, cuts[i + 1]! * 0.96];
    c.board(b - a - 0.014, 0.25, 0.442, stones[(r * 2 + i + (s > 0 ? 1 : 0)) % 5]!, kx - 0.48 + (a + b) / 2, r * 0.258, s * 0.228, { edge: 0.022 });
  }
  c.board(0.42, 0.33, 0.04, 'ironDark', kx, 0.09, 0.456, { edge: 0 });
  c.board(0.34, 0.25, 0.04, 'setIron', kx, 0.13, 0.475, { edge: 0.012 });
  c.stud([kx + 0.11, 0.255, 0.495], [0, 0, 1], 0.034, 'setIronLit');
  // The kettle: a round belly, a waist, an onion helmet.
  c.at([kx, 0.5, 0], [0, 0, 0], 1, () => {
    c.turn([[0, 0], [0.34, 0], [0.425, 0.11], [0.435, 0.22], [0.38, 0.34], [0.325, 0.4], [0.345, 0.5], [0.3, 0.6], [0.19, 0.7], [0.12, 0.8], [0.1, 0.9], [0, 0.9]], 16, 'copperRose', 0, 0, 0, { tones: ['copper', 'copper', 'copper', 'copperRose', 'copperRose', 'copper', 'copperRose', 'copperLit', 'copperLit', 'copperRose', 'copperRose'] });
    hoop(c, 0.362, 0.382, 0.0, 0.07, 16, 8, 'setIron', 'copperShine');
    hoop(c, 0.34, 0.34, 0.375, 0.445, 16, 8, 'setIron', 'copperShine');
    hoop(c, 0.106, 0.097, 0.84, 0.915, 16, 4, 'setIron', 'copperShine');
  });
  // The tub: standing staves, three hoops, a boarded lid.
  c.at([tx, 0, 0], [0, 0, 0], 1, () => {
    const r = (y: number): number => 0.405 - y * 0.03;
    c.turn([[0, 0], [r(0), 0], [r(1.06), 1.06], [r(1.06) - 0.05, 1.06], [r(1.06) - 0.05, 1.03], [0, 1.03]], 14, 'setOak', 0, 0, 0, { staves: true, boards: 5, tones: ['setOakDark', 'setOakLit', 'setOakLit', 'setOakDark', 'setOak'] });
    for (const y of [0.13, 0.5, 0.87]) hoop(c, r(y), r(y + 0.08), y, y + 0.08, 14, 5, 'setIron', 'setIronLit');
    c.band(0.078, 1.02, 1.13, 0.045, 10, 'setIron');
  });
  // The swan neck: one smooth bend from the helmet into the tub.
  const [y1, y2, top] = [1.36, 1.06, 1.74];
  const [mx, half] = [(kx + tx) / 2, (tx - kx) / 2];
  c.tube([[kx, y1, 0], ...Array.from({ length: 11 }, (_, i): V3 => {
    const a = Math.PI - (i / 10) * Math.PI;
    const y0 = i < 5 ? 1.42 : 1.36;
    return [mx + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * half, y0 + Math.sin(a) ** 0.8 * (top - y0 - 0.075), 0];
  }), [tx, y2, 0]], 0.078, 'copperLit', 9);
  // The spout low on the tub, and the crock it drips into.
  c.tube([[tx, 0.42, 0.34], [tx, 0.42, 0.42], [tx, 0.36, 0.445], [tx, 0.27, 0.445]], 0.035, 'copperLit', 6);
  c.turn([[0, 0], [0.09, 0], [0.105, 0.05], [0.1, 0.17], [0.07, 0.2], [0.085, 0.235], [0.06, 0.235], [0, 0.15]], 9, 'sack', tx, 0, 0.392, { tones: [undefined, 'sack', 'cream', 'cream', 'sack', 'sack', 'dark'] });
  c.finish(g);
}

// ---------- 2. the gilded landmark cask (2 x 1) ----------

const CASK: readonly (readonly [number, number])[] = [[0.375, 0], [0.435, 0.3], [0.465, 0.62], [0.468, 0.88], [0.465, 1.14], [0.435, 1.46], [0.375, 1.76]];
const caskR = (y: number): number => {
  const i = Math.max(1, CASK.findIndex((p) => p[1] >= y));
  const [a, b] = [CASK[i - 1]!, CASK[i]!];
  return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
};
export function gildedCaskCraft(g: THREE.Group): void {
  const c = new Craft();
  const Y = 0.8;
  const n = 20;
  // The cradle: two sawn saddles that follow the belly, on gold feet, a rail between them.
  for (const s of [-1, 1]) {
    const x = s * 0.56;
    const R = 0.45;
    const cup = Array.from({ length: 7 }, (_, i): readonly [number, number] => { const a = -Math.PI + 0.32 + (i / 6) * (Math.PI - 0.64); return [Math.cos(a) * R, Y + Math.sin(a) * R]; });
    c.sawn([[-0.44, 0.08], [-0.22, 0.08], [-0.13, 0.18], [0.13, 0.18], [0.22, 0.08], [0.44, 0.08], [0.47, 0.6], ...[...cup].reverse(), [-0.47, 0.6]], 0.2, 'setOakDark', x, 0, 0, { rot: [0, -Math.PI / 2, 0], edge: 0.024 });
    for (const z of [-1, 1]) c.board(0.25, 0.13, 0.25, 'gold', x, 0, z * 0.36, { edge: 0.02 });
  }
  c.board(1.0, 0.13, 0.16, 'setOakDark', 0, 0.19, 0, { edge: 0.02 });
  // The cask lies along x: dark staves, six gold hoops, a gold rim round boarded heads.
  c.at([-0.88, Y, 0], [0, 0, -Math.PI / 2], 1, () => {
    c.turn([[0, 0.03], [0.34, 0.03], ...CASK, [0.34, 1.73], [0, 1.73]], n, 'setOakDark', 0, 0, 0, { staves: true, boards: 5, tones: ['setOak', 'gold', ...CASK.slice(1).map((): Tone => 'setOakDark'), 'gold', 'setOak'] });
    for (const [y, k] of [[0.02, 0], [0.33, 7], [0.655, 0], [1.02, 0], [1.345, 7], [1.655, 0]] as const) {
      c.band(caskR(y), y, y + 0.085, 0.022, n, k ? 'goldLit' : 'gold', 0, 0, 0, caskR(y + 0.085));
      const r = (caskR(y + 0.042) + 0.02) * Math.cos(Math.PI / n);
      for (let i = 0; i < 5; i++) { const a = ((i * 4 + 1) / n) * TAU; c.stud([Math.cos(a) * r, y + 0.042, Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], 0.024, 'goldLit'); }
    }
  });
  // A cross board on both heads; the tap on the right one, the bung on top.
  for (const s of [-1, 1]) {
    c.board(0.045, 0.13, 0.64, 'setOakLit', s * 0.868, Y + 0.02, 0, { edge: 0.012, grain: 'z' });
    for (const z of [-0.24, 0.24]) c.stud([s * 0.89, Y + 0.085, z], [s, 0, 0], 0.026, 'goldLit');
  }
  c.tube([[0.84, Y - 0.16, 0.1], [0.94, Y - 0.16, 0.1], [0.965, Y - 0.19, 0.1], [0.965, Y - 0.29, 0.1]], 0.034, 'gold', 7);
  c.board(0.04, 0.09, 0.04, 'gold', 0.925, Y - 0.14, 0.1, { edge: 0 });
  c.board(0.045, 0.045, 0.17, 'goldLit', 0.925, Y - 0.06, 0.1, { edge: 0.012 });
  c.turn([[0.085, 0], [0.085, 0.05], [0.105, 0.055], [0.105, 0.1], [0, 0.11]], 12, 'gold', 0, Y + 0.45, 0, { tones: ['gold', 'gold', 'gold', 'goldLit'] });
  c.finish(g);
}

// ---------- 3. the vault chest (1 x 1) ----------

export function vaultChestCraft(g: THREE.Group): void {
  const c = new Craft();
  const [W, D, H, z0, t] = [0.88, 0.6, 0.52, 0.144, 0.06];
  const zb = z0 - D / 2;
  // The body: standing boards with a real hollow, a floor of gold under the coins.
  for (const s of [-1, 1]) {
    planks(c, W, H - 0.035, 0, 0.02, z0 + s * (D / 2 - t / 2), 5, OAKS, t);
    planks(c, D - t * 2, H - 0.035, s * (W / 2 - t / 2), 0.02, z0, 3, OAKS, t, true);
  }
  c.board(W - 0.1, 0.36, D - 0.1, 'setOakDark', 0, 0.02, z0, { edge: 0 });
  // Iron: a band along the foot and one under the lip, corner blocks on both, rings at the sides, the lock.
  for (const y of [0, H - 0.13]) {
    for (const s of [-1, 1]) {
      c.board(W, 0.085, 0.024, 'setIron', 0, y + 0.02, z0 + s * (D / 2 + 0.01), { edge: 0, trim: true });
      c.board(0.024, 0.085, D, 'setIron', s * (W / 2 + 0.01), y + 0.02, z0, { edge: 0, trim: true });
      for (const x of [-0.17, 0.17]) c.stud([x, y + 0.062, z0 + s * (D / 2 + 0.022)], [0, 0, s], 0.018, 'setIronLit');
      for (const f of [-1, 1]) {
        c.board(0.15, 0.13, 0.15, 'setIron', s * (W / 2 - 0.045), y, z0 + f * (D / 2 - 0.045), { edge: 0.012 });
        c.stud([s * (W / 2 - 0.045), y + 0.065, z0 + f * (D / 2 + 0.03)], [0, 0, f], 0.026, 'setIronLit');
        c.stud([s * (W / 2 + 0.03), y + 0.065, z0 + f * (D / 2 - 0.045)], [s, 0, 0], 0.026, 'setIronLit');
      }
    }
  }
  for (const s of [-1, 1]) {
    c.stud([s * (W / 2 + 0.018), 0.32, z0], [s, 0, 0], 0.045, 'setIronLit');
    c.tube(Array.from({ length: 9 }, (_, i): V3 => [s * (W / 2 + 0.022), 0.245 + Math.sin((i / 9) * TAU) * 0.075, z0 + Math.cos((i / 9) * TAU) * 0.075]), 0.017, 'setIronLit', 4, true);
  }
  c.board(0.19, 0.21, 0.035, 'setIronLit', 0, H - 0.2, z0 + D / 2 + 0.03, { edge: 0.01 });
  c.turn([[0.028, 0], [0.028, 0.006], [0, 0.006]], 7, 'dark', 0, H - 0.075, z0 + D / 2 + 0.047, { rot: [Math.PI / 2, 0, 0], trim: true });
  c.board(0.024, 0.075, 0.006, 'dark', 0, H - 0.15, z0 + D / 2 + 0.05, { edge: 0, trim: true });
  // The lid, a barrel top thrown back on two hinges. Built shut (its hinge line at 0), then turned open.
  const R = D / 2;
  c.at([0, H - 0.005, zb + 0.02], [-1.8, 0, 0], 1, () => {
    const n = 6;
    const arc = (r: number, i: number): readonly [number, number] => { const a = Math.PI - (i / n) * Math.PI; return [R + Math.cos(a) * r, Math.sin(a) * r * 0.86]; };
    for (let i = 0; i < n; i++) {
      const [[za, ya], [zc, yc]] = [arc(R - 0.02, i), arc(R - 0.02, i + 1)];
      const len = Math.hypot(zc - za, yc - ya);
      const turn = -Math.atan2(yc - ya, zc - za);
      const put = (w: number, h: number, up: number, tone: Tone, x: number, extra = 0): void => {
        c.at([x, (ya + yc) / 2, (za + zc) / 2], [turn, 0, 0], 1, () => c.board(w, h, len + 0.012 + extra, tone, 0, up, 0, { edge: 0, grain: 'x' }));
      };
      put(W - 0.02, 0.05, -0.025, OAKS[i % 5]!, 0);
      for (const x of [-1, 0, 1]) {
        put(0.115 + (i % 2) * 0.006, 0.075, -0.03, 'setIron', x * (W / 2 - 0.035), 0.01);
        if (i % 2 === (x ? 0 : 1)) c.at([x * (W / 2 - 0.035), (ya + yc) / 2, (za + zc) / 2], [turn, 0, 0], 1, () => c.stud([0, 0.045, 0], [0, 1, 0], 0.026, 'setIronLit'));
      }
    }
    // The two round ends.
    for (const s of [-1, 1]) c.sawn(Array.from({ length: n + 1 }, (_, i) => { const [z, y] = arc(R - 0.035, i); return [z, y] as const; }), 0.05, 'setOak', s * (W / 2 - 0.05), 0, 0, { rot: [0, -Math.PI / 2, 0], edge: 0, grain: 'x' });
  });
  for (const s of [-1, 1]) c.board(0.13, 0.13, 0.05, 'setIronLit', s * 0.26, H - 0.09, zb - 0.02, { edge: 0.012 });
  // The hoard: a bed of coins that rises to the middle, all of it inside the four walls, and two plain bars.
  const [ix, iz] = [W / 2 - t - 0.085, D / 2 - t - 0.085];
  for (let i = 0; i < 24; i++) {
    const a = i * 2.39996;
    const k = Math.sqrt((i + 0.5) / 24);
    const [x, z] = [Math.max(-1, Math.min(1, Math.cos(a) * k * 1.25)) * ix, Math.max(-1, Math.min(1, Math.sin(a) * k * 1.25)) * iz];
    const y = 0.385 + (1 - k) * 0.12 + (i % 3) * 0.012;
    c.turn([[0, 0], [0.078, 0], [0.078, 0.028], [0, 0.028]], 8, i % 6 === 4 ? 'pewter' : i % 3 ? 'gold' : 'goldLit', x, y, z0 + z, { rot: [Math.sin(a) * k * 0.42, 0, -Math.cos(a) * k * 0.42], trim: true });
  }
  c.board(0.62, 0.05, 0.34, 'gold', 0, 0.36, z0, { edge: 0 });
  c.board(0.4, 0.07, 0.2, 'gold', 0, 0.4, z0, { edge: 0 });
  for (const [x, z, y, r] of [[-0.1, 0.02, 0.5, 0.35], [0.15, 0.07, 0.475, -0.4]] as const) c.board(0.28, 0.085, 0.13, 'goldLit', x, y, z0 + z, { edge: 0.012, taper: [0.86, 0.74], rot: [0.12, r, 0.08] });
  c.finish(g);
}

// ---------- 4. the lantern posts (1 x 1) ----------

/** Where the lantern hangs: in front of its post, inside the cell. */
const LAMP = { z: 0.24, y: 1.36, post: -0.15 } as const;
export function lanternPostCraft(g: THREE.Group, winter = false): void {
  const c = new Craft();
  const { z, y, post } = LAMP;
  c.board(0.62, 0.14, 0.62, 'dressed', 0, 0, post, { edge: 0.03 });
  c.board(0.46, 0.13, 0.46, 'fieldPale', 0, 0.13, post, { edge: 0.028 });
  c.board(0.23, 1.8, 0.23, 'setOakLit', 0, 0.25, post, { edge: 0.024, grain: 'y' });
  shoe(c, 0, 0.255, post, 0.29, 0.17, ALL);
  shoe(c, 0, 1.96, post, 0.29, 0.14, ALL);
  c.board(0.23, 0.06, 0.23, 'setIronLit', 0, 2.095, post, { edge: 0.02, taper: [0.7, 0.7] });
  // The arm: a forged bow with a curled tip under it.
  c.board(0.11, 0.3, 0.035, 'setIron', 0, 1.6, post + 0.128, { edge: 0.01 });
  c.tube([[0, 1.66, post + 0.13], [0, 1.82, post + 0.2], [0, 1.93, post + 0.3], [0, 1.95, z], [0, 1.89, z + 0.08], [0, 1.81, z + 0.06], [0, 1.81, z]], 0.032, 'setIron', 6);
  c.tube([[0, 1.81, z], [0, 1.72, z]], 0.018, 'setIronLit', 5);
  // The lantern: a flared roof, four corner bars, a cross bar in every pane, a riveted foot.
  c.turn([[0, 0], [0.29, 0], [0.285, 0.03], [0.17, 0.12], [0.06, 0.18], [0, 0.18]], 4, 'setIron', 0, y + 0.22, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.04, 0.36, 0.04, 'setIron', sx * 0.15, y - 0.13, z + sz * 0.15, { edge: 0 });
  for (const s of [-1, 1]) {
    c.board(0.3, 0.02, 0.02, 'setIronLit', 0, y + 0.075, z + s * 0.153, { edge: 0, trim: true });
    c.board(0.02, 0.02, 0.3, 'setIronLit', s * 0.153, y + 0.075, z, { edge: 0, trim: true });
  }
  c.board(0.38, 0.06, 0.38, 'setIron', 0, y - 0.18, z, { edge: 0.016 });
  c.turn([[0, 0], [0.075, 0], [0.07, 0.13], [0, 0.125]], 8, 'wax', 0, y - 0.125, z);
  if (winter) {
    // Snow lies on every flat top; a fir garland winds up the post; a wool bow under the arm.
    c.turn([[0, 0], [0.27, 0], [0.25, 0.07], [0.14, 0.15], [0, 0.17]], 8, 'foam', 0, y + 0.262, z);
    c.board(0.33, 0.1, 0.33, 'foam', 0, 2.11, post, { edge: 0.045 });
    for (const [w, h] of [[0.65, 0.115], [0.49, 0.235]] as const) for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      const lip = 0.12;
      c.board(dx ? lip : w, 0.055, dx ? w - lip * 2 : lip, 'foam', dx * (w / 2 - lip / 2), h, post + dz * (w / 2 - lip / 2), { edge: 0.022 });
    }
    const turns = 20;
    const at = (i: number): V3 => {
      const a = (i / turns) * TAU * 1.7 + 0.9;
      const k = 0.15 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      return [Math.cos(a) * k, 0.46 + (i / turns) * 1.3, post + Math.sin(a) * k];
    };
    for (let i = 0; i < turns; i++) {
      // One fir tuft: a blunt cone that lies over the root of the next.
      const [p, q] = [at(i), at(i + 1)];
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const;
      c.beam([p[0] - d[0] * 0.2, p[1] - d[1] * 0.2 + (i % 2) * 0.02, p[2] - d[2] * 0.2], [q[0] + d[0] * 0.2, q[1] + d[1] * 0.2, q[2] + d[2] * 0.2], 0.115, 0.1, i % 3 ? 'forest' : 'leafDark', { edge: 0, taper: [0.35, 0.45] });
      if (i % 3 === 1) { const p = at(i); c.turn([[0, 0], [0.03, 0.015], [0, 0.05]], 6, 'oxblood', p[0] * 1.35, p[1], post + (p[2] - post) * 1.35, { trim: true }); }
    }
    const by = 1.06;
    for (const s of [-1, 1]) {
      const bow = (dx: number, dy: number, w: number, h: number, r: number): void => { c.board(w, h, 0.06, dy < 0 ? 'oxbloodDark' : 'oxblood', s * dx, by + dy, post + 0.145, { edge: 0.02, rot: [0, 0, s * r], trim: true }); };
      bow(0.1, -0.055, 0.17, 0.13, 0.3);
      bow(0.055, -0.26, 0.075, 0.25, 0.22);
    }
    c.board(0.075, 0.09, 0.09, 'oxblood', 0, by - 0.04, post + 0.15, { edge: 0.022 });
  }
  c.finish(g);
  rb(g, 0.27, 0.35, 0.27, matLook('butter', { rough: 0.2, opacity: 0.62, glow: 0.95 }), 0, y - 0.125, z, 0.01);
  fire(g, 0, y + 0.005, z, 0.06, 2.2, 4.5);
}

// ---------- 5. the glass lamp (1 x 1) ----------

export function glassLampCraft(g: THREE.Group): void {
  const c = new Craft();
  c.turn([[0, 0], [0.3, 0], [0.305, 0.1], [0.27, 0.13], [0.2, 0.14], [0.2, 0.2], [0.13, 0.25], [0.1, 0.36], [0.105, 0.5], [0.15, 0.56], [0.15, 0.64], [0.1, 0.69], [0.13, 0.78], [0, 0.78]], 12, 'setOak', 0, 0, 0, { tones: ['setOakDark', 'setOakDark', 'setOak', 'setOak', 'setOakLit', 'setOakLit', 'setOak', 'setOak', 'setOakLit', 'setOakLit', 'setOakLit', 'setOak', 'setOak'] });
  c.turn([[0, 0], [0.17, 0], [0.21, 0.03], [0.21, 0.09], [0.17, 0.1], [0, 0.09]], 12, 'brass', 0, 0.77, 0);
  for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) c.stud([x * 0.205, 0.83, z * 0.205], [x, 0, z], 0.024, 'plate');
  c.turn([[0, 0], [0.09, 0], [0.085, 0.17], [0, 0.165]], 9, 'wax', 0, 0.85, 0);
  const R = [[0.18, 0.86], [0.255, 0.98], [0.285, 1.12], [0.26, 1.28], [0.17, 1.42]] as const;
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; c.tube(R.map(([r, y]): V3 => [Math.cos(a) * (r + 0.008), y, Math.sin(a) * (r + 0.008)]), 0.018, 'brass', 5); }
  c.turn([[0, 0], [0.225, 0], [0.22, 0.04], [0.14, 0.12], [0.05, 0.155], [0, 0.155]], 12, 'brass', 0, 1.4, 0);
  c.turn([[0, 0], [0.04, 0.015], [0.055, 0.055], [0.035, 0.1], [0, 0.11]], 9, 'brass', 0, 1.545, 0);
  c.finish(g);
  // The globe: three bent rings of one pale, lit glass.
  const pale = matLook('silver', { rough: 0.12, opacity: 0.26, glow: 0.3 });
  for (let i = 0; i + 1 < R.length; i++) cy(g, R[i + 1]![0], R[i]![0], R[i + 1]![1] - R[i]![1], pale, 0, R[i]![1], 0, 12);
  fire(g, 0, 1.025, 0, 0.065, 1.8, 3.5);
}

