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
export const HEARTH = { height: 2.2 * DOLL, body: 2.0, mouthHalf: 0.6, crown: 1.2, foot: 0.14 } as const;

/** The great hearth (3 x 1): 2.2 dolls high, the body 2 cells wide, a stone arch over a real log fire, blocks all round, a wide stone cap. */
export function hearth(g: THREE.Group, _w: number, d: number): void {
  const c = new Craft(0.3);
  const back = -d / 2 + 0.04;
  const { foot, mouthHalf, crown, height } = HEARTH;
  const front = back + 0.72;
  const jamb = front + 0.07;
  const courses = 6;
  const step = (2.4 - foot) / courses;
  // The hearthstone: three slabs under everything.
  for (const [x, w, t] of [[-0.88, 0.8, 'ashlarDark'], [0, 0.96, 'ashlar'], [0.88, 0.8, 'ashlarDark']] as const) c.board(w, foot, 0.96, t, x, 0, back + 0.48, CUT);
  // The core behind the joints: two cheeks, the back, and the plate the arch is cut from.
  for (const s of [-1, 1]) c.board(0.34, 2.28, 0.64, 'ashlarJoint', s * 0.8, foot, back + 0.36, { edge: 0 });
  c.board(1.3, 2.28, 0.08, 'soot', 0, foot, back + 0.06, { edge: 0 });
  const spring = 0.78;
  const rise = crown - spring;
  const N = 10;
  const mouth = Array.from({ length: N + 1 }, (_, i) => [Math.cos((i / N) * Math.PI) * mouthHalf, spring + Math.sin((i / N) * Math.PI) * rise] as const);
  c.sawn([[0.95, foot], [0.95, 2.38], [-0.95, 2.38], [-0.95, foot], [-mouthHalf, foot], ...[...mouth].reverse(), [mouthHalf, foot]], 0.12, 'ashlar', 0, 0, front - 0.075, { edge: 0 });
  // The fire room: dark brick courses on its back and a sooty roof behind the arch.
  for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) c.board(0.38, 0.23, 0.03, (r + i) % 2 ? 'dark' : 'ashlarJoint', (i - 1) * 0.4 + (r % 2 ? 0.05 : -0.05), foot + 0.02 + r * 0.25, back + 0.11, { edge: 0.008, trim: true });
  c.board(1.26, 0.08, 0.5, 'soot', 0, crown + 0.02, back + 0.36, { edge: 0 });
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
      const x = s * (1.0 - w / 2);
      if (r % 2 === side) c.board(w, h, deep, stoneAt(r, side), x, y, back + deep / 2, CUT);
      else {
        const a = deep * 0.56;
        c.board(w, h, a - 0.006, stoneAt(r, side + 1), x, y, z1 - a / 2, CUT);
        c.board(w, h, deep - a - 0.006, stoneAt(r, side + 2), x, y, back + (deep - a) / 2, CUT);
      }
    }
    // The back between the corners: one long block or two.
    const cuts = r % 2 ? [-0.6, 0.04, 0.6] : [-0.66, -0.2, 0.28, 0.66];
    for (let i = 0; i + 1 < cuts.length; i++) c.board(cuts[i + 1]! - cuts[i]! - 0.012, h, 0.1, stoneAt(r, i + 3), (cuts[i]! + cuts[i + 1]!) / 2, y, back + 0.045, CUT);
    // Over the arch, on the front.
    if (r < 3) continue;
    const up = r % 2 ? [-0.6, -0.1, 0.6] : [-0.66, -0.3, 0.32, 0.66];
    for (let i = 0; i + 1 < up.length; i++) c.board(up[i + 1]! - up[i]! - 0.012, h, 0.12, stoneAt(r, i + 1), (up[i]! + up[i + 1]!) / 2, y, front - 0.055, CUT);
  }
  // The arch: seven fat wedges with a taller keystone, standing proud of the front.
  const n = 7;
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
    c.board(0.3, 0.17, 0.86, 'ashlarDark', s * 0.95, 2.4, back + 0.41, CUT);
    c.board(0.2, 0.2, 0.12, 'ashlar', s * 0.5, 2.37, front + 0.05, CUT);
  }
  c.board(1.62, 0.17, 0.76, 'ashlar', 0, 2.4, back + 0.38, CUT);
  const cap = height - 2.57;
  for (const [x, w, t] of [[-0.86, 0.84, 'ashlar'], [0, 0.87, 'ashlarPale'], [0.86, 0.84, 'ashlarDark']] as const) c.board(w, cap, 0.93, t, x, 2.57, back + 0.455, { edge: 0.045 });
  // The fire basket: two iron dogs with ball heads, three bars, and three split logs that lie on them.
  const z = back + 0.5;
  for (const s of [-1, 1]) {
    c.board(0.055, 0.4, 0.055, 'cast', s * 0.42, foot, z + 0.17, { edge: 0.01 });
    c.board(0.05, 0.05, 0.4, 'cast', s * 0.42, foot + 0.08, z - 0.02, { edge: 0, trim: true });
    c.turn([[0, 0], [0.055, 0.03], [0.055, 0.075], [0, 0.105]], 7, 'castLit', s * 0.42, foot + 0.39, z + 0.17, { trim: true });
  }
  for (const y of [0.09, 0.17]) c.board(0.84, 0.035, 0.035, 'cast', 0, foot + y, z + 0.17, { edge: 0, trim: true });
  const log = (x: number, y: number, lz: number, len: number, r: number, turn: number, tilt: number): void =>
    void c.at([x, y, lz], [0, turn, Math.PI / 2 + tilt], 1, () => c.turn([[0, -len / 2], [r, -len / 2], [r * 1.05, len / 2], [0, len / 2]], 7, 'walnut', 0, 0, 0, { tones: ['pale', 'walnut', 'pale'] }));
  log(0, foot + 0.17, z + 0.06, 0.92, 0.085, 0.06, 0);
  log(-0.02, foot + 0.17, z - 0.13, 0.86, 0.08, -0.1, 0);
  log(0.03, foot + 0.31, z - 0.03, 0.74, 0.08, 0.32, 0.08);
  c.finish(g);
  // The hall's one living fire, inside the mouth.
  fire(g, 0, foot + 0.32, z - 0.03, 0.36, 3.2, 10);
}
