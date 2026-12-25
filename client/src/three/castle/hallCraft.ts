// THE GREAT HALL after its sheet (25 Dec, Desktop/Bladen/zaal.png): the stone hearth, the round pillar, the feast table with its bench and the
// carved oak throne, built on the carpenter's bench (models/craft.ts). Sizes are shares of the doll (DOLL = 1.32 units = its bare head top).
// Built facing +z on the footprint's middle, floor at y = 0, finished on every side. Looks only.
import type * as THREE from 'three';
import { fire } from '../models/common.ts';
import { type BoardOpts, Craft, type Tone } from '../models/craft.ts';

/** The doll's height (people/blocky/heights.ts headTopAt of the plain doll). */
export const DOLL = 1.32;
/** Three greys that lie as hand-cut blocks: no two neighbours of a wall are the same. */
export const ASHLAR: readonly Tone[] = ['ashlar', 'ashlarPale', 'ashlarDark'];
const stoneAt = (row: number, i: number): Tone => ASHLAR[(row * 2 + i * 4 + ((row * 7 + i * 3) % 5 === 0 ? 1 : 0)) % 3]!;
const CUT: BoardOpts = { edge: 0.03 };

/** The hearth's numbers (units): the test reads them. */
export const HEARTH = { height: 2.2 * DOLL, body: 2.6, mouthHalf: 0.86, crown: 1.3, foot: 0.14 } as const;

/** The great hearth (3 x 1): 2.2 dolls high, the body 2.6 cells wide, a stone arch over a real log fire, blocks all round, a wide stone cap. */
export function hearth(g: THREE.Group, _w: number, d: number): void {
  const c = new Craft(0.3);
  const back = -d / 2 + 0.04;
  const { foot, mouthHalf, crown, height } = HEARTH;
  const front = back + 0.72;
  const jamb = front + 0.07;
  const courses = 6;
  const step = (2.4 - foot) / courses;
  // The hearthstone: three slabs under everything.
  for (const [x, w, t] of [[-0.99, 0.97, 'ashlarDark'], [0, 1.0, 'ashlar'], [0.99, 0.97, 'ashlarDark']] as const) c.board(w, foot, 0.96, t, x, 0, back + 0.48, CUT);
  // The core behind the joints: two cheeks, the back, and the plate the arch is cut from.
  for (const s of [-1, 1]) c.board(0.34, 2.28, 0.64, 'ashlarJoint', s * 1.08, foot, back + 0.36, { edge: 0 });
  c.board(1.86, 2.28, 0.08, 'soot', 0, foot, back + 0.06, { edge: 0 });
  const spring = 0.78;
  const rise = crown - spring;
  const N = 10;
  const mouth = Array.from({ length: N + 1 }, (_, i) => [Math.cos((i / N) * Math.PI) * mouthHalf, spring + Math.sin((i / N) * Math.PI) * rise] as const);
  c.sawn([[1.25, foot], [1.25, 2.38], [-1.25, 2.38], [-1.25, foot], [-mouthHalf, foot], ...[...mouth].reverse(), [mouthHalf, foot]], 0.12, 'ashlar', 0, 0, front - 0.075, { edge: 0 });
  // The fire room: dark brick courses on its back and a sooty roof behind the arch.
  for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) c.board(0.54, 0.23, 0.03, (r + i) % 2 ? 'dark' : 'ashlarJoint', (i - 1) * 0.56 + (r % 2 ? 0.05 : -0.05), foot + 0.02 + r * 0.25, back + 0.11, { edge: 0.008, trim: true });
  c.board(1.8, 0.08, 0.5, 'soot', 0, crown + 0.02, back + 0.36, { edge: 0 });
  // The corners: one block deep, then two, so the bond shows from the front, the side and the back.
  for (let r = 0; r < courses; r++) {
    const y = foot + r * step;
    const h = step - 0.012;
    for (const s of [-1, 1]) {
      const side = s > 0 ? 1 : 0;
      const low = r < 3;
      const z1 = low ? jamb : front;
      const deep = z1 - back;
      const w = r % 2 ? 0.42 : 0.36;
      const x = s * (HEARTH.body / 2 - w / 2);
      if (r % 2 === side) c.board(w, h, deep, stoneAt(r, side), x, y, back + deep / 2, CUT);
      else {
        const a = deep * 0.56;
        c.board(w, h, a - 0.006, stoneAt(r, side + 1), x, y, z1 - a / 2, CUT);
        c.board(w, h, deep - a - 0.006, stoneAt(r, side + 2), x, y, back + (deep - a) / 2, CUT);
      }
    }
    // The back between the corners: one long block or two.
    const cuts = r % 2 ? [-0.89, 0.04, 0.89] : [-0.95, -0.32, 0.36, 0.95];
    for (let i = 0; i + 1 < cuts.length; i++) c.board(cuts[i + 1]! - cuts[i]! - 0.012, h, 0.1, stoneAt(r, i + 3), (cuts[i]! + cuts[i + 1]!) / 2, y, back + 0.045, CUT);
    // Over the arch, on the front.
    if (r < 3) continue;
    const up = r % 2 ? [-0.89, -0.06, 0.89] : [-0.95, -0.36, 0.33, 0.95];
    for (let i = 0; i + 1 < up.length; i++) c.board(up[i + 1]! - up[i]! - 0.012, h, 0.12, stoneAt(r, i + 1), (up[i]! + up[i + 1]!) / 2, y, front - 0.055, CUT);
  }
  // The arch: nine fat wedges with a taller keystone, standing proud of the front.
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI;
    const key = i === (n - 1) / 2;
    const [px, py] = [Math.cos(a) * mouthHalf, spring + Math.sin(a) * rise];
    const turn = Math.atan2(Math.sin(a) / rise, Math.cos(a) / mouthHalf) - Math.PI / 2;
    const l = key ? 0.36 : 0.29;
    c.at([px, py, front + 0.03], [0, 0, turn], 1, () => c.board(0.226, l, 0.2, key ? 'ashlarPale' : stoneAt(i, 1), 0, -0.02, 0, { ...CUT, edge: 0.022, taper: [1.36, 1] }));
  }
  // The corbels and the wide cap: three slabs, the same from behind.
  for (const s of [-1, 1]) {
    c.board(0.3, 0.17, 0.86, 'ashlarDark', s * 1.24, 2.4, back + 0.41, CUT);
    c.board(0.2, 0.2, 0.12, 'ashlar', s * 0.62, 2.37, front + 0.05, CUT);
  }
  c.board(2.2, 0.17, 0.76, 'ashlar', 0, 2.4, back + 0.38, CUT);
  const cap = height - 2.57;
  for (const [x, w, t] of [[-0.985, 0.97, 'ashlar'], [0, 0.99, 'ashlarPale'], [0.985, 0.97, 'ashlarDark']] as const) c.board(w, cap, 0.93, t, x, 2.57, back + 0.455, { edge: 0.045 });
  // The fire basket: two iron dogs with ball heads, three bars, and three split logs that lie on them.
  const z = back + 0.5;
  for (const s of [-1, 1]) {
    c.board(0.055, 0.4, 0.055, 'cast', s * 0.56, foot, z + 0.17, { edge: 0.01 });
    c.board(0.05, 0.05, 0.4, 'cast', s * 0.56, foot + 0.08, z - 0.02, { edge: 0, trim: true });
    c.turn([[0, 0], [0.055, 0.03], [0.055, 0.075], [0, 0.105]], 7, 'castLit', s * 0.56, foot + 0.39, z + 0.17, { trim: true });
  }
  for (const y of [0.09, 0.17]) c.board(1.12, 0.035, 0.035, 'cast', 0, foot + y, z + 0.17, { edge: 0, trim: true });
  const log = (x: number, y: number, lz: number, len: number, r: number, turn: number, tilt: number): void =>
    void c.at([x, y, lz], [0, turn, Math.PI / 2 + tilt], 1, () => c.turn([[0, -len / 2], [r, -len / 2], [r * 1.05, len / 2], [0, len / 2]], 7, 'walnut', 0, 0, 0, { tones: ['pale', 'walnut', 'pale'] }));
  log(0, foot + 0.17, z + 0.06, 1.2, 0.09, 0.06, 0);
  log(-0.02, foot + 0.17, z - 0.13, 1.12, 0.085, -0.1, 0);
  log(0.03, foot + 0.31, z - 0.03, 0.96, 0.085, 0.32, 0.08);
  c.finish(g);
  // The hall's one living fire, inside the mouth.
  fire(g, 0, foot + 0.32, z - 0.03, 0.4, 2.2, 5);
}

/** The pillar's height: 2.0 dolls. */
export const PILLAR_H = 2 * DOLL;

/** The round pillar (1 x 1): a square foot in two steps, three round drums, a round flared cap; an iron torch bracket toward the room. */
export function pillar(g: THREE.Group): void {
  const c = new Craft(0.3);
  c.board(0.96, 0.26, 0.96, 'ashlar', 0, 0, 0, { edge: 0.04 });
  c.board(0.82, 0.16, 0.82, 'ashlarPale', 0, 0.26, 0, { edge: 0.035 });
  const n = 12;
  const y0 = 0.42;
  const top = PILLAR_H - 0.42;
  const drum = (top - y0) / 3;
  // The joints are real grooves: each drum has its own cut edge.
  for (let i = 0; i < 3; i++) {
    const y = y0 + i * drum;
    c.turn([[0.3, 0], [0.335, 0.03], [0.335, drum - 0.03], [0.3, drum], [0, drum]], n, ASHLAR[(i * 2 + 1) % 3]!, 0, y, 0);
  }
  c.turn([[0.28, 0], [0.38, 0.05], [0.38, 0.1], [0.28, 0.13]], n, 'ashlarDark', 0, y0 - 0.01, 0);
  c.turn([[0.28, 0], [0.4, 0.13], [0.4, 0.17]], n, 'ashlarDark', 0, top - 0.01, 0);
  c.turn([[0.36, 0], [0.46, 0.035], [0.46, 0.235], [0.425, 0.27], [0, 0.27]], n, 'ashlarPale', 0, PILLAR_H - 0.27, 0);
  // The torch: a wall plate, an arm, a ring cup.
  c.board(0.12, 0.26, 0.03, 'cast', 0, 1.2, 0.34, { edge: 0.008 });
  c.beam([0, 1.27, 0.35], [0, 1.36, 0.5], 0.04, 0.04, 'cast', { edge: 0, trim: true });
  c.turn([[0, 0], [0.045, 0.01], [0.085, 0.13], [0.07, 0.13], [0, 0.1]], 8, 'cast', 0, 1.34, 0.5);
  c.finish(g);
}

/** The long feast table (4 x 1): three thick slabs end to end, each of three boards, on heavy squared legs with a panelled end. */
export function feastTable(g: THREE.Group, w: number, d: number, top: number): void {
  const c = new Craft(0.16);
  const long = (w - 0.06) / 3;
  const deep = d - 0.08;
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++)
    c.board(long - 0.004, 0.12, deep / 3 - 0.002, (i + k * 2) % 3 === 1 ? 'castleOakLit' : 'castleOak', (i - 1) * long, top - 0.12, (k - 1) * (deep / 3), { grain: 'x', edge: 0.022, flush: 'x' });
  const lx = w / 2 - 0.36;
  const lz = deep / 2 - 0.17;
  for (const z of [-lz, 0.02, lz]) c.board(w - 0.5, 0.11, 0.07, 'castleOakDark', 0, top - 0.225, z, { trim: true, edge: 0 });
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      c.board(0.2, top - 0.12, 0.2, 'castleOak', s * lx, 0, t * lz, { edge: 0.026 });
      c.board(0.25, 0.1, 0.25, 'castleOakDark', s * lx, 0, t * lz, { edge: 0.02 });
    }
    c.board(0.09, top - 0.32, lz * 2 - 0.2, 'castleOakDark', s * lx, 0.1, 0, { edge: 0.012, grain: 'y' });
    c.board(0.14, 0.11, lz * 2 - 0.18, 'castleOak', s * lx, top - 0.23, 0, { edge: 0.016 });
  }
  c.board(w - 0.68, 0.09, 0.12, 'castleOakDark', 0, 0.16, 0, { edge: 0.016 });
  c.finish(g);
}

/** The bench that goes with it (2 x 1): one thick plank on two block legs with a stretcher. */
export function feastBench(g: THREE.Group, w: number, seat: number): void {
  const c = new Craft(0.14);
  const z = -0.08;
  c.board(w - 0.06, 0.1, 0.4, 'castleOakLit', 0, seat - 0.1, z, { edge: 0.024, streaks: 2 });
  for (const s of [-1, 1]) {
    c.board(0.17, seat - 0.1, 0.32, 'castleOak', s * (w / 2 - 0.3), 0, z, { edge: 0.022, grain: 'y' });
    c.board(0.21, 0.07, 0.36, 'castleOakDark', s * (w / 2 - 0.3), 0, z, { edge: 0.016 });
  }
  c.board(w - 0.7, 0.09, 0.08, 'castleOakDark', 0, 0.17, z, { edge: 0.012 });
  c.finish(g);
}

/** One carved leaf: a pointed sliver with a raised middle, its foot at (x, y), pointing along `turn` (0 = up). */
function leaf(c: Craft, x: number, y: number, z: number, turn: number, len: number, wide: number, t = 0.035, tone: Tone = 'castleOakLit'): void {
  c.at([x, y, z], [0, 0, turn], 1, () => c.sawn([[0, 0], [wide * 0.42, len * 0.22], [wide * 0.5, len * 0.5], [wide * 0.3, len * 0.8], [0, len], [-wide * 0.3, len * 0.8], [-wide * 0.5, len * 0.5], [-wide * 0.42, len * 0.22]], t, tone, 0, 0, 0, { edge: 0.012, trim: true }));
}

/** The carved oak throne: heavy foot blocks, panelled sides, scrolled arms, a red wool seat and back, a leaf-carved crest and a carved back.
 * `s` = its size (1 = the king's: 1.5 dolls high). */
export function throne(c: Craft, x: number, y: number, z: number, s: number): void {
  c.at([x, y, z], [0, 0, 0], s, () => {
    const hx = 0.42;
    const zb = -0.3;
    const zf = 0.33;
    const seat = 0.42;
    // Four posts on foot blocks; the back pair climbs to the ball heads.
    for (const k of [-1, 1]) {
      c.board(0.2, 0.13, 0.22, 'castleOakDark', k * hx, 0, zf, { edge: 0.022 });
      c.board(0.2, 0.13, 0.22, 'castleOakDark', k * hx, 0, zb, { edge: 0.022 });
      c.board(0.15, 0.64, 0.16, 'castleOak', k * hx, 0.13, zf, { edge: 0.02 });
      c.board(0.15, 1.42, 0.16, 'castleOak', k * hx, 0.13, zb, { edge: 0.02 });
      c.board(0.19, 0.07, 0.2, 'castleOakLit', k * hx, 1.52, zb, { edge: 0.018 });
      c.turn([[0, 0], [0.05, 0.01], [0.09, 0.07], [0.09, 0.12], [0.05, 0.18], [0, 0.19]], 9, 'castleOak', k * hx, 1.585, zb);
      // The side: a frame with a sunk panel.
      c.board(0.06, 0.5, 0.5, 'castleOakDark', k * hx, 0.18, 0, { edge: 0.01, grain: 'y' });
      c.board(0.11, 0.09, 0.5, 'castleOak', k * hx, 0.13, 0, { edge: 0.012 });
      // The arm: a thick rail that rolls over at the front.
      c.board(0.19, 0.1, 0.72, 'castleOakLit', k * hx, 0.74, 0.08, { edge: 0.028 });
      c.turn([[0, -0.105], [0.105, -0.105], [0.105, 0.105], [0, 0.105]], 10, 'castleOakLit', k * hx, 0.735, zf + 0.09, { rot: [0, 0, Math.PI / 2] });
      c.turn([[0, 0], [0.05, 0], [0.035, 0.02], [0, 0.02]], 7, 'castleOakDark', k * (hx + 0.103), 0.735, zf + 0.09, { rot: [0, 0, (-k * Math.PI) / 2], trim: true });
    }
    // The seat box, its front skirt and the cushion.
    c.board(0.7, 0.24, 0.08, 'castleOak', 0, 0.16, zf + 0.01, { edge: 0.016, grain: 'x' });
    c.board(0.72, 0.08, 0.6, 'castleOakDark', 0, seat - 0.08, 0.03, { edge: 0.012 });
    c.board(0.68, 0.13, 0.6, 'wool', 0, seat - 0.01, 0.06, { edge: 0.05 });
    // The back: a solid oak board, the wool let into its front.
    c.board(0.72, 1.2, 0.09, 'castleOak', 0, 0.3, zb, { edge: 0.012, streaks: 3, grain: 'y' });
    c.board(0.62, 0.86, 0.08, 'wool', 0, 0.52, zb + 0.07, { edge: 0.035 });
    c.board(0.7, 0.08, 0.15, 'castleOakLit', 0, 1.4, zb, { edge: 0.016 });
    // The crest: an arched board with a fan of leaves, on the front and on the back.
    const arc = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.36, 1.46 + Math.sin(a) * (0.36 + (i === 4 ? 0.05 : 0))] as const; });
    c.sawn([[-0.36, 1.4], [0.36, 1.4], ...arc], 0.1, 'castleOak', 0, 0, zb, { edge: 0.02 });
    for (const f of [1, -1]) {
      for (const [turn, len, wide, lift] of [[0, 0.35, 0.17, 0.068], [0.62, 0.32, 0.15, 0.062], [-0.62, 0.32, 0.15, 0.058], [1.2, 0.3, 0.14, 0.052], [-1.2, 0.3, 0.14, 0.055]] as const) leaf(c, Math.sin(-turn) * 0.03, 1.49, zb + f * lift, turn, len, wide);
    }
    // The carved back: a stem with four pairs of leaves in a frame.
    const lz = zb - 0.06;
    leaf(c, 0, 1.3, lz - 0.004, 0, 0.12, 0.09);
    c.board(0.05, 0.98, 0.085, 'castleOakLit', 0, 0.36, lz, { edge: 0.01, trim: true });
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) {
      const [ly, len] = [0.4 + i * 0.24, 0.33 - i * 0.02];
      leaf(c, 0, ly, lz - (k > 0 ? 0.003 : 0) - i * 0.006, -k * (1.02 - i * 0.05), len, 0.21);
    }
    c.board(0.7, 0.08, 0.13, 'castleOakLit', 0, 0.28, zb - 0.01, { edge: 0.016 });
  });
}
