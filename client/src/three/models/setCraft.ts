// THE SET PIECES (27 Dec, sheet setmeubels): the box bed and the sweet set, which were still smooth orange boxes. Built on the bench of the shop set
// (models/craft.ts): separate boards of dark neutral oak, blue-grey iron round the corners, a finished back. Straight boards, so built in code; what is
// stuffed, glazed or wrapped is one bent skin. Ids, footprints, seats and table tops are the old ones. No marks on any piece.
import * as THREE from 'three';
import { dot } from './chunky2.ts';
import { glow } from './common.ts';
import { Craft, type Tone } from './craft.ts';
import { planks } from './homeCraft.ts';
import { skin } from './shopCraft.ts';

export type V3 = readonly [number, number, number];
export const TAU = Math.PI * 2;
export const OAKS: readonly Tone[] = ['setOak', 'setOakLit', 'setOak', 'setOakDeep', 'setOakLit'];

// ---------- parts ----------

/** An iron shoe round a square post: a block a little wider than the post, a rivet on each side that is seen (`faces` = the ways it looks). */
export function shoe(c: Craft, x: number, y: number, z: number, w: number, h: number, faces: readonly V3[], d = w, edge = 0.014): void {
  c.board(w, h, d, 'setIron', x, y, z, { edge, grain: 'y' });
  for (const f of faces) c.stud([x + (f[0] * w) / 2, y + h / 2, z + (f[2] * d) / 2], f, 0.03, 'setIronLit');
}
export const out = (sx: number, sz: number): readonly V3[] => [[sx, 0, 0], [0, 0, sz]];

/** A round body along z through `line` = [radius, z] (radius 0 closes an end), its stripes turning `twist` rounds; the last rings may be gathered in folds. */
export function wrapped(g: THREE.Object3D, place: THREE.Matrix4, line: readonly (readonly [number, number, number?])[], sides: number, twist: number, tone: (u: number) => Tone): void {
  const rows = line.length - 1;
  const v3 = new THREE.Vector3();
  const [z0, z1] = [line[0]![1], line[rows]![1]];
  skin(g, (u, v) => {
    const [r, z, fold = 0] = line[Math.round(v * rows)]!;
    const a = (u + (twist * (z - z0)) / (z1 - z0)) * TAU;
    const k = r * (1 + fold * (Math.round(u * sides) % 2 ? 1 : -1));
    v3.set(Math.cos(a) * k, Math.sin(a) * k, z).applyMatrix4(place);
    return [v3.x, v3.y, v3.z];
  }, sides, rows, tone, { shade: (_, j) => (line[j]![0] > 0 && line[j]![0] < 0.4 * Math.max(...line.map((l) => l[0])) ? 0.72 : 1) });
}
export const at = (p: V3, rot: V3 = [0, 0, 0]): THREE.Matrix4 => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...p);

/** A wrapped sweet lying along x: a striped or plain ball, both paper ends twisted and fanned out. r = the ball. */
export function sweet(g: THREE.Object3D, p: V3, r: number, tones: readonly [Tone, Tone], long = 1): void {
  const l = r * long;
  wrapped(g, at(p, [0, Math.PI / 2, 0]), [[0, -l * 1.86], [r * 0.72, -l * 1.9, 0.12], [r * 0.24, -l * 1.04], [r * 0.82, -l * 0.68], [r, -l * 0.25], [r, l * 0.25], [r * 0.82, l * 0.68], [r * 0.24, l * 1.04], [r * 0.72, l * 1.9, 0.12], [0, l * 1.86]], 8, tones[0] === tones[1] ? 0 : 0.5, (u) => tones[Math.floor(u * 4) % 2]!);
}

/** A fat striped arm roll along z, its paper end twisted at the front: [radius, z, folds]. */
export const ROLL: readonly (readonly [number, number, number?])[] = [[0, -0.27], [0.1, -0.27], [0.14, -0.23], [0.15, -0.12], [0.15, 0.02], [0.15, 0.16], [0.13, 0.27], [0.055, 0.325], [0.115, 0.4, 0.14], [0.1, 0.44, 0.2], [0, 0.4]];

// ---------- 1. the box bed (2 x 3) ----------

const BED = { x: 0.855, z: 1.355, low: 2.42, slope: 0.105 } as const;
/** The top of the bed's walls at z: the roof falls to the back. */
const wallTop = (z: number): number => BED.low + (z + 1.45) * BED.slope;

/** The cupboard bed. `lid` = the live part with the roof, the boarded walls and what hangs on them. It hides while the own avatar lies inside: then the bed
 * stands open between its posts and the sleeper shows from every side. */
export function boxBedCraft(g: THREE.Group, lid: THREE.Group): void {
  const c = new Craft();
  const r = new Craft();
  const tilt = -Math.atan(BED.slope);
  // The plinth: a thick dark foot with iron nails.
  c.board(1.96, 0.26, 2.96, 'setOakDark', 0, 0, 0, { edge: 0.035, grain: 'z' });
  for (const s of [-1, 1]) {
    for (const x of [-0.5, 0.5]) c.stud([x, 0.13, s * 1.48], [0, 0, s], 0.026, 'setIronLit');
    for (const z of [-1, 0, 1]) c.stud([s * 0.98, 0.13, z], [s, 0, 0], 0.026, 'setIronLit');
  }
  // Four posts in iron shoes.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [sx * BED.x, sz * BED.z];
    const top = wallTop(z);
    c.board(0.2, top - 0.27, 0.2, 'setOakLit', x, 0.25, z, { edge: 0.024, grain: 'y' });
    shoe(c, x, 0.262, z, 0.25, 0.27, out(sx, sz));
    shoe(c, x, top - 0.4, z, 0.25, 0.27, out(sx, sz));
  }
  // The walls: one row of boards, seen from both sides, under a rail that follows the roof.
  for (const s of [-1, 1]) {
    planks(r, 2.52, 0, s * 0.875, 0.25, 0, 8, OAKS, 0.07, true, (i) => wallTop(-1.26 + 0.315 * (i + 0.5)) - 0.34);
    r.at([s * 0.87, wallTop(0) - 0.09, 0], [tilt, 0, 0], 1, () => r.board(0.14, 0.16, 2.56, 'setOakLit', 0, -0.08, 0, { edge: 0 }));
    // The round window: a turned oak ring round dim glass with an iron cross.
    const [x, y, z] = [s * 0.905, 1.62, 0.12];
    const rot: V3 = [0, 0, (-s * Math.PI) / 2];
    r.turn([[0.15, 0], [0.235, 0], [0.225, 0.06], [0.165, 0.06], [0.15, 0]], 12, 'setOakLit', x, y, z, { rot, trim: true });
    r.turn([[0.165, 0], [0.165, 0.014], [0, 0.014]], 12, 'tarn', x, y, z, { rot, trim: true });
    r.board(0.02, 0.31, 0.026, 'setIron', x + s * 0.018, y - 0.155, z, { edge: 0, trim: true });
    r.board(0.016, 0.026, 0.31, 'setIron', x + s * 0.018, y - 0.013, z, { edge: 0, trim: true });
  }
  planks(r, 1.52, wallTop(-1.38) - 0.34, 0, 0.25, -1.375, 6, OAKS, 0.07);
  r.board(1.52, 0.16, 0.14, 'setOakLit', 0, wallTop(-1.38) - 0.2, -1.37, { edge: 0 });
  // The front: two sliding doors pushed aside, hung from an iron rail, each with a grip hole.
  const [dw, dz, dh] = [0.33, 1.355, 1.86];
  c.tube([[-0.76, 2.27, 1.44], [0.76, 2.27, 1.44]], 0.026, 'setIronLit', 6);
  for (const s of [-1, 1]) {
    const x = s * 0.585;
    planks(c, dw, dh, x, 0.275, dz, 2, s < 0 ? ['setOakLit', 'setOak'] : ['setOak', 'setOakLit'], 0.07);
    c.board(0.075, 0.26, 0.012, 'dark', x - s * 0.1, 1.12, dz + 0.034, { edge: 0, trim: true });
    c.board(0.12, 0.26, 0.05, 'setIron', x, 2.07, dz + 0.055, { edge: 0, grain: 'y' });
    c.stud([x, 2.14, dz + 0.08], [0, 0, 1], 0.026, 'setIronLit');
  }
  // Inside: straw on the boards, a mattress, a pillow, the turned hem of the sheet.
  c.board(1.62, 0.13, 2.56, 'patch', 0, 0.255, 0, { edge: 0, streaks: 5 });
  for (let i = 0; i < 5; i++) c.board(0.2, 0.03, 0.03, i % 2 ? 'sack' : 'patch', -0.34 + i * 0.17, 0.31 + (i % 3) * 0.025, 1.27 + (i % 2) * 0.02, { edge: 0, trim: true, rot: [0.1, 0.5 - (i % 4) * 0.35, 0.3 - (i % 3) * 0.3] });
  c.board(1.6, 0.16, 2.44, 'cream', 0, 0.36, 0, { edge: 0 });
  c.board(0.98, 0.15, 0.44, 'foam', -0.12, 0.47, -1.02, { edge: 0.055, rot: [0.14, 0.05, 0] });
  c.board(1.56, 0.05, 0.24, 'foam', 0, 0.52, -0.44, { edge: 0 });
  // A shelf for the candle on the back wall.
  r.board(0.62, 0.05, 0.24, 'setOakLit', 0.3, 1.42, -1.23, { edge: 0 });
  r.board(0.05, 0.16, 0.16, 'setOak', 0.3, 1.27, -1.27, { edge: 0 });
  r.turn([[0, 0], [0.09, 0], [0.1, 0.03], [0, 0.024]], 7, 'setIronLit', 0.36, 1.468, -1.21);
  r.turn([[0.045, 0], [0.043, 0.16], [0, 0.15]], 7, 'wax', 0.36, 1.485, -1.21);
  c.finish(g);
  dot(lid, 0.028, glow('butter', 1.4), 0.36, 1.665, -1.21).scale.y = 1.6;
  // The quilt: stuffed squares, stitched down between them, hanging over the foot of the mattress. Its top stays under BED_TOP.
  const [cols, rows] = [8, 10];
  skin(g, (u, v) => {
    const [i, j] = [Math.round(u * cols), Math.round(v * rows)];
    const puff = i % 2 && j % 2 ? 0.03 : 0;
    const side = i === 0 || i === cols ? 0.05 : 0;
    const foot = j === rows ? 0.16 : 0;
    return [(0.5 - u) * 1.58, 0.53 + puff - side - foot, -0.4 + Math.min(1.64, v * 1.86) + (j === rows ? 0.03 : 0)];
  }, cols, rows, () => 'wine', { shade: (i, j) => (i % 2 && j % 2 ? 1.12 : i % 2 || j % 2 ? 0.94 : 0.78) });

  // The roof.
  r.at([0, wallTop(0) + 0.07, 0], [tilt, 0, 0], 1, () => {
    for (let i = 0; i < 6; i++) r.board(0.321, 0.13, 2.96, OAKS[i % 5]!, -0.8025 + i * 0.321, -0.065, 0, { edge: 0, grain: 'z' });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      shoe(r, sx * 0.85, -0.08, sz * 1.345, 0.26, 0.16, out(sx, sz), 0.26, 0);
      r.stud([sx * 0.85, 0.08, sz * 1.345], [0, 1, 0], 0.03, 'setIronLit');
    }
  });
  // The front board: a wavy lower edge, four brass knobs.
  const top = wallTop(1.4) - 0.005;
  const wave: [number, number][] = [[0.755, top], [-0.755, top]];
  const n = 5;
  for (let i = 0; i <= n * 3; i++) wave.push([-0.755 + (1.51 * i) / (n * 3), top - 0.2 - 0.075 * Math.abs(Math.sin((i / 3) * Math.PI))]);
  r.sawn(wave, 0.06, 'setOakLit', 0, 0, 1.415, { grain: 'x', edge: 0.012 });
  for (let i = 0; i < 4; i++) r.turn([[0.05, 0], [0.056, 0.022], [0.034, 0.05], [0, 0.056]], 7, 'brass', -0.51 + i * 0.34, top - 0.13, 1.44, { rot: [Math.PI / 2, 0, 0] });
  r.finish(lid);
}

// ---------- 2. the settles (2 x 1) ----------

/** A boarded bench with a high back; the arms are two big wrapped sweets. The seat keeps its old height. */
function settle(g: THREE.Group, w: number, cushion: Tone, stripes: readonly [Tone, Tone]): void {
  const c = new Craft();
  const [k, H, zb, zf] = [w / 2 - 0.13, 1.66, -0.36, 0.32];
  for (const s of [-1, 1]) {
    c.board(0.17, H - 0.02, 0.17, 'setOakLit', s * k, 0, zb, { edge: 0.024, grain: 'y', cuts: 3, streaks: 2 });
    shoe(c, s * k, H - 0.21, zb, 0.215, 0.23, [...out(s, 1), [0, 0, -1]]);
    shoe(c, s * k, 0, zb, 0.215, 0.2, out(s, -1));
    c.board(0.16, 0.5, 0.16, 'setOakLit', s * k, 0, zf, { edge: 0.022, grain: 'y' });
    shoe(c, s * k, 0, zf, 0.2, 0.2, out(s, 1));
    planks(c, 0.56, 0.44, s * (k + 0.02), 0.04, -0.02, 3, OAKS, 0.07, true);
    c.board(0.12, 0.2, 0.62, 'setOak', s * k, 0.46, -0.02, { edge: 0.02, streaks: 2 }); // the arm rest under the sweet
  }
  // The back: boards seen from both sides in a frame, the top rail between the iron corners.
  planks(c, k * 2 - 0.12, H - 0.2, 0, 0.1, zb, 7, OAKS, 0.08);
  c.board(k * 2 - 0.18, 0.16, 0.15, 'setOakLit', 0, H - 0.18, zb, { edge: 0.024, cuts: 3, streaks: 2 });
  c.board(k * 2 - 0.18, 0.13, 0.14, 'setOakLit', 0, 0.03, zb, { edge: 0.02, cuts: 2 });
  // The seat box.
  planks(c, k * 2 - 0.12, 0.34, 0, 0.06, zf - 0.01, 7, OAKS, 0.07);
  c.board(k * 2 - 0.12, 0.09, 0.12, 'setOakLit', 0, 0.01, zf, { edge: 0.018, cuts: 2 });
  c.board(k * 2 - 0.12, 0.09, 0.14, 'setOakLit', 0, 0.36, zf, { edge: 0.02, cuts: 2, streaks: 2 });
  c.board(k * 2 - 0.1, 0.05, 0.62, 'setOakDark', 0, 0.39, -0.02, { edge: 0 });
  c.finish(g);
  // The cushion: round edges, three buttons that pull the stuffing down.
  const [cols, rows, half] = [12, 6, k - 0.09];
  skin(g, (u, v) => {
    const x = (u * 2 - 1) * half;
    const e = Math.min(u, 1 - u) * half * 2;
    const z = [0.385, 0.405, 0.35, 0.15, -0.05, -0.22, -0.28][Math.round(v * rows)]!;
    const y = [0.42, 0.485, 0.545, 0.56, 0.56, 0.545, 0.5][Math.round(v * rows)]!;
    const dip = Math.round(v * rows) === 3 && [2, 6, 10].includes(Math.round(u * cols)) ? 0.05 : 0;
    return [x, y - dip - (e < 0.02 ? 0.05 : 0), z];
  }, cols, rows, () => cushion, { shade: (i, j) => (j === 0 || i === 0 || i === cols ? 0.72 : j === 3 && [2, 6, 10].includes(i) ? 0.66 : i % 4 === 0 ? 0.92 : 1.06) });
  const b = new Craft(0, 0);
  for (const i of [2, 6, 10]) b.turn([[0, 0], [0.042, 0], [0.036, 0.022], [0, 0.03]], 7, cushion, ((i / cols) * 2 - 1) * half, 0.512, 0.15);
  b.finish(g);
  // The arms: a fat striped roll, its paper end twisted at the front.
  for (const s of [-1, 1]) wrapped(g, at([s * (k - 0.03), 0.74, 0]), ROLL, 12, s * 0.45, (u) => stripes[Math.floor(u * 6) % 2]!);
}
export const sweetSettleCraft = (g: THREE.Group, w: number): void => settle(g, w, 'wine', ['oxblood', 'cream']);
export const jellySettleCraft = (g: THREE.Group, w: number): void => settle(g, w, 'sageDark', ['sage', 'cream']);

// ---------- 3. the sugar-glazed table (2 x 1) ----------

/** Two splayed legs of three boards in iron shoes, their middles at x = -lx and lx. */
export function trestles(c: Craft, lx: number): void {
  for (const s of [-1, 1]) {
    for (const i of [-1, 0, 1]) c.board(0.42, 0.56, 0.235, i ? 'setOakLit' : 'setOak', s * lx, 0.03, i * 0.235, { edge: 0.018, grain: 'y', cuts: 2, streaks: 2, taper: [0.72, 0.84], lean: [0, -i * 0.038] });
    c.board(0.47, 0.15, 0.76, 'setIron', s * lx, 0, 0, { edge: 0.016, taper: [0.94, 0.96] });
    for (const f of [-1, 1]) for (const x of [-0.13, 0.13]) c.stud([s * lx + x, 0.075, f * 0.376], [0, 0, f], 0.026, 'setIronLit');
    for (const z of [-0.22, 0.22]) c.stud([s * (lx + 0.23), 0.075, z], [s, 0, 0], 0.026, 'setIronLit');
  }
}

/** A coat of white sugar over a rectangle: its top height, the straight half sides ix and iz with a corner of radius r, steps along a long and a short side
 * (2 * (a + b) + 8 must divide by 4), and the half sizes it may not pass. */
interface Sugar { top: number; ix: number; iz: number; r: number; flat: readonly [number, number]; hx: number; hz: number }
export function sugarCoat(g: THREE.Object3D, { top, ix, iz, r, flat, hx, hz }: Sugar): void {
  // The sugar is one skin, closed along its middle line: a flat top, a round shoulder and a hem of round drops, no two next to each other as long, tucked back under against the wood.
  const drop = [0.13, 0.05, 0.2, 0.09, 0.16, 0.04, 0.11];
  const bow = [0, 0.82, 1, 0.82]; // one drop is four steps wide
  const round = 2;
  const per = 2 * (flat[0]! + flat[1]!) + 4 * round;
  /** A walk round the top: [x, z, out x, out z], counter-clockwise seen from below, so the skin looks outward. */
  const ring: [number, number, number, number][] = [];
  for (let q = 0; q < 4; q++) {
    const a0 = (q * Math.PI) / 2;
    const [cx, cz] = [[ix, iz], [-ix, iz], [-ix, -iz], [ix, -iz]][q]! as [number, number];
    const [nx, nz] = [[-ix, iz], [-ix, -iz], [ix, -iz], [ix, iz]][q]! as [number, number];
    for (let i = 0; i < round; i++) { const a = a0 + (i / round) * (Math.PI / 2); ring.push([cx, cz, Math.cos(a), Math.sin(a)]); }
    const a = a0 + Math.PI / 2;
    const m = flat[q % 2]!;
    for (let i = 0; i < m; i++) ring.push([cx + ((nx - cx) * i) / m, cz + ((nz - cz) * i) / m, Math.cos(a), Math.sin(a)]);
  }
  skin(g, (u, v) => {
    const i = Math.round(u * per) % per;
    const j = Math.round(v * 5);
    const [x, z, ox, oz] = ring[i]!;
    if (j === 0) return [(x + ox * r) * 0.6, top, (z + oz * r) * 0.0002];
    const long = 0.02 + drop[(i >> 2) % drop.length]! * bow[i % 4]!;
    const [e, y] = ([[r - 0.045, top], [r - 0.01, top - 0.015], [r, top - 0.05], [r - 0.004, top - 0.105 - long], [r - 0.06, top - 0.095 - long * 0.9]] as const)[j - 1]!;
    return [Math.max(-hx, Math.min(hx, x + ox * e)), y, Math.max(-hz, Math.min(hz, z + oz * e))];
  }, per, 5, () => 'foam', { shade: (_, j) => (j === 5 ? 0.7 : j === 4 ? 0.92 : 1) });
}

/** Two splayed trestles in iron shoes, a stretcher, and a thick coat of white sugar that runs over the edge in drops. */
export function glazedTableCraft(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const lx = 0.62;
  trestles(c, lx);
  c.board(1.0, 0.14, 0.13, 'setOak', 0, 0.23, 0, { edge: 0.02, streaks: 2, cuts: 2 });
  c.board(w * 0.9, 0.13, d * 0.78, 'setOak', 0, 0.57, 0, { edge: 0.02, streaks: 3, cuts: 3 });
  const [hx, hz] = [0.93, 0.44];
  c.strip(1.3, 0.04, 'foam', 0, 0.777, 0); // under the closing line of the sugar
  c.finish(g);
  sugarCoat(g, { top: 0.78, ix: 0.81, iz: 0.32, r: 0.12, flat: [21, 9], hx, hz });
  // A sweet on every outward face of the legs.
  for (const s of [-1, 1]) {
    sweet(g, [s * lx, 0.34, 0.35], 0.078, ['oxblood', 'cream']);
    const side = new THREE.Group();
    sweet(side, [0, 0, 0], 0.09, ['oxblood', 'cream']);
    side.position.set(s * (lx + 0.17), 0.34, 0);
    side.rotation.y = Math.PI / 2;
    g.add(side);
  }
}

// ---------- 4. the sweet shelf (2 x 1) ----------

/** A stoppered jar full of round sweets, seen from the front (behind it is the back of the cupboard). r = its half width, 0.42 high. */
function jar(c: Craft, x: number, y: number, z: number, tone: Tone): void {
  c.turn([[0.155, 0], [0.165, 0.035], [0.15, 0.05], [0, 0.05]], 7, 'glass', x, y, z);
  c.board(0.24, 0.24, 0.12, tone, x, y + 0.035, z, { edge: 0 });
  // Three rows of sweets against the glass: half balls that look outward.
  for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - (row % 2); i++) {
    const a = Math.PI * (0.5 + 0.27 * (i - (row % 2 ? 0.5 : 1)));
    c.turn([[0.056, 0], [0.042, 0.036], [0, 0.054]], 5, tone, x + Math.cos(a) * 0.095, y + 0.088 + row * 0.083, z + Math.sin(a) * 0.095, { rot: [Math.PI / 2, 0, a - Math.PI / 2], trim: true });
  }
  c.turn([[0.156, 0.262], [0.1, 0.335], [0.112, 0.37], [0, 0.37]], 7, 'glass', x, y, z);
  c.turn([[0.085, 0], [0.095, 0.05], [0, 0.055]], 7, 'honey', x, y + 0.365, z);
}
export function sweetShelfCraft(g: THREE.Group, w: number): void {
  const c = new Craft();
  const [k, H, z] = [w / 2 - 0.11, 2.14, -0.08];
  const [hz, sweets] = [0.3, ['cream', 'oxblood', 'moss'] as const];
  c.board(w * 0.95, 0.13, 0.7, 'setOakDark', 0, 0, z, { edge: 0.026 });
  for (const s of [-1, 1]) {
    planks(c, hz * 2, H - 0.2, s * k, 0.1, z, 3, OAKS, 0.13, true);
    for (const f of [-1, 1]) {
      shoe(c, s * (k + 0.005), 0.12, z + f * 0.2, 0.17, 0.2, out(s, f), 0.24, 0);
      shoe(c, s * (k - 0.045), H - 0.23, z + f * 0.24, 0.235, 0.23, out(s, f), 0.22, 0);
    }
  }
  for (const f of [-1, 1]) c.board(w * 0.94, 0.13, 0.324, f < 0 ? 'setOak' : 'setOakLit', 0, H - 0.16, z + f * 0.162, { edge: 0.018 });
  // The back: standing boards with two battens, as finished as the front.
  planks(c, k * 2 - 0.1, H - 0.22, 0, 0.1, z - 0.27, 7, OAKS, 0.05);
  for (const y of [0.7, 1.26]) c.board(k * 2 - 0.1, 0.1, 0.05, 'setOakLit', 0, y, z - 0.31, { edge: 0 });
  c.board(k * 2 - 0.1, 0.1, 0.05, 'setOakLit', 0, 0.12, z - 0.31, { edge: 0 });
  const floors = [0.13, 0.8, 1.36];
  for (const y of floors.slice(1)) c.board(k * 2 - 0.1, 0.085, 0.56, 'setOakLit', 0, y - 0.085, z + 0.02, { edge: 0.016 });
  for (const [row, y] of [[0, floors[2]!], [1, floors[0]!]] as const) for (let i = 0; i < 3; i++) jar(c, (i - 1) * 0.47, y, z + 0.08, sweets[(i + row) % 3 === 0 ? 0 : (i + row) % 3 === 1 ? 1 : 2]!);
  c.finish(g);
  // The middle shelf: three wrapped sweets.
  sweet(g, [-0.5, 0.94, z + 0.12], 0.14, ['cream', 'cream'], 0.92);
  sweet(g, [0, 0.95, z + 0.12], 0.15, ['oxblood', 'cream'], 0.92);
  sweet(g, [0.5, 0.94, z + 0.12], 0.14, ['moss', 'moss'], 0.92);
}
