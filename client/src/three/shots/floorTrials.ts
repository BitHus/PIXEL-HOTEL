// FLOORS TO CHOOSE FROM (29 Dec, round 3): the garden floor made better (0 = as he saw it, 1 = improved) and three new crypt floors. A trial only: nothing
// in the game uses this file. e2e/tools/style-choice.mjs lays them in the running game. The picked ones move to room/stylePaints.ts, then this file goes.
import { softNoise, tileHash } from '../fx/surfaceTiles.ts';
import { cracks, list, mod, type Paint, pick, type RGB, rgb, Sheet, slab } from '../room/stylePaints.ts';

const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * Math.max(0, Math.min(1, t)))) as unknown as RGB;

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

const cryptA: Paint = (g, _r, _c, n) => {
  // The floor of an old chapel vault: square clay tiles laid on the point, dull rose and stone grey thrown together, trodden pale; a thin light joint.
  const s = new Sheet(n);
  const D = 32; // half a diagonal
  const clay = list('#a1837a #9a7d76 #a88b80 #957b76');
  const grey = list('#8f8b8a #999492 #878382');
  const mortar = rgb('#b0a8a1');
  s.each((x, y) => {
    const [p, q] = [(x + y) / (2 * D), (x - y + n) / (2 * D)];
    const [i, j] = [Math.floor(p), Math.floor(q)];
    const [cx, cy] = [mod(Math.round((i + j + 1) * D - n / 2), n), mod(Math.round((i - j) * D + n / 2), n)];
    const [u, v] = [(p - i) * 45, (q - j) * 45]; // px along the two sides
    const e = Math.min(u, v, 45 - u, 45 - v);
    if (e < 1) return s.put(x, y, mortar, 0.86 + softNoise(x, y, n, n, 16, 72) * 0.16);
    const worn = softNoise(x, y, n, n, 128, 73) * 0.6 + softNoise(x, y, n, n, 16, 74) * 0.4;
    const c = tileHash(cx, cy, 75) > 0.58 ? pick(grey, cx, cy, 76) : pick(clay, cx, cy, 77);
    s.put(x, y, mix(c, rgb('#b9b0a9'), worn > 0.6 ? 0.22 : worn > 0.5 ? 0.1 : 0), e < 2.6 ? (u < 2.6 || v > 42.4 ? 1.1 : 0.88) : 1);
  });
  s.draw(g);
};

/** One long bone from (x, y), `len` long, lying or standing. */
function longBone(s: Sheet, x: number, y: number, len: number, up: boolean, c: RGB): void {
  for (let a = 0; a <= len; a++) for (let b = -5; b <= 5; b++) {
    const end = Math.min(a, len - a);
    const knob = Math.min(Math.hypot(end - 3.5, b - 2), Math.hypot(end - 3.5, b + 2)) <= 3;
    if (!knob && (end < 3.5 || Math.abs(b) > (end < 8 ? 2.6 : 2.1))) continue;
    s.put(up ? x + b : x + a, up ? y + a : y + b, c, b < -1 ? 1.12 : b > 1 ? 0.74 : 0.96);
  }
}
const cryptB: Paint = (g, _r, _c, n) => {
  // A floor somebody took years over: worn grey-violet slabs, and in every joint, instead of mortar, a long old bone pressed into the clay.
  const s = new Sheet(n);
  const clay = rgb('#5b504e');
  s.each((x, y) => s.put(x, y, clay, 0.94 + softNoise(x, y, n, n, 16, 81) * 0.14));
  const stone = list('#95949d #9d9ba1 #8d8d97 #989299');
  const bone = list('#bfb5a3 #b5ab99 #c7beae');
  for (let r = 0; r < n / 64; r++) for (let i = 0; i < 4; i++) {
    const [x0, y0, id] = [i * 128 + (r % 2) * 64, r * 64, r * 4 + i];
    slab(s, x0 + 6, y0 + 6, 116, 52, pick(stone, r, i, 82), id + 1000, { round: 7, rough: 1.8, cloud: 0.035, rim: 0.1 });
    longBone(s, x0 + 3, y0, 59, false, pick(bone, id, 83));
    longBone(s, x0 + 66, y0, 58, false, pick(bone, id, 84));
    longBone(s, x0, y0 + 7, 49, true, pick(bone, id, 85));
  }
  s.draw(g);
};
const cryptC: Paint = (g, _r, _c, n) => {
  // Trodden earth, hard and smooth as leather: here and there an old flat stone still lies in it, half sunk, and a bone end that nobody dug out.
  const s = new Sheet(n);
  const { id, edge } = fitted(n, 8, 91, 0.6);
  const earth = list('#84756f #897a70 #7f716d');
  const stone = list('#95929b #9e9b9f #8c8992');
  s.each((x, y) => {
    const i = y * n + x;
    const v = softNoise(x, y, n, n, 64, 92) * 0.55 + softNoise(x, y, n, n, 16, 93) * 0.45;
    const base = earth[v > 0.58 ? 1 : v < 0.42 ? 2 : 0]!;
    const e = edge[i]! - 4 - softNoise(x, y, n, n, 16, 94) * 9; // the earth has crept over the rims, more here than there
    if (tileHash(id[i]!, 95) > 0.4 || e < -2) return s.put(x, y, base, 0.985 + tileHash(x >> 1, y >> 1, 96) * 0.03);
    if (e < 0) return s.put(x, y, base, 1 - slope(edge, n, x, y) * 0.1);
    s.put(x, y, pick(stone, id[i]!, 97), e < 1.6 ? 1 + slope(edge, n, x, y) * 0.13 : 1 + (v > 0.58 ? 0.03 : v < 0.42 ? -0.03 : 0));
  });
  for (let t = 0, made = 0; t < 400 && made < 4; t++) {
    const [x, y] = [Math.floor(tileHash(t, 98) * n), Math.floor(tileHash(t, 99) * n)];
    if (tileHash(id[y * n + x]!, 95) <= 0.4 || edge[y * n + x]! < 12) continue;
    made++;
    longBone(s, x, y, 30 + (t % 3) * 6, t % 2 === 0, rgb('#a89c8b'));
  }
  s.draw(g);
};

export const TRIALS: Record<string, readonly Paint[]> = { garden_pavers: [gardenOld, gardenNew], crypt_flagstones: [cryptA, cryptB, cryptC] };
