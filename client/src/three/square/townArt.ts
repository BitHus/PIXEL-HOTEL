// THE TOWN MAP'S PICTURE (24 Dec; design sheet Desktop/Bladen/plekken/stadskaart, left strip): the real town (shared townMap: streets, plaza,
// canal, houses, stalls, trees at their own cells) drawn as a little pixel town seen from the south: front-facing houses with lit windows, the
// castle wall and gate along the north, striped stalls, the fountain. 8 art px per cell; the town map shows it at a whole number of device px per
// art px. Palette only (mapPix.ts). Drawing only, no rules; the picture is made once per look and kept.
import { STALLS, isPaletteName, paletteColor, type TownFestivalMarks, type TownMapView } from '@pixel-hotel/shared';
import { flag, fountainAt, mapArtCanvas, tower } from '../game/mapArt.ts';
import { booth, canvas, type Ctx, door, E, ell, hash, lineDist, oak, pine, R, ROOFS, roof, setPx, sprite, type Tones, wall, win } from '../game/mapPix.ts';

/** Art px per town cell, and the art px of sky and castle above the town's first row. */
export const TOWN_CELL = 8;
export const TOWN_HEAD = 44;

type View = TownMapView;
interface Thing { img: HTMLCanvasElement | null; cx: number; foot: number }

/** A darker shade of a palette hex (a material's shadow side). */
function shade(hex: string, k = 0.68): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (v: number): string => Math.round(v * k).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
}
/** What hangs at a shop, drawn small (townHouses3d.ts hangingThing): the thing itself under its iron arm, no board and no picture. */
const HANGING: Record<string, (x: Ctx, a: number, b: number) => void> = {
  barrel: (x, a, b) => { R(x, a, b, 6, 5, E.ink); R(x, a + 1, b + 1, 4, 3, E.brown1); R(x, a + 2, b, 1, 5, E.ink); R(x, a + 4, b, 1, 5, E.ink); },
  loaf: (x, a, b) => { R(x, a, b + 2, 7, 3, E.ink); R(x, a + 1, b + 1, 5, 3, E.tan); R(x, a + 2, b + 1, 1, 2, E.parch); R(x, a + 4, b + 1, 1, 2, E.parch); },
  candle: (x, a, b) => { R(x, a + 1, b + 5, 5, 1, E.gold); R(x, a + 2, b + 2, 3, 3, E.parch); R(x, a + 3, b, 1, 2, E.yellow); },
  cloth: (x, a, b) => { R(x, a, b + 1, 7, 3, E.ink); R(x, a + 1, b + 2, 5, 1, E.rose); R(x, a + 1, b + 3, 4, 3, E.rose); },
  ink: (x, a, b) => { R(x, a + 1, b + 3, 4, 3, E.ink); R(x, a + 2, b + 4, 2, 1, E.blue); R(x, a + 3, b + 2, 1, 1, E.white); R(x, a + 4, b + 1, 1, 1, E.white); R(x, a + 5, b, 1, 1, E.white); },
};
const isTones = (k: string): k is keyof typeof ROOFS => k in ROOFS;

function house(b: View['buildings'][number], snow: boolean): HTMLCanvasElement | null {
  const w = b.rect.w * TOWN_CELL - 2;
  const wallH = 7 + b.floors * 5;
  const roofH = 13;
  const tones: Tones = ROOFS[isTones(b.roof) ? b.roof : 'crimson'];
  return sprite(w, wallH + roofH, (x) => {
    const mill = b.name === 'Windmill';
    R(x, w - 8, 1, 4, 8, E.grey2);
    R(x, w - 8, 1, 1, 8, E.grey1);
    wall(x, 2, roofH, w - 4, wallH);
    for (let f = 1; f < b.floors; f++) R(x, 2, roofH + f * 5 + 2, w - 4, 1, E.brown2);
    roof(x, 0, 2, w, roofH, 3, tones);
    if (snow) for (let r = 0; r < 6; r++) R(x, 3 - (r >> 1), 2 + r, w - 6 + 2 * (r >> 1), 1, r > 4 ? E.grey1 : E.white);
    const base = roofH + wallH;
    door(x, (w >> 1) - 2, base - 7, 5, 7);
    for (let f = 0; f < b.floors; f++) for (let X = 5; X < w - 6; X += 7) if (f > 0 || Math.abs(X + 1 - w / 2) > 5) win(x, X, base - 5 - f * 5, 3, 2);
    if (b.sign) { R(x, w - 7, base - 10, 6, 1, E.ink); R(x, w - 4, base - 9, 1, 2, E.ink); HANGING[b.sign]?.(x, w - 7, base - 7); }
    // The windmill's four sails.
    if (mill) for (let k = -9; k <= 9; k++) { R(x, w / 2 + k, 8 + k, 2, 2, E.ink); R(x, w / 2 - k, 8 + k, 2, 2, E.ink); if (Math.abs(k) > 2) { R(x, w / 2 + k, 7 + k, 2, 2, E.parch); R(x, w / 2 - k, 9 + k, 2, 2, E.parch); } }
  }, b.name === 'Windmill' ? 3 : 0);
}

/** The things of the town that stand up (houses, stalls, trees), each at its own foot. */
function things(v: View, fest: TownFestivalMarks | null): Thing[] {
  const S = TOWN_CELL;
  const snow = fest?.snow === true;
  const out: Thing[] = [];
  const add = (img: HTMLCanvasElement | null, cx: number, foot: number): void => { out.push({ img, cx: cx * S, foot: foot * S }); };
  const pin = (id: string): { col: number; row: number } | undefined => v.pins.find((p) => p.id === id);
  for (const b of v.buildings) add(b.tavern ? mapArtCanvas('tavern') : house(b, snow), b.rect.c + b.rect.w / 2, b.rect.r + b.rect.h + (b.tavern ? 0.3 : 0));
  const hotel = pin('hotel');
  if (hotel) add(mapArtCanvas('hotel'), hotel.col, 3.4);
  const stall = (col: string): HTMLCanvasElement | null => sprite(26, 19, (x) => { booth(x, 0, 0, 26, 19, col, shade(col)); for (let k = 3; k < 23; k += 3) R(x, k, 12, 2, 2, [E.gold, E.red, E.green][k % 3]!); if (snow) R(x, 1, 0, 24, 2, E.white); });
  for (const s of v.stalls) {
    const a = STALLS.find((d) => d.id === s.id)?.awning ?? 'red';
    add(stall(isPaletteName(a) ? paletteColor(a) : E.red), s.rect.c + s.rect.w / 2, s.rect.r + s.rect.h);
  }
  for (const p of v.pins) if (p.kind === 'event') add(stall(E.green2), p.col, p.row + 1);
  const f = v.fountain;
  if (f) add(sprite(39, 38, (x) => fountainAt(x, 19, 38, 19)), f.c + f.w / 2, f.r + f.h - 0.6);
  const board = pin('board');
  if (board) add(mapArtCanvas('board'), board.col, board.row + 0.8);
  const trees: Record<string, (x: Ctx) => void> = {
    oak: (x) => oak(x, 9, 24, 9), birch: (x) => oak(x, 9, 24, 6), apple: (x) => { oak(x, 9, 24, 7); for (const [a, b] of [[5, 12], [11, 10], [9, 15], [13, 14]] as const) R(x, a, b, 2, 2, E.red); },
    pine: (x) => pine(x, 9, 24, 21, snow), bush: (x) => { ell(x, 9, 20, 5, 3, E.green3); ell(x, 8, 19, 4, 2, E.green2); },
    rock: (x) => { ell(x, 9, 21, 5, 3, E.grey3); ell(x, 8, 20, 3, 1, E.grey1); }, stump: (x) => { R(x, 7, 20, 5, 4, E.brown2); R(x, 7, 19, 5, 2, E.tan); },
    hay: (x) => { ell(x, 9, 19, 7, 5, E.gold); ell(x, 8, 17, 5, 2, E.yellow); }, well: (x) => { R(x, 3, 17, 12, 7, E.grey2); R(x, 3, 17, 12, 2, E.grey1); R(x, 4, 8, 1, 9, E.brown2); R(x, 13, 8, 1, 9, E.brown2); roof(x, 1, 4, 16, 6, 3, ROOFS.rust); },
    barrels: (x) => { for (const X of [4, 10]) { R(x, X, 17, 5, 7, E.brown1); R(x, X, 19, 5, 1, E.ink); } }, crates: (x) => { R(x, 5, 16, 8, 8, E.tan); R(x, 5, 19, 8, 1, E.brown1); R(x, 5, 16, 1, 8, E.brown1); },
  };
  const cache = new Map<string, HTMLCanvasElement | null>();
  for (const p of v.props) {
    const cx = p.rect.c + p.rect.w / 2;
    const draw = trees[p.kind];
    if (draw) {
      if (!cache.has(p.kind)) cache.set(p.kind, sprite(18, 24, draw));
      add(cache.get(p.kind) ?? null, cx, p.rect.r + p.rect.h);
    } else if (p.kind === 'garden') {
      const w = p.rect.w * S - 2;
      add(sprite(w, 14, (x) => { for (let r = 0; r < 3; r++) { R(x, 0, r * 5, w, 4, E.brown2); for (let k = 1; k < w - 2; k += 4) { R(x, k, r * 5, 3, 2, r % 2 ? E.green : E.green2); R(x, k + 1, r * 5 + 2, 1, 1, r % 2 ? E.orange : E.red); } } }), cx, p.rect.r + p.rect.h);
    }
  }
  if (fest?.tree) {
    const bulbs = fest.bulbs.length ? fest.bulbs : [E.gold];
    add(sprite(20, 32, (x) => { pine(x, 10, 32, 28, snow); for (let k = 0; k < 9; k++) R(x, 6 + hash(k, 3) * 8, 10 + k * 2, 2, 2, bulbs[k % bulbs.length]!); R(x, 9, 0, 3, 5, E.yellow); R(x, 8, 2, 5, 1, E.yellow); }), fest.tree.col + 0.5, fest.tree.row + 1);
  }
  return out.sort((a, b) => a.foot - b.foot);
}

/** Midwinter (24 Dec, calmer): soft off-white drifts on muted winter grass, and trodden earth clearly darker than both. */
const SNOW = { lit: '#dfe3e2', shade: '#c3ccd2', grass: '#7fa678', tuft: '#6b9268', lane: '#c98f63', laneLit: '#d39c70', edge: '#7d5140', sett: '#d6ab80', joint: '#bd8a62' };
/** The ground: grass, earth lanes, the ringed cobbles of the plaza, the canal, and the sky and hills over the north wall. */
function ground(x: Ctx, v: View, snow: boolean): void {
  const S = TOWN_CELL;
  const W = v.w * S;
  const H = v.h * S + TOWN_HEAD;
  const img = x.createImageData(W, H);
  const d = img.data;
  for (let j = 0; j < H; j++) {
    const r = (j + 0.5 - TOWN_HEAD) / S;
    for (let i = 0; i < W; i++) {
      const c = (i + 0.5) / S;
      const h = hash(i, j);
      let col: string;
      if (r < 0) {
        const hill = 24 + Math.sin(i / 21) * 6 + Math.sin(i / 9) * 2;
        col = j < 5 ? E.blue : j < hill ? E.cyan : j < hill + 1 ? E.green2 : E.green3;
        if (snow && j >= hill) col = j < hill + 1 ? SNOW.shade : SNOW.lit;
      } else {
        const pd = Math.hypot(c - v.plaza.col, r - v.plaza.row);
        const water = v.canal ? lineDist(c, r, v.canal.pts) - v.canal.w / 2 : 9;
        const lane = Math.min(...v.streets.map((s) => lineDist(c, r, s.pts) - s.w / 2)) + (hash(i >> 1, j >> 1) - 0.5) * 0.12;
        if (pd < v.plaza.r) {
          // Rings of setts, each ring's joints a little turned.
          const ring = Math.floor((pd * S) / 5);
          const a = (Math.atan2(r - v.plaza.row, c - v.plaza.col) / 6.2832 + 0.5) * Math.max(6, ring * 5) + ring * 0.5;
          const joint = (pd * S) % 5 < 1 || (a % 1) * ring < 0.32;
          col = pd > v.plaza.r - 0.2 ? E.brown1 : joint ? (snow ? SNOW.joint : E.tan) : snow ? SNOW.sett : h > 0.93 ? E.skin : E.parch;
        } else if (water < 0) col = h > 0.97 || ((i + (j >> 1)) % 13 < 3 && j % 7 === 0) ? E.cyan : water > -0.25 ? E.blue2 : E.blue;
        else if (water < 0.3) col = j % 4 === 0 ? E.grey3 : E.grey2;
        else if (lane < 0) col = snow ? (lane > -0.16 ? SNOW.edge : h > 0.94 ? SNOW.laneLit : SNOW.lane) : lane > -0.16 ? E.brown1 : h > 0.9 ? E.tan : h < 0.03 ? E.skin : E.parch;
        else {
          const patch = Math.sin(i / 15 + Math.sin(j / 11) * 2) + Math.sin(j / 13 + i / 27);
          col = (patch > 1.2 && (i + j) % 2 === 0) || h > 0.97 ? E.green2 : E.green;
          // A drift lies in patches with one shaded rim, never against a lane.
          if (snow) col = patch < -0.35 && lane > 0.45 ? (patch > -0.5 || lane < 0.6 ? SNOW.shade : SNOW.lit) : h > 0.97 ? SNOW.tuft : SNOW.grass;
        }
      }
      setPx(d, (j * W + i) * 4, col);
    }
  }
  x.putImageData(img, 0, 0);
}

/** A stretch of battlement wall `h` px high with its foot at (x0..x1, foot). */
function rampart(x: Ctx, x0: number, x1: number, foot: number, h: number): void {
  R(x, x0, foot - h, x1 - x0, h, E.grey2);
  R(x, x0, foot - h, x1 - x0, 2, E.grey1);
  R(x, x0, foot - 1, x1 - x0, 1, E.grey4);
  for (let j = foot - h + 4; j < foot - 1; j += 3) for (let i = x0 + ((j >> 1) % 2) * 3; i < x1 - 3; i += 7) R(x, i, j, 4, 1, E.grey3);
  for (let i = x0; i < x1 - 2; i += 6) { R(x, i - 1, foot - h - 4, 6, 4, E.ink); R(x, i, foot - h - 3, 4, 3, E.grey1); }
}

let kept: { key: string; art: HTMLCanvasElement | null } | null = null;
/** The whole picture (48 x 36 cells plus the head), or null without a 2D canvas. The caller owns the look: `v` and the festival. */
export function townPicture(v: View, fest: TownFestivalMarks | null): HTMLCanvasElement | null {
  const key = `${fest?.season ?? ''}|${v.pins.length}|${v.exits.map((e) => e.id).join()}`;
  if (kept?.key === key) return kept.art;
  const S = TOWN_CELL;
  const W = v.w * S;
  const made = canvas(W, v.h * S + TOWN_HEAD);
  if (!made) return null;
  const [c, x] = made;
  const snow = fest?.snow === true;
  ground(x, v, snow);
  x.translate(0, TOWN_HEAD);
  for (const [cx, cy] of [[40, -39], [150, -36], [262, -40], [350, -35]] as const) { R(x, cx, cy, 14, 2, E.white); R(x, cx + 4, cy - 2, 6, 2, E.white); }
  for (const b of v.canal?.bridges ?? []) {
    const stone = b.kind === 'stone';
    R(x, b.c * S - 4, b.r * S - 1, b.w * S + 8, b.h * S + 2, E.ink);
    R(x, b.c * S - 3, b.r * S, b.w * S + 6, b.h * S, stone ? E.grey1 : E.brown1);
    for (let i = b.c * S - 3; i < (b.c + b.w) * S + 3; i += 3) R(x, i, b.r * S + 2, 1, b.h * S - 4, stone ? E.grey2 : E.brown2);
    for (const y of [b.r * S, (b.r + b.h) * S - 2]) R(x, b.c * S - 3, y, b.w * S + 6, 2, stone ? E.white : E.tan);
  }
  for (const p of v.props) if (p.kind === 'posy') for (let k = 0; k < 9; k++) R(x, p.rect.c * S + hash(k, p.rect.c) * p.rect.w * S, p.rect.r * S + hash(p.rect.r, k) * p.rect.h * S, 2, 2, [E.rose, E.white, E.yellow, E.green3][k % 4]!);
  // The castle along the north: the wall, the water gate, and the great gate at the end of the castle walk.
  rampart(x, 0, W, 3, 15);
  if (v.canal?.gate) { const g = v.canal.gate.col * S; R(x, g - 1, -6, v.canal.w * S + 2, 9, E.ink); R(x, g, -5, v.canal.w * S, 8, E.blue2); }
  const gate = v.exits.find((e) => e.dir === 'up');
  if (gate) {
    const g = gate.col * S;
    x.drawImage(sprite(42, 34, (t) => {
      R(t, 9, 12, 24, 22, E.grey2); R(t, 9, 12, 24, 2, E.grey1);
      for (let k = 10; k < 33; k += 5) R(t, k, 9, 3, 3, E.grey1);
      ell(t, 21, 24, 6, 6, E.black); R(t, 15, 24, 13, 10, E.black);
      for (let k = 16; k < 28; k += 3) R(t, k, 19, 1, 6, E.grey3);
      tower(t, 1, 8, 9, 34, 9); tower(t, 32, 8, 9, 34, 9);
      for (const X of [4, 35]) { R(t, X, 17, 4, 8, E.wine); R(t, X, 17, 4, 1, E.gold); }
      flag(t, 5, -5); flag(t, 36, -5);
    }, 5)!, g - 22, 5 - 41);
  }
  for (const t of things(v, fest)) if (t.img) x.drawImage(t.img, Math.round(t.cx - t.img.width / 2), Math.round(t.foot - t.img.height));
  // The low side walls and the south battlements in front, each exit its own gap.
  const gapAt = (dir: string, at: number, half: number): boolean => v.exits.some((e) => e.dir === dir && Math.abs((dir === 'left' || dir === 'right' ? e.row : e.col) - at) < half);
  for (let r = 0; r < v.h; r++) for (const dir of ['left', 'right'] as const) if (!gapAt(dir, r + 0.5, 1.6)) { const X = dir === 'left' ? 0 : W - 4; R(x, X, r * S, 4, S, E.grey2); R(x, X, r * S, 4, 3, E.grey1); R(x, dir === 'left' ? 4 : W - 5, r * S, 1, S, E.ink); }
  let from = 0;
  for (const e of [...v.exits.filter((q) => q.dir === 'down').map((q) => q.col * S), W + 11]) { rampart(x, from, Math.min(W, e - 11), v.h * S, 9); from = e + 11; }
  kept = { key, art: c };
  return c;
}
