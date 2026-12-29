// FLOORS TO CHOOSE FROM (29 Dec, round 5): the garden floor made better (0 = as he saw it, 1 = improved) and the live crypt floor polished (0 = as it is). A trial only: nothing
// in the game uses this file. e2e/tools/style-choice.mjs lays them in the running game. The picked ones move to room/stylePaints.ts, then this file goes.
import { flagsField, GAP, softNoise, tileHash } from '../fx/surfaceTiles.ts';
import { cracks, list, mod, type Paint, pick, rgb, Sheet } from '../room/stylePaints.ts';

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

// ---- CRYPT ---- He likes the floor as it is (29 Dec): the same stones on the same places, only finished better.
const cryptPolished: Paint = (g, _r, _c, n) => {
  // The live flags (styleLooks.ts flagstones, 256 px) painted twice as fine: 64 px a cell. The stepped corners become round ones, every stone gets one clear
  // tone, a lit rim and a shaded foot that follow its shape; the joint lies deep. The scratch across every stone becomes a soft hollow on some.
  const s = new Sheet(n);
  const f = flagsField(256, 256, 21, 32, 4);
  // How much stone lies around a pixel (0..1). A small look round rounds the stepped corners and keeps the joint as wide as it was (over a half = stone);
  // a wider one gives the slope of the edge.
  const blur = (from: Float32Array, r: number): Float32Array => {
    let near = from;
    for (const [step, line] of [[1, n], [n, 1], [1, n], [n, 1]] as const) { // along the rows, then the columns, twice; a running sum
      const next = new Float32Array(n * n);
      for (let l = 0; l < n; l++) {
        let sum = 0;
        for (let o = -r; o <= r; o++) sum += near[l * line + mod(o, n) * step]!;
        for (let i = 0; i < n; i++) {
          next[l * line + i * step] = sum / (2 * r + 1);
          sum += near[l * line + ((i + r + 1) % n) * step]! - near[l * line + ((i - r + n) % n) * step]!;
        }
      }
      near = next;
    }
    return near;
  };
  const part = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) part[y * n + x] = f.part[Math.floor((y * 256) / n) * 256 + Math.floor((x * 256) / n)] === GAP ? 0 : 1;
  const near = blur(part, 1);
  const wide = blur(near.map((v) => (v > 0.5 ? 1 : 0)), 2);
  const on = (x: number, y: number): boolean => near[mod(y, n) * n + mod(x, n)]! > 0.5;
  const at = (x: number, y: number): number => wide[mod(y, n) * n + mod(x, n)]!;
  // Which stone a pixel belongs to.
  const id = new Int16Array(n * n).fill(-1);
  const todo: number[] = [];
  let count = 0;
  for (let i = 0; i < n * n; i++) {
    if (near[i]! <= 0.5 || id[i]! >= 0) continue;
    id[i] = count;
    todo.push(i);
    while (todo.length) {
      const p = todo.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const q = mod(Math.floor(p / n) + dy, n) * n + mod((p % n) + dx, n);
        if (near[q]! > 0.5 && id[q]! < 0) { id[q] = count; todo.push(q); }
      }
    }
    count++;
  }
  const stone = list('#5f6272 #666977 #575b6b #646270 #5b616e #6d6f7a');
  const joint = rgb('#323341');
  s.each((x, y) => {
    const me = id[y * n + x]!;
    const e = at(x, y);
    if (me < 0) return s.put(x, y, joint, on(x - 2, y - 2) ? 0.8 : 1.04);
    const [dx, dy] = [at(x + 2, y) - at(x - 2, y), at(x, y + 2) - at(x, y - 2)];
    const lit = (dx + dy) / (Math.hypot(dx, dy) + 0.02) / 1.42;
    const v = softNoise(x, y, n, n, 32, 102 + (me % 5)) * 0.65 + softNoise(x, y, n, n, 64, 103) * 0.35;
    const face = tileHash(me, 104) > 0.6 && v < 0.44 ? 0.93 : v > 0.62 ? 1.05 : 1;
    s.put(x, y, pick(stone, me, 101), e < 0.8 ? 1.02 + lit * 0.24 : e < 0.985 ? face * (1 + lit * 0.09) : face);
  });
  s.draw(g);
};

/** Per floor style: its trials; null = the floor as it is in the game now. */
export const TRIALS: Record<string, readonly (Paint | null)[]> = { garden_pavers: [gardenOld, gardenNew], crypt_flagstones: [null, cryptPolished] };
/** Trials painted finer than the usual 32 px a cell. */
export const FINE: Record<string, number> = { crypt_flagstones: 64 };
