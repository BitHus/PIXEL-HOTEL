// MOBS + WORLD 22 DEC: the crypt's stone, drawn once on small canvases and kept as TEXTURE ARRAYS, so every floor cell and every wall
// can show its own tile while the whole floor stays one instanced draw call (no atlas bleeding, real mip levels). Which cell shows which
// layer: cryptRooms.ts. Floor tiles are 32 px a cell seen from above (canvas top = north); wall faces are 32 x 64 px, the foot at the
// bottom, two units high, at world scale on walls of any height. Greys are warm and a little worn; the mood's tint lies over them.
import * as THREE from 'three';
import { cobbleField, type FieldTone, paintField, planksField, tileHash } from '../fx/surfaceTiles.ts';
import bones from '../room/boneParts.json';
import { CRYPT_WALL_H } from './cryptLayout.ts';
import { ROOM_KINDS, TILE_COUNT, TILE_FAMILIES, WALL_VARIANTS, type RoomKind, type TileFamily } from './cryptRooms.ts';

const S = 32;
type G = CanvasRenderingContext2D;
type Rnd = () => number;
type Tones = { body: readonly string[]; lit: string; dark: string; gap: string };

const rngOf = (n: number): Rnd => {
  let s = 1 + n * 7919;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

const GREY: Tones = { body: ['#625d68', '#5a5661', '#6b6570', '#57535f'], lit: '#7c7682', dark: '#443f4c', gap: '#2b2733' };
const PALE: Tones = { body: ['#8d8690', '#958d95', '#857e8a'], lit: '#aca3a8', dark: '#665f6c', gap: '#3a3541' };
const DARK: Tones = { body: ['#3c3846', '#423d4b', '#383440'], lit: '#544e5e', dark: '#2b2733', gap: '#1f1c27' };
const EARTH: Tones = { body: ['#5b4a45', '#54443f', '#614f48'], lit: '#75615a', dark: '#40332f', gap: '#2a2122' };
const BRICK: Tones = { body: ['#7d5449', '#744c43', '#865d50', '#6b463f'], lit: '#9d7364', dark: '#523430', gap: '#30222a' };
const WOOD: Tones = { body: ['#6d4a3c', '#654437', '#745041'], lit: '#8b6550', dark: '#4a3029', gap: '#2c1e22' };
const RED: Tones = { body: ['#8f2f3c', '#882b39'], lit: '#ab4148', dark: '#611f2e', gap: '#3c1622' };
const MOSS = ['#4c6b45', '#5d8050', '#3c553c'] as const;
const BONE = ['#cbb799', '#b8a285', '#ddcfb0'] as const;

/** WALLS POLISHED (29 Dec, fine: false = the old walls): the same masonry at twice the pixels. */
export const WALL_LOOK = { fine: true };
let fine = false; // set while a polished wall is drawn: one unit = two pixels

/** One polished stone, in half units: round worn corners, its own tone, a lit rim, a shaded foot, a soft hollow in some. `seed` decides everything. */
function fineStone(g: G, x: number, y: number, w: number, h: number, t: Tones, seed: number, wood = false): void {
  const [W, H] = [w * 2, h * 2];
  const R = wood ? 2 : Math.min(2.6, H / 4) + tileHash(seed, 1) * 1.6;
  const base = rgbOf(t.body[Math.floor(tileHash(seed, 2) * t.body.length)]!);
  const own = 0.95 + tileHash(seed, 3) * 0.13;
  const lean = (tileHash(seed, 4) - 0.5) * 4; // some a touch warmer, some cooler
  const [cx, cy] = [W * (0.3 + tileHash(seed, 5) * 0.4), H * (0.4 + tileHash(seed, 6) * 0.3)];
  const hollow = !wood && W > 16 && tileHash(seed, 7) > 0.55;
  const wob = (k: number, side: number): number => (wood ? 0 : (tileHash(seed, k >> 3, side) > 0.6 ? 1 : 0));
  /** How far inside the stone (px): 0 or less = the joint. */
  const deep = (i: number, j: number): number => {
    const [l, u, a, b] = [i + 0.5 - wob(j, 11), j + 0.5 - wob(i, 12), W - i - 0.5 - wob(j, 13), H - j - 0.5 - wob(i, 14)];
    const [dx, dy] = [Math.min(l, a), Math.min(u, b)];
    return dx < R && dy < R ? R - Math.hypot(R - dx, R - dy) : Math.min(dx, dy);
  };
  for (let j = 0; j < H; j++) {
    let from = 0;
    let was = '';
    for (let i = 0; i <= W; i++) {
      let c = '';
      const d = i < W ? deep(i, j) : 0;
      if (d > 0) {
        const lit = d < 3 ? deep(i + 1, j + 1) - deep(i - 1, j - 1) : 0; // over 0: the slope faces the light at the top left
        let k = d < 1.1 ? 1 + Math.sign(lit) * (lit > 0 ? 0.3 : 0.32) : d < 3 ? 1 + Math.sign(lit) * 0.12 : 1;
        if (d >= 3 && hollow && Math.hypot((i - cx) / (W * 0.42), (j - cy) / (H * 0.3)) < 1) k = 0.955;
        else if (d >= 3 && j < H * 0.4 && !wood) k = 1.035;
        c = `rgb(${[0, 1, 2].map((n) => Math.max(0, Math.min(255, Math.round((base[n]! + (n === 0 ? lean : n === 2 ? -lean : 0)) * own * k)))).join(',')})`;
      }
      if (c === was) continue;
      if (was) { g.fillStyle = was; g.fillRect(x + from / 2, y + j / 2, (i - from) / 2, 0.5); }
      [from, was] = [i, c];
    }
  }
}
const rgbOf = (h: string): readonly number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Polished masonry: every second course runs on over the edge of its cell, so no straight seam stands at each cell. The stone that crosses is the same
 *  in every variant of a wall. */
function fineCourses(g: G, rnd: Rnd, t: Tones, rows: readonly number[], minW: number, y0: number): void {
  let y = y0;
  rows.forEach((h, n) => {
    const from = n % 2 ? -Math.round(minW * 0.6) : 0;
    const many = Math.max(1, Math.round(S / (minW + 3)));
    let x = from;
    for (let i = 0; i < many; i++) {
      const left = from + S - x;
      const w = i === many - 1 ? left : Math.round(left / (many - i) + (i === 0 && from ? tileHash(n, 5) - 0.5 : rnd() - 0.5) * minW * 0.7);
      const seed = i === 0 && from ? 900 + n : Math.floor(rnd() * 9999);
      for (const o of x < 0 ? [0, S] : [0]) fineStone(g, x + o + 0.5, y + 0.5, w - 1, h - 1, t, seed);
      x += w;
    }
    y += h;
  });
}
/** A row of stacked bone ends in the dark, between two courses (the ossuary). Their pixels are the game's own: two a unit. */
function boneRow(g: G, y: number, h: number, seed: number): void {
  fillRect(g, 0, y, S, h, '#241d26');
  const lay = (k: number, cx: number, top: number, dim: number): void => {
    const rows = bones.end[k % 8]!;
    const tones = bones.tones.map((c) => { const [r, gg, b] = rgbOf(c); return `rgb(${Math.round(r! * dim * 0.74 + 6)},${Math.round(gg! * dim * 0.75 + 5)},${Math.round(b! * dim * 0.72 + 7)})`; });
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      const code = ch.charCodeAt(0);
      g.fillStyle = tones[code > 96 ? code - 71 : code - 65]!;
      g.fillRect(cx - row.length / 4 + i / 2, top + j / 2, 0.5, 0.5);
    }));
  };
  for (const [line, dim] of [[0.5, 0.55], [h - 9.5, 1]] as const) for (let i = -1; i < 4; i++) lay((((i + 3) % 3) + (dim < 1 ? 3 : 0) + seed) % 8, (i * S) / 3 + (dim < 1 ? 5.3 : 0), y + line, dim);
}

/** One stone: a flat body with one chisel plane a shade darker, a lit top-left edge, a dark lower right, cut corners. No chips: they read as dirt. */
function stone(g: G, rnd: Rnd, x: number, y: number, w: number, h: number, t: Tones): void {
  if (fine) return fineStone(g, x, y, w, h, t, Math.floor(rnd() * 9999), t === WOOD);
  const px = (a: number, b: number, c: number, d: number, col: string): void => {
    g.fillStyle = col;
    g.fillRect(a, b, c, d);
  };
  px(x, y, w, h, t.body[Math.floor(rnd() * t.body.length)]!);
  if (w > 8 && h > 6) {
    // The plane: a slanted lower part, stepped in runs of three pixels.
    const at = h * (0.45 + rnd() * 0.3);
    const lean = (rnd() - 0.5) * 0.9;
    g.globalAlpha = 0.28;
    for (let i = 0; i < w; i += 3) {
      const a = Math.max(2, Math.min(h - 1, Math.round(at + (i - w / 2) * lean)));
      px(x + i, y + a, Math.min(3, w - i), h - a, t.dark);
      g.globalAlpha = 0.34;
      px(x + i, y + a - 1, Math.min(3, w - i), 1, t.lit);
      g.globalAlpha = 0.28;
    }
    g.globalAlpha = 1;
  }
  px(x, y, w, 1, t.lit);
  px(x, y, 1, h, t.lit);
  px(x, y + h - 1, w, 1, t.dark);
  px(x + w - 1, y, 1, h, t.dark);
  for (const [a, b] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]] as const) px(a, b, 1, 1, t.gap);
  if (w > 9 && h > 9) for (const [a, b, c, d] of [[x + 1, y, 1, 1], [x, y + 1, 1, 1], [x + w - 2, y + h - 1, 1, 1], [x + w - 1, y + h - 2, 1, 1]] as const) px(a, b, c, d, t.gap);
}

/** A tile painter's field in this file's tones. */
const lit3 = (t: Tones): FieldTone => ({ body: t.body[0]!, shade: t.dark, lit: t.lit, gap: t.gap });

const fill = (g: G, c: string, h = S): void => {
  g.fillStyle = c;
  g.fillRect(0, 0, S, h);
};
/** A crack: a short walk of dark pixels. */
function crack(g: G, rnd: Rnd, c: string, x = 6 + rnd() * 18, y = 4 + rnd() * 10, n = 14): void {
  g.fillStyle = c;
  for (let i = 0; i < n; i++) {
    g.fillRect(Math.round(x), Math.round(y), 1, 1);
    x += rnd() * 2 - 0.8;
    y += rnd() * 1.5;
  }
}
/** Tufts of moss: small round clumps in three greens. */
function moss(g: G, rnd: Rnd, n: number, y0 = 0, y1 = S): void {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * 29);
    const y = y0 + Math.floor(rnd() * (y1 - y0 - 3));
    g.fillStyle = MOSS[2];
    g.fillRect(x, y + 1, 5, 2);
    g.fillStyle = MOSS[0];
    g.fillRect(x + 1, y, 3, 2);
    g.fillStyle = MOSS[1];
    g.fillRect(x + 1, y, 2, 1);
  }
}

/** Uneven flagstones: a few layouts of rectangles that fill the cell with one-pixel gaps. */
const FLAGS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[0, 0, 18, 13], [19, 0, 12, 19], [0, 14, 9, 17], [10, 14, 8, 17], [19, 20, 12, 11]],
  [[0, 0, 11, 20], [12, 0, 19, 9], [12, 10, 19, 21], [0, 21, 11, 10]],
  [[0, 0, 31, 14], [0, 15, 14, 16], [15, 15, 16, 16]],
  [[0, 0, 14, 10], [15, 0, 16, 15], [0, 11, 14, 20], [15, 16, 8, 15], [24, 16, 7, 15]],
  [[0, 0, 20, 31], [21, 0, 10, 14], [21, 15, 10, 16]],
  [[0, 0, 31, 31]],
];
const lay = (g: G, rnd: Rnd, i: number, t: Tones): void => {
  fill(g, t.gap);
  for (const [x, y, w, h] of FLAGS[i % FLAGS.length]!) stone(g, rnd, x, y, w, h, t);
};

/** A bone or a skull pressed into the earth. */
function bonesIn(g: G, rnd: Rnd, n: number): void {
  for (let i = 0; i < n; i++) {
    const x = 3 + Math.floor(rnd() * 20);
    const y = 3 + Math.floor(rnd() * 21);
    g.fillStyle = '#2f2424';
    if (rnd() < 0.45) {
      g.fillRect(x - 1, y - 1, 8, 8);
      g.fillStyle = BONE[0];
      g.fillRect(x, y, 6, 5);
      g.fillRect(x + 1, y + 5, 4, 1);
      g.fillStyle = BONE[2];
      g.fillRect(x + 1, y, 3, 1);
      g.fillStyle = '#2f2424';
      g.fillRect(x + 1, y + 2, 1, 2);
      g.fillRect(x + 4, y + 2, 1, 2);
    } else {
      const flat = rnd() < 0.5;
      g.fillRect(x - 1, y - 1, flat ? 11 : 5, flat ? 5 : 11);
      g.fillStyle = BONE[1];
      g.fillRect(x + (flat ? 0 : 1), y + (flat ? 1 : 0), flat ? 9 : 1, flat ? 1 : 9);
      g.fillStyle = BONE[2];
      for (const k of [0, 8]) g.fillRect(x + (flat ? k - (k ? 1 : 0) : 0), y + (flat ? 0 : k - (k ? 1 : 0)), flat ? 2 : 3, flat ? 3 : 2);
    }
  }
}

/** The 64 px seal of the chapel and the throne room, cut in four tiles: a sun with eight rays inside two rings. */
function seal(g: G, i: number): void {
  const ox = (i % 2) * S;
  const oy = Math.floor(i / 2) * S;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x + ox - 31.5;
      const dy = y + oy - 31.5;
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const ray = Math.abs(((a / (Math.PI / 4) + 16.5) % 1) - 0.5);
      let c = (x + ox + y + oy) % 16 === 0 && d > 29 ? '#443f4c' : '#5a5661';
      if (d < 30) c = '#3c3846';
      if (d < 30 && d > 27) c = '#a8824a';
      if (d < 25 && ray < 0.26 * (1 - d / 27)) c = dx + dy < 0 ? '#c79f58' : '#93703f';
      if (d < 17.5 && d > 16) c = '#7a5c3c';
      if (d < 7.5) c = '#93703f';
      if (d < 6) c = dx + dy < 0 ? '#e0bd74' : '#c79f58';
      if (d < 2.4) c = '#3c3846';
      g.fillStyle = c;
      g.fillRect(x, y, 1, 1);
    }
  }
}

const FLOOR: Readonly<Record<TileFamily, (g: G, rnd: Rnd, i: number) => void>> = {
  flag: (g, rnd, i) => {
    lay(g, rnd, i, GREY);
    if (i % 3 === 0) crack(g, rnd, GREY.gap);
  },
  checkA: (g, rnd, i) => {
    fill(g, PALE.gap);
    stone(g, rnd, 0, 0, 31, 31, PALE);
    if (i) crack(g, rnd, PALE.dark);
  },
  checkB: (g, rnd, i) => {
    fill(g, DARK.gap);
    stone(g, rnd, 0, 0, 31, 31, DARK);
    if (i) crack(g, rnd, DARK.gap);
  },
  // One big slab over 2 x 2 cells with a carved border and a worn cross.
  slab: (g, rnd, i) => {
    const [ox, oy] = [(i % 2) * S, Math.floor(i / 2) * S];
    const px = (x: number, y: number, w: number, h: number, c: string): void => {
      g.fillStyle = c;
      g.fillRect(x - ox, y - oy, w, h);
    };
    px(0, 0, 64, 64, GREY.gap);
    px(1, 1, 62, 62, '#5f5a66');
    px(1, 1, 62, 1, GREY.lit);
    px(1, 1, 1, 62, GREY.lit);
    px(1, 62, 62, 1, GREY.dark);
    px(62, 1, 1, 62, GREY.dark);
    for (const [x, y, w, h] of [[6, 6, 52, 2], [6, 56, 52, 2], [6, 6, 2, 52], [56, 6, 2, 52]] as const) px(x, y, w, h, '#4b4653');
    px(29, 14, 6, 36, '#4b4653');
    px(20, 22, 24, 6, '#4b4653');
    px(29, 14, 1, 36, '#37323f');
    px(20, 22, 24, 1, '#37323f');
    if (i === 3) crack(g, rnd, GREY.gap, 8, 6, 20);
  },
  bones: (g, rnd, i) => {
    fill(g, EARTH.body[i % 3]!);
    // Trodden earth: a few low flat hollows, no grit.
    for (let n = 0; n < 4; n++) {
      const [x, y, w] = [4 + Math.floor(rnd() * 14), 4 + Math.floor(rnd() * 20), 7 + Math.floor(rnd() * 5)];
      g.fillStyle = EARTH.body[1]!;
      g.fillRect(x + 1, y, w - 2, 5);
      g.fillRect(x, y + 1, w, 3);
      g.fillStyle = EARTH.dark;
      g.fillRect(x + 1, y, w - 2, 1);
    }
    bonesIn(g, rnd, 2 + (i % 2));
  },
  plank: (g, rnd, i) => {
    // One board end a tile at most: boards run on over the cells.
    void rnd;
    paintField(g, planksField(S, S, { board: 8, min: S, seed: 21 + i }), lit3(WOOD));
  },
  cobble: (g, _rnd, i) => {
    paintField(g, cobbleField(S, S, 4, 4, 11 + i, [0.92, 1, 1.06, 0.97], 0.6, 0.49), { ...lit3(GREY), body: GREY.body[2]! });
  },
  brick: (g, rnd) => {
    fill(g, BRICK.gap);
    // Herringbone of 16 x 8 bricks.
    for (const [x, y, w, h] of [[0, 0, 15, 7], [16, 0, 7, 15], [24, 0, 8, 7], [0, 8, 7, 15], [8, 8, 7, 7], [24, 8, 7, 15], [8, 16, 15, 7], [0, 24, 15, 7], [16, 24, 15, 7]] as const) stone(g, rnd, x, y, w, h, BRICK);
  },
  moss: (g, rnd, i) => {
    lay(g, rnd, i + 1, GREY);
    moss(g, rnd, 6 + i);
  },
  royal: (g, rnd, i) => {
    fill(g, DARK.gap);
    stone(g, rnd, 0, 0, 31, 31, DARK);
    g.fillStyle = '#7a5c3c';
    for (const [x, y] of [[2, 2], [26, 2], [2, 26], [26, 26]] as const) g.fillRect(x, y, 3, 3);
    if (i === 1) crack(g, rnd, DARK.gap);
  },
  carpetX: (g, rnd, i) => carpet(g, rnd, i, true),
  carpetZ: (g, rnd, i) => carpet(g, rnd, i, false),
  seal: (g, _rnd, i) => seal(g, i),
};

/** Half of a two-cell runner: its outer edge has the gold braid (i = 0: the north / west half). */
function carpet(g: G, rnd: Rnd, i: number, alongX: boolean): void {
  const px = (a: number, b: number, w: number, h: number, c: string): void => {
    g.fillStyle = c;
    if (alongX) g.fillRect(a, b, w, h);
    else g.fillRect(b, a, h, w);
  };
  const at = (b: number, h: number): number => (i ? S - b - h : b);
  px(0, 0, S, S, RED.body[0]!);
  for (let n = 0; n < 40; n++) px(Math.floor(rnd() * 31), Math.floor(rnd() * 32), 2, 1, n % 3 ? RED.body[1]! : RED.lit);
  px(0, at(0, 4), S, 4, DARK.body[0]!);
  px(0, at(4, 1), S, 1, RED.gap);
  px(0, at(5, 3), S, 3, '#b48a4a');
  px(0, at(5, 1), S, 1, '#dcb56a');
  px(0, at(8, 1), S, 1, RED.dark);
  for (let x = 4; x < S; x += 8) for (let k = 0; k < 3; k++) px(x - k, at(16 + k - 1, 1), 1 + k * 2, 1, '#b48a4a');
}

/** Courses of masonry down a wall face of 64 px: heights from the TOP, each row cut in uneven blocks. */
function courses(g: G, rnd: Rnd, t: Tones, rows: readonly number[], minW: number, y0 = 0): void {
  // SURFACES 24 DEC: the mortar first. Without it a sliver that was too narrow for a stone stayed unpainted: a black hole in the wall.
  fillRect(g, 0, y0, S, rows.reduce((a, b) => a + b, 0), t.gap);
  if (fine) return fineCourses(g, rnd, t, rows, minW, y0);
  let y = y0;
  rows.forEach((h, n) => {
    let x = n % 2 ? -Math.floor(minW / 2) : 0;
    while (x < S) {
      let w = Math.min(minW + Math.floor(rnd() * 5), S + minW);
      if (S - x - w < 6) w = S - x + 6; // no sliver at the edge: the last stone runs to it
      const x0 = Math.max(0, x);
      const x1 = Math.min(S, x + w);
      if (x1 - x0 > 2) stone(g, rnd, x0, y, x1 - x0 - (x1 === S ? 0 : 1), h - 1, t);
      x += w;
    }
    y += h;
  });
}

const WALL: Readonly<Record<RoomKind, (g: G, rnd: Rnd, i: number) => void>> = {
  passage: (g, rnd, i) => {
    courses(g, rnd, GREY, [16, 16, 16, 16], 12);
    if (i) moss(g, rnd, 4, 46, 64);
  },
  camp: (g, rnd) => {
    courses(g, rnd, GREY, [12, 14, 11, 14, 13], 9);
    moss(g, rnd, 6, 44, 64);
  },
  throne: (g, rnd) => {
    courses(g, rnd, DARK, [16, 16, 16, 16], 15);
    g.fillStyle = '#7a5c3c';
    g.fillRect(0, 34, S, 3);
    g.fillStyle = '#b48a4a';
    g.fillRect(0, 34, S, 1);
  },
  ossuary: (g, rnd) => {
    courses(g, rnd, EARTH, [16, 16, 16, 16], 13);
    if (fine) boneRow(g, 16, 16, 0);
    else bonesIn(g, rnd, 1);
  },
  chapel: (g, rnd) => {
    courses(g, rnd, PALE, [20, 20, 24], 15);
  },
  tomb: (g, rnd) => {
    courses(g, rnd, GREY, [22, 20, 22], 18);
    // A carved band of knots.
    g.fillStyle = GREY.dark;
    g.fillRect(0, 36, S, 6);
    g.fillStyle = GREY.lit;
    if (fine) { fillRect(g, 0, 36, S, 0.5, GREY.gap); fillRect(g, 0, 38, S, 0.5, '#37323f'); fillRect(g, 0, 38.5, S, 0.5, '#5a5661'); fillRect(g, 0, 41.5, S, 0.5, GREY.lit); }
    else for (let x = 1; x < S; x += 8) {
      g.fillRect(x, 38, 5, 1);
      g.fillRect(x + 2, 37, 1, 4);
    }
  },
  library: (g, rnd) => {
    courses(g, rnd, GREY, [16, 16, 32], 12);
    fillRect(g, 0, 32, S, 32, WOOD.gap);
    for (let x = 0; x < 4; x++) stone(g, rnd, x * 8, 34, 7, 30, WOOD);
    fillRect(g, 0, 32, S, 2, WOOD.lit);
  },
  guard: (g, rnd) => {
    courses(g, rnd, GREY, [16, 16, 16, 16], 14);
    fillRect(g, 0, 35, S, 4, '#38343f');
    fillRect(g, 0, 35, S, 1, '#5b5666');
    for (let x = 3; x < S; x += 8) fillRect(g, x, 36, 2, 2, '#8b8494');
  },
  flooded: (g, rnd) => {
    courses(g, rnd, GREY, [16, 16, 16, 16], 12);
    for (let x = 0; x < S; x += 2) fillRect(g, x, 46 - Math.floor(rnd() * 7), 2, 24, MOSS[2]);
    moss(g, rnd, 16, 40, 64);
  },
  cellar: (g, rnd) => {
    courses(g, rnd, BRICK, [8, 8, 8, 8, 8, 8, 8, 8], 11);
  },
};
function fillRect(g: G, x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
}

function arrayOf(wide: number, high: number, draws: readonly ((g: G, rnd: Rnd) => void)[], px = 1): THREE.DataArrayTexture {
  const [w, h] = [wide * px, high * px];
  const data = new Uint8Array(w * h * 4 * draws.length);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  draws.forEach((draw, n) => {
    g.setTransform(px, 0, 0, px, 0, 0);
    g.clearRect(0, 0, wide, high);
    draw(g, rngOf(n));
    const src = g.getImageData(0, 0, w, h).data;
    // v runs up: the canvas's last row is the texture's first.
    for (let y = 0; y < h; y++) data.set(src.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), (n * h + y) * w * 4);
  });
  const t = new THREE.DataArrayTexture(data, w, h, draws.length);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export function floorTiles(): THREE.DataArrayTexture {
  const draws = TILE_FAMILIES.flatMap(([f, n]) => Array.from({ length: n }, (_, i) => (g: G, rnd: Rnd) => FLOOR[f](g, rnd, i)));
  if (draws.length !== TILE_COUNT) throw new Error('crypt tiles');
  return arrayOf(S, S, draws);
}

export function wallTiles(): THREE.DataArrayTexture {
  fine = WALL_LOOK.fine;
  const tiles = arrayOf(S, S * 2, ROOM_KINDS.flatMap((k) => Array.from({ length: WALL_VARIANTS }, (_, i) => (g: G, rnd: Rnd) => WALL[k](g, rnd, i))), fine ? 2 : 1);
  fine = false;
  return tiles;
}

/**
 * A material that takes its colour from one layer of a texture array, the layer per instance (attribute aLayer). `wall` = the height runs
 * at world scale over two units, whatever the instance's height. Chain it after fadeToFog.
 */
export function layered(mat: THREE.Material, tiles: THREE.DataArrayTexture, wall: boolean): void {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.uniforms.uTiles = { value: tiles };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLayer;\nvarying vec2 vTileUv;\nflat varying float vLayer;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vLayer = aLayer;\n  vTileUv = uv;${wall ? '\n  float wallH = length(instanceMatrix[1].xyz);\n  // A wall going down slides into the floor: its stones go down with its top.\n  vTileUv.y = (vTileUv.y * wallH + max(0.0, ' + CRYPT_WALL_H.toFixed(1) + ' - wallH)) * 0.5;' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray uTiles;\nvarying vec2 vTileUv;\nflat varying float vLayer;')
      .replace('#include <map_fragment>', 'diffuseColor *= texture(uTiles, vec3(vTileUv, floor(vLayer + 0.5)));');
  };
  mat.customProgramCacheKey = () => `${prevKey}|layer-${wall ? 'w' : 'f'}`;
}

/** Gives an instanced mesh's own copy of a geometry the per-instance layer. */
export function layerAttr(geo: THREE.BufferGeometry, cap: number): { geo: THREE.BufferGeometry; layer: THREE.InstancedBufferAttribute } {
  const g = geo.clone();
  const layer = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, cap)), 1);
  layer.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aLayer', layer);
  return { geo: g, layer };
}
