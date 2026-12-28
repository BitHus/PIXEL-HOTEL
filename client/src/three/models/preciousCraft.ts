// PRECIOUS AND GREEN (27 Dec, sheets oudmodel9 and oudmodel10): the heartwood throne, the gilded chair, the honey table, the vine bench and the hunter's
// table, which were smooth orange toys. Built on the bench of the set pieces (models/craft.ts). Boards and beams are straight work from there; what is cast,
// stuffed, cut or grown (gold rims, velvet, gems, straw, honey, vine) is a round shape of its own below, with soft normals, because the polished materials
// (models/shineGlsl.ts) read the way a surface looks. The lord's chair and the feast table (6 and 7, sheet zaal) are the great hall's family. Ids, footprints, seats and table tops are the old ones. No marks on any piece.
import * as THREE from 'three';
import { Craft, TONE, type Tone } from './craft.ts';
import { fire } from './common.ts';
import { TAU, type V3 } from './setCraft.ts';
import { cloth } from './shopCraft.ts';

export type P2 = readonly [number, number];
type Shade = (i: number, j: number) => number;

// ---------- round shapes ----------

const hash = (a: number, b: number): number => { const s = Math.sin(a * 91.7 + b * 47.3) * 9631.7; return s - Math.floor(s); };

/** A sheet of cols x rows corners with soft normals; `wrap` joins the last column to the first. Its front looks along du x dv. */
export function sheet(at: (i: number, j: number) => V3, cols: number, rows: number, tone: Tone, wrap: boolean, shade: Shade = () => 1): THREE.BufferGeometry {
  const c = new THREE.Color(TONE[tone]);
  const n = wrap ? cols : cols + 1;
  const p = Array.from({ length: n * (rows + 1) }, (_, k) => new THREE.Vector3(...at(k % n, Math.floor(k / n))));
  const nor = p.map(() => new THREE.Vector3());
  const tris: number[] = [];
  const id = (i: number, j: number): number => j * n + (i % n);
  const f = new THREE.Vector3();
  const e = new THREE.Vector3();
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (const t of [[id(i, j), id(i + 1, j), id(i + 1, j + 1)], [id(i, j), id(i + 1, j + 1), id(i, j + 1)]] as const) {
    f.subVectors(p[t[1]]!, p[t[0]]!).cross(e.subVectors(p[t[2]]!, p[t[0]]!));
    if (f.lengthSq() < 1e-14) continue;
    tris.push(...t);
    for (const k of t) nor[k]!.add(f);
  }
  // Corners on one spot (a pole, a closed end) look the same way.
  const spots = new Map<string, THREE.Vector3>();
  p.forEach((v, k) => { const s = v.toArray().map((q) => Math.round(q * 1e4)).join(); const o = spots.get(s); if (o) o.add(nor[k]!); else spots.set(s, nor[k]!.clone()); });
  p.forEach((v, k) => nor[k]!.copy(spots.get(v.toArray().map((q) => Math.round(q * 1e4)).join())!).normalize());
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap((k) => p[k]!.toArray()), 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(tris.flatMap((k) => nor[k]!.toArray()), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(tris.flatMap((k) => { const s = shade(k % n, Math.floor(k / n)); return [c.r * s, c.g * s, c.b * s]; }), 3));
  return geo;
}

/** A soft turned body: `line` = [radius, height] from the foot up. */
export const lathe = (c: Craft, line: readonly P2[], sides: number, tone: Tone, x: number, y: number, z: number, o: { shade?: Shade; rot?: V3; flat?: number; trim?: boolean } = {}): void => {
  c.shape(sheet((i, j) => { const a = -(i / sides) * TAU; return [Math.cos(a) * line[j]![0], line[j]![1], Math.sin(a) * line[j]![0] * (o.flat ?? 1)]; }, sides, line.length - 1, tone, true, o.shade), tone, x, y, z, o.rot, o.trim, [0, 1, 0]);
};
export const orb = (c: Craft, x: number, y: number, z: number, r: number, tone: Tone, sides = 12, rows = 7, shade?: Shade, trim = false): void =>
  lathe(c, Array.from({ length: rows + 1 }, (_, i): P2 => { const a = (i / rows) * Math.PI; return [i === 0 || i === rows ? 0 : Math.sin(a) * r, -Math.cos(a) * r]; }), sides, tone, x, y, z, { shade, trim });

/** A block with round corners seen from above, its side the outline `side` = [inset, height]; closed on top and below when the line runs in to `inset` >= the half size. */
export function slab(c: Craft, hx: number, hz: number, r: number, side: readonly P2[], tone: Tone, x = 0, y = 0, z = 0, o: { segs?: number; shade?: Shade; trim?: boolean } = {}): void {
  const segs = o.segs ?? 2;
  const m = Math.min(hx, hz);
  const cols = 4 * (segs + 1);
  c.shape(sheet((i, j) => {
    const q = Math.floor(i / (segs + 1));
    const a = -((q + (i % (segs + 1)) / segs) * Math.PI) / 2;
    const [d, h] = side[j]!;
    const rr = Math.max(0, r - d);
    const [cx, cz] = [Math.max(0, hx - Math.max(r, d)), Math.max(0, hz - Math.max(r, d))];
    const k = d >= m ? 0 : 1;
    return [((q === 0 || q === 3 ? 1 : -1) * cx + Math.cos(a) * rr) * k, h, ((q < 2 ? -1 : 1) * cz + Math.sin(a) * rr) * k];
  }, cols, side.length - 1, tone, true, o.shade), tone, x, y, z, undefined, o.trim);
}
/** The round side of a cast bar from y0 to y1. */
export const cast = (y0: number, y1: number, b = 0.025): readonly P2[] => [[b * 2.2, y0], [b * 0.7, y0 + b * 0.4], [0, y0 + b * 1.6], [0, y1 - b * 1.6], [b * 0.7, y1 - b * 0.4], [b * 2.2, y1]];

/** A soft bent bar through `pts` (curved between them), its radius `r` along the way. */
export function vine(c: Craft, pts: readonly V3[], r: number | ((t: number) => number), steps: number, sides: number, tone: Tone, o: { closed?: boolean; shade?: Shade; flat?: number; trim?: boolean } = {}): void {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), o.closed, 'centripetal');
  const f = curve.computeFrenetFrames(steps, o.closed);
  const v = new THREE.Vector3();
  c.shape(sheet((i, j) => {
    const t = j / steps;
    // The ends are closed: the first and the last ring shrink to a point.
    const k = !o.closed && (j === 0 || j === steps) ? 0 : typeof r === 'number' ? r : r(t);
    const a = (i / sides) * TAU;
    curve.getPointAt(t, v).addScaledVector(f.normals[j]!, Math.cos(a) * k).addScaledVector(f.binormals[j]!, Math.sin(a) * k * (o.flat ?? 1));
    return [v.x, v.y, v.z];
  }, sides, steps, tone, true, o.shade), tone, 0, 0, 0, undefined, o.trim);
}

/** A cut stone lying on z = 0 and looking along +z: a round girdle, two rows of facets, a flat table. Its rim lies in the setting. */
function gem(c: Craft, x: number, y: number, z: number, rx: number, ry: number, tone: Tone, turn = 0): void {
  const n = 8;
  const col = new THREE.Color(TONE[tone]);
  const h = Math.min(rx, ry) * 0.62;
  const ring = (k: number, z0: number, half: number): THREE.Vector3[] => Array.from({ length: n }, (_, i) => { const a = ((i + half) / n) * TAU; return new THREE.Vector3(Math.cos(a) * rx * k, Math.sin(a) * ry * k, z0); });
  const [girdle, mid, top] = [ring(1, -0.004, 0), ring(0.8, h * 0.68, 0.5), ring(0.5, h, 0)];
  const pos: number[] = [];
  const nor: number[] = [];
  const cs: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, k: number): void => {
    const m = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    for (const v of [a, b, d]) { pos.push(...v.toArray()); nor.push(...m.toArray()); cs.push(col.r * k, col.g * k, col.b * k); }
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const k = (s: number): number => 0.62 + hash(i + s, s * 3) * 0.8;
    tri(girdle[i]!, girdle[j]!, mid[i]!, k(1));
    tri(girdle[j]!, mid[j]!, mid[i]!, k(2));
    tri(mid[i]!, top[j]!, top[i]!, k(3));
    tri(mid[i]!, mid[j]!, top[j]!, k(4));
    if (i > 0 && j > 0) tri(top[0]!, top[i]!, top[j]!, 1.15);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  c.shape(geo, tone, x, y, z, [0, turn, 0], true);
}
/** A round gold setting for a stone: a ring lying in the x-y plane. */
const setting = (c: Craft, x: number, y: number, z: number, rx: number, ry: number, r: number, steps = 12): void =>
  vine(c, Array.from({ length: 8 }, (_, i): V3 => [x + Math.cos((i / 8) * TAU) * rx, y + Math.sin((i / 8) * TAU) * ry, z]), r, steps, 5, 'gold', { closed: true, trim: true });

/** A half round gold nail on a face that looks along z (dir 1 or -1). */
export const nail = (c: Craft, x: number, y: number, z: number, r: number, dir: 1 | -1 = 1): void =>
  lathe(c, [[r, -r * 0.3], [r * 0.8, r * 0.5], [0, r * 0.85]], 5, 'gold', x, y, z, { rot: [(dir * Math.PI) / 2, 0, 0], trim: true });

/** A buttoned velvet pad standing against z, looking along +z, `half(y)` wide from y0 to y1. `buttons` = [column, row] of the 6 x 8 net that are pulled in under a gold knob. */
export function backPad(c: Craft, half: (y: number) => number, y0: number, y1: number, z: number, puff: number, tone: Tone, buttons: readonly P2[], knob = 0.026): void {
  const [cols, rows] = [6, 8];
  const X = [-1, -0.86, -0.45, 0, 0.45, 0.86, 1];
  const ys = Array.from({ length: rows + 1 }, (_, j) => y0 + (y1 - y0) * [0, 0.06, 0.2, 0.36, 0.52, 0.68, 0.83, 0.95, 1][j]!);
  const pulled = (i: number, j: number): boolean => buttons.some(([a, b]) => a === i && b === j);
  const at = (i: number, j: number): V3 => {
    const rim = i === 0 || i === cols || j === 0 || j === rows;
    const near = i === 1 || i === cols - 1 || j === 1 || j === rows - 1;
    return [X[i]! * half(ys[j]!), ys[j]!, z + (rim ? 0 : near ? puff * 0.8 : puff) - (pulled(i, j) ? puff * 0.45 : 0)];
  };
  c.shape(sheet(at, cols, rows, tone, false, (i, j) => (i === 0 || i === cols || j === 0 || j === rows ? 0.6 : pulled(i, j) ? 0.62 : i === 1 || j === rows - 1 ? 1.3 : 1.05)), tone, 0, 0, 0, undefined, true);
  for (const [i, j] of buttons) { const p = at(i, j); nail(c, p[0], p[1], p[2], knob); }
}
/** A fat velvet cushion lying on y0, its top at y1. */
export const seatPad = (c: Craft, x: number, z: number, hx: number, hz: number, y0: number, y1: number, tone: Tone): void => {
  const h = y1 - y0;
  slab(c, hx, hz, 0.09, [[0.035, y0], [0, y0 + h * 0.3], [0.005, y0 + h * 0.62], [0.05, y0 + h * 0.9], [0.14, y1], [9, y1 + 0.004]], tone, x, 0, z, { shade: (_, j) => [0.55, 0.8, 1.12, 1.3, 1.02, 0.95][j]!, trim: true }); // the frame round it casts the shadow
};

// ---------- 1. the heartwood throne (2 x 2) ----------

export function heartwoodThroneCraft(g: THREE.Group): void {
  const c = new Craft();
  // The dais: a thick gold step, a walnut step with a gold edge.
  slab(c, 0.8, 0.72, 0.09, [...cast(0, 0.15, 0.03), [9, 0.15]], 'gold');
  c.board(1.38, 0.12, 1.22, 'walnut', 0, 0.145, 0, { edge: 0, grain: 'x' });
  slab(c, 0.72, 0.64, 0.08, [...cast(0.245, 0.315, 0.018), [9, 0.315]], 'gold');
  c.strip(1.36, 1.2, 'heartwoodDark', 0, 0.3165, 0);
  // The seat box: lying boards in front, standing ones at the sides.
  c.board(0.92, 0.32, 0.8, 'heartwoodDark', 0, 0.31, 0, { edge: 0 });
  for (const [k, t] of [[0, 'heartwood'], [1, 'heartwoodLit']] as const) c.board(0.9, 0.155, 0.06, t, 0, 0.318 + k * 0.158, 0.41, { edge: 0 });
  const [px, pz, fz] = [0.55, -0.43, 0.4];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) c.board(0.09, 0.47, 0.23, i % 2 ? 'heartwoodLit' : 'heartwood', s * 0.5, 0.31, -0.225 + i * 0.235, { edge: 0, grain: 'y' });
    // The short post under the arm and the tall one of the back, each on a gold foot.
    lathe(c, [[0.105, 0.4], [0.1, 0.86]], 8, 'heartwood', s * px, 0, fz);
    lathe(c, [[0.125, 0.4], [0.105, 0.75], [0.128, 1.15], [0.108, 1.5], [0.122, 1.78]], 9, 'heartwood', s * px, 0, pz);
    for (const [z, r, y] of [[fz, 0.118, 0.312], [pz, 0.148, 0.312], [pz, 0.146, 1.74]] as const) lathe(c, [[r, 0], [r + 0.014, 0.045], [r, 0.115], [r * 0.3, 0.13]], 9, 'gold', s * px, y, z);
    orb(c, s * px, 2.0, pz, 0.155, 'gold', 11, 6);
    // The arm: a fat round beam, a gold cap and a ruby on its end.
    lathe(c, [[0, 0], [0.1, 0.004], [0.13, 0.04], [0.134, 0.45], [0.138, 0.84]], 9, 'heartwoodLit', s * px, 0.87, -0.35, { rot: [Math.PI / 2, 0, 0] });
    lathe(c, [[0.125, -0.01], [0.158, 0.025], [0.142, 0.09], [0.09, 0.08]], 10, 'gold', s * px, 0.87, 0.46, { rot: [Math.PI / 2, 0, 0] });
    gem(c, s * px, 0.87, 0.54, 0.102, 0.102, 'ruby');
  }
  // The back: boards under a round top, the gold rim from post to post.
  const [R, spring] = [0.46, 1.5];
  const arc = (r: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => { const a = (i / n) * Math.PI; return [Math.cos(a) * r, spring + Math.sin(a) * r]; });
  c.sawn([[-R, 0.31], [R, 0.31], ...arc(R, 12)], 0.11, 'heartwoodDark', 0, 0, pz - 0.005, { edge: 0 });
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.165;
    c.board(0.158, Math.sqrt(0.415 ** 2 - (Math.abs(x) + 0.06) ** 2 * 0.86) + spring - 0.33, 0.03, i % 2 ? 'heartwood' : 'heartwoodLit', x, 0.32, pz - 0.068, { edge: 0, grain: 'y' });
  }
  for (const y of [0.72, 1.36]) {
    c.board(0.86, 0.13, 0.05, 'heartwoodLit', 0, y, pz - 0.1, { edge: 0 });
    for (const x of [-0.3, 0, 0.3]) nail(c, x, y + 0.065, pz - 0.125, 0.034, -1);
  }
  vine(c, [[R, 1.3, pz], ...arc(R, 8).map(([x, y]): V3 => [x, y, pz]), [-R, 1.3, pz]], 0.085, 14, 7, 'gold', { flat: 1.1 });
  const top = 1.83;
  const half = (y: number): number => (y < spring ? 0.385 : Math.sqrt(Math.max(0.0025, 0.385 ** 2 - (y - spring) ** 2)));
  backPad(c, half, 0.6, 1.87, pz + 0.05, 0.12, 'velvetRed', [[2, 2], [4, 2], [2, 4], [4, 4], [2, 6], [4, 6]], 0.034);
  lathe(c, [[0, 0], [0.155, 0.01], [0.185, 0.045], [0.185, 0.18]], 12, 'gold', 0, top + 0.05, pz - 0.1, { rot: [Math.PI / 2, 0, 0] });
  setting(c, 0, top + 0.05, pz + 0.095, 0.158, 0.158, 0.036);
  gem(c, 0, top + 0.05, pz + 0.1, 0.143, 0.143, 'ruby');
  // The cushion with its gold piping.
  seatPad(c, 0, 0.06, 0.41, 0.42, 0.61, 0.76, 'velvetRed');
  vine(c, [[-0.4, 0.655, 0.4], [-0.36, 0.655, 0.476], [0, 0.65, 0.49], [0.36, 0.655, 0.476], [0.4, 0.655, 0.4]], 0.018, 6, 4, 'gold');
  c.finish(g);
}

// ---------- 2. the gilded chair (1 x 1) ----------

export function gildedChairCraft(g: THREE.Group): void {
  const c = new Craft(0.05);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lathe(c, [[0, 0], [0.06, 0.008], [0.094, 0.05], [0.086, 0.1], [0.046, 0.14], [0.072, 0.18], [0.082, 0.25], [0, 0.27]], 7, 'gold', sx * 0.285, 0, sz * 0.27, { trim: true });
  slab(c, 0.385, 0.365, 0.09, [[9, 0.262], ...cast(0.262, 0.4, 0.026), [9, 0.4]], 'gold');
  seatPad(c, 0, 0.045, 0.285, 0.29, 0.39, 0.545, 'velvetBlue');
  // Two of these stand in the hotel lobby: the board in the back and the frame cast the shadow for the gold round them.
  // The back: a soft shield. Half its outline from the frame up to the crest.
  const bz = -0.29;
  const side: readonly P2[] = [[0.235, 0.37], [0.262, 0.52], [0.315, 0.72], [0.312, 0.88], [0.235, 0.985], [0.13, 1.045], [0, 1.075]];
  const loop = [...side, ...side.slice(0, -1).reverse().map(([x, y]): P2 => [-x, y])];
  c.sawn(loop.map(([x, y]): P2 => [x * 0.98, y]), 0.07, 'walnut', 0, 0, bz - 0.005, { edge: 0 });
  vine(c, loop.map(([x, y]): V3 => [x, y, bz]), 0.064, 18, 7, 'gold', { flat: 1.15, trim: true });
  const half = (y: number): number => { const i = Math.max(1, side.findIndex((p) => p[1] >= y)); const [a, b] = [side[i - 1]!, side[i]!]; return Math.max(0.03, a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) - 0.03); };
  backPad(c, half, 0.44, 1.03, bz + 0.03, 0.09, 'velvetBlue', [[2, 4], [4, 4], [2, 6], [4, 6]], 0.024);
  for (const s of [-1, 1]) {
    lathe(c, [[0.03, 0], [0.034, 0.05]], 7, 'gold', s * 0.3, 0.95, bz, { trim: true });
    orb(c, s * 0.315, 1.035, bz, 0.078, 'gold', 9, 5, undefined, true);
    // The arm: out of the back, over a round knuckle, down into the frame.
    vine(c, [[s * 0.325, 0.74, bz], [s * 0.345, 0.7, -0.14], [s * 0.345, 0.675, 0.08], [s * 0.345, 0.675, 0.23], [s * 0.345, 0.62, 0.305], [s * 0.345, 0.545, 0.275], [s * 0.345, 0.46, 0.25], [s * 0.345, 0.37, 0.25]], 0.06, 9, 7, 'gold');
  }
  // The sapphire in the crest.
  lathe(c, [[0, 0], [0.1, 0.004], [0.118, 0.035], [0.118, 0.13], [0, 0.133]], 11, 'gold', 0, 1.115, bz - 0.06, { rot: [Math.PI / 2, 0, 0], flat: 1.22, trim: true });
  setting(c, 0, 1.115, bz + 0.078, 0.096, 0.12, 0.027, 10);
  gem(c, 0, 1.115, bz + 0.078, 0.086, 0.111, 'sapphire');
  c.finish(g);
}

// ---------- 3. the honey table (2 x 1) ----------

export function honeyTableCraft(g: THREE.Group): void {
  const c = new Craft();
  const top = 0.74;
  const [hx, hz] = [0.95, 0.455];
  slab(c, hx, hz, 0.1, [[9, 0.585], ...cast(0.585, 0.738, 0.028)], 'gold', 0, 0, 0, { segs: 3 });
  for (let i = 0; i < 3; i++) c.board(hx * 2 - 0.1, 0.06, 0.268, i === 1 ? 'ash' : 'ashLit', 0, top - 0.06, (i - 1) * 0.271, { edge: 0.008, grain: 'x' });
  // Legs like straw skeps: three fat rings on a walnut foot.
  const [lx, lz] = [0.71, 0.24];
  const skep: P2[] = [];
  for (const [k, r] of [0.15, 0.172, 0.145].entries()) for (const [q, h] of [[0.72, 0], [0.97, 0.045], [0.97, 0.12]] as const) skep.push([r * q, 0.1 + k * 0.165 + h]);
  skep.push([0.1, 0.605]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      lathe(c, skep, 10, 'straw', sx * lx, 0, sz * lz, { shade: (i, j) => (i % 2 ? 1.08 : 0.84) * [0.55, 1, 1.12][j % 3]! });
      c.turn([[0.14, 0], [0.152, 0.03], [0.152, 0.08], [0.1, 0.112]], 10, 'walnut', sx * lx, 0, sz * lz);
    }
    c.board(0.1, 0.11, lz * 2 - 0.1, 'walnut', sx * lx, 0.29, 0, { edge: 0 });
  }
  c.board(lx * 2, 0.11, 0.12, 'walnut', 0, 0.29, 0, { edge: 0 });
  // Honey over the rim: a flat tongue that ends in a fat drop.
  const drip = (x: number, z: number, l: number, r: number): void =>
    lathe(c, [[0, 0], [r * 0.85, r * 0.3], [r, r], [r * 0.55, r * 2.1], [r * 0.72, l * 0.72], [r * 1.12, l * 0.94], [0, l + 0.004]], 8, 'honeyGlass', x, 0.742 - l, z, { shade: (_, j) => [1.5, 1.4, 1.2, 1.1, 1.05, 1.1, 1.2][j]! });
  for (const [x, l, r] of [[-0.42, 0.25, 0.046], [-0.14, 0.33, 0.058], [0.2, 0.24, 0.044]] as const) drip(x, hz - 0.012, l, r);
  drip(-hx + 0.012, 0.1, 0.29, 0.052);
  // The pot (the old place) with its dipper, and a piece of comb.
  const [x, z] = [0.4, -0.04];
  lathe(c, [[0.105, 0], [0.168, 0.06], [0.185, 0.13], [0.16, 0.2], [0.112, 0.245], [0.144, 0.275], [0.138, 0.3], [0.112, 0.3], [0.106, 0.268]], 13, 'glaze', x, top, z);
  lathe(c, [[0.112, 0], [0.06, 0.012], [0, 0.014]], 12, 'honeyGlass', x, top + 0.268, z, { shade: () => 1.35 });
  vine(c, [[x + 0.02, top + 0.24, z], [x + 0.1, top + 0.38, z], [x + 0.19, top + 0.53, z]], 0.024, 4, 7, 'ashLit');
  orb(c, x + 0.19, top + 0.53, z, 0.034, 'ashLit', 7, 5);
  c.at([0.63, top - 0.008, 0.19], [0, 0.5, 0], 1, () => c.at([0, 0, 0], [-0.62, 0, 0], 1, () => {
    // One thick piece leaning on the pot: a back of wax with three rows of six-sided cells, honey in each.
    const r = 0.052;
    c.sawn([[-0.16, 0], [0.165, 0], [0.165, 0.18], [0.11, 0.262], [-0.12, 0.262], [-0.16, 0.18]], 0.085, 'combDark', 0, 0, 0, { edge: 0.012 });
    for (const [row, n] of [[0, 3], [1, 3], [2, 2]] as const) for (let i = 0; i < n; i++)
      lathe(c, [[r * 1.04, -0.02], [r, 0.03], [r * 0.72, 0.032], [r * 0.66, 0.008], [0, 0.012]], 6, 'comb', (i - 1) * r * 1.8 + (row % 2 ? 0.02 : -0.012) + (row === 2 ? 0.03 : 0), 0.052 + row * 0.079, 0.036, { rot: [Math.PI / 2, 0, 0], shade: (_, j) => [0.8, 1.1, 1.25, 0.62, 1][j]! });
  }));
  c.finish(g);
}

// ---------- 4. the vine bench (2 x 1) ----------

const OUTLINE: readonly P2[] = [[0, 0], [0.36, 0.2], [0.5, 0.48], [0.3, 0.8], [0, 1.08], [-0.3, 0.8], [-0.5, 0.48], [-0.36, 0.2]];
/** A pointed leaf with a fold along its middle, seen from both sides: its stalk at p, `len` long, bent a little at the tip. */
function vineLeaf(c: Craft, p: V3, rot: V3, len: number, tone: Tone): void {
  const col = new THREE.Color(TONE[tone]);
  const pos: number[] = [];
  const nor: number[] = [];
  const cs: number[] = [];
  const rim = OUTLINE.map(([x, y]) => new THREE.Vector3(x * len * 0.95, y * len, Math.abs(x) * len * 0.3 - y * y * len * 0.22));
  const m = new THREE.Vector3();
  const e = new THREE.Vector3();
  // Two faces on one rim: the fold in front, a flatter back behind it.
  for (const [mid, dir] of [[new THREE.Vector3(0, 0.5 * len, -0.04 * len), 1], [new THREE.Vector3(0, 0.5 * len, -0.15 * len), -1]] as const) for (let i = 0; i < 8; i++) {
    const [a, b] = [rim[i]!, rim[(i + 1) % 8]!];
    const t = dir > 0 ? [a, b, mid] : [b, a, mid];
    m.subVectors(t[1]!, t[0]!).cross(e.subVectors(t[2]!, t[0]!)).normalize();
    const k = (i < 4 ? 1.14 : 0.86) * (dir > 0 ? 1 : 0.78);
    for (const w of t) { pos.push(w.x, w.y, w.z); nor.push(m.x, m.y, m.z); cs.push(col.r * k, col.g * k, col.b * k); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  c.shape(geo, tone, ...p, rot, true);
}
/** A bunch hanging from p: three rows of grapes to one at the tip. */
function grapes(c: Craft, x: number, y: number, z: number): void {
  const r = 0.05;
  let k = 0;
  for (const [n, d, h] of [[4, 0.062, 0.05], [3, 0.048, 0.125], [1, 0, 0.2]] as const) for (let i = 0; i < n; i++, k++) {
    const a = (i / n) * TAU + h * 9;
    orb(c, x + Math.cos(a) * d, y - h, z + Math.sin(a) * d, r * (0.98 + hash(k, 3) * 0.14), k % 3 ? 'grape' : 'grapeLit', 6, 4);
  }
}

export function vineBenchCraft(g: THREE.Group): void {
  const c = new Craft();
  const [ex, pz] = [0.8, -0.3];
  const W: readonly Tone[] = ['greyOak', 'greyOakLit', 'greyOakDark'];
  for (const s of [-1, 1]) {
    // The end: two thick standing boards, higher than the seat; the post of the back behind it.
    c.board(0.17, 0.62, 0.3, 'greyOakLit', s * ex, 0, 0.19, { edge: 0.04, grain: 'y' });
    c.board(0.165, 0.6, 0.31, 'greyOak', s * ex, 0, -0.115, { edge: 0.026, grain: 'y' });
    c.board(0.16, 1.0, 0.13, 'greyOakLit', s * (ex - 0.02), 0, pz - 0.02, { edge: 0.024, grain: 'y' });
  }
  for (let i = 0; i < 3; i++) c.board(ex * 2 - 0.16, 0.085, 0.178, W[(i + 1) % 3]!, 0, 0.435, -0.135 + i * 0.184, { edge: 0.016, grain: 'x' });
  for (const z of [-0.2, 0.27]) c.board(ex * 2 - 0.15, 0.13, 0.05, 'greyOak', 0, 0.31, z, { edge: 0 });
  c.board(ex * 2 - 0.12, 0.13, 0.07, 'greyOak', 0, 0.63, pz - 0.01, { edge: 0.018 });
  c.board(ex * 2 - 0.12, 0.13, 0.08, 'greyOakLit', 0, 0.84, pz - 0.01, { edge: 0.018 });
  // The vine: a thick stem from the floor up the left post and along the top rail, a thinner one wound round it.
  const climb: V3[] = [[-0.895, 0, -0.33], [-0.9, 0.14, -0.22], [-0.9, 0.32, -0.27], [-0.895, 0.5, -0.38], [-0.885, 0.68, -0.4], [-0.88, 0.84, -0.3], [-0.82, 0.98, -0.25]];
  const along = Array.from({ length: 8 }, (_, i): V3 => [-0.6 + i * 0.2, 0.975 + Math.sin(i * 1.7) * 0.025, pz - 0.01 + Math.cos(i * 1.7) * 0.055]);
  vine(c, [...climb, ...along, [0.84, 0.97, -0.27], [0.9, 0.82, -0.25], [0.9, 0.68, -0.24]], (t) => 0.054 - t * 0.024, 34, 6, 'vineStem', { shade: (i) => (i % 2 ? 1.12 : 0.85) });
  vine(c, [[-0.9, 0, -0.24], [-0.9, 0.2, -0.36], [-0.885, 0.4, -0.27], [-0.895, 0.6, -0.29], [-0.895, 0.78, -0.4], [-0.86, 0.96, -0.36], ...along.map(([x, , ], i): V3 => [x + 0.08, 0.98 + Math.cos(i * 1.9) * 0.045, pz + Math.sin(i * 1.9) * 0.07])], (t) => 0.034 - t * 0.014, 24, 4, 'vineStem', { shade: (i) => (i % 2 ? 1.25 : 0.95) });
  // Leaves: front, top and back; [x, y, z, how it lies back, which way it points, roll].
  const leaves: readonly (readonly [number, number, number, number, number, number])[] = [
    [-0.885, 0.36, -0.2, 0.5, 0.2, 2.6], [-0.9, 0.62, -0.33, 0.5, -1.2, 2.3], [-0.85, 0.96, -0.25, -0.5, 0, 0.9], [-0.76, 1.0, -0.25, -0.7, 0, -0.7], [-0.68, 1.0, -0.23, -0.4, 0.2, 2.7], [-0.42, 1.0, -0.27, -0.9, 0, 0.5],
    [-0.2, 1.0, -0.24, -0.5, 0, -1.1], [-0.12, 0.98, -0.23, 0.2, 0, 2.2], [0.2, 1.0, -0.26, -0.7, 0, 0.8], [0.26, 0.98, -0.23, 0.2, 0, -2.4], [0.5, 0.965, -0.27, -0.7, 0, -0.6], [0.72, 1.0, -0.24, -0.4, 0.1, 1.0],
    [0.82, 0.98, -0.23, -0.4, 0, -1.0], [0.88, 0.8, -0.23, 0.3, 0.5, -2.5],
    [-0.62, 0.99, -0.38, 0.3, Math.PI, 2.5], [-0.3, 1.0, -0.38, 0.1, Math.PI, -2.0], [0.02, 1.0, -0.37, -0.6, Math.PI, 1.0], [0.4, 0.99, -0.38, 0.2, Math.PI, 2.3], [0.7, 0.99, -0.38, 0.2, Math.PI, -2.4],
  ];
  leaves.forEach(([x, y, z, back, way, roll], i) => c.at([x, y, z], [0, way, 0], 1, () => c.at([0, 0, 0], [0, 0, roll], 1, () => vineLeaf(c, [0, 0, 0], [back, 0, 0], 0.235 + (i % 3) * 0.02, i % 3 === 0 ? 'vineLeaf' : i % 3 === 1 ? 'vineLeafLit' : 'leaf'))));
  grapes(c, 0.03, 0.96, -0.185);
  grapes(c, 0.885, 0.74, -0.16);
  grapes(c, -0.46, 0.95, -0.43);
  c.finish(g);
}

// ---------- 5. the hunter's table (3 x 1) ----------

/** `icon` = the 32 px bag picture: the same table drawn shorter with bigger antlers, because three cells wide leaves the antlers two pixels. */
export function huntersTableCraft(g: THREE.Group, icon = false): void {
  const c = new Craft();
  const top = 0.86;
  const [hx, hz] = [icon ? 1.12 : 1.43, 0.45];
  const W: readonly Tone[] = ['smoked', 'smokedLit', 'smoked', 'smokedDark'];
  for (let i = 0; i < 4; i++) c.board(hx * 2, 0.13, 0.222, W[i]!, 0, top - 0.13, (i - 1.5) * 0.2255, { edge: 0.014, grain: 'x' });
  for (const s of [-1, 1]) {
    // Iron over the corners and along the end.
    for (const z of [-1, 1]) {
      c.board(0.23, 0.152, 0.2, 'setIron', s * (hx - 0.1), top - 0.144, z * (hz - 0.09), { edge: 0.016 });
      for (const k of [-0.055, 0.055]) c.stud([s * (hx - 0.1) + k, top - 0.07, z * (hz + 0.01)], [0, 0, z], 0.026, 'setIronLit');
      c.stud([s * (hx + 0.014), top - 0.07, z * (hz - 0.09)], [s, 0, 0], 0.028, 'setIronLit');
      c.stud([s * (hx - 0.1), top + 0.008, z * (hz - 0.09)], [0, 1, 0], 0.03, 'setIronLit');
    }
    c.board(0.024, 0.07, hz * 2 - 0.34, 'setIron', s * (hx + 0.004), top - 0.105, 0, { edge: 0 });
    // The crossed beams with flat feet, one through the other.
    const x = s * (hx - 0.41);
    const fat = icon ? 0.1 : 0;
    for (const [d, th] of [[1, 0.17], [-1, 0.15]] as const) c.sawn([[-0.4 * d, 0], [(fat - 0.2) * d, 0], [0.38 * d, 0.74], [(0.18 - fat) * d, 0.74]], th + fat, d > 0 ? 'smoked' : 'smokedLit', x, 0, 0, { rot: [0, -Math.PI / 2, 0], edge: 0.018 });
    lathe(c, [[0.06, 0], [0.05, 0.02], [0, 0.034]], 9, 'setIronLit', x + s * 0.08, 0.37, 0, { rot: [0, 0, (-s * Math.PI) / 2] });
    for (const z of [-0.25, 0.25]) c.stud([x + s * (z * s > 0 ? 0.075 : 0.085), 0.09, z], [s, 0, 0], 0.03, 'setIronLit');
  }
  c.board(hx * 2 - 0.76, 0.13, 0.12, 'smokedDark', 0, 0.305, 0, { edge: 0.016 });
  // The antlers on their boss.
  c.at([0, icon ? -0.47 : 0, 0], [0, 0, 0], icon ? 1.5 : 1, () => { for (const s of [-1, 1]) {
    const bone = { shade: ((_, j) => (j < 3 ? 0.8 : 1.04)) as Shade };
    vine(c, [[s * 0.03, 0.93, 0], [s * 0.18, 0.96, 0.02], [s * 0.34, 1.08, 0.02], [s * 0.41, 1.26, 0], [s * 0.37, 1.45, -0.01]], (t) => 0.06 - t * t * 0.044, 10, 7, 'bone', bone);
    vine(c, [[s * 0.2, 0.97, 0.02], [s * 0.19, 1.1, 0.05], [s * 0.14, 1.24, 0.06]], (t) => 0.042 - t * 0.026, 5, 5, 'bone', bone);
    vine(c, [[s * 0.35, 1.1, 0.02], [s * 0.29, 1.22, 0.04], [s * 0.27, 1.35, 0.03]], (t) => 0.038 - t * 0.024, 5, 5, 'bone', bone);
  } });
  lathe(c, [[0, -0.1], [0.07, -0.095], [0.1, -0.04], [0.1, 0.04], [0.07, 0.095], [0, 0.1]], 8, 'chestnut', 0, 0.945, 0.01, { rot: [Math.PI / 2, 0, 0] });
  if (icon) {
    c.finish(g);
    runner(g, top, hz);
    return;
  }
  // A loaf on its board, the knife stuck in beside it.
  c.turn([[0, 0], [0.235, 0], [0.25, 0.015], [0.25, 0.035], [0.235, 0.05], [0, 0.05]], 14, 'chestnut', -0.95, top, 0, { boards: 3, grain: 'x' });
  c.at([-0.98, top + 0.045, 0], [0, 0.3, 0], 1, () => {
    lathe(c, [[0, 0], [0.15, 0], [0.19, 0.05], [0.165, 0.11], [0.09, 0.15], [0, 0.16]], 12, 'breadCrust', 0, 0, 0, { flat: 0.82, shade: (_, j) => [0.7, 0.72, 0.95, 1.12, 1.25, 1.3][j]! });
    for (const x of [-0.07, 0, 0.07]) c.board(0.026, 0.02, 0.16, 'flour', x, 0.146 - Math.abs(x) * 0.3, 0, { edge: 0, trim: true, rot: [0, 0.35, -x * 2.2] });
  });
  c.at([-0.75, top + 0.03, 0.02], [0.12, 0.35, -0.3], 1, () => {
    c.sawn([[-0.03, 0], [0.0, -0.01], [0.032, 0.05], [0.032, 0.17], [-0.03, 0.17]], 0.014, 'silver', 0, 0, 0, { edge: 0.004, trim: true });
    c.board(0.085, 0.022, 0.036, 'silver', 0, 0.165, 0, { edge: 0.006, trim: true });
    c.board(0.05, 0.15, 0.036, 'chestnut', 0, 0.185, 0, { edge: 0.012, grain: 'y', taper: [1.15, 1] });
    for (const y of [0.23, 0.29]) c.stud([0, y, 0.019], [0, 0, 1], 0.012, 'silverLit');
  });
  // The tankard.
  const tx = 1.0;
  lathe(c, [[0, 0], [0.122, 0], [0.13, 0.02], [0.112, 0.045], [0.1, 0.21], [0.118, 0.238], [0.106, 0.258], [0.09, 0.2], [0, 0.2]], 11, 'pewterLit', tx, top, 0.02, { shade: (_, j) => (j > 6 ? 0.4 : 1) });
  vine(c, [[tx + 0.09, top + 0.2, 0.02], [tx + 0.17, top + 0.21, 0.02], [tx + 0.195, top + 0.13, 0.02], [tx + 0.16, top + 0.055, 0.02], [tx + 0.09, top + 0.05, 0.02]], 0.02, 7, 5, 'pewterLit');
  c.finish(g);
  runner(g, top, hz);
}
/** One length of wool over the top and down both sides, a gold cord on both hems. */
function runner(g: THREE.Group, top: number, hz: number): void {
  const [W2, low, zf] = [0.31, 0.47, hz + 0.016];
  const path: readonly P2[] = [[low, zf + 0.004], [0.6, zf + 0.008], [top - 0.02, zf], [top + 0.012, hz - 0.02], [top + 0.012, 0], [top + 0.012, -hz + 0.02], [top - 0.02, -zf], [0.6, -zf - 0.008], [low, -zf - 0.004]];
  cloth(g, (u, v) => { const [y, z] = path[Math.round(v * 8)]!; return [(0.5 - u) * 2 * W2, y, z]; }, 4, 8, () => 'forestWool', 0.012);
  const k = new Craft(0, 0);
  for (const s of [-1, 1]) vine(k, path.map(([y, z]): V3 => [s * W2, y + (y > top ? 0.004 : 0), z]), 0.02, 20, 5, 'gold', { shade: (i, j) => ((i + j) % 3 ? 1.1 : 0.72) });
  k.finish(g);
}

// ---------- 6. the lord's chair (1 x 1) ----------

/** One carved leaf on a board: a ridge down its middle, its foot at (x, y), pointing along `turn` (0 = up); `dir` = the way the board looks. */
export function carved(c: Craft, x: number, y: number, z: number, turn: number, len: number, wide: number, dir: 1 | -1 = 1, tone: Tone = 'castleOakLit'): void {
  const line: readonly P2[] = [[0.04, 0], [0.42, 0.28], [0.46, 0.55], [0.26, 0.82], [0, 1]];
  c.at([x, y, z], [0, dir > 0 ? 0 : Math.PI, 0], 1, () => c.at([0, 0, 0], [0, 0, turn], 1, () =>
    c.shape(sheet((i, j) => [(i - 1) * line[j]![0] * wide, line[j]![1] * len, i === 1 ? 0.034 * Math.sin(0.35 + line[j]![1] * 2.4) : -0.004], 2, 4, tone, false, (i, j) => (i === 1 ? 1.22 : i ? 0.98 : 0.74) * (j ? 1 : 0.7)), tone, 0, 0, 0, undefined, true)));
}

export function lordChairCraft(g: THREE.Group): void {
  const c = new Craft(0.1);
  const [hx, zb, zf] = [0.355, -0.33, 0.3];
  for (const s of [-1, 1]) {
    // Four posts on heavy foot blocks; the back pair climbs to a gold collar and a ball.
    for (const z of [zb, zf]) c.board(0.19, 0.12, 0.2, 'castleOakDark', s * hx, 0, z, { edge: 0 });
    c.board(0.135, 0.56, 0.14, 'castleOak', s * hx, 0.11, zf, { edge: 0 });
    c.board(0.135, 1.27, 0.14, 'castleOak', s * hx, 0.11, zb, { edge: 0.018 });
    lathe(c, [[0.075, 0], [0.1, 0.014], [0.1, 0.05], [0.06, 0.066]], 8, 'gold', s * hx, 1.372, zb, { trim: true });
    orb(c, s * hx, 1.505, zb, 0.092, 'castleOakLit', 8, 5);
    // The side: a sunk panel between two rails.
    c.board(0.05, 0.4, 0.5, 'castleOakDark', s * hx, 0.18, -0.01, { edge: 0, grain: 'y', trim: true });
    c.board(0.1, 0.1, 0.5, 'castleOak', s * hx, 0.13, -0.01, { edge: 0 });
    c.board(0.1, 0.08, 0.5, 'castleOak', s * hx, 0.54, -0.01, { edge: 0, trim: true });
    // The arm: a thick rail that rolls over its front end.
    c.board(0.165, 0.085, 0.6, 'castleOakLit', s * hx, 0.655, 0.005, { edge: 0.026 });
    lathe(c, [[0, -0.092], [0.075, -0.09], [0.094, -0.07], [0.094, 0.07], [0.075, 0.09], [0, 0.092]], 9, 'castleOakLit', s * hx, 0.655, zf + 0.055, { rot: [0, 0, Math.PI / 2] });
    lathe(c, [[0.05, 0], [0.036, 0.018], [0, 0.024]], 7, 'castleOakDark', s * (hx + 0.088), 0.655, zf + 0.055, { rot: [0, 0, (-s * Math.PI) / 2], trim: true });
  }
  // The seat: a front board with a sunk field, the frame, a fat wool cushion on gold piping.
  c.board(0.6, 0.27, 0.06, 'castleOakDark', 0, 0.14, zf - 0.01, { edge: 0, trim: true });
  c.board(0.6, 0.085, 0.1, 'castleOak', 0, 0.13, zf, { edge: 0, trim: true });
  c.board(0.6, 0.085, 0.1, 'castleOakLit', 0, 0.33, zf, { edge: 0, trim: true });
  c.board(0.6, 0.06, 0.6, 'castleOakDark', 0, 0.335, -0.02, { edge: 0, trim: true });
  seatPad(c, 0, 0.035, 0.288, 0.315, 0.395, 0.535, 'wool');
  vine(c, [[-0.285, 0.43, 0.24], [-0.27, 0.43, 0.335], [0, 0.428, 0.36], [0.27, 0.43, 0.335], [0.285, 0.43, 0.24]], 0.014, 4, 3, 'gold', { trim: true });
  // The back: one board under a round crest with a thick rolled rim.
  const [R, spring] = [0.3, 1.37];
  const arc = (r: number, n: number, up = 0.86): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => { const a = (i / n) * Math.PI; return [Math.cos(a) * r, spring + Math.sin(a) * r * up]; });
  c.sawn([[-R, 0.28], [R, 0.28], ...arc(R, 10)], 0.09, 'castleOak', 0, 0, zb, { edge: 0 });
  vine(c, [[R, spring - 0.02, zb], ...arc(R, 6).map(([x, y]): V3 => [x, y, zb]), [-R, spring - 0.02, zb]], 0.052, 9, 5, 'castleOakLit', { flat: 1.3, trim: true });
  c.board(0.6, 0.08, 0.15, 'castleOakLit', 0, 1.3, zb, { edge: 0, trim: true });
  backPad(c, () => 0.262, 0.5, 1.3, zb + 0.044, 0.085, 'wool', [[2, 3], [4, 3], [2, 6], [4, 6]], 0.021);
  // The carving: a fan of five leaves in the crest, front and back; three pairs on a stem behind.
  for (const d of [1, -1] as const) for (const [t, l, w] of [[1.12, 0.19, 0.11], [-1.12, 0.19, 0.11], [0.56, 0.2, 0.12], [-0.56, 0.2, 0.12], [0, 0.21, 0.13]] as const) carved(c, -Math.sin(t) * 0.02, 1.385, zb + d * (0.049 + (1.2 - Math.abs(t)) * 0.006), t, l, w, d);
  c.board(0.6, 0.085, 0.12, 'castleOakLit', 0, 0.28, zb - 0.005, { edge: 0, trim: true });
  c.board(0.042, 0.86, 0.03, 'castleOakLit', 0, 0.4, zb - 0.055, { edge: 0, trim: true });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) carved(c, 0, 0.44 + i * 0.26, zb - 0.05, s * 0.92, 0.32, 0.19, -1);
  c.finish(g);
}

// ---------- 7. the feast table (4 x 2) ----------

/** What lies on the feast table: [x, z, radius] of each piece; the middle stays free for a vase or the season's candles, the rim for the plates of the guests. */
export const FEAST_PROPS = [[-0.62, 0, 0.36], [0.62, 0, 0.27], [-1.3, 0, 0.12], [1.3, 0, 0.12]] as const;

export function feastTableCraft(g: THREE.Group): void {
  const c = new Craft(0.16);
  const top = 0.86;
  const [hx, hz] = [1.95, 0.95];
  // The top: three thick slabs end to end, each of three boards, on a dark frame.
  const long = (hx * 2) / 3;
  const W: readonly Tone[] = ['castleOak', 'castleOakLit', 'castleOak'];
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) c.board(long - 0.008, 0.13, hz / 1.5 - 0.004, W[(i + k * 2) % 3]!, (i - 1) * long, top - 0.13, (k - 1) * (hz / 1.5), { grain: 'x', edge: 0.022 });
  const [lx, lz] = [1.62, 0.7];
  for (const s of [-1, 1]) c.board(3.3, 0.12, 0.08, 'castleOakDark', 0, top - 0.24, s * lz, { edge: 0 });
  c.board(3.7, 0.08, 1.7, 'castleOakDark', 0, top - 0.17, 0, { edge: 0, trim: true });
  // Legs of a hand thick on iron-shod blocks; a panel closes each end.
  for (const x of [-lx, 0, lx]) for (const s of [-1, 1]) {
    c.board(0.23, top - 0.13, 0.23, 'castleOak', x, 0, s * lz, { edge: x ? 0.028 : 0, grain: 'y' });
    c.board(0.29, 0.14, 0.29, 'setIron', x, 0, s * lz, { edge: 0 });
    c.stud([x, 0.075, s * (lz + 0.145)], [0, 0, s], 0.03, 'setIronLit');
    if (x) c.stud([x + Math.sign(x) * 0.145, 0.075, s * lz], [Math.sign(x), 0, 0], 0.03, 'setIronLit');
  }
  for (const s of [-1, 1]) {
    c.board(0.07, 0.42, lz * 2 - 0.1, 'castleOakDark', s * lx, 0.22, 0, { edge: 0, grain: 'y' });
    c.board(0.13, 0.1, lz * 2 - 0.1, 'castleOak', s * lx, 0.18, 0, { edge: 0 });
    c.board(0.13, 0.1, lz * 2 - 0.1, 'castleOak', s * lx, top - 0.24, 0, { edge: 0 });
  }
  c.board(0.13, 0.1, lz * 2 - 0.1, 'castleOak', 0, 0.18, 0, { edge: 0 });
  c.board(lx * 2, 0.1, 0.15, 'castleOakDark', 0, 0.19, 0, { edge: 0 });
  c.finish(g);
  // The roast on its silver dish, greens round it. (Loose pieces: a bench of their own without joint shadows builds much faster.)
  const p = new Craft(0, 0);
  const y = top + 0.012;
  const [rx] = [FEAST_PROPS[0][0]];
  lathe(p, [[0.2, 0], [0.33, 0.035], [0.345, 0.052], [0.32, 0.055], [0.2, 0.028], [0, 0.028]], 12, 'silver', rx, y, 0, { flat: 0.78 });
  p.at([rx, y + 0.02, 0], [0, 0.25, 0], 1, () => {
    lathe(p, [[0, 0], [0.13, 0.01], [0.2, 0.08], [0.185, 0.16], [0.11, 0.225], [0, 0.245]], 9, 'breadCrust', 0, 0, 0, { flat: 0.72, shade: (_, j) => [0.6, 0.66, 0.84, 1.02, 1.2, 1.26][j]! });
    for (const s of [-1, 1]) {
      // The legs fold back along the body, a pale bone end out of each.
      vine(p, [[0.05, 0.1, s * 0.115], [0.15, 0.12, s * 0.135], [0.235, 0.15, s * 0.1]], (t) => 0.062 - t * 0.032, 4, 6, 'breadCrust', { shade: () => 0.94 });
      vine(p, [[0.215, 0.145, s * 0.105], [0.285, 0.172, s * 0.082]], 0.018, 2, 4, 'bone');
    }
    for (const [a, r] of [[1.2, 0.25], [2.6, 0.25], [3.5, 0.26]] as const) orb(p, Math.cos(a) * r, 0.03, Math.sin(a) * r * 0.8, 0.045, 'leaf', 5, 3);
  });
  // A bowl of apples and grapes.
  const bx = FEAST_PROPS[1][0];
  lathe(p, [[0.1, 0], [0.105, 0.03], [0.19, 0.1], [0.25, 0.17], [0.225, 0.172], [0.15, 0.11], [0, 0.1]], 9, 'castleOakLit', bx, y, 0);
  for (const [i, [x, z, h]] of ([[0.1, 0.06, 0.165], [-0.09, 0.09, 0.165], [-0.05, -0.1, 0.165]] as const).entries()) orb(p, bx + x, y + h, z, 0.078, i === 1 ? 'vineLeafLit' : 'velvetRed', 7, 4, (_, j) => (j > 2 ? 1.25 : 1));
  for (const [x, z, h] of [[0.08, -0.05, 0.215], [0.15, -0.04, 0.18], [0.1, -0.12, 0.18]] as const) orb(p, bx + x, y + h, z, 0.042, 'grape', 5, 3);
  // Two gold candlesticks.
  for (const x of [FEAST_PROPS[2][0], FEAST_PROPS[3][0]]) {
    lathe(p, [[0.115, 0], [0.12, 0.02], [0.045, 0.05], [0.05, 0.13], [0.082, 0.225], [0, 0.225]], 7, 'gold', x, y, 0);
    lathe(p, [[0.048, 0], [0.046, 0.17], [0, 0.185]], 7, 'wax', x, y + 0.22, 0);
  }
  p.finish(g);
  for (const x of [FEAST_PROPS[2][0], FEAST_PROPS[3][0]]) fire(g, x, y + 0.405, 0, 0.065, 0, 3);
  // The runner: deep red wool along the middle and over both ends, a gold cord on its sides.
  const [w2, xe, low] = [0.4, hx + 0.014, 0.5];
  const path: readonly P2[] = [[-xe - 0.008, low], [-xe - 0.012, 0.66], [-xe, top - 0.025], [-hx + 0.02, top + 0.011], [0, top + 0.011], [hx - 0.02, top + 0.011], [xe, top - 0.025], [xe + 0.012, 0.66], [xe + 0.008, low]];
  cloth(g, (u, v) => { const [x, h] = path[Math.round(u * 8)]!; return [x, h, (0.5 - v) * 2 * w2]; }, 8, 1, () => 'wool', 0.01);
  const k = new Craft(0, 0);
  for (const s of [-1, 1]) {
    k.tube(path.map(([x, h]): V3 => [x, h + 0.004, s * w2]), 0.017, 'gold', 3);
    vine(k, [[s * (xe + 0.008), low, -w2], [s * (xe + 0.01), low - 0.004, 0], [s * (xe + 0.008), low, w2]], 0.02, 2, 3, 'gold', { trim: true });
  }
  k.finish(g);
}
