// THE FLOORS AND WALLS A PLAYER PICKS (29 Dec, owner: "not impressed by the different ones you can choose"): every choice its own material, its own
// laying pattern and its own colours, so two of them are never told apart by a shade alone. Made ourselves after the sheets surfaces, floors-more and
// walls-doors and after real rooms: wide boards with bow-tie keys, limestone octagons with slate corners, star-and-cross tiles, fan-laid pebbles; limewash
// between timbers, Flemish bond, painted boards, rubble stone, a painted chamber (gold stars over a painted curtain).
// Whole pixels, seeded, wrapping on both sides. FLOORS: 256 px over 8 x 8 cells. WALLS: 192 px over 4 x 4 units, row n - 1 = the floor line, so a dado
// or a curtain sits at its true height on every wall. Light comes from the top-left. No emblems.
import { grain, softNoise, tileHash } from '../fx/surfaceTiles.ts';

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
export function board(s: Sheet, x0: number, y0: number, len: number, wide: number, c: RGB, seed: number, up = false, soft = 1): void {
  const at = (a: number, b: number, f: (x: number, y: number) => void): void => (up ? f(x0 + b, y0 + a) : f(x0 + a, y0 + b));
  for (let b = 0; b < wide; b++) for (let a = 0; a < len; a++) at(a, b, (x, y) => s.put(x, y, c, b === 0 ? 1.16 : b === wide - 1 ? 0.8 : 1));
  grain(null, 0, 0, len, wide, seed, (a, b, k) => at(a, b, (x, y) => s.mul(x, y, 1 + (k - 1) * soft)));
}

// ---- FLOORS ----

const wideplanks: Paint = (g, _r, _c, n) => {
  // Boards as wide as the tree gave: honey oak, no two rows alike, forged nails, and a dark bow-tie key where a board had split.
  const s = new Sheet(n, rgb('#4d3322'));
  const oak = list('#b98c5a #a87a4a #c49a69 #9b7047 #b48352');
  let y = 0;
  for (const [r, h] of [26, 20, 30, 22, 28, 20, 32, 24, 26, 28].entries()) {
    const off = Math.round(tileHash(r, 5) * n);
    const cut = Math.round(n * (0.4 + tileHash(r, 6) * 0.2));
    for (const [i, x0, len] of [[0, off, cut], [1, off + cut, n - cut]] as const) {
      board(s, x0 + 1, y, len - 1, h - 1, oak[(r * 2 + i * 3 + (r >> 2)) % oak.length]!, r * 7 + i);
      for (const nx of [4, len - 4]) for (const ny of [5, h - 7]) {
        s.rect(x0 + nx, y + ny, 2, 2, rgb('#3b2a22'));
        s.mul(x0 + nx, y + ny, 1.3);
      }
      if (h > 25 && (r + i) % 3 === 0) {
        const [kx, ky] = [x0 + (len >> 1), y + (h >> 1)];
        for (let dx = -6; dx <= 6; dx++) for (let dy = -4; dy <= 4; dy++) if (Math.abs(dy) <= 1 + Math.abs(dx) * 0.5) s.put(kx + dx, ky + dy, rgb('#6b412b'), dy < -Math.abs(dx) * 0.5 ? 1.15 : 1);
      }
    }
    y += h;
  }
  s.draw(g);
};

const octagons: Paint = (g, _r, _c, n) => {
  // Pale limestone octagons with a small slate square on every corner (the floor of a rich hall).
  const s = new Sheet(n);
  const stone = list('#cfcac0 #c2bdb4 #d8d3c9 #c8c5c0 #bbb7b0');
  const slate = list('#4f5b6b #5b6777 #46515f');
  s.each((x, y) => {
    const [i, j] = [Math.floor(x / 32), Math.floor(y / 32)];
    const [u, v] = [x - i * 32, y - j * 32];
    const [a, b] = [Math.min(u, 32 - u), Math.min(v, 32 - v)];
    if (a + b < 9) {
      const [ci, cj] = [mod(Math.round(x / 32), n / 32), mod(Math.round(y / 32), n / 32)];
      const lean = x - Math.round(x / 32) * 32 + y - Math.round(y / 32) * 32;
      s.put(x, y, pick(slate, ci, cj, 2), a + b > 6.5 ? (lean < 0 ? 1.22 : 0.76) : 1);
    } else if (a + b < 10.5 || u === 0 || v === 0) s.put(x, y, rgb('#837d74'));
    else {
      const vein = Math.abs(softNoise(x, y, n, n, 32, 8) - 0.5) < 0.013;
      const lit = u === 1 || v === 1 || (a + b < 12 && u + v < 32 && (u < 16 && v < 16));
      const dark = u === 31 || v === 31 || (a + b < 12 && u > 16 && v > 16);
      s.put(x, y, pick(stone, i, j, 1), lit ? 1.3 : dark ? 0.86 : vein ? 0.92 : 1);
    }
  });
  s.draw(g);
};

const carpet: Paint = (g, _r, _c, n) => {
  // Knotted wool: a madder field, a gold lattice with stepped corners, and in every field a navy lozenge with a small square cream heart (never a cross).
  const s = new Sheet(n);
  const [madder, deep, gold, navy, cream] = list('#942a3b #7f2132 #b0824a #323f66 #d3c19c') as [RGB, RGB, RGB, RGB, RGB];
  s.each((x, y) => {
    const step = (t: number): number => Math.floor(t / 2) * 2;
    const [u, v] = [step(Math.abs(mod(x, 64) - 31.5)), step(Math.abs(mod(y, 64) - 31.5))];
    const d = u + v; // 0 = the heart of a field, 32 = the lattice, over it the heart of the next field
    const e = d > 32 ? 64 - d : d;
    const c = e >= 31 ? gold : e >= 27 ? deep : e < 1 ? cream : e < 9 ? navy : e < 11 ? gold : madder;
    s.put(x, y, c, y % 2 ? 0.93 : (x + (y >> 1)) % 4 === 0 ? 1.05 : 1);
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
  // Star-and-cross tiles: cobalt stars between turquoise crosses, a cream joint, glaze pooled darker on the rims and a glint on each star.
  const s = new Sheet(n);
  const cobalt = list('#2f57a3 #294c91 #3a65b2 #26458a');
  const sea = list('#43879a #4b91a2 #3d7d91');
  s.each((x, y) => {
    const [i, j] = [Math.floor(x / 32), Math.floor(y / 32)];
    const [u, v] = [x - i * 32 - 15.5, y - j * 32 - 15.5];
    const [a, b] = [Math.abs(u), Math.abs(v)];
    const star = Math.min(Math.max(a, b) - 11.3, (a + b) / 1.4142 - 11.3); // below 0 = in the star
    if (Math.abs(star) < 0.75) return s.put(x, y, rgb('#aebcbd'));
    if (star < 0) {
      const heart = a + b;
      const c = heart < 3 ? rgb('#dfd9c6') : heart < 5 ? rgb('#c79c52') : pick(cobalt, i, j, 1);
      return s.put(x, y, c, heart < 5 ? 1 : star > -2 ? 0.82 : u > -8 && u < -3 && v > -9 && v < -6 ? 1.34 : 1);
    }
    const [ci, cj] = [mod(Math.round(x / 32), n / 32), mod(Math.round(y / 32), n / 32)];
    s.put(x, y, pick(sea, ci, cj, 2), star < 2 ? 0.86 : mod(x + 3, 32) < 4 && mod(y + 4, 32) < 2 ? 1.3 : 1);
  });
  s.draw(g);
};

const pavers: Paint = (g, _r, _c, n) => {
  // Round stepping stones in deep moss, daisies and clover between them.
  const s = new Sheet(n);
  const moss = list('#566f34 #4b6330 #62803a');
  s.each((x, y) => s.put(x, y, moss[Math.min(2, Math.floor((softNoise(x, y, n, n, 16, 3) * 0.6 + softNoise(x, y, n, n, 4, 9) * 0.4) * 3.3))]!));
  const stone = list('#b3aca0 #a49f97 #beb6a7 #9c9a96 #ada08f');
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
    const id = j * 7 + i;
    const w = n / 7;
    const [cx, cy, r] = [(i + 0.5 + (j % 2 ? 0.22 : -0.22)) * w + (tileHash(id, 1) - 0.5) * 5, (j + 0.5) * w + (tileHash(id, 2) - 0.5) * 5, 14 + tileHash(id, 3) * 3.5];
    const c = pick(stone, id, 4);
    for (let y = -20; y <= 21; y++) for (let x = -20; x <= 21; x++) {
      const [px, py] = [Math.round(cx + x), Math.round(cy + y)];
      const d = Math.hypot(x, y * 1.06) + Math.sin(Math.atan2(y, x) * 3 + id) * 1.1;
      if (d > r + 1.6) continue;
      if (d > r) s.mul(px, py, 0.62);
      else s.put(px, py, c, d > r - 2 ? (x + y < 0 ? 1.26 : 0.76) : y - x * 0.4 > r * 0.25 ? 0.94 : 1);
    }
  }
  for (let k = 0; k < 64; k++) {
    const [x, y] = [Math.floor(tileHash(k, 7) * n), Math.floor(tileHash(k, 8) * n)];
    const i = (y * n + x) * 4;
    if (s.d[i + 1]! <= s.d[i]! * 1.15) continue; // on a stone
    const petal = rgb(k % 3 ? '#ece6d8' : '#d58a9c');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) s.put(x + dx, y + dy, petal);
    s.put(x, y, rgb('#d8ab4c'));
  }
  s.draw(g);
};

/** The cracks of the crypt floor that still glow: runs of pixels from a corner of a slab inward. Also the glow map. */
function cryptCracks(s: Sheet, k: number): void {
  for (let i = 0; i < 9; i++) {
    let [x, y] = [Math.floor(((i % 3) + 0.2 + tileHash(i, 1) * 0.6) * (s.n / 3)), Math.floor((Math.floor(i / 3) + 0.2 + tileHash(i, 2) * 0.6) * (s.n / 3))];
    const [dx, dy] = [tileHash(i, 3) > 0.5 ? 1 : -1, tileHash(i, 4) > 0.5 ? 1 : -1];
    const len = 16 + Math.floor(tileHash(i, 5) * 18);
    for (let t = 0; t < len; t++) {
      if (tileHash(i * 50 + t, 6) > 0.45) x += dx;
      else y += dy;
      const end = Math.min(1, (len - t) / 8);
      s.put(x, y, rgb('#63d8b4'), k * (0.45 + 0.55 * end));
      if (t % 7 === 3) s.put(x + dx, y - dy, rgb('#3d9d8b'), k);
    }
  }
}
const crypt: Paint = (g, _r, _c, n) => {
  // Grave slabs, violet-black and sunken, and an old cold light that comes up through the cracks.
  const s = new Sheet(n, rgb('#23222f'));
  const tones = list('#70717f #666775 #7b7c89 #6d6676');
  slabRows(s, n, 32, 46, tones, 6, { round: 3, plane: 0.1, wob: true });
  cryptCracks(s, 1);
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

const top = (n: number, y: number): number => n - 1 - y;

/** Limewash with trowel strokes. */
function lime(s: Sheet, c: RGB, from: number, seed: number, depth = 0.05): void {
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

const copper: Paint = (g, _r, _c, n) => {
  // Beaten copper sheets, riveted, green where the damp ran down from the seams.
  const s = new Sheet(n);
  const body = list('#d58d62 #c98158 #df9b70');
  for (let j = 0; j < n / 32; j++) for (let i = 0; i < 4; i++) {
    const [x0, y0] = [i * 48 + (j % 2) * 24, j * 32];
    const c = pick(body, i, j, 1);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) {
      const e = Math.min(x, 47 - x, y, 31 - y);
      // Hammer marks: a loose grid of shallow bowls.
      const [hx, hy] = [mod(x + (Math.floor(y / 6) % 2) * 3, 6) - 2.5, mod(y, 6) - 2.5];
      const bowl = hx + hy < -2.5 ? 0.92 : hx + hy > 2.5 ? 1.1 : 1;
      s.put(x0 + x, y0 + y, c, e === 0 ? 0.5 : x === 1 || y === 1 ? 1.32 : e === 1 ? 0.76 : bowl);
    }
    for (let x = 1; x < 47; x++) {
      const run = Math.floor(softNoise(mod(x0 + x, n), j * 32, n, n, 8, 3) * 26 - 9);
      for (let y = 1; y < run; y++) s.put(x0 + x, y0 + y, rgb(y > run - 4 ? '#8d8a62' : '#5f9f8a'), y === 1 ? 1.15 : 1);
    }
    for (const x of [4, 16, 31, 43]) for (const y of [3, 27]) {
      s.rect(x0 + x, y0 + y, 2, 2, rgb('#eec08c'));
      s.rect(x0 + x, y0 + y + 2, 3, 1, rgb('#6d3a24'));
      s.rect(x0 + x + 2, y0 + y, 1, 2, rgb('#6d3a24'));
    }
  }
  s.draw(g);
};

const SKULL = ['...######...', '.##########.', '############', '############', '#ooo####ooo#', '#ooo####ooo#', '#ooo####ooo#', '#####oo#####', '.####oo####.', '..########..', '..#o##o##o..', '..#o##o##o..'];
const bone: Paint = (g, _r, _c, n) => {
  // An ossuary: courses of long bones, their knuckle ends out, and between them a row of old skulls.
  const s = new Sheet(n, rgb('#5a5460'));
  const old = list('#ded6c2 #d2c8b2 #e6dfcd #c8bda7');
  for (let y0 = 2; y0 < 150; y0 += 36) {
    for (let r = 0; r < 3; r++) for (let i = 0; i < n / 8; i++) {
      const [cx, cy] = [i * 8 + (r % 2) * 4, top(n, y0 + 3 + r * 7)];
      const c = pick(old, i + r * 50, y0);
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
        const d = Math.min(Math.hypot(x + 1.4, y), Math.hypot(x - 1.4, y)) + Math.abs(y) * 0.1;
        if (d < 2.6) s.put(cx + x, cy + y, c, x + y < -2 ? 1.1 : x + y > 2 ? 0.74 : 0.92);
      }
      s.put(cx, cy, rgb('#6f6455'));
    }
    for (let i = 0; i < n / 16; i++) {
      const c = pick(old, i, y0, 7);
      const y1 = top(n, y0 + 34 - (tileHash(i, y0) > 0.6 ? 1 : 0));
      SKULL.forEach((line, y) => [...line].forEach((ch, x) => {
        if (ch === '#') s.put(i * 16 + 2 + x, y1 + y, c, y < 2 || x < 2 ? 1.22 : x > 9 || y > 8 ? 0.78 : 1);
      }));
    }
  }
  s.draw(g);
};

const reed: Paint = (g, _r, _c, n) => {
  // Bundled lake reed, green and gold stalks side by side, tied with three twisted ropes.
  const s = new Sheet(n);
  const tones = list('#a8a45c #8f9650 #bfae69 #7f8b49 #cbb877 #9aa057');
  for (let i = 0; i < n / 4; i++) {
    const c = pick(tones, i, 3);
    for (let y = 0; y < n; y++) {
      const node = mod(y + Math.floor(tileHash(i, 4) * 40), 38);
      for (let x = 0; x < 4; x++) s.put(i * 4 + x, y, c, node === 0 ? 0.62 : node === 1 ? 1.25 : [1.02, 1.2, 0.95, 0.6][x]!);
    }
  }
  for (const y0 of [20, 58, 98]) for (let x = 0; x < n; x++) {
    for (let y = 0; y < 7; y++) {
      const twist = mod(x + y, 8);
      s.put(x, top(n, y0 + y), rgb('#b98f5c'), y === 0 ? 0.6 : twist < 2 ? 0.62 : twist < 4 ? 1.25 : 1);
    }
    s.mul(x, top(n, y0 - 1), 0.66);
    s.mul(x, top(n, y0 - 2), 0.82);
  }
  s.draw(g);
};

const bakery: Paint = (g, _r, _c, n) => {
  // The baker's wall: small glazed tiles, red and cream, up to a shelf line; warm white over it with a thin red double line.
  const s = new Sheet(n);
  lime(s, rgb('#e6dfd0'), 0, 8, 0.03);
  const kinds = [list('#e3dccd #dad1bf'), list('#b04a40 #a54339 #ba564a')];
  for (let j = 0; j < 5; j++) for (let i = 0; i < n / 8; i++) {
    const y = top(n, 4 + j * 8 + 7);
    s.rect(i * 8, y, 8, 8, rgb('#8f7566'));
    piece(s, i * 8, y, 7, 7, pick(kinds[(i + j) % 2]!, i, j, 2), i * 5 + j, { round: 0, rim: 0.8 });
    s.put(i * 8 + 2, y + 2, rgb('#ffffff'), 0.96);
  }
  s.rect(0, top(n, 3), n, 4, rgb('#7d3a33'));
  for (const [y, h] of [[44, '#7d3a33'], [45, '#c9594d'], [46, '#a54339'], [92, '#b04a40'], [95, '#b04a40'], [96, '#b04a40']] as const) s.rect(0, top(n, y), n, 1, rgb(h));
  s.draw(g);
};

/** The gold stars of the painted chamber, on the colour map and on its glow map. */
function stars(s: Sheet, k: number): void {
  const [gold, pale] = list('#e0b45c #f3dfa6') as [RGB, RGB];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) {
    const [x, y] = [i * 24 + (j % 2) * 12 + 6, top(s.n, 60 + j * 12)];
    const r = (i + j * 3) % 4 === 0 ? 4 : (i + j) % 2 ? 2 : 3;
    for (let a = 1; a <= r; a++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) s.put(x + dx * a, y + dy * a, gold, k);
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) s.put(x + dx, y + dy, gold, k * 0.85);
    s.put(x, y, pale, k);
  }
}
const nightsky: Paint = (g, _r, _c, n) => {
  // The painted chamber: ultramarine with stars in gold leaf, a gilt band, and a crimson curtain painted in folds down to the floor.
  const s = new Sheet(n);
  lime(s, rgb('#2c3f7c'), 0, 9, 0.028);
  stars(s, 1);
  const [wine, gold] = list('#8a2a40 #c99c50') as [RGB, RGB];
  for (let x = 0; x < n; x++) {
    const u = mod(x, 24);
    const sag = Math.round(Math.sin((u / 24) * Math.PI) * 5); // it hangs in swags from its hooks
    const fold = [0.72, 0.86, 1.02, 1.12, 1.2, 1.1, 0.98, 0.84][Math.floor(mod(u, 12) / 1.5)]!;
    for (let y = 0; y < 48; y++) {
      const drop = 45 - sag - y;
      const c = drop < 0 ? rgb('#1f2c5a') : drop < 2 || (y > 4 && y < 8) ? gold : wine;
      s.put(x, top(n, y), c, drop < 0 ? 1 : y === 0 || y === 1 ? fold * 0.7 : fold);
    }
    for (const [y, k] of [[48, 0.6], [49, 1.2], [50, 1], [51, 1], [52, 0.72]] as const) s.put(x, top(n, y), gold, y === 50 && x % 6 < 3 ? 0.7 : k);
  }
  s.draw(g);
};

/** The painters of the styles a player picks, by pattern name (styleLooks.json). */
export const FLOOR_PAINTS: Record<string, Paint> = { wideplanks, octagons, carpet, basket, checker, rush, slate, pebbles: fans, glaze, pavers, crypt };
export const WALL_PAINTS: Record<string, Paint> = { timber, panels, brick, batten, castle, wainscot, ivy, copper, bone, reed, bakery, nightsky };

/** The parts of a look that give a little light of their own (the rare ones): the same pixels on black. */
export const GLOWS: Record<string, { k: number; paint: (g: G, n: number) => void }> = {
  nightsky: { k: 0.55, paint: (g, n) => { const s = new Sheet(n); stars(s, 1); s.draw(g); } },
  crypt: { k: 0.7, paint: (g, n) => { const s = new Sheet(n); cryptCracks(s, 1); s.draw(g); } },
};

/** Shine: [roughness, metalness]; everything else is matt. */
export const SHINE: Record<string, readonly [number, number]> = { copper: [0.42, 0.4], glaze: [0.52, 0], bakery: [0.6, 0], octagons: [0.7, 0], panels: [0.7, 0] };
