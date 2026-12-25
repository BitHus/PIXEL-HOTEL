// THE GREAT HALL's walls after the bottom view of its sheet (25 Dec, Desktop/Bladen/zaal.png): dressed blocks in running courses on a heavier
// foot, oak posts on stone blocks with knee braces under a thick wall plate, pointed windows in a ring of stone, a stone door frame under an oak
// lintel. One long bond per wall (never a piece per cell, so no seam repeats). Everything hangs in the wall's own cut-away group. Looks only.
import * as THREE from 'three';
import { box, mat } from '../kit.ts';
import { Craft, TONE, type Tone } from '../models/craft.ts';
import { finishMaterialLean, finishParts } from '../models/finish.ts';
import { wallFrame } from '../room/shell/shellKit.ts';
import { IRON, tone } from '../room/shell/tones.ts';
import { ASHLAR } from './hallCraft.ts';

/** The walls stand higher than the tavern's (2.3): a hall. */
export const HALL_WALL_H = 3.1;
const PLATE = 0.26;
const COURSES = 8;
const STEP = (HALL_WALL_H - PLATE) / COURSES;
/** Half the door's opening, and how many courses high it is. */
const DOOR_HALF = 1;
const DOOR_ROWS = 6;
const CORE = tone('#8d8880');
/** The hall's foundation strip outside, in place of the black one. */
export const HALL_BASE = tone('#9a958d');

/** Where the hall's three soft lamps hang: by the front tables left and right, and over the board and the errand post (the hearth lights the fourth corner). */
export const HALL_LAMPS: readonly (readonly [number, number])[] = [[5, 9.2], [13, 9.2], [13.6, 2.6]];

interface Side { nx: number; nz: number; x: number; z: number; len: number; posts: readonly number[]; windows: readonly number[]; door?: boolean }
/** Where everything stands along each wall (local x: 0 = the wall's middle), clear of the hearth, the dais, the armour and the boards. */
function sides(w: number, h: number): Side[] {
  const end = (len: number): number => len / 2 - 0.13;
  return [
    { nx: 0, nz: -1, x: w / 2, z: 0, len: w, posts: [-end(w), -3.45, 3.45, end(w)], windows: [-4.42, 4.42] },
    { nx: 0, nz: 1, x: w / 2, z: h, len: w, posts: [-end(w), -5.6, -2.45, 2.45, 5.6, end(w)], windows: [-7.2, -4.03, 4.03, 7.2], door: true },
    { nx: -1, nz: 0, x: 0, z: h / 2, len: h, posts: [-end(h), -1.9, 1.9, end(h)], windows: [-3.9, 0, 3.9] },
    { nx: 1, nz: 0, x: w, z: h / 2, len: h, posts: [-end(h), -1.9, 1.9, end(h)], windows: [-3.9, 0, 3.9] },
  ];
}

const rnd = (a: number, b: number, c: number): number => {
  const s = Math.sin(a * 91.7 + b * 47.3 + c * 13.1) * 24634.63;
  return s - Math.floor(s);
};

/** One block's seen skin: its face and four cut edges (10 triangles), standing `out` proud of the wall. */
function block(g: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, out: number, t: Tone, k: number): void {
  const e = 0.03;
  const c = new THREE.Color(TONE[t]).multiplyScalar(k);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const mid = [(x0 + x1) / 2, (y0 + y1) / 2] as const;
  const quad = (v: readonly (readonly [number, number, number])[], n: readonly [number, number, number], s: number): void => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(v[i]![0] - mid[0], v[i]![1] - mid[1], v[i]![2]);
      nor.push(...n);
      col.push(c.r * s, c.g * s, c.b * s);
    }
  };
  const [a0, a1, b0, b1] = [x0 + e, x1 - e, y0 + e, y1 - e];
  const q = Math.SQRT1_2;
  quad([[a0, b0, out], [a1, b0, out], [a1, b1, out], [a0, b1, out]], [0, 0, 1], 1);
  quad([[x0, y1, 0], [a0, b1, out], [a1, b1, out], [x1, y1, 0]], [0, q, q], 1.14);
  quad([[x0, y0, 0], [x1, y0, 0], [a1, b0, out], [a0, b0, out]], [0, -q, q], 0.74);
  quad([[x0, y0, 0], [a0, b0, out], [a0, b1, out], [x0, y1, 0]], [-q, 0, q], 0.96);
  quad([[x1, y0, 0], [x1, y1, 0], [a1, b1, out], [a1, b0, out]], [q, 0, q], 0.88);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  finishParts([{ geo, mat: 'stone', grain: [1, 0, 0], vary: 0 }], { foot: 0, ao: 0, budget: 0, lean: true });
  const m = new THREE.Mesh(geo, finishMaterialLean());
  m.position.set(mid[0], mid[1], 0);
  m.receiveShadow = true;
  g.add(m);
}

/** The window's numbers: half the opening, the sill, where the point springs, its crown and how wide the ring of stones is. */
const WIN = { half: 0.31, sill: 3 * STEP + 0.13, spring: 1.86, crown: 2.3, ring: 0.17, field: 0.52, rows: [3, 7] } as const;
/** A pointed arch from the right foot over the crown to the left foot, `o` wider than the opening. */
function pointed(o: number, n = 5): [number, number][] {
  const [hw, rise] = [WIN.half + o, WIN.crown - WIN.spring + o * 1.1];
  // Two circle bows, each with its middle on the springing line past the other foot.
  const r = (hw * hw + rise * rise) / (2 * hw);
  const top = Math.asin(rise / r);
  const right = Array.from({ length: n + 1 }, (_, i): [number, number] => [hw - r + Math.cos((i / n) * top) * r, WIN.spring + Math.sin((i / n) * top) * r]);
  return [...right, ...right.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
}

function window(g: THREE.Group, c: Craft, x: number, glass: THREE.Material): void {
  const { half, sill, spring, ring, field } = WIN;
  const [y0, y1] = [WIN.rows[0] * STEP, WIN.rows[1] * STEP];
  // The field round the ring: one plate with the pointed hole, level with the blocks.
  const hole = pointed(ring * 0.6);
  const foot = half + ring * 0.6;
  c.sawn([[field, y0], [field, y1], [-field, y1], [-field, y0], [-foot, y0], ...[...hole].reverse(), [foot, y0]], 0.05, 'ashlar', x, 0, 0.022, { edge: 0, trim: true });
  // The panes: pale, cool daylight or moonlight behind dark oak bars.
  const shape = new THREE.Shape([[-half, sill], [half, sill], ...pointed(0.01)].map(([a, b]) => new THREE.Vector2(a, b)));
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(shape), glass);
  pane.position.set(x, 0, 0.02);
  g.add(pane);
  const bar = { edge: 0, trim: true } as const;
  c.board(0.045, WIN.crown - sill, 0.05, 'castleOakDark', x, sill, 0.045, bar);
  for (const y of [sill + 0.27, spring - 0.02]) c.board(half * 2, 0.04, 0.045, 'castleOakDark', x, y, 0.044, bar);
  for (const s of [-1, 1]) c.board(0.05, spring - sill, 0.06, 'castleOakDark', x + s * (half - 0.02), sill, 0.046, bar);
  // The ring: three blocks up each side and three wedges to the point, proud of the wall; a deep sill under it.
  const rows = 3;
  const jh = (spring - sill) / rows;
  for (const s of [-1, 1]) {
    for (let i = 0; i < rows; i++) {
      const [a, b] = [x + s * half, x + s * (half + ring + (i % 2 ? 0 : 0.045))];
      block(g, Math.min(a, b), Math.max(a, b), sill + i * jh + 0.004, sill + (i + 1) * jh - 0.004, 0.13, ASHLAR[(i + (s > 0 ? 1 : 0)) % 3]!, 1.05);
    }
    const line = pointed(ring / 2, 3).slice(0, 4);
    for (let i = 0; i < 3; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const wedge = new THREE.Group();
      wedge.position.set(x + (s * (a[0] + b[0])) / 2, (a[1] + b[1]) / 2, 0.002 * (i + (s > 0 ? 3 : 0)));
      wedge.rotation.z = s * Math.atan2(-(b[0] - a[0]), b[1] - a[1]);
      g.add(wedge);
      block(wedge, -ring / 2, ring / 2, -len / 2 - 0.02, len / 2 + 0.02, 0.13, ASHLAR[(i + (s > 0 ? 2 : 0)) % 3]!, 1.05);
    }
  }
  c.board(field * 2 - 0.02, 0.13, 0.27, 'ashlarPale', x, sill - 0.13, 0.115, { edge: 0.028 });
}

function wall(parent: THREE.Object3D, s: Side, index: number, glass: THREE.Material): void {
  const g = wallFrame(parent, s.nx, s.nz, s.x, s.z);
  const c = new Craft(0.3, 0);
  const half = s.len / 2;
  const wide = s.nz !== 0;
  // The core: the joints' colour inside, plain stone outside (it is seen as a low sill only); it casts the wall's shadow.
  const ends = wide ? 0.2 : 0;
  const top = HALL_WALL_H - 0.05;
  if (s.door) {
    for (const k of [-1, 1]) box(g, half + ends - DOOR_HALF - 0.1, top, 0.2, CORE, k * ((half + ends + DOOR_HALF + 0.1) / 2), 0, -0.1, 0);
    box(g, DOOR_HALF * 2 + 0.2, top - DOOR_ROWS * STEP, 0.2, CORE, 0, DOOR_ROWS * STEP, -0.1, 0);
  } else box(g, s.len + ends * 2, top, 0.2, CORE, 0, 0, -0.1, 0);
  // The courses.
  for (let r = 0; r < COURSES; r++) {
    const holes: [number, number][] = r >= WIN.rows[0] && r < WIN.rows[1] ? s.windows.map((x) => [x - WIN.field, x + WIN.field]) : [];
    if (s.door && r < DOOR_ROWS + 1) holes.push([-DOOR_HALF - (r === DOOR_ROWS ? 0.48 : 0.32), DOOR_HALF + (r === DOOR_ROWS ? 0.48 : 0.32)]);
    holes.sort((a, b) => a[0] - b[0]);
    let from = -half;
    let n = 0;
    for (const [a, b] of [...holes, [half, half] as [number, number]]) {
      const run = a - from;
      if (run > 0.05) {
        // Blocks of 0.55 to 1.05 long, and the last one never a sliver.
        const count = Math.max(1, Math.round(run / 0.78));
        const cuts = Array.from({ length: count + 1 }, (_, i) => from + (run * i) / count + (i > 0 && i < count ? (rnd(index, r, n + i) - 0.5) * 0.34 + (r % 2 ? 0.13 : -0.13) : 0));
        for (let i = 0; i < count; i++) {
          const k = rnd(index + 5, r, n + i);
          block(g, cuts[i]! + 0.005, cuts[i + 1]! - 0.005, r * STEP + 0.005, (r + 1) * STEP - 0.005, r === 0 ? 0.085 : 0.045, r === 0 ? 'ashlarDark' : ASHLAR[Math.floor(rnd(index + 9, r, n + i) * 3)]!, (r === 0 ? 0.9 : 0.95) + k * 0.1);
        }
        n += count;
      }
      from = b;
    }
  }
  for (const x of s.windows) window(g, c, x, glass);
  // Posts on stone blocks, knee braces, and the plate over them (its pieces meet over the posts).
  const deep = wide ? 0.26 : 0.24;
  for (const x of s.posts) {
    const corner = Math.abs(x) > half - 0.3;
    c.board(0.26, HALL_WALL_H - PLATE - 0.4, deep, 'castleOak', x, 0.4, deep / 2, { edge: 0.024, streaks: 2 });
    c.board(corner ? 0.34 : 0.4, 0.44, deep + 0.1, 'ashlarPale', corner ? x - Math.sign(x) * 0.04 : x, 0, (deep + 0.1) / 2, { edge: 0.035 });
    for (const k of [-1, 1]) {
      if (Math.abs(x + k * 0.6) > half - 0.2) continue;
      c.beam([x + k * 0.08, 2.17, 0.13], [x + k * 0.6, HALL_WALL_H - PLATE + 0.04, 0.13], 0.15, 0.13, 'castleOak', { edge: 0.018 });
    }
  }
  const joints = [-half - ends, ...s.posts.filter((x) => Math.abs(x) < half - 0.3), half + ends];
  for (let i = 0; i + 1 < joints.length; i++) {
    const n = Math.ceil((joints[i + 1]! - joints[i]!) / 3);
    for (let j = 0; j < n; j++) {
      const l = (joints[i + 1]! - joints[i]!) / n;
      c.board(l, PLATE, wide ? 0.54 : 0.5, 'castleOak', joints[i]! + (j + 0.5) * l, HALL_WALL_H - PLATE + (wide ? 0 : 0.002), 0.04, { grain: 'x', flush: 'x', edge: 0.028, streaks: 2 });
    }
  }
  if (s.door) {
    for (const k of [-1, 1]) {
      for (let r = 0; r < DOOR_ROWS; r++) {
        const w = r % 2 ? 0.3 : 0.38;
        c.board(w, STEP - 0.01, 0.38, ASHLAR[(r + (k > 0 ? 1 : 0)) % 3]!, k * (DOOR_HALF - 0.04 + w / 2), r * STEP, -0.05, { edge: 0.03 });
      }
      // An iron wall lantern beside the door.
      const lx = k * 1.72;
      c.board(0.13, 0.24, 0.03, 'cast', lx, 1.62, 0.06, { edge: 0, trim: true });
      c.beam([lx, 1.78, 0.06], [lx, 1.78, 0.26], 0.035, 0.035, 'cast', { edge: 0, trim: true });
      box(g, 0.13, 0.2, 0.13, mat('butter', 1.5), lx, 1.5, 0.24, 0);
      for (const y of [1.46, 1.7]) box(g, 0.2, 0.045, 0.2, IRON, lx, y, 0.24, 0);
    }
    c.board(DOOR_HALF * 2 + 0.92, STEP, 0.44, 'castleOakLit', 0, DOOR_ROWS * STEP, -0.03, { edge: 0.03, grain: 'x', streaks: 2 });
  }
  c.finish(g);
}

/** The hall's four walls; `dir` = the cut-away group of a wall by its outward normal, `glass` = the windows' live glass (night changes its light). */
export function buildHallShell(w: number, h: number, dir: (nx: number, nz: number) => THREE.Object3D, glass: THREE.MeshStandardMaterial): void {
  // White is white: the hall's panes show the sky over the court, not a lamp behind them.
  glass.color.set('#cfd8e0');
  glass.emissive.set('#5d6b7e');
  sides(w, h).forEach((s, i) => void wall(dir(s.nx, s.nz), s, i, glass));
}
