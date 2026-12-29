// THE FLOORS AND WALLS A PLAYER PICKS (29 Dec, owner: "not impressed by the different ones you can choose"): every choice its own material, its own
// laying pattern and its own colours, so two of them are never told apart by a shade alone. Made ourselves after the sheets surfaces, floors-more and
// walls-doors and after real rooms: long oak boards, sawn limestone, big glazed tiles, fan-laid pebbles; limewash
// between timbers, Flemish bond, painted boards, rubble stone, a painted chamber (gold stars over a painted curtain).
// Whole pixels, seeded, wrapping on both sides. FLOORS: 32 px a cell, a sheet of 8 or 16 cells. WALLS: 192 px over 4 x 4 units, row n - 1 = the floor line, so a dado
// or a curtain sits at its true height on every wall. Light comes from the top-left. No emblems.
import { flagsField, GAP, grain, softNoise, tileHash } from '../fx/surfaceTiles.ts';
import { boneDado, catacomb, skullNiche } from './boneWalls.ts';
import { copperPlates } from './copperWall.ts';
import { gardenStones } from './gardenFloor.ts';

type G = CanvasRenderingContext2D;
export type RGB = readonly [number, number, number];
export type Paint = (g: G, rnd: () => number, c: unknown, n: number) => void;

/** How many texels a wall has per unit. */
export const WALL_PX = 48;

export const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const list = (s: string): RGB[] => s.split(' ').map(rgb);
export const mod = (a: number, n: number): number => ((a % n) + n) % n;
export const pick = <T>(a: readonly T[], ...h: [number, number, number?]): T => a[Math.floor(tileHash(...h) * a.length)]!;

/** A square of pixels that wraps: put a colour, or make one lighter (k > 1) or darker (k < 1). */
export class Sheet {
  readonly n: number;
  readonly d: Uint8ClampedArray;
  constructor(n: number, fill: RGB = [0, 0, 0]) {
    this.n = n;
    this.d = new Uint8ClampedArray(n * n * 4);
    for (let i = 0; i < n * n; i++) this.d.set([...fill, 255], i * 4);
  }
  put(x: number, y: number, c: RGB, k = 1): void {
    const i = (mod(y, this.n) * this.n + mod(x, this.n)) * 4;
    for (let j = 0; j < 3; j++) this.d[i + j] = k <= 1 ? c[j]! * k : c[j]! + (255 - c[j]!) * (k - 1);
  }
  mul(x: number, y: number, k: number): void {
    const i = (mod(y, this.n) * this.n + mod(x, this.n)) * 4;
    this.put(x, y, [this.d[i]!, this.d[i + 1]!, this.d[i + 2]!], k);
  }
  each(f: (x: number, y: number) => void): void {
    for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) f(x, y);
  }
  rect(x0: number, y0: number, w: number, h: number, c: RGB, k = 1): void {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.put(x0 + x, y0 + y, c, k);
  }
  draw(g: G): void {
    const im = g.createImageData(this.n, this.n) as ImageData | undefined;
    if (!im?.data || im.data.length < this.d.length) return; // the stub canvas of the Node tests has no pixels
    im.data.set(this.d);
    g.putImageData(im, 0, 0);
  }
}

/** One solid piece (stone, brick, tile): cut corners, a lit upper-left edge, a shaded lower-right one, now and then a chisel plane. */
function piece(s: Sheet, x0: number, y0: number, w: number, h: number, c: RGB, seed: number, o: { round?: number; plane?: number; rim?: number; wob?: boolean } = {}): void {
  const [round, plane, rim] = [o.round ?? 1, o.plane ?? 0, o.rim ?? 1];
  const wob = (k: number, side: number): number => (o.wob && tileHash(seed, k >> 2, side) > 0.6 ? 1 : 0);
  const inside = (x: number, y: number): boolean => x >= wob(y, 1) && y >= wob(x, 2) && x < w - wob(y, 3) && y < h - wob(x, 4) && Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y) >= round;
  const slope = (tileHash(seed, 41) - 0.5) * 1.3;
  const cut = h * (0.25 + tileHash(seed, 42) * 0.5);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const low = plane > 0 && y - cut - (x - w / 2) * slope > 0;
    let k = low ? 1 - plane : 1;
    if (!inside(x - 1, y) || !inside(x, y - 1)) k = 1 + 0.24 * rim;
    else if (!inside(x + 1, y) || !inside(x, y + 1)) k = 1 - 0.3 * rim;
    s.put(x0 + x, y0 + y, c, k);
  }
}

/** One board along x (`up` = standing), with grain, a knot, a lit edge and a shaded one. */
function board(s: Sheet, x0: number, y0: number, len: number, wide: number, c: RGB, seed: number, up = false, soft = 1): void {
  const at = (a: number, b: number, f: (x: number, y: number) => void): void => (up ? f(x0 + b, y0 + a) : f(x0 + a, y0 + b));
  for (let b = 0; b < wide; b++) for (let a = 0; a < len; a++) at(a, b, (x, y) => s.put(x, y, c, b === 0 ? 1.16 : b === wide - 1 ? 0.8 : 1));
  grain(null, 0, 0, len, wide, seed, (a, b, k) => at(a, b, (x, y) => s.mul(x, y, 1 + (k - 1) * soft)));
}

// ---- FLOORS ----

// 29 Dec, round 2: the owner crossed out six floors (small bright marks in a rhythm: wallpaper on a phone) and saw three new ones of each, close by. These
// four came out (garden pavers and crypt flags still wait and keep their old look, styleLooks.ts): big parts, tones close together, quiet joints. They have a sheet of 512 px (16 cells), so no room shows the repeat.

/** Slabs of whole units (`sizes` in units, a size named twice comes twice as often) that fill a sheet wrapping on all sides: [x, y, w, h, number]. */
function layRandom(cells: number, seed: number, sizes: readonly (readonly [number, number])[]): [number, number, number, number, number][] {
  const used = new Uint8Array(cells * cells);
  const out: [number, number, number, number, number][] = [];
  const free = (i: number, j: number, w: number, h: number): boolean => {
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (used[mod(j + b, cells) * cells + mod(i + a, cells)]) return false;
    return true;
  };
  // Every row starts at a column of its own, and a few slabs of the last row go down first: else a straight joint runs along each edge of the sheet.
  for (let j = -1; j < cells; j++) for (let k = 0; k < cells; k++) {
    const i = mod(k + Math.floor(tileHash(mod(j, cells), 9, seed) * (cells >> 1)) * 2, cells);
    if ((j < 0 && k % 6 > 0) || !free(i, j, 1, 1)) continue;
    const at = Math.floor(tileHash(i, j, seed) * sizes.length);
    let size: readonly [number, number] = [1, 1];
    for (let k = 0; k < sizes.length; k++) {
      const [w, h] = sizes[(at + k) % sizes.length]!;
      if (free(i, j, w, h)) { size = [w, h]; break; }
    }
    for (let b = 0; b < size[1]; b++) for (let a = 0; a < size[0]; a++) used[mod(j + b, cells) * cells + mod(i + a, cells)] = 1;
    out.push([i, mod(j, cells), size[0], size[1], out.length]);
  }
  return out;
}

/** One big worn slab: soft corners, an edge that wanders `rough` pixels, wide pale and dark clouds, a thin light and shade along the rim. */
export function slab(s: Sheet, x0: number, y0: number, w: number, h: number, c: RGB, seed: number, o: { round: number; rough: number; cloud: number; rim: number }): void {
  const wander = (t: number, side: number): number => {
    const [i, f] = [Math.floor(t / 9), (t % 9) / 9];
    return Math.round((tileHash(seed, i, side) * (1 - f) + tileHash(seed, i + 1, side) * f) * o.rough);
  };
  const inside = (x: number, y: number): boolean => {
    const [l, r, a, b] = [x - wander(y, 1), w - 1 - wander(y, 2) - x, y - wander(x, 3), h - 1 - wander(x, 4) - y];
    if (Math.min(l, r, a, b) < 0) return false;
    const [cx, cy] = [Math.max(0, o.round - Math.min(l, r)), Math.max(0, o.round - Math.min(a, b))];
    return cx * cx + cy * cy <= o.round * o.round + 1;
  };
  // The shape once (each pixel is asked for its neighbours too), with an empty rim round it.
  const W = w + 2;
  const mask = new Uint8Array(W * (h + 2));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(x, y)) mask[(y + 1) * W + x + 1] = 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = (y + 1) * W + x + 1;
    if (!mask[at]) continue;
    const v = softNoise(x0 + x + seed * 37, y0 + y + seed * 53, 4096, 4096, 16, 4) * 0.7 + softNoise(x0 + x + seed * 37, y0 + y + seed * 53, 4096, 4096, 8, 5) * 0.3;
    let k = 1 + (v > 0.6 ? 1 : v < 0.38 ? -1 : 0) * o.cloud;
    if (!mask[at - 1] || !mask[at - W]) k = 1 + o.rim;
    else if (!mask[at + 1] || !mask[at + W]) k = 1 - o.rim * 1.3;
    s.put(x0 + x, y0 + y, c, k);
  }
}

const wideplanks: Paint = (g, _r, _c, n) => {
  // Old oak boards: long, one family of brown, thin seams, soft grain. Only the grain and a rare knot tell one from the next.
  const s = new Sheet(n, rgb('#5c4436'));
  const oak = list('#92705a #997761 #8b6952 #957359 #8e6e5a');
  const wide = [23, 26, 21, 24, 28, 22, 25, 23, 27, 21]; // 240 a round; the last boards take what is left
  for (let y = 0, r = 0; y < n; r++) {
    const h = n - y < 40 ? n - y : wide[r % wide.length]!;
    const off = Math.round((r * 0.382 + tileHash(r, 5) * 0.14) * n);
    const cuts = [0, 0.29 + tileHash(r, 6) * 0.1, 0.62 + tileHash(r, 7) * 0.12, 1].map((f) => Math.round(f * n));
    for (let i = 0; i < 3; i++) board(s, off + cuts[i]! + 1, y, cuts[i + 1]! - cuts[i]! - 1, h - 1, oak[(r * 2 + i * 3 + (r >> 2)) % oak.length]!, r * 7 + i, false, 0.6);
    y += h;
  }
  s.draw(g);
};

const stonetiles: Paint = (g, _r, _c, n) => {
  // (1769: of 4000 layings the one with the most big tiles and the shortest straight joints.) Sawn limestone in big tiles of three sizes, close-jointed, the way an old hall is paved: plain grey stone, worn smooth.
  const s = new Sheet(n, rgb('#827f7b'));
  const stone = list('#a5a29d #aba8a3 #9f9c98 #a8a49e #a29f9c');
  for (const [i, j, w, h, id] of layRandom(n / 32, 1769, [[2, 2], [2, 2], [3, 2], [2, 1], [1, 2]])) slab(s, i * 32, j * 32, w * 32 - 1, h * 32 - 1, pick(stone, id, 3), id, { round: 2, rough: 0, cloud: 0.025, rim: 0.09 });
  s.draw(g);
};

const carpet: Paint = (g, _r, _c, n) => {
  // Deep red wool, plain: the pile lies in broad soft strokes, one way a hair lighter, the other a hair darker. All its pattern is in the border (homeRoom.ts).
  const s = new Sheet(n);
  const wool = rgb('#9c3a43');
  s.each((x, y) => {
    const lie = softNoise(x, y, n, n, 128, 7) * 0.5 + softNoise(x, y, n, n, 32, 8) * 0.5;
    s.put(x, y, wool, 0.92 + lie * 0.15 + (tileHash(x >> 1, y >> 1, 5) - 0.5) * 0.08);
  });
  s.draw(g);
};

const basket: Paint = (g, _r, _c, n) => {
  // Basket weave in two woods: pale oak goes over, dark walnut goes under, a thin shadow where one dives below the other.
  const s = new Sheet(n, rgb('#553b2b'));
  const woods = [list('#c0986a #b58b5b #c9a377'), list('#94694b #8b6146 #9d7253')];
  for (let j = 0; j < n / 32; j++) for (let i = 0; i < n / 32; i++) {
    const up = (i + j) % 2;
    for (let b = 0; b < 3; b++) {
      const [w, o] = [b === 1 ? 10 : 9, b === 0 ? 1 : b === 1 ? 11 : 22];
      board(s, i * 32 + (up ? o : 1), j * 32 + (up ? 1 : o), 31, w, pick(woods[up]!, i * 3 + b, j, 4), i * 31 + j * 7 + b, up === 1, 0.8);
    }
    for (let k = 1; k < 32; k++) for (const [e, q] of [[1, 0.72], [2, 0.86], [31, 0.72], [30, 0.86]] as const) if (up) s.mul(i * 32 + k, j * 32 + e, q);
  }
  s.draw(g);
};

const checker: Paint = (g, _r, _c, n) => {
  // Fired clay, one red and one slipped cream in turn, worn on the corners; every tile came out of the kiln a little different.
  const s = new Sheet(n, rgb('#6e5a4c'));
  const kinds = [list('#d2c8b6 #c9beab #d8cfbe'), list('#ad6450 #a35b4b #b56d57')];
  for (let j = 0; j < n / 32; j++) for (let i = 0; i < n / 32; i++) {
    const red = (i + j) % 2;
    const id = j * 11 + i;
    piece(s, i * 32, j * 32, 31, 31, pick(kinds[red]!, i, j, 3), id, { round: 2 + (id % 3), plane: 0.045 });
    for (let k = 0; k < 3; k++) {
      const [px, py] = [4 + Math.floor(tileHash(id, k, 5) * 20), 4 + Math.floor(tileHash(id, k, 6) * 22)];
      for (let a = 0; a < 5; a++) s.mul(i * 32 + px + a, j * 32 + py + (a > 2 ? 1 : 0), red ? 1.1 : 0.92);
    }
  }
  s.draw(g);
};

const rush: Paint = (g, _r, _c, n) => {
  // Plaited rush, sewn strip to strip: every strip a braid that points the other way, straw, green and brown rushes mixed.
  const s = new Sheet(n);
  const straw = list('#c9ad72 #bda066 #aea263 #c4a56a #a68c58 #b8a970');
  s.each((x, y) => {
    const i = Math.floor(x / 16);
    const u = x - i * 16;
    if (u === 0) return s.put(x, y, rgb('#6d5838'), y % 8 < 3 ? 1.35 : 1); // the thread
    const t = mod((i % 2 ? -y : y) + (u < 8 ? 8 - u : u - 8) * 1, 8);
    const row = Math.floor(mod((i % 2 ? -y : y) + (u < 8 ? 8 - u : u - 8), n) / 8);
    const k = t === 0 ? 0.66 : t === 1 ? 1.16 : t > 5 ? 0.86 : 1;
    s.put(x, y, i % 4 === 3 ? pick(list('#8f8a52 #9b9358'), i, row) : pick(straw, i, row, 2), u === 8 ? k * 0.84 : u === 1 || u === 15 ? k * 0.8 : k);
  });
  s.draw(g);
};

/** Broken slabs: for a pixel the nearest point of a loose grid that wraps: [its number, how far the edge is, x and y from the point]. */
export function cracks(n: number, cells: number, seed: number): (x: number, y: number) => [number, number, number, number] {
  const w = n / cells;
  const pts = Array.from({ length: cells * cells }, (_, h) => [((h % cells) + 0.18 + tileHash(h, seed, 1) * 0.64) * w, (Math.floor(h / cells) + 0.18 + tileHash(h, seed, 2) * 0.64) * w] as const);
  return (x, y) => {
    const [ci, cj] = [Math.floor(x / w), Math.floor(y / w)];
    let [a, b, id, ax, ay] = [1e9, 1e9, 0, 0, 0];
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const [ii, jj] = [mod(i, cells), mod(j, cells)];
      const p = pts[jj * cells + ii]!;
      const dx = x - p[0] - (i - ii) * w;
      const dy = y - p[1] - (j - jj) * w;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < a) { b = a; a = d; id = jj * cells + ii; ax = dx; ay = dy; } else if (d < b) b = d;
    }
    return [id, b - a, ax, ay];
  };
}

const slate: Paint = (g, _r, _c, n) => {
  // Riven slate as it came out of the hill: big broken slabs in blue, green and plum, thin layers showing on every face.
  const s = new Sheet(n);
  const near = cracks(n, 6, 3);
  const hues = list('#5a6b7d #64777f #5d7470 #6b6480 #71808d #536273');
  s.each((x, y) => {
    const [id, e, dx, dy] = near(x, y);
    if (e < 2) return s.put(x, y, rgb('#2f333d'));
    const lean = dx + dy;
    const layer = Math.floor(softNoise(x, y, n, n, 32, 5) * 9 + id);
    s.put(x, y, pick(hues, id, 9), e < 4 ? (lean < 0 ? 1.22 : 0.76) : [0.93, 1, 1.05][layer % 3]!);
  });
  s.draw(g);
};

const fans: Paint = (g, _r, _c, n) => {
  // Lake pebbles set on edge in fans, the way a paved court is laid: arcs of blue-grey, cream and rose stones, a dark arc round each fan.
  const s = new Sheet(n);
  // Every arc has its own stone, light in the heart, dark on the rim.
  const arcs = ['#d3c9b6 #cbbfa9', '#c5ab9c #bd9f90', '#a3abb3 #98a1ab', '#cdc3af #c2b69f', '#8f9aa6 #99a2ac', '#5f6b7b #687484'].map(list);
  const [W, H, P] = [128, 32, 11.4]; // a fan's width, how far the next row drops, one stone
  s.each((x, y) => {
    // The fan whose centre lies lowest and still reaches this pixel is on top.
    let best: [number, number, number, number] | null = null;
    for (let j = Math.floor(y / H) + 3; j > Math.floor(y / H) && !best; j--) for (const i of [Math.floor(x / W) - 1, Math.floor(x / W), Math.floor(x / W) + 1]) {
      const cx = i * W + (mod(j, 2) ? W / 2 : 0) + W / 2;
      const r = Math.hypot(x + 0.5 - cx, y + 0.5 - j * H);
      if (r <= W / 2 + 5 && y + 0.5 <= j * H) { best = [r, Math.atan2(y + 0.5 - j * H, x + 0.5 - cx), mod(i, n / W), mod(j, n / H)]; break; }
    }
    if (!best) return s.put(x, y, rgb('#6a625a'));
    const [r, a, i, j] = best;
    const ring = Math.floor(r / P);
    const count = Math.max(1, Math.round((Math.PI * (ring + 0.5) * P) / (P * 1.15)));
    const p = ((a + Math.PI) / Math.PI) * count;
    const [fr, fa] = [r / P - ring - 0.5, p - Math.floor(p) - 0.5];
    const d = Math.abs(fr) ** 2.6 + Math.abs(fa) ** 2.6;
    if (d > 0.15) return s.put(x, y, rgb('#6a625a'));
    const lean = Math.cos(a) * fr - Math.sin(a) * fa + Math.sin(a) * fr + Math.cos(a) * fa;
    s.put(x, y, pick(arcs[Math.min(5, ring)]!, i * 9 + ring, j * 40 + Math.floor(p), 3), lean < -0.34 ? 1.22 : lean > 0.36 ? 0.8 : 1);
  });
  s.draw(g);
};

const glaze: Paint = (g, _r, _c, n) => {
  // Large glazed tiles, two by two cells, all one deep blue that runs lighter to one corner; a thin grey joint.
  const s = new Sheet(n, rgb('#6f83a0'));
  const blue = list('#4e72a4 #486a9b #5479ac #4c6f9f');
  for (let j = 0; j < n / 64; j++) for (let i = 0; i < n / 64; i++) {
    const id = j * 8 + i;
    slab(s, i * 64, j * 64, 62, 62, pick(blue, i, j, 71), id + 60, { round: 1, rough: 0, cloud: 0.02, rim: 0.1 });
    for (let y = 1; y < 61; y++) for (let x = 1; x < 61; x++) {
      const run = (x + y) / 122 + (softNoise(x + id * 80, y, 8192, 8192, 16, 72) - 0.5) * 0.5;
      s.mul(i * 64 + x, j * 64 + y, run < 0.3 ? 1.1 : run < 0.52 ? 1.04 : run > 0.82 ? 0.93 : 1);
    }
  }
  s.draw(g);
};

/** Rows of stones of uneven height and width. */
function slabRows(s: Sheet, h: number, row: number, wide: number, tones: readonly RGB[], seed: number, o: Parameters<typeof piece>[7]): void {
  const rows = Math.round(h / row);
  const ys = Array.from({ length: rows + 1 }, (_, r) => Math.round((r * h) / rows + (r % rows ? (tileHash(r, seed, 21) - 0.5) * row * 0.4 : 0)));
  const count = Math.round(s.n / wide);
  for (let r = 0; r < rows; r++) {
    const xs = Array.from({ length: count }, (_, i) => Math.round(((i + (r % 2) * 0.5) * s.n) / count + (tileHash(r * 7 + i, seed, 23) - 0.5) * wide * 0.5));
    for (let i = 0; i < count; i++) {
      const w = (i + 1 < count ? xs[i + 1]! : xs[0]! + s.n) - xs[i]!;
      const id = seed * 977 + r * 31 + i * 7;
      piece(s, xs[i]!, ys[r]!, w - 1, ys[r + 1]! - ys[r]! - 1, tones[Math.floor(tileHash(id, 26) * tones.length)]!, id, o);
    }
  }
}

// ---- WALLS ---- (y counted from the floor up: top(n, y) = its row)

export const top = (n: number, y: number): number => n - 1 - y;

/** Limewash with trowel strokes. */
export function lime(s: Sheet, c: RGB, from: number, seed: number, depth = 0.05): void {
  for (let y = from; y < s.n; y++) for (let x = 0; x < s.n; x++) {
    const v = softNoise(x, y, s.n, s.n, 48, seed) * 0.6 + softNoise(x, y, s.n, s.n, 12, seed + 5) * 0.4;
    s.put(x, top(s.n, y), c, v > 0.6 ? 1 + depth * 2 : v < 0.38 ? 1 - depth : 1);
  }
}

const timber: Paint = (g, _r, _c, n) => {
  // White lime between dark timbers (the timbers are real: room/shell/styleDress.ts), chopped straw in the plaster, a crack here and there.
  const s = new Sheet(n);
  lime(s, rgb('#e2dccf'), 0, 4);
  for (let i = 0; i < 46; i++) {
    const [x, y] = [Math.floor(tileHash(i, 1) * n), Math.floor(tileHash(i, 2) * n)];
    for (let k = 0; k < 3; k++) s.put(x + k, y + (i % 2 ? k >> 1 : -(k >> 1)), rgb('#c0b08e'));
  }
  for (let i = 0; i < 5; i++) {
    let [x, y] = [Math.floor((i + tileHash(i, 3)) * (n / 5)), top(n, 60 + Math.floor(tileHash(i, 4) * 36))];
    for (let k = 0; k < 13; k++) { s.mul(x, y, 0.8); x += tileHash(i * 20 + k, 5) > 0.5 ? 1 : 0; y += tileHash(i * 20 + k, 6) > 0.35 ? 1 : 0; }
  }
  s.draw(g);
};

/** A raised and fielded panel: a sunk edge, a sloped border, a lit field. */
function coffer(s: Sheet, x0: number, y0: number, w: number, h: number, c: RGB, seed: number): void {
  const n = s.n;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(x, w - 1 - x, y, h - 1 - y);
    const left = x === e || h - 1 - y === e; // the left and the upper side
    s.put(x0 + x, top(n, y0 + y), c, e === 0 ? 0.5 : e < 4 ? (left ? 0.78 : 1.12) : e === 4 ? (left ? 1.22 : 0.74) : 1.04);
  }
  if (h > w) grain(null, 0, 0, h - 12, w - 12, seed, (a, b, k) => s.mul(x0 + 6 + b, top(n, y0 + h - 7 - a), 1 + (k - 1) * 0.6));
  else grain(null, 0, 0, w - 12, h - 12, seed, (a, b, k) => s.mul(x0 + 6 + a, top(n, y0 + h - 7 - b), 1 + (k - 1) * 0.6));
}
const panels: Paint = (g, _r, _c, n) => {
  // Cabinet-maker's panelling to the ceiling: dark red walnut, raised fields in two heights, a moulded rail between them.
  const s = new Sheet(n, rgb('#7c4a3a'));
  const field = list('#a86a50 #9d614a #b07458');
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (tileHash(x >> 1, y >> 4, 8) > 0.8) s.mul(x, y, 0.9);
  for (let i = 0; i < 4; i++) {
    const x = i * 48;
    s.rect(x, 0, 1, n, rgb('#50302a'));
    coffer(s, x + 5, 7, 39, 31, field[i % 3]!, i);
    coffer(s, x + 5, 52, 39, 46, field[(i + 1) % 3]!, i + 9);
  }
  for (const [y, k] of [[42, 0.7], [43, 1.25], [44, 1.1], [45, 1], [46, 0.86], [47, 0.6]] as const) s.rect(0, top(n, y), n, 1, rgb('#96604b'), k);
  s.draw(g);
};

/** Flemish bond: a long brick, a short one, in turn. */
function bond(s: Sheet, long: readonly RGB[], short: readonly RGB[], seed: number): void {
  for (let r = 0; r < s.n / 8; r++) for (let i = 0; i < s.n / 24; i++) {
    const x = i * 24 + (r % 2) * 12;
    piece(s, x, r * 8, 15, 7, pick(long, r * 9 + i, seed), r * 31 + i, { round: 1, rim: 0.75 });
    piece(s, x + 16, r * 8, 7, 7, pick(short, r * 9 + i, seed, 2), r * 37 + i, { round: 1, rim: 0.75 });
  }
}
const brick: Paint = (g, _r, _c, n) => {
  // Red brick in Flemish bond, the short ends burnt blue in the kiln, pale lime in the joints.
  const s = new Sheet(n, rgb('#bdb0a0'));
  bond(s, list('#b9654f #c4725b #ae5b48 #bf6b52 #ca7d66'), list('#94686a #9c6459 #8b6a74 #a3624f'), 3);
  s.draw(g);
};

const batten: Paint = (g, _r, _c, n) => {
  // Boards in woad-blue milk paint, rubbed down to the oak where people lean and where the mop goes (the pale battens are real).
  const s = new Sheet(n);
  const blue = list('#6c8bb0 #6582a5 #7595b8 #6986aa');
  for (let i = 0; i < n / 24; i++) {
    board(s, i * 24, 0, n, 24, blue[(i * 3) % 4]!, i + 3, true, 0.8);
    for (let y = 0; y < n; y++) { s.mul(i * 24 + 3, y, 0.8); s.mul(i * 24 + 22, y, 0.86); }
  }
  for (let y = 0; y < 60; y++) for (let x = 0; x < n; x++) {
    const v = softNoise(x, y * 0.5, n, n, 8, 6);
    if (v > 0.66 + (y < 14 ? 0 : y > 34 && y < 48 ? 0.1 : 0.2)) s.put(x, top(n, y), rgb('#97795a'), v > 0.86 ? 1.1 : 1);
  }
  s.draw(g);
};

const castle: Paint = (g, _r, _c, n) => {
  // A keep's wall: big rough blocks and small ones wedged between, cool grey with an ochre or a blue one, deep joints.
  const s = new Sheet(n, rgb('#4d4c52'));
  slabRows(s, n, 17, 25, list('#9a9a98 #8a8d92 #a8a49b #7f8289 #948f85 #a59a84 #8f949c'), 5, { round: 3, plane: 0.11, wob: true });
  s.draw(g);
};

const wainscot: Paint = (g, _r, _c, n) => {
  // Forest-green panels under a gilt line; over them a cream wall printed with leafy sprigs in soft green.
  const s = new Sheet(n);
  lime(s, rgb('#ddd5bd'), 0, 6, 0.025);
  const [sprig, stalk, berry] = list('#8ea37a #7a9068 #b0594e') as [RGB, RGB, RGB];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const [x, y] = [i * 24 + (j % 2) * 12 + 6, top(n, 52 + j * 16)];
    for (let k = 0; k < 11; k++) s.put(x + (k > 5 ? 1 : 0), y - k, stalk);
    for (const [dy, d] of [[2, -1], [4, 1], [6, -1], [8, 1]] as const) for (const [a, b] of [[1, 0], [2, 0], [2, 1], [3, 1], [3, 0]] as const) s.put(x + d * a + (dy > 5 ? 1 : 0), y - dy - b, sprig);
    s.put(x + 1, y - 12, berry);
    s.put(x + 2, y - 12, berry, 0.85);
  }
  const green = rgb('#4d7d67');
  s.rect(0, top(n, 47), n, 48, green, 0.86);
  for (let i = 0; i < 8; i++) coffer(s, i * 24 + 2, 6, 20, 32, green, i);
  for (const [y, h, k] of [[42, '#4d7d67', 1.18], [43, '#c39a4e', 1.1], [44, '#c39a4e', 0.82], [45, '#4d7d67', 1.1], [46, '#4d7d67', 1], [47, '#4d7d67', 0.7]] as const) s.rect(0, top(n, y), n, 1, rgb(h), k);
  s.draw(g);
};

/** One ivy leaf (5 px, three lobes) with a lit upper side. */
function leaf(s: Sheet, x: number, y: number, c: RGB, flip: boolean): void {
  for (const [dx, dy, k] of [[0, 0, 1], [1, 0, 1], [2, 0, 1], [3, 0, 0.9], [4, 0, 0.8], [1, -1, 1.18], [2, -1, 1.1], [3, -1, 1], [0, 1, 0.9], [1, 1, 0.84], [2, 1, 1], [3, 1, 0.76], [2, 2, 0.8], [2, -2, 1.2]] as const) s.put(x + (flip ? 4 - dx : dx), y + dy, c, k);
}
const ivy: Paint = (g, _r, _c, n) => {
  // An old garden wall: pale limed brick, ivy hanging from the top and climbing from the foot, a few white blossoms.
  const s = new Sheet(n, rgb('#857a6e'));
  bond(s, list('#bcae9b #c8bba8 #ad9f8d #c2b09b'), list('#a89480 #b59d88 #9d8f80'), 7);
  const greens = list('#3e6b35 #4d7f3b #356031 #5b8f43');
  for (let k = 0; k < 520; k++) {
    const x = Math.floor(tileHash(k, 1) * n);
    const y = Math.floor(tileHash(k, 2) * 112);
    // How far the ivy hangs and climbs here.
    const hang = 14 + softNoise(x, 0, n, n, 48, 4) * 62;
    const climb = softNoise(x, 0, n, n, 24, 9) * 40 - 8;
    if (y < 108 - hang && y > climb) continue;
    leaf(s, x, top(n, y), pick(greens, k, 3), k % 2 === 0);
    if (k % 23 === 0) for (const [dx, dy] of [[0, 0], [2, 0], [1, -1], [1, 1]] as const) s.put(x + dx, top(n, y) + dy, rgb('#ece8dc'));
  }
  s.draw(g);
};

// 29 Dec: three walls the owner picked from a sheet of three.
export const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * Math.max(0, Math.min(1, t)))) as unknown as RGB;
/** Panelling up to 45 px in one paint, a flat field in every unit. */
function panelling(s: Sheet, c: RGB): void {
  for (let h = 0; h < 46; h++) for (let x = 0; x < s.n; x++) {
    const u = mod(x, 48);
    const [l, r, b, t] = [u - 6, 41 - u, h - 10, 39 - h];
    const e = Math.min(l, r, b, t);
    s.put(x, top(s.n, h), c, h > 43 ? 1.2 : u === 0 ? 0.7 : e < 0 ? 1 : e === 0 ? (t === 0 || l === 0 ? 0.7 : 1.15) : 0.92);
  }
}
const [NIGHT, BLUE, DUSK, ROSE] = list('#2d4385 #4970c1 #9494da #fdc1d6') as [RGB, RGB, RGB, RGB];
const nightsky: Paint = (g, _r, _c, n) => {
  // A painted view: dusk behind far hills, night above, a few first stars; blue panelling below.
  const s = new Sheet(n);
  s.each((x, y) => {
    const h = n - 1 - y;
    const a = (x / n) * Math.PI * 2;
    const t = (h - 46) / 56 + (softNoise(x, y, n, n, 48, 16) - 0.5) * 0.12;
    const sky = t < 0.3 ? mix(ROSE, DUSK, t / 0.3) : t < 0.62 ? mix(DUSK, BLUE, (t - 0.3) / 0.32) : mix(BLUE, NIGHT, (t - 0.62) / 0.38);
    const far = 58 + Math.sin(a * 3) * 5 + Math.sin(a * 5 + 1) * 3;
    const close = 52 + Math.sin(a * 2 + 2) * 4 + Math.sin(a * 7) * 1.5;
    s.put(x, y, h < close ? rgb('#35497a') : h < far ? rgb('#6471ad') : sky);
  });
  for (let i = 0; i < 58; i++) {
    const [x, h] = [Math.floor(((i * 0.618034) % 1) * n), 14 + Math.floor(tileHash(i, 21) * 88)];
    if (h <= 78) continue;
    s.put(x, top(n, h), rgb('#f0e6cf'));
    if (tileHash(i, 22) > 0.5) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]] as const) s.put(x + dx, top(n, h) + dy, rgb('#f0e6cf'));
  }
  panelling(s, rgb('#5271ad'));
  s.draw(g);
};

const [CREAM, RED] = list('#d9d3c6 #a9564c') as [RGB, RGB];
/** Glazed tiles of w x h px in rows from height `from` up: `red` says which are red. */
function tiles(s: Sheet, w: number, h: number, rows: number, from: number, red: (i: number, j: number) => boolean, half = false): void {
  for (let j = 0; j < rows; j++) for (let i = 0; i < s.n / w; i++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const joint = x === w - 1 || y === 0;
    const glint = w > 14 && x + (h - y) > 5 && x + (h - y) < 9 && x < 7 && y > h - 7; // one short glint, high on the left
    s.put(i * w + x + (half && j % 2 ? w / 2 : 0), top(s.n, from + j * h + y), joint ? rgb('#9b8f84') : red(i, j) ? RED : CREAM, joint ? 1 : (glint ? 1.35 : y === h - 1 || x === 0 ? 1.12 : y === 1 || x === w - 2 ? 0.88 : 1) * (0.97 + tileHash(i, j, 31) * 0.06));
  }
}
const bakery: Paint = (g, _r, _c, n) => {
  // The baker's check: two rows of big glazed tiles, brick red and cream, and warm white over the shelf.
  const s = new Sheet(n);
  lime(s, rgb('#d8d2c6'), 0, 8, 0.025);
  tiles(s, 24, 21, 2, 4, (i, j) => (i + j) % 2 === 0);
  s.draw(g);
};

const DRY = list('#d4c29f #c7b594 #deccaa #bfb190');
const reed: Paint = (g, _r, _c, n) => {
  // Thatch on the wall: three deep layers of reed hanging one over the other, their ends cut straight, a shadow under every layer.
  const s = new Sheet(n);
  s.each((x, y) => {
    const h = n + 1 - y - Math.floor(tileHash(x >> 1, 45) * 3);
    const [v, layer] = [mod(h, 36), Math.floor(h / 36)]; // v = 0: the cut ends of a layer
    const stalk = tileHash(x >> 1, layer, 46);
    s.put(x, y, pick(DRY, Math.floor(mod(x + layer * 9, n) / 6), layer, 47), (v < 2 ? 1.2 : v > 31 ? 0.58 : v > 27 ? 0.78 : 1.06 - v * 0.007) * (stalk > 0.7 ? 1.06 : stalk < 0.3 ? 0.9 : 1));
  });
  s.draw(g);
};

/** The painters of the styles a player picks, by pattern name (styleLooks.json). */
const cryptflags: Paint = (g, _r, _c, n) => {
  // Crypt flags (the look the owner likes, polished 29 Dec), 64 px a cell: heavy slabs with round corners, each its own dark slate tone, a lit rim and a
  // shaded foot that follow its shape, a deep joint, and a soft hollow worn in some.
  const s = new Sheet(n);
  const wrap = n - 1; // n is a power of two
  const f = flagsField(256, 256, 21, 32, 4);
  // How much stone lies around a pixel (0..1). A small look round rounds the stepped corners and keeps the joint as wide as it was (over a half = stone);
  // a wider one gives the slope of the edge.
  const blur = (from: Float32Array, r: number): Float32Array => {
    let near = from;
    for (const [step, line] of [[1, n], [n, 1], [1, n], [n, 1]] as const) { // along the rows, then the columns, twice; a running sum
      const next = new Float32Array(n * n);
      const share = 1 / (2 * r + 1);
      for (let l = 0; l < n; l++) {
        let sum = 0;
        for (let o = -r; o <= r; o++) sum += near[l * line + (o & wrap) * step]!;
        for (let i = 0; i < n; i++) {
          next[l * line + i * step] = sum * share;
          sum += near[l * line + ((i + r + 1) & wrap) * step]! - near[l * line + ((i - r) & wrap) * step]!;
        }
      }
      near = next;
    }
    return near;
  };
  const part = new Float32Array(n * n);
  const k = 256 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) part[y * n + x] = f.part[((y * k) | 0) * 256 + ((x * k) | 0)] === GAP ? 0 : 1;
  const near = blur(part, 1);
  const wide = blur(near.map((v) => (v > 0.5 ? 1 : 0)), 2);
  const on = (x: number, y: number): boolean => near[(y & wrap) * n + (x & wrap)]! > 0.5;
  const at = (x: number, y: number): number => wide[(y & wrap) * n + (x & wrap)]!;
  // Which stone a pixel belongs to.
  const id = new Int16Array(n * n).fill(-1);
  const todo = new Int32Array(n * n);
  let count = 0;
  for (let i = 0; i < n * n; i++) {
    if (near[i]! <= 0.5 || id[i]! >= 0) continue;
    id[i] = count;
    todo[0] = i;
    for (let left = 1; left > 0; ) {
      const p = todo[--left]!;
      const [row, x] = [p - (p & wrap), p & wrap];
      for (let k = 0; k < 4; k++) {
        const q = k === 0 ? row + ((x + 1) & wrap) : k === 1 ? row + ((x - 1) & wrap) : k === 2 ? (p + n) % (n * n) : (p - n + n * n) % (n * n);
        if (near[q]! > 0.5 && id[q]! < 0) { id[q] = count; todo[left++] = q; }
      }
    }
    count++;
  }
  const stone = list('#5f6272 #666977 #575b6b #646270 #5b616e #6d6f7a');
  const joint = rgb('#323341');
  const tones = Array.from({ length: count }, (_, k) => pick(stone, k, 101));
  const worn = Array.from({ length: count }, (_, k) => tileHash(k, 104) > 0.6);
  const cloud = new Float32Array((n * n) / 4).fill(-1); // the soft light and dark, one value per 2 x 2 px
  s.each((x, y) => {
    const me = id[y * n + x]!;
    const e = at(x, y);
    if (me < 0) return s.put(x, y, joint, on(x - 2, y - 2) ? 0.8 : 1.04);
    const at2 = (y >> 1) * (n / 2) + (x >> 1);
    if (cloud[at2]! < 0) cloud[at2] = softNoise(x, y, n, n, 32, 102 + (me % 5)) * 0.65 + softNoise(x, y, n, n, 64, 103) * 0.35;
    const v = cloud[at2]!;
    const face = worn[me] && v < 0.44 ? 0.93 : v > 0.62 ? 1.05 : 1;
    if (e >= 0.985) return s.put(x, y, tones[me]!, face);
    const [dx, dy] = [at(x + 2, y) - at(x - 2, y), at(x, y + 2) - at(x, y - 2)];
    const lit = (dx + dy) / (Math.sqrt(dx * dx + dy * dy) + 0.02) / 1.42;
    s.put(x, y, tones[me]!, e < 0.8 ? 1.02 + lit * 0.24 : face * (1 + lit * 0.09));
  });
  s.draw(g);
};

export const FLOOR_PAINTS: Record<string, Paint> = { wideplanks, stonetiles, carpet, basket, checker, rush, slate, pebbles: fans, glaze, cryptflags, garden: gardenStones };
/** Floors on a sheet of 512 px (16 x 16 cells) instead of 256: big slabs and long boards need the room. */
export const WIDE_FLOORS: readonly string[] = ['wideplanks', 'stonetiles', 'carpet', 'glaze', 'garden'];
/** Floors painted twice as fine (64 px a cell): 512 px over 8 x 8 cells. */
export const FINE_FLOORS: readonly string[] = ['cryptflags'];
export const WALL_PAINTS: Record<string, Paint> = { timber, panels, brick, batten, castle, wainscot, ivy, nightsky, bakery, reed, bone: catacomb, bonedado: boneDado, niche: skullNiche, copper: copperPlates };
/** Walls on a sheet of 8 x 8 units instead of 4 x 4: a view may not come back within a wall. */
export const WIDE_WALLS: readonly string[] = ['nightsky', 'copper'];
/** Walls painted twice as fine (96 px a unit): 384 px over 4 x 4 units. */
export const FINE_WALLS: readonly string[] = ['bone', 'bonedado', 'niche'];

/** Shine: [roughness, metalness]; everything else is matt. */
export const SHINE: Record<string, readonly [number, number]> = { copper: [0.36, 0], glaze: [0.55, 0], bakery: [0.6, 0], panels: [0.7, 0] };
