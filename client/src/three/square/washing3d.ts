// THE WASHING LINE (29 Dec, owner: "it floats and is still ugly"). Two forked posts that stand in the ground, a rope tied to them that sags under the
// wet wash, and clothes folded OVER the rope and pegged to it: a sheet, a shirt, an apron, a dress, stockings, each with a front, a back, closed edges and
// folds that catch the light (the shade lies in the vertex colours). A wicker basket stands under it. It hangs in a kitchen garden, along the back fence.
// Baked with the town. Looks only, no rules here.
import * as THREE from 'three';
import type { TownLine } from '@pixel-hotel/shared';
import { painted } from '../nature/paint3d.ts';
import { boxFaces, disc, STRAW, tint, tube } from './townPieces3d.ts';
import { pillow } from './snowCap3d.ts';

type P = THREE.Object3D;
/** How high the rope is tied, and how far it hangs through in the middle. */
export const WASH_TOP = 2.02;
const SAG = 0.13;
const WHITE = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 });

/** Washed-out dyes. */
const DYE = { linen: '#e9e1cf', white: '#f1f0ea', madder: '#b4564c', woad: '#5b7fa6', weld: '#cda55a', sage: '#7d9a6e', plum: '#8a6488' } as const;
type Dye = keyof typeof DYE;

/** One row of a garment: how far under the rope, its half width, its colour when it differs. */
type Row = readonly [down: number, half: number, dye?: Dye];

/** A cloth folded over the rope: `rows` from the rope down, `folds` waves across it, `deep` how far they stand out. */
function cloth(p: P, x: number, y: number, rows: readonly Row[], dye: Dye, folds: number, deep: number, phase: number, cols = 4): void {
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const last = rows[rows.length - 1]![0];
  const at = (r: number, c: number, side: 1 | -1): void => {
    const [down, half, own] = rows[r]!;
    const u = c / cols;
    const f = down / last;
    const wave = Math.sin(phase + u * folds * Math.PI * 2);
    // The hem dips where a fold comes forward; the back hangs a little shorter, so both layers show from the side.
    pos.push(x + (u * 2 - 1) * half, y + 0.022 - down - (r === rows.length - 1 ? wave * 0.02 : 0) + (side < 0 && r === rows.length - 1 ? 0.05 : 0), side * (0.022 + f * 0.03) + wave * deep * Math.min(1, f * 1.6));
    const k = 0.84 + wave * side * 0.17 * Math.min(1, f * 2) + (r === 0 ? 0.1 : 0) - (r === rows.length - 1 ? 0.05 : 0);
    const tone = new THREE.Color(DYE[own ?? dye]).multiplyScalar(k);
    col.push(tone.r, tone.g, tone.b);
  };
  const n = cols + 1;
  for (const side of [1, -1] as const) for (let r = 0; r < rows.length; r++) for (let c = 0; c < n; c++) at(r, c, side);
  const v = (r: number, c: number, side: 1 | -1): number => (side > 0 ? 0 : rows.length * n) + r * n + c;
  const quad = (a: number, b: number, c: number, d: number): void => void index.push(a, b, c, a, c, d);
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let c = 0; c < cols; c++) {
      quad(v(r, c, 1), v(r + 1, c, 1), v(r + 1, c + 1, 1), v(r, c + 1, 1));
      quad(v(r, c + 1, -1), v(r + 1, c + 1, -1), v(r + 1, c, -1), v(r, c, -1));
    }
    quad(v(r, 0, -1), v(r + 1, 0, -1), v(r + 1, 0, 1), v(r, 0, 1));
    quad(v(r, cols, 1), v(r + 1, cols, 1), v(r + 1, cols, -1), v(r, cols, -1));
  }
  // Over the rope, from front to back.
  quad(v(0, 0, 1), v(0, cols, 1), v(0, cols, -1), v(0, 0, -1));
  add(p, pos, col, index);
}

/** A sleeve or a stocking: a soft four-sided tube through `points` [x, y, radius], closed at its end. */
function limb(p: P, points: readonly (readonly [number, number, number])[], dye: Dye, z = 0): void {
  const [pos, col, index]: [number[], number[], number[]] = [[], [], []];
  points.forEach(([px, py, r], k) => {
    const next = points[Math.min(k + 1, points.length - 1)]!;
    const prev = points[Math.max(k - 1, 0)]!;
    const [dx, dy] = [next[0] - prev[0], next[1] - prev[1]];
    const l = Math.hypot(dx, dy) || 1;
    for (const [a, b, light] of [[1, 0, 0.8], [0, 1, 1.02], [-1, 0, 0.74], [0, -1, 0.86]] as const) {
      pos.push(px + (-dy / l) * a * r, py + (dx / l) * a * r, z + b * r * 0.62);
      const tone = new THREE.Color(DYE[dye]).multiplyScalar(light);
      col.push(tone.r, tone.g, tone.b);
    }
  });
  for (let k = 0; k + 1 < points.length; k++) for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    index.push(k * 4 + i, k * 4 + j, k * 4 + 4 + j, k * 4 + i, k * 4 + 4 + j, k * 4 + 4 + i);
  }
  const e = (points.length - 1) * 4;
  index.push(e, e + 1, e + 2, e, e + 2, e + 3);
  add(p, pos, col, index, true);
}

/** `turn` = make sure the faces look outward (a tube whose path runs either way). */
function add(p: P, pos: number[], col: number[], index: number[], turn = false): void {
  if (turn) {
    // The first face must look away from the tube's middle.
    const at = (i: number): THREE.Vector3 => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const [a, b, c] = [at(index[0]!), at(index[1]!), at(index[2]!)];
    const mid = at(0).add(at(1)).add(at(2)).add(at(3)).multiplyScalar(0.25);
    if (b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().add(b).multiplyScalar(0.5).sub(mid)) < 0) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2]!, index[i + 1]!];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, WHITE);
  m.name = 'cloth';
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(painted(m, 'none'));
}

/** What can hang there: its half width on the rope and how it is made. (x, y) = the rope over its middle; `level` = the rope's height at another x. */
const WASH: Record<string, { half: number; hang(p: P, x: number, y: number, n: number): void }> = {
  sheet: { half: 0.34, hang: (p, x, y, n) => cloth(p, x, y, [[0, 0.33], [0.36, 0.335], [0.64, 0.34, 'woad'], [0.72, 0.34]], n % 2 ? 'linen' : 'white', 2, 0.045, 0.6, 5) },
  shirt: { half: 0.2, hang: (p, x, y, n) => {
    const d: Dye = n % 2 ? 'sage' : 'madder';
    cloth(p, x, y, [[0, 0.19], [0.2, 0.16], [0.6, 0.2]], d, 1, 0.03, 1);
    for (const s of [-1, 1]) limb(p, [[x + s * 0.16, y - 0.05, 0.075], [x + s * 0.27, y - 0.24, 0.065], [x + s * 0.29, y - 0.45, 0.06]], d);
  } },
  apron: { half: 0.18, hang: (p, x, y) => cloth(p, x, y, [[0, 0.17, 'weld'], [0.07, 0.17, 'weld'], [0.3, 0.2], [0.56, 0.21]], 'linen', 1, 0.03, 2.2) },
  dress: { half: 0.2, hang: (p, x, y, n) => {
    const d: Dye = n % 2 ? 'plum' : 'woad';
    cloth(p, x, y, [[0, 0.17], [0.24, 0.12], [0.3, 0.13, 'linen'], [0.82, 0.28]], d, 2, 0.045, 0.2);
    for (const s of [-1, 1]) limb(p, [[x + s * 0.14, y - 0.04, 0.065], [x + s * 0.22, y - 0.24, 0.055]], d);
  } },
  stockings: { half: 0.13, hang: (p, x, y, n) => {
    for (const s of [-1, 1]) limb(p, [[x + s * 0.075, y + 0.025, 0.055], [x + s * 0.075, y - 0.27, 0.045], [x + s * 0.085, y - 0.36, 0.05], [x + s * 0.085 + 0.1, y - 0.4, 0.036]], n % 2 ? 'madder' : 'weld');
  } },
};
const ORDER: readonly (readonly string[])[] = [['dress', 'sheet', 'stockings', 'shirt'], ['shirt', 'stockings', 'sheet', 'apron'], ['apron', 'sheet', 'dress', 'stockings']];

/** The washing line between its two points, with its posts, its wash and the basket under it. */
export function washingLine(p: P, line: TownLine, index: number, snow = false): void {
  const [[x0, z0], [x1, z1]] = [line.from, line.to];
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.5) return;
  const g = new THREE.Group();
  g.name = 'washing line';
  g.position.set(x0, 0, z0);
  g.rotation.y = -Math.atan2(z1 - z0, x1 - x0); // local +x runs along the line
  p.add(g);
  const wood = tint('walnut', 'oak', 0.6);
  for (const s of [-1, 1]) {
    const x = s < 0 ? 0 : len;
    // A post dug in, leaning a little against the pull, with a fork that holds the rope and the rope's turns round it.
    const post = painted(tube(g, 0.045, 0.065, WASH_TOP + 0.06, wood, x + s * 0.03, -0.02, 0, 5), 'planks');
    post.rotation.z = s * -0.03;
    for (const f of [-1, 1]) {
      const prong = tube(g, 0.018, 0.034, 0.2, wood, x + s * 0.0, WASH_TOP + 0.0, f * 0.05, 4);
      prong.rotation.x = f * 0.42;
    }
    tube(g, 0.066, 0.066, 0.07, STRAW, x + s * 0.005, WASH_TOP - 0.09, 0, 5);
    // Trodden earth and a stone at its foot.
    painted(tube(g, 0.08, 0.16, 0.08, tint('steel', 'silver', 0.5), x + s * 0.03, 0, 0, 5), 'stone');
    disc(g, 0.082, tint('steel', 'silver', 0.6), x + s * 0.03, 0.08, 0, 5).rotation.x = -Math.PI / 2;
  }
  const rope = (x: number): number => WASH_TOP - 0.04 - Math.sin((Math.min(len, Math.max(0, x)) / len) * Math.PI) * SAG;
  const parts = 6;
  for (let i = 0; i < parts; i++) {
    const [a, b] = [(i / parts) * len, ((i + 1) / parts) * len];
    const [ya, yb] = [rope(a), rope(b)];
    const m = tube(g, 0.016, 0.016, Math.hypot(b - a, yb - ya) + 0.01, STRAW, 0, 0, 0, 3);
    m.position.set((a + b) / 2, (ya + yb) / 2, 0);
    m.rotation.z = Math.atan2(yb - ya, b - a) - Math.PI / 2;
  }
  // The wash, evenly along the rope: as many pieces as fit.
  const kinds = ORDER[index % ORDER.length]!;
  const list: string[] = [];
  let wide = 0;
  for (let i = 0; i < 8; i++) {
    const k = kinds[i % kinds.length]!;
    if (wide + WASH[k]!.half * 2 + 0.14 > len - 0.3) break;
    wide += WASH[k]!.half * 2 + 0.14;
    list.push(k);
  }
  let x = (len - wide) / 2;
  list.forEach((k, i) => {
    const { half, hang } = WASH[k]!;
    x += half + 0.07;
    // It leans with the rope.
    const own = new THREE.Group();
    own.position.set(x, rope(x), 0);
    own.rotation.z = Math.atan2(rope(x + half) - rope(x - half), half * 2);
    g.add(own);
    hang(own, 0, 0, index + i);
    const at = k === 'stockings' ? 0.075 : half - 0.05;
    for (const s of [-1, 1]) boxFaces(own, 0.034, 0.12, 0.085, tint('oak', 'sand', 0.45), s * at, -0.055, 0, [0, 1, 4, 5]);
    x += half + 0.07;
  });
  // The basket, with the rest of the wash in it.
  const [bx, bz] = [len * 0.24, 0.3];
  painted(tube(g, 0.25, 0.18, 0.24, tint('tan', 'oak', 0.45), bx, 0, bz, 7), 'brick');
  painted(tube(g, 0.27, 0.265, 0.05, tint('tan', 'sand', 0.3), bx, 0.23, bz, 7), 'planks');
  if (snow) pillow(g, 0.4, 0.4, 0.12, bx, 0.2, bz, index);
  else for (const [dx, dz, r, tone] of [[-0.07, 0.02, 0.17, tint('white', 'silver', 0.15)], [0.09, -0.03, 0.14, tint('navy', 'silver', 0.45)]] as const) {
    const heap = painted(tube(g, 0.03, r, 0.13, tone, bx + dx, 0.2, bz + dz, 6), 'none');
    heap.rotation.z = dx;
  }
}
