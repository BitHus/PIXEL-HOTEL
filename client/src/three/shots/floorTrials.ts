// FLOORS TO CHOOSE FROM (29 Dec, round 4): the garden floor made better (0 = as he saw it, 1 = improved) and three new crypt floors beside the old one. A trial only: nothing
// in the game uses this file. e2e/tools/style-choice.mjs lays them in the running game. The picked ones move to room/stylePaints.ts, then this file goes.
import { softNoise, tileHash } from '../fx/surfaceTiles.ts';
import { cracks, layRandom, list, mod, type Paint, pick, rgb, Sheet, slab } from '../room/stylePaints.ts';

const gardenOld: Paint = (g, _r, _c, n) => {
  const s = new Sheet(n);
  const near = cracks(n, 9, 13);
  const stone = list('#a69d8f #9b9590 #aba08f #a1978a #938f8a');
  const grass = list('#5f7047 #56663f #687a4d');
  s.each((x, y) => {
    const [wx, wy] = [x + (softNoise(x, y, n, n, 16, 41) - 0.5) * 7, y + (softNoise(x, y, n, n, 16, 42) - 0.5) * 7];
    const [id, e, dx, dy] = near(mod(wx, n), mod(wy, n));
    if (e < 5) return s.put(x, y, pick(grass, x >> 1, y >> 2, 3));
    const cloud = softNoise(x, y, n, n, 16, 43);
    s.put(x, y, pick(stone, id, 44), e < 7 ? (dx + dy < 0 ? 1.1 : 0.86) : cloud > 0.62 ? 1.035 : cloud < 0.36 ? 0.965 : 1);
  });
  s.draw(g);
};

/** Fitted broken stones on a wrapping sheet: the number of the stone at every pixel and how far (px) its edge is. A heavy stone pushes its neighbours
 * back, so there are big and small ones (`vary` 0..1); none has a waist, and the corners are rounded. */
function fitted(n: number, cells: number, seed: number, vary: number): { id: Int16Array; edge: Float32Array } {
  const w = n / cells;
  const px = Array.from({ length: cells * cells }, (_, h) => [((h % cells) + 0.16 + tileHash(h, seed, 1) * 0.68) * w, (Math.floor(h / cells) + 0.16 + tileHash(h, seed, 2) * 0.68) * w, (tileHash(h, seed, 3) ** 2) * vary * w * w] as const);
  const id = new Int16Array(n * n);
  const edge = new Float32Array(n * n);
  const near = new Float64Array(25 * 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [qx, qy] = [x + (softNoise(x, y, n, n, 32, seed) - 0.5) * 9 + (softNoise(x, y, n, n, 8, seed + 1) - 0.5) * 3, y + (softNoise(x, y, n, n, 32, seed + 2) - 0.5) * 9 + (softNoise(x, y, n, n, 8, seed + 3) - 0.5) * 3];
    const [ci, cj] = [Math.floor(qx / w), Math.floor(qy / w)];
    let [best, mine, k] = [0, 0, 0];
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++, k += 3) {
      const h = mod(j, cells) * cells + mod(i, cells);
      const [ax, ay] = [px[h]![0] + (i - mod(i, cells)) * w, px[h]![1] + (j - mod(j, cells)) * w];
      near[k] = (qx - ax) ** 2 + (qy - ay) ** 2 - px[h]![2];
      near[k + 1] = ax;
      near[k + 2] = ay;
      if (k === 0 || near[k]! < near[best]!) { best = k; mine = h; }
    }
    let sum = 0; // a soft minimum over all edges rounds the corners
    for (let o = 0; o < 75; o += 3) {
      const d = near[o]! - near[best]!;
      if (o !== best && d < w * w * 1.6) sum += Math.exp(-d / (2 * Math.hypot(near[o + 1]! - near[best + 1]!, near[o + 2]! - near[best + 2]!) + 0.001) / 2.8);
    }
    id[y * n + x] = mine;
    edge[y * n + x] = sum > 0 ? -Math.log(sum) * 2.8 : 40;
  }
  return { id, edge };
}
/** How the light (from the top left) falls on the slope at a pixel: -1 dark to 1 lit. */
const slope = (e: Float32Array, n: number, x: number, y: number): number => {
  const [dx, dy] = [e[y * n + mod(x + 2, n)]! - e[y * n + mod(x - 2, n)]!, e[mod(y + 2, n) * n + x]! - e[mod(y - 2, n) * n + x]!];
  const l = Math.hypot(dx, dy);
  return l < 0.4 ? 0 : (dx + dy) / l / 1.42;
};

const gardenNew: Paint = (g, _r, _c, n) => {
  // Broken garden stone, better: big and small pieces worn hollow at the rims, each its own stone; soft turf between them that hangs over the edges,
  // a tuft where three stones meet and now and then a daisy.
  const s = new Sheet(n);
  const { id, edge } = fitted(n, 9, 57, 0.75);
  const stone = list('#a59b8d #97928c #aca191 #9a8f83 #8d8b89 #a8a096 #a1958b');
  const turf = list('#55663f #5f7146 #6a7c4e');
  const gapAt = (x: number, y: number): number => 1.9 + softNoise(x, y, n, n, 32, 58) * 3.2 + tileHash(x >> 1, y >> 1, 59) * 1.3;
  const isStone = new Uint8Array(n * n);
  s.each((x, y) => { if (edge[y * n + x]! > gapAt(x, y)) isStone[y * n + x] = 1; });
  s.each((x, y) => {
    const i = y * n + x;
    if (!isStone[i]) {
      const v = softNoise(x, y, n, n, 16, 60) * 0.6 + tileHash(x, y >> 2, 61) * 0.4; // short blades, all growing up
      const shade = isStone[mod(y - 1, n) * n + mod(x - 1, n)] ? 0.66 : isStone[mod(y - 3, n) * n + mod(x - 3, n)] ? 0.82 : 1; // a stone stands above the turf
      return s.put(x, y, turf[Math.min(2, Math.floor(v * 3))]!, shade);
    }
    const c = pick(stone, id[i]!, 62);
    const e = edge[i]! - 3.4;
    const lit = slope(edge, n, x, y);
    // A steep rim, a soft shoulder, a nearly flat face with one worn plane in it.
    let k = e < 2.2 ? 1 + lit * 0.2 : e < 7 ? 1 + lit * 0.085 : 1;
    const v = softNoise(x + id[i]! * 8, y, n, n, 32, 63) * 0.65 + softNoise(x, y, n, n, 8, 64) * 0.35;
    if (e >= 2.2) k *= v > 0.6 ? 1.045 : v < 0.38 ? 0.95 : 1;
    if (e > 5 && tileHash(x >> 1, y >> 1, 65) > 0.997) k *= 0.9; // a pit
    s.put(x, y, c, k);
  });
  // Tufts where the turf is widest (three stones meet), daisies beside a few of them.
  for (let t = 0, made = 0; t < 9000 && made < 30; t++) {
    const [x, y] = [Math.floor(tileHash(t, 66) * n), Math.floor(tileHash(t, 67) * n)];
    if (edge[y * n + x]! > -0.4 || isStone[y * n + x]) continue;
    made++;
    for (let b = -3; b <= 3; b++) {
      const high = 7 - Math.abs(b) + Math.floor(tileHash(t, b + 9, 68) * 3);
      for (let h = 0; h < high; h++) s.put(x + b + Math.round((b * h * h) / 60), y - h, turf[2]!, h > high - 3 ? 1.2 : 0.96);
    }
    if (made % 2 === 0) for (let f = 0; f < 3; f++) {
      const [fx, fy] = [x + [-6, 6, 1][f]!, y + [2, -1, -8][f]!];
      const petal = rgb(made % 4 ? '#d9d3c4' : '#b9a6bd');
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, 2], [1, 1], [1, -1], [-1, 1]] as const) s.put(fx + dx, fy + dy, petal, dx + dy > 1 ? 0.86 : 1);
      s.put(fx, fy, rgb('#c4a262'));
    }
  }
  s.draw(g);
};

// ---- CRYPT ---- What the picked floors share: one material that reads at once, stones of two cells and more, tones close together, thin quiet joints.
const cryptA: Paint = (g, _r, _c, n) => {
  // Grave slabs: long pale-blue stones side by side, each with a plain worn border cut into it, as on the floor of an old vault. Nothing is written on them.
  const s = new Sheet(n, rgb('#696975'));
  const stone = list('#9a9ba8 #a2a2ad #9394a3 #9c98a5');
  const rows = [[5, 3, 4, 4], [4, 5, 4, 3], [3, 4, 5, 4], [4, 4, 3, 5]];
  for (let r = 0; r < 8; r++) {
    let x0 = [0, 2, 5, 2, 4, 2, 4, 6][r]! * 32;
    for (const [i, long] of rows[(r * 3) % 4]!.entries()) {
      const [y0, W] = [r * 64, long * 32];
      slab(s, x0 + 1, y0 + 1, W - 2, 62, pick(stone, r, i, 82), r * 4 + i + 3000, { round: 3, rough: 1, cloud: 0.03, rim: 0.1 });
      // Every third stone or so has its border: a shallow groove, worn soft.
      if (tileHash(r, i, 83) < 0.38) for (let y = 9; y <= 54; y++) for (let x = 9; x <= W - 10; x++) {
        const e = Math.min(x - 9, W - 10 - x, y - 9, 54 - y);
        if (e < 4 && (e < 3 || (x - 9 === e || y - 9 === e))) s.mul(x0 + x, y0 + y, e === 3 ? 1.08 : e === 0 ? 0.9 : 0.86);
      }
      x0 += W;
    }
  }
  s.draw(g);
};
const cryptB: Paint = (g, _r, _c, n) => {
  // Basalt: the floor of a cave the crypt was cut into. Great six-sided stones, blue-grey, fitted by nature, worn smooth.
  const s = new Sheet(n);
  const [W, H] = [n / 7, n / 8];
  const joint = rgb('#54586a');
  const stone = list('#7d8395 #848a9a #767d90 #888d9c #7a8093');
  const at = (i: number, j: number): [number, number] => {
    const [a, b] = [mod(i, 7), mod(j, 8)];
    return [(i + 0.5 + (mod(j, 2) ? 0.5 : 0) + (tileHash(a, b, 86) - 0.5) * 0.17) * W, (j + 0.5 + (tileHash(a, b, 87) - 0.5) * 0.17) * H];
  };
  s.each((x, y) => {
    const [ci, cj] = [Math.floor(x / W), Math.floor(y / H)];
    let [best, bi, bj, bx, by] = [1e9, 0, 0, 0, 0];
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const [px, py] = at(i, j);
      const d = (x - px) ** 2 + (y - py) ** 2;
      if (d < best) [best, bi, bj, bx, by] = [d, i, j, px, py];
    }
    let e = 99; // how far the nearest side is, and on which side the light falls
    let lit = 0;
    for (let j = bj - 1; j <= bj + 1; j++) for (let i = bi - 1; i <= bi + 1; i++) {
      if (i === bi && j === bj) continue;
      const [px, py] = at(i, j);
      const l = Math.hypot(px - bx, py - by);
      const d = ((x - px) ** 2 + (y - py) ** 2 - best) / (2 * l);
      if (d < e) { e = d; lit = -(px - bx + py - by) / l; }
    }
    const v = softNoise(x, y, n, n, 32, 88) * 0.65 + softNoise(x, y, n, n, 8, 89) * 0.35;
    if (e < 1.1) return s.put(x, y, joint);
    s.put(x, y, pick(stone, mod(bi, 7), mod(bj, 8), 90), e < 3 ? 1 + lit * 0.13 : v > 0.6 ? 1.035 : v < 0.38 ? 0.965 : 1);
  });
  s.draw(g);
};
const cryptC: Paint = (g, _r, _c, n) => {
  // The damp vault: big square-cut stones, warm grey, and soft moss that comes up out of the joints in a few corners and leaves the rest clean.
  const s = new Sheet(n, rgb('#5f615c'));
  const stone = list('#a19c98 #a9a39c #989592 #a49d9d');
  const moss = list('#6d7d58 #788861 #63734f');
  const near = new Uint8Array(n * n);
  for (const [i, j, w, h, id] of layRandom(16, 1769, [[4, 3], [3, 3], [2, 3], [3, 2], [3, 3]])) {
    const [x0, y0, W, H] = [i * 32, j * 32, w * 32, h * 32];
    slab(s, x0 + 1, y0 + 1, W - 2, H - 2, pick(stone, id, 91), id + 4000, { round: 4, rough: 1.2, cloud: 0.03, rim: 0.11 });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) near[mod(y0 + y, n) * n + mod(x0 + x, n)] = Math.min(x, y, W - 1 - x, H - 1 - y, 60);
  }
  s.each((x, y) => {
    const wet = softNoise(x, y, n, n, 128, 92) * 0.7 + softNoise(x, y, n, n, 32, 93) * 0.3;
    const reach = (wet - 0.5) * 24 + (softNoise(x, y, n, n, 8, 94) - 0.5) * 7;
    const e = near[y * n + x]!;
    if (wet > 0.5 && e < reach) s.put(x, y, pick(moss, x >> 1, y >> 1, 95), e > reach - 1.2 ? 0.88 : 1);
  });
  s.draw(g);
};

/** Per floor style: its trials; null = the floor as it is in the game now. */
export const TRIALS: Record<string, readonly (Paint | null)[]> = { garden_pavers: [gardenOld, gardenNew], crypt_flagstones: [null, cryptA, cryptB, cryptC] };
