// FLOORS TO CHOOSE FROM (29 Dec): three directions for each of the six floors the owner crossed out. A trial only: nothing in the game uses this file.
// e2e/tools/floor-choice.mjs lays them in the running game on the real floor material, so he picks from what he would get. The picked ones move to
// room/stylePaints.ts, then this file goes. Every sheet is 512 px = 16 x 16 cells.
import { softNoise, tileHash } from '../fx/surfaceTiles.ts';
import { board, cracks, list, mod, type Paint, pick, type RGB, rgb, Sheet } from '../room/stylePaints.ts';

/** Slabs of whole units (`sizes` in units, a size named twice comes twice as often) that fill a sheet wrapping on all sides: [x, y, w, h, number]. */
function layRandom(cells: number, seed: number, sizes: readonly (readonly [number, number])[]): [number, number, number, number, number][] {
  const used = new Uint8Array(cells * cells);
  const out: [number, number, number, number, number][] = [];
  const free = (i: number, j: number, w: number, h: number): boolean => {
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (used[mod(j + b, cells) * cells + mod(i + a, cells)]) return false;
    return true;
  };
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    if (!free(i, j, 1, 1)) continue;
    const at = Math.floor(tileHash(i, j, seed) * sizes.length);
    let size: readonly [number, number] = [1, 1];
    for (let k = 0; k < sizes.length; k++) {
      const [w, h] = sizes[(at + k) % sizes.length]!;
      if (free(i, j, w, h)) { size = [w, h]; break; }
    }
    for (let b = 0; b < size[1]; b++) for (let a = 0; a < size[0]; a++) used[mod(j + b, cells) * cells + mod(i + a, cells)] = 1;
    out.push([i, j, size[0], size[1], out.length]);
  }
  return out;
}

/** One big worn slab: soft corners, an edge that wanders `rough` pixels, wide pale and dark clouds, a thin light and shade along the rim. */
function slab(s: Sheet, x0: number, y0: number, w: number, h: number, c: RGB, seed: number, o: { round: number; rough: number; cloud: number; rim: number }): void {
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
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const v = softNoise(x0 + x + seed * 37, y0 + y + seed * 53, 4096, 4096, 16, 4) * 0.7 + softNoise(x0 + x + seed * 37, y0 + y + seed * 53, 4096, 4096, 8, 5) * 0.3;
    let k = 1 + (v > 0.6 ? 1 : v < 0.38 ? -1 : 0) * o.cloud;
    if (!inside(x - 1, y) || !inside(x, y - 1)) k = 1 + o.rim;
    else if (!inside(x + 1, y) || !inside(x, y + 1)) k = 1 - o.rim * 1.3;
    s.put(x0 + x, y0 + y, c, k);
  }
}

const planksA: Paint = (g, _r, _c, n) => {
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

const planksB: Paint = (g, _r, _c, n) => {
  // An old barn floor: very wide boards gone grey-brown, worn paler along the middle, the seams open and dark.
  const s = new Sheet(n, rgb('#4a4039'));
  const wood = list('#8f7f76 #97877d #877870 #928378 #8c7e78');
  const wide = [46, 54, 42, 50, 44, 56, 48, 52, 60, 60]; // 512 together
  let y = 0;
  for (const [r, h] of wide.entries()) {
    const off = Math.round((r * 0.382 + tileHash(r, 15) * 0.1) * n);
    const cut = Math.round(n * (0.42 + tileHash(r, 16) * 0.16));
    for (const [i, a, len] of [[0, 0, cut], [1, cut, n - cut]] as const) {
      board(s, off + a + 1, y, len - 2, h - 2, wood[(r * 2 + i * 3) % wood.length]!, r * 5 + i + 90, false, 0.75);
      for (let b = 3; b < h - 5; b++) for (let x = 2; x < len - 4; x++) if (softNoise(off + a + x, y + b, n, n, 32, 12) > 0.56 && Math.abs(b - h / 2) < h * 0.3) s.mul(off + a + x, y + b, 1.05);
    }
    y += h;
  }
  s.draw(g);
};

const planksC: Paint = (g, _r, _c, n) => {
  // Smoked oak: dark, short boards in an even half bond, waxed smooth: a neat town floor.
  const s = new Sheet(n, rgb('#37292a'));
  const wood = list('#7e6059 #856760 #775a54 #826259');
  for (let r = 0; r < n / 32; r++) for (let i = 0; i < 4; i++) board(s, i * 128 + (r % 2) * 64 + 1, r * 32, 127, 31, pick(wood, r, i, 17), r * 9 + i + 300, false, 0.45);
  s.draw(g);
};

const stoneA: Paint = (g, _r, _c, n) => {
  // Sawn limestone in big tiles of three sizes, close-jointed, the way an old hall is paved: plain grey stone, worn smooth.
  const s = new Sheet(n, rgb('#827f7b'));
  const stone = list('#a5a29d #aba8a3 #9f9c98 #a8a49e #a29f9c');
  for (const [i, j, w, h, id] of layRandom(n / 32, 11, [[2, 2], [2, 2], [3, 2], [2, 1], [1, 2]])) slab(s, i * 32, j * 32, w * 32 - 1, h * 32 - 1, pick(stone, id, 3), id, { round: 2, rough: 0, cloud: 0.025, rim: 0.09 });
  s.draw(g);
};

const stoneB: Paint = (g, _r, _c, n) => {
  // Big square tiles laid on the point, pale and polished, two warm greys that differ only a little.
  const s = new Sheet(n, rgb('#8c8781'));
  const two = [list('#b1aca3 #b5b0a7 #aea9a0'), list('#9d988f #a19c93 #99948c')];
  const D = 32; // half a diagonal
  s.each((x, y) => {
    const [p, q] = [(x + y) / (2 * D), (x - y + n) / (2 * D)];
    const [i, j] = [Math.floor(p), Math.floor(q)];
    const [u, v] = [(p - i) * D, (q - j) * D];
    if (u < 1 || v < 1) return;
    // The same tile keeps its number where the sheet wraps.
    const cx = mod(Math.round((i + j + 1) * D - n / 2), n);
    const cy = mod(Math.round((i - j) * D + n / 2), n);
    const cloud = softNoise(x, y, n, n, 32, 21) * 0.6 + softNoise(x, y, n, n, 8, 22) * 0.4;
    const k = (u < 2 || v > D - 1 ? 1.1 : u > D - 1 || v < 2 ? 0.92 : 1) * (cloud > 0.6 ? 1.02 : cloud < 0.4 ? 0.98 : 1);
    s.put(x, y, pick(two[mod(i + j, 2)]!, cx, cy, 5), k);
  });
  s.draw(g);
};

const stoneC: Paint = (g, _r, _c, n) => {
  // Old hall paving: long stones in rows of uneven height, corners trodden round, warm grey with a darker foot-worn face here and there.
  const s = new Sheet(n, rgb('#6f6860'));
  const stone = list('#9c958b #a49d93 #938d85 #a0978a #98948e');
  const high = [40, 52, 36, 46, 56, 38, 48, 42, 54, 50, 50]; // 512 together
  let y = 0;
  for (const [r, h] of high.entries()) {
    const count = 6 + (r % 2);
    const xs = Array.from({ length: count }, (_, i) => Math.round(((i + tileHash(r, i, 23) * 0.42) * n) / count));
    for (let i = 0; i < count; i++) {
      const w = (i + 1 < count ? xs[i + 1]! : xs[0]! + n) - xs[i]!;
      const id = r * 10 + i;
      slab(s, xs[i]! + r * 61, y, w - 2, h - 2, pick(stone, id, 24), id + 500, { round: 5, rough: 1.6, cloud: 0.035, rim: 0.1 });
    }
    y += h;
  }
  s.draw(g);
};

const carpetA: Paint = (g, _r, _c, n) => {
  // Deep red wool, plain: the pile lies in broad soft strokes, one way a hair lighter, the other a hair darker. All its pattern is in the border (homeRoom.ts).
  const s = new Sheet(n);
  const wool = rgb('#9c3a43');
  s.each((x, y) => {
    const lie = softNoise(x, y, n, n, 128, 7) * 0.5 + softNoise(x, y, n, n, 32, 8) * 0.5;
    s.put(x, y, wool, 0.92 + lie * 0.15 + (tileHash(x >> 1, y >> 1, 5) - 0.5) * 0.08);
  });
  s.draw(g);
};

/** The soft lie of a pile at one pixel: broad strokes and small tufts. */
const pile = (x: number, y: number, n: number): number => 0.95 + softNoise(x, y, n, n, 64, 7) * 0.06 + (tileHash(x >> 1, y >> 1, 5) - 0.5) * 0.08 + softNoise(x, y, n, n, 16, 8) * 0.04;

const carpetB: Paint = (g, _r, _c, n) => {
  // Red on red: thick wool woven in broad zigzags, two reds so close that it shows as a weave, not as a picture.
  const s = new Sheet(n);
  const [base, cut] = list('#9f3c45 #8d343e') as [RGB, RGB];
  s.each((x, y) => s.put(x, y, mod(y + Math.round(Math.abs(mod(x, 128) - 64) * 0.5), 64) < 32 ? base : cut, pile(x, y, n) * (y % 4 === 3 ? 0.95 : 1)));
  s.draw(g);
};

const carpetC: Paint = (g, _r, _c, n) => {
  // Woven in lengths: broad bands of red and wine with a thin sand-coloured thread between them, like the runner by the hearth.
  const s = new Sheet(n);
  const [red, wine, sand] = list('#9c3a43 #6d2a3a #b59a76') as [RGB, RGB, RGB];
  s.each((x, y) => {
    const v = mod(y, 128);
    const c = v < 76 ? red : v < 80 ? sand : v < 124 ? wine : sand;
    s.put(x, y, c, pile(x, y, n) * (y % 4 === 3 ? 0.93 : 1));
  });
  s.draw(g);
};

const glazeA: Paint = (g, _r, _c, n) => {
  // Hand-glazed blue tiles, one a cell in half bond (so no lines run through both ways): every tile took the kiln its own way (navy to sea blue), with soft clouds in the glaze.
  const s = new Sheet(n, rgb('#36527d'));
  const blue = list('#557aad #4e71a3 #5d85b6 #4c77a6 #5a76a0 #5483ac #6689b2');
  for (let j = 0; j < n / 32; j++) for (let i = 0; i < n / 32; i++) {
    const id = j * 37 + i;
    const c = pick(blue, i, j, 6);
    slab(s, i * 32 + (j % 2) * 16, j * 32, 31, 31, c, id, { round: 2, rough: 0, cloud: 0.035, rim: 0.08 });
  }
  s.draw(g);
};

const glazeB: Paint = (g, _r, _c, n) => {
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

const glazeC: Paint = (g, _r, _c, n) => {
  // Scale tiles: every tile a round fish scale over the next, from navy to sea green, darker where it dives under its neighbour.
  const s = new Sheet(n);
  const blue = list('#547aab #4e6fa0 #5b87b2 #5580ac #5d8eb2 #5075a4');
  const [W, H] = [64, 32];
  s.each((x, y) => {
    // Every scale hangs from its own row line; what shows between two of them is the body of the next row, dark where it dives under.
    const row = Math.floor(y / H);
    const at = (j: number): [number, number, number] => {
      const o = mod(j, 2) ? W / 2 : 0;
      const i = Math.floor((x - o) / W);
      return [i, x - o - i * W - W / 2 + 0.5, y - j * H + 0.5];
    };
    let [i, u, v] = at(row);
    let j = row;
    const gap = Math.hypot(u, v) - W / 2;
    if (gap > 0) { j++; [i, u, v] = at(j); }
    const cloud = softNoise(x, y, n, n, 16, 82);
    const k = Math.abs(gap) < 0.8 ? 0.74 : gap > 0 ? (gap < 4 ? 0.86 : 0.94) : gap > -3 ? 1.1 : cloud > 0.6 ? 1.04 : 1;
    s.put(x, y, pick(blue, mod(i, n / W), mod(j, n / H), 81), k);
  });
  s.draw(g);
};

const paversA: Paint = (g, _r, _c, n) => {
  // Garden paving: big worn sandstone slabs, moss in the joints that creeps over an edge here and there.
  const s = new Sheet(n);
  const moss = list('#5c6b45 #546340 #65744b');
  const mossy = (x: number, y: number): RGB => moss[Math.min(2, Math.floor(softNoise(x, y, n, n, 8, 9) * 3))]!;
  s.each((x, y) => s.put(x, y, mossy(x, y)));
  const stone = list('#9d978c #a39c90 #97928a #9f968a #a09b92');
  for (const [i, j, w, h, id] of layRandom(n / 32, 29, [[2, 2], [3, 2], [2, 2], [2, 3], [2, 1]])) slab(s, i * 32 + 1, j * 32 + 1, w * 32 - 3, h * 32 - 3, pick(stone, id, 4), id + 60, { round: 5, rough: 2.4, cloud: 0.035, rim: 0.1 });
  // Moss cushions: only where a slow noise says it is damp, and only near a joint.
  const joint = new Uint8Array(n * n);
  s.each((x, y) => { const i = (y * n + x) * 4; if (s.d[i + 1]! > s.d[i]! + 4) joint[y * n + x] = 1; });
  s.each((x, y) => {
    if (joint[y * n + x]) return;
    const damp = softNoise(x, y, n, n, 32, 3) * 0.55 + softNoise(x, y, n, n, 8, 6) * 0.45;
    if (damp < 0.6) return;
    const reach = Math.ceil((damp - 0.6) * 45);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (let k = 1; k <= reach; k++) if (joint[mod(y + dy * k, n) * n + mod(x + dx * k, n)]) return s.put(x, y, mossy(x, y), 1.06);
  });
  s.draw(g);
};

const paversB: Paint = (g, _r, _c, n) => {
  // A garden path of old bricks in herringbone, faded red and brown, moss in the joints where it stays wet.
  const s = new Sheet(n);
  const brick = list('#96695a #8d6456 #9e7262 #88665a #946e60 #8f7264');
  const moss = list('#5c6b45 #546340');
  const joint = rgb('#6d6357');
  s.each((x, y) => s.put(x, y, softNoise(x, y, n, n, 32, 33) * 0.6 + softNoise(x, y, n, n, 8, 34) * 0.4 > 0.5 ? pick(moss, x >> 2, y >> 2, 1) : joint));
  // Squares of 16 px; a brick is two of them. Along a row the pattern is: lying (2), standing over two rows, one step on for every row.
  const N = n / 16;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = mod(i - j, 4);
    const id = j * 64 + i;
    if (k === 0) slab(s, i * 16 + 1, j * 16 + 1, 30, 14, pick(brick, id, 35), id + 900, { round: 2, rough: 1, cloud: 0.04, rim: 0.09 });
    if (k === 2) slab(s, i * 16 + 1, (j - 1) * 16 + 1, 14, 30, pick(brick, id, 35), id + 900, { round: 2, rough: 1, cloud: 0.04, rim: 0.09 });
  }
  s.draw(g);
};

const paversC: Paint = (g, _r, _c, n) => {
  // Broken garden stone fitted like a puzzle: big flat pieces in sand and grey, short grass between them.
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

const cryptA: Paint = (g, _r, _c, n) => {
  // The floor of a burial vault: long dark slabs, cold and damp, sunk a little at the rims; now and then a hairline crack, never a bright mark.
  const s = new Sheet(n, rgb('#33333d'));
  const tones = list('#797a86 #80818d #73747f #7d7d8b #767983');
  for (const [i, j, w, h, id] of layRandom(n / 32, 47, [[3, 2], [2, 2], [4, 2], [3, 2], [2, 3]])) {
    const [x0, y0, W, H] = [i * 32, j * 32, w * 32 - 2, h * 32 - 2];
    const c = pick(tones, id, 8);
    slab(s, x0, y0, W, H, c, id + 200, { round: 4, rough: 1.8, cloud: 0.05, rim: 0.12 });
    if (id % 4 !== 1) continue;
    // A crack from the top edge to the bottom one, bending as it goes.
    let x = W * (0.3 + tileHash(id, 31) * 0.4);
    const lean = (tileHash(id, 32) - 0.5) * 0.9;
    for (let y = 1; y < H - 1; y++) {
      x += lean + (tileHash(id, y >> 2, 33) - 0.5) * 1.6;
      if (x > 4 && x < W - 4) { s.put(x0 + Math.round(x), y0 + y, c, 0.74); s.put(x0 + Math.round(x) + 1, y0 + y, c, 1.06); }
    }
  }
  s.draw(g);
};

const cryptB: Paint = (g, _r, _c, n) => {
  // Grave slabs: every long slab has a plain sunk frame cut in its face, small stones fill the rows between.
  const s = new Sheet(n, rgb('#2f2f39'));
  const tones = list('#7b7b85 #72737d #80808a #757884');
  for (let b = 0; b < 4; b++) {
    const y0 = b * 128;
    const off = b * 72;
    for (let i = 0; i < 4; i++) {
      const id = b * 10 + i;
      const c = pick(tones, id, 51);
      slab(s, off + i * 128, y0, 126, 88, c, id + 700, { round: 4, rough: 1.4, cloud: 0.045, rim: 0.12 });
      for (let x = 9; x <= 116; x++) for (const y of [9, 77]) { s.put(off + i * 128 + x, y0 + y, c, 0.78); s.put(off + i * 128 + x, y0 + y + 1, c, 1.12); }
      for (let y = 9; y <= 77; y++) for (const x of [9, 115]) { s.put(off + i * 128 + x, y0 + y, c, 0.78); s.put(off + i * 128 + x + 1, y0 + y, c, 1.12); }
    }
    for (let i = 0; i < 9; i++) {
      const a = Math.round((i * n) / 9);
      slab(s, off + 20 + a, y0 + 90, Math.round(((i + 1) * n) / 9) - a - 2, 36, pick(tones, b, i, 52), b * 20 + i + 800, { round: 4, rough: 1.8, cloud: 0.045, rim: 0.1 });
    }
  }
  s.draw(g);
};

const cryptC: Paint = (g, _r, _c, n) => {
  // The oldest vault: great broken pieces of dark stone fitted together, deep joints, wide damp patches.
  const s = new Sheet(n);
  const near = cracks(n, 7, 23);
  const tones = list('#7c7e89 #72747d #83848c #757a84 #7c7882');
  s.each((x, y) => {
    const [id, e, dx, dy] = near(mod(x + (softNoise(x, y, n, n, 16, 61) - 0.5) * 9, n), mod(y + (softNoise(x, y, n, n, 16, 62) - 0.5) * 9, n));
    const wet = softNoise(x, y, n, n, 128, 64) * 0.7 + softNoise(x, y, n, n, 32, 65) * 0.3 > 0.55 ? 0.88 : 1;
    if (e < 4) return s.put(x, y, rgb('#30313a'));
    const cloud = softNoise(x, y, n, n, 16, 63);
    s.put(x, y, pick(tones, id, 66), wet * (e < 6 ? (dx + dy < 0 ? 1.12 : 0.84) : cloud > 0.62 ? 1.04 : cloud < 0.36 ? 0.96 : 1));
  });
  s.draw(g);
};

/** Per floor style: its three variants. */
export const TRIALS: Record<string, readonly [Paint, Paint, Paint]> = {
  wood_planks: [planksA, planksB, planksC], stone_tiles: [stoneA, stoneB, stoneC], red_carpet: [carpetA, carpetB, carpetC],
  garden_pavers: [paversA, paversB, paversC], crypt_flagstones: [cryptA, cryptB, cryptC], blue_glaze_tiles: [glazeA, glazeB, glazeC],
};
/** The border that goes with a variant (homeRoom.ts BORDERS): [from, to, colour] from the wall inwards. */
export const TRIAL_BORDERS: Record<string, readonly (readonly [number, number, string])[]> = {
  stone_tiles: [], blue_glaze_tiles: [[0, 0.2, '#3f5478'], [0.2, 0.23, '#a9b3ba']],
  red_carpet: [[0.16, 0.21, '#b3925e'], [0.21, 0.4, '#5e2433'], [0.4, 0.45, '#b3925e']],
};
