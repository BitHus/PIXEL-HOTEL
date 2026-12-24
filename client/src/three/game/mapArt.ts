// MAPS 24 DEC (owner: 'just really the world map and the town map themselves'; design sheet Desktop/Bladen/plekken/wereldkaart, left strip):
// the World page's drawings. One big little picture per place (about 46 x 34 art px), the same picture dimmed to blue-grey for a place that
// is not open yet, and the painted country behind them: sky and hills, meadow, winding roads, trees and the southern sea.
// Code-drawn (mapPix.ts), palette only, at a whole number of css px per art px. Drawn once and cached. No rules, nothing stored.
import { booth, canvas, type Ctx, door, E, ell, gable, hash, lineDist, oak, pine, R, ROOFS, roof, setPx, sprite, wall, win } from './mapPix.ts';

export type MapArt =
  | 'tavern' | 'square' | 'land' | 'farm' | 'mine' | 'crypt' | 'park' | 'hotel' | 'beach' | 'carnival'
  | 'doll' | 'gate' | 'fountain' | 'board' | 'stall' | 'lock';

const fence = (x: Ctx, X: number, Y: number, w: number): void => {
  R(x, X, Y + 1, w, 1, E.tan);
  R(x, X, Y + 3, w, 1, E.brown1);
  for (let k = X; k < X + w; k += 5) { R(x, k, Y, 2, 5, E.brown1); R(x, k, Y, 1, 5, E.tan); }
};
const crops = (x: Ctx, X: number, Y: number, w: number, rows: number): void => {
  for (let r = 0; r < rows; r++) {
    R(x, X - r, Y + r * 4, w, 4, E.brown2);
    R(x, X - r, Y + r * 4 + 3, w, 1, E.ink);
    for (let k = 1; k < w - 2; k += 4) {
      R(x, X - r + k, Y + r * 4, 3, 2, r % 2 ? E.green2 : E.green);
      R(x, X - r + k + 1, Y + r * 4 + 2, 1, 1, r % 2 ? E.orange : E.green3);
    }
  }
};
const rock = (x: Ctx, cx: number, cy: number, rx: number, ry: number): void => {
  ell(x, cx, cy, rx, ry, E.grey4);
  ell(x, cx - 1, cy - 1, rx - 1, ry - 1, E.grey3);
  ell(x, cx - rx * 0.3, cy - ry * 0.4, rx * 0.5, Math.max(1, ry * 0.4), E.grey2);
  R(x, cx - rx * 0.4, cy - ry * 0.7, rx * 0.5, 1, E.grey1);
};
/** The two-tier fountain, its foot at (cx, foot), `r` = half its width (the tiers grow with it). */
export function fountainAt(x: Ctx, cx: number, foot: number, r: number): void {
  const q = Math.max(2, Math.round(r * 0.36));
  const u = Math.max(1, r / 11);
  const n = (v: number): number => Math.round(v * u);
  const top = foot - q - n(3);
  ell(x, cx, foot - q, r, q, E.grey3);
  R(x, cx - r, top, 2 * r + 1, n(3), E.grey2);
  for (let k = cx - r + 3; k < cx + r; k += 5) R(x, k, top + 1, 1, n(3) + q - 2, E.grey3);
  ell(x, cx, top, r, q, E.white);
  ell(x, cx, top, r - n(2), q - n(1), E.blue);
  R(x, cx - r + n(4), top, Math.max(2, r - n(5)), 1, E.cyan);
  R(x, cx + n(3), top + n(1), n(4), 1, E.cyan);
  R(x, cx - n(1), top - n(8), 2 * n(1) + 1, n(8), E.grey2);
  R(x, cx - n(1), top - n(8), 1, n(8), E.white);
  R(x, cx - n(4), top - n(6), 2 * n(4) + 1, n(2), E.grey1);
  R(x, cx - n(4), top - n(6), 2 * n(4) + 1, 1, E.white);
  for (const X of [cx - n(5), cx + n(5)]) R(x, X, top - n(5), Math.max(1, n(1) - 0.4), n(4), E.cyan);
  R(x, cx - n(2), top - n(11), 2 * n(2) + 1, n(2), E.cyan);
  R(x, cx, top - n(13), 1, n(5), E.white);
}
/** A round castle tower with a cone (or battlements when `cone` is 0). */
export function tower(x: Ctx, X: number, top: number, w: number, foot: number, cone: number): void {
  R(x, X, top, w, foot - top, E.grey1);
  R(x, X + w - Math.ceil(w / 3), top, Math.ceil(w / 3), foot - top, E.grey2);
  for (let j = top + 3; j < foot; j += 4) for (let i = X + ((j >> 2) % 2 ? 1 : 3); i < X + w - 1; i += 4) R(x, i, j, 2, 1, E.grey2);
  R(x, X - 1, top, w + 2, 2, E.grey2);
  if (cone) {
    for (let r = 0; r < cone; r++) {
      const s = Math.round((r / cone) * (w / 2 + 1));
      R(x, X + w / 2 - s, top - cone + r, 2 * s, 1, E.blue2);
      R(x, X + w / 2 - s, top - cone + r, Math.max(1, s), 1, r % 3 === 2 ? E.blue2 : E.blue);
    }
  } else for (let i = X - 1; i < X + w + 1; i += 4) R(x, i, top - 2, 2, 2, E.grey1);
  R(x, X + (w >> 1) - 1, top + 4, 2, 3, E.black);
}
export const flag = (x: Ctx, X: number, Y: number, col: string = E.red): void => {
  R(x, X, Y, 1, 6, E.ink);
  R(x, X + 1, Y, 5, 2, col);
  R(x, X + 1, Y + 2, 3, 1, col);
};

const DRAW: Record<MapArt, () => HTMLCanvasElement | null> = {
  tavern: () => sprite(48, 34, (x) => {
    R(x, 31, 1, 5, 10, E.grey2); R(x, 31, 1, 2, 10, E.grey1); R(x, 30, 0, 7, 2, E.grey3);
    R(x, 34, -4, 3, 2, E.white); R(x, 36, -6, 4, 2, E.white);
    wall(x, 3, 19, 32, 15); wall(x, 33, 24, 12, 10);
    roof(x, 31, 17, 16, 8, 1, ROOFS.red); roof(x, 1, 6, 36, 14, 5, ROOFS.red);
    gable(x, 13, 9, 11, ROOFS.red); R(x, 4, 20, 19, 1, E.brown2); win(x, 11, 14, 4, 4);
    win(x, 6, 24, 5, 4); win(x, 15, 24, 5, 4); R(x, 4, 30, 18, 2, E.green2);
    for (let k = 5; k < 22; k += 3) R(x, k, 30, 1, 1, k % 2 ? E.rose : E.white);
    R(x, 23, 20, 1, 13, E.brown2); door(x, 26, 24, 6, 9); win(x, 36, 27, 3, 3);
    R(x, 40, 21, 7, 9, E.ink); R(x, 41, 23, 5, 6, E.brown2); R(x, 42, 25, 3, 3, E.gold); R(x, 42, 24, 3, 1, E.white); R(x, 45, 25, 1, 2, E.gold);
  }, 6),
  square: () => sprite(48, 36, (x) => {
    ell(x, 24, 30, 23, 5, E.tan); ell(x, 24, 29, 23, 5, E.parch);
    for (let k = 3; k < 46; k += 5) R(x, k, 29 + (k % 3), 3, 1, E.tan);
    R(x, 7, 14, 34, 14, E.grey2); R(x, 7, 14, 34, 1, E.grey1);
    for (let k = 8; k < 41; k += 4) R(x, k, 12, 2, 2, E.grey1);
    tower(x, 4, 12, 8, 29, 8); tower(x, 36, 12, 8, 29, 8); tower(x, 19, 8, 10, 28, 9);
    flag(x, 24, -5); R(x, 21, 18, 6, 9, E.black);
    for (const X of [13, 31]) { R(x, X, 16, 4, 7, E.blue2); R(x, X, 16, 4, 1, E.gold); R(x, X + 1, 23, 2, 1, E.blue2); }
    fountainAt(x, 24, 35, 9);
  }, 5),
  hotel: () => sprite(46, 34, (x) => {
    R(x, 7, 1, 4, 8, E.grey2); R(x, 35, 1, 4, 8, E.grey2);
    R(x, 4, 10, 38, 24, E.parch); R(x, 38, 10, 4, 24, E.skin); roof(x, 2, 4, 42, 8, 5, ROOFS.navy);
    R(x, 4, 19, 38, 1, E.tan); R(x, 4, 26, 38, 1, E.tan);
    for (const Y of [14, 21, 28]) for (const X of [6, 12, 31, 37]) { R(x, X - 1, Y - 1, 4, 5, E.brown1); R(x, X, Y, 2, 3, E.gold); R(x, X, Y, 1, 1, E.yellow); }
    R(x, 17, 8, 12, 26, E.white); R(x, 27, 8, 2, 26, E.grey1); gable(x, 23, 2, 7, ROOFS.navy); R(x, 17, 9, 13, 1, E.grey2);
    win(x, 21, 12, 4, 4); win(x, 21, 19, 4, 4); R(x, 16, 25, 14, 2, E.wine); R(x, 16, 25, 14, 1, E.red); door(x, 20, 27, 6, 7);
    for (const X of [1, 40]) { ell(x, X + 2, 29, 2, 3, E.green3); ell(x, X + 1, 28, 1, 2, E.green2); R(x, X, 32, 4, 2, E.rust); }
  }, 2),
  land: () => sprite(48, 32, (x) => {
    ell(x, 24, 22, 23, 8, E.green3); ell(x, 24, 21, 23, 8, E.green2);
    wall(x, 5, 12, 16, 10); R(x, 17, 1, 3, 5, E.grey2); roof(x, 3, 4, 20, 9, 3, ROOFS.rust); win(x, 8, 15, 3, 3); door(x, 14, 15, 4, 7);
    crops(x, 27, 13, 18, 3);
    // A stack of building blocks: what makes it your land.
    for (const [X, Y, a, b] of [[29, 5, E.green, E.brown1], [36, 5, E.grey1, E.grey2], [32, -2, E.gold, E.orange]] as const) { R(x, X, Y, 7, 7, b); R(x, X, Y, 7, 2, a); R(x, X + 6, Y, 1, 7, E.ink); R(x, X, Y + 6, 7, 1, E.ink); }
    fence(x, 2, 26, 44);
  }, 3),
  farm: () => sprite(40, 24, (x) => { ell(x, 20, 14, 19, 9, E.green2); crops(x, 6, 4, 30, 4); fence(x, 2, 19, 36); }),
  mine: () => sprite(48, 33, (x) => {
    rock(x, 12, 20, 12, 11); rock(x, 35, 20, 12, 12); rock(x, 23, 13, 16, 12); rock(x, 5, 28, 5, 4); rock(x, 43, 28, 4, 4);
    R(x, 14, 13, 19, 19, E.black);
    for (const X of [12, 32]) { R(x, X, 12, 3, 20, E.brown1); R(x, X, 12, 1, 20, E.tan); }
    R(x, 10, 9, 27, 4, E.brown1); R(x, 10, 9, 27, 1, E.tan); R(x, 10, 12, 27, 1, E.brown2);
    R(x, 17, 14, 3, 4, E.gold); R(x, 18, 15, 1, 2, E.yellow);
    R(x, 15, 30, 31, 1, E.grey2);
    for (let k = 16; k < 45; k += 4) R(x, k, 31, 2, 1, E.brown2);
    ell(x, 28, 20, 3, 2, E.grey2); ell(x, 33, 19, 3, 2, E.orange); R(x, 32, 18, 2, 1, E.gold);
    R(x, 24, 21, 14, 7, E.brown2); R(x, 24, 21, 14, 1, E.grey1); R(x, 24, 24, 14, 1, E.grey3);
    R(x, 26, 27, 3, 3, E.ink); R(x, 34, 27, 3, 3, E.ink);
  }),
  crypt: () => sprite(42, 34, (x) => {
    for (let r = 0; r < 9; r++) { R(x, 21 - 2 * r, 2 + r, 4 * r + 1, 1, E.grey2); R(x, 20 - 2 * r, 2 + r, 3, 1, E.grey1); }
    R(x, 5, 11, 33, 2, E.grey1); R(x, 7, 13, 29, 18, E.grey2); R(x, 31, 13, 5, 18, E.grey3);
    for (let j = 15; j < 31; j += 4) for (let i = 8 + ((j >> 2) % 2) * 3; i < 34; i += 7) R(x, i, j, 5, 1, E.grey3);
    for (const X of [8, 30]) { R(x, X, 13, 4, 18, E.grey1); R(x, X + 3, 13, 1, 18, E.grey3); }
    ell(x, 21, 19, 7, 6, E.grey4); R(x, 14, 19, 15, 13, E.grey4); ell(x, 21, 20, 5, 5, E.black); R(x, 16, 20, 11, 12, E.black);
    R(x, 18, 22, 1, 10, E.blue2); R(x, 24, 22, 1, 10, E.blue2); R(x, 21, 21, 1, 11, E.blue);
    R(x, 5, 31, 33, 3, E.grey1); R(x, 5, 33, 33, 1, E.grey3);
    for (const X of [0, 36]) { R(x, X, 26, 6, 8, E.grey2); R(x, X + 1, 25, 4, 1, E.grey2); R(x, X, 26, 1, 8, E.grey1); R(x, X + 2, 28, 2, 1, E.grey4); }
    R(x, 9, 10, 4, 3, E.green3); R(x, 8, 12, 2, 5, E.green3); R(x, 34, 10, 2, 6, E.green3);
  }),
  park: () => sprite(50, 34, (x) => {
    ell(x, 25, 27, 24, 6, E.green2); pine(x, 6, 28, 24); pine(x, 44, 27, 22); oak(x, 17, 27, 9); oak(x, 32, 25, 9);
    ell(x, 38, 29, 9, 3, E.blue2); ell(x, 38, 29, 8, 2, E.blue); R(x, 36, 28, 6, 1, E.cyan); R(x, 28, 28, 7, 2, E.brown1); R(x, 28, 28, 7, 1, E.tan);
    R(x, 12, 25, 12, 1, E.tan); R(x, 12, 27, 12, 2, E.brown1); R(x, 12, 27, 12, 1, E.tan); R(x, 13, 25, 1, 7, E.ink); R(x, 22, 25, 1, 7, E.ink);
  }),
  carnival: () => sprite(48, 34, (x) => {
    R(x, 2, 8, 1, 25, E.brown1); R(x, 45, 8, 1, 25, E.brown1);
    for (let k = 0; k < 20; k++) {
      const y = 9 + Math.round(Math.sin((k / 19) * 3.14) * 3) - Math.round(k * 0.25);
      const c = [E.gold, E.red, E.blue][(k >> 1) % 3]!;
      R(x, 3 + k, y, 1, 1, E.ink); R(x, 44 - k, y, 1, 1, E.ink);
      if (k % 2) { R(x, 3 + k, y + 1, 2, 2, c); R(x, 43 - k, y + 1, 2, 2, c); }
    }
    const pale = (i: number, s: number): boolean => Math.floor((i / s) * 4.5 + 20.5) % 2 === 1;
    for (let r = 0; r < 14; r++) { const s = Math.round(2 + r * 1.25); for (let i = -s; i <= s; i++) R(x, 24 + i, 3 + r, 1, 1, pale(i, s) ? E.parch : E.red); }
    for (let i = -18; i <= 18; i++) { const p = pale(i, 18); R(x, 24 + i, 17, 1, 3, p ? E.tan : E.wine); R(x, 24 + i, 20, 1, 13, i > 13 ? (p ? E.tan : E.wine) : p ? E.parch : E.red); }
    for (let r = 0; r < 12; r++) R(x, 24 - Math.round(r * 0.45), 21 + r, 2 * Math.round(r * 0.45) + 1, 1, E.black);
    flag(x, 24, -3, E.gold); R(x, 2, 27, 6, 6, E.brown1); R(x, 2, 29, 6, 1, E.ink); R(x, 40, 27, 6, 6, E.blue2); R(x, 40, 29, 6, 1, E.gold);
  }, 4),
  beach: () => sprite(50, 34, (x) => {
    ell(x, 25, 27, 24, 6, E.tan); ell(x, 25, 26, 24, 6, E.parch); rock(x, 12, 26, 9, 5);
    for (let r = 0; r < 18; r++) { const s = 4 + (r >> 3); const red = Math.floor(r / 5) % 2 === 1; R(x, 12 - s, 8 + r, 2 * s + 1, 1, red ? E.red : E.white); R(x, 10 + s, 8 + r, 2, 1, red ? E.wine : E.grey1); }
    R(x, 7, 7, 11, 1, E.grey3); R(x, 9, 3, 7, 4, E.gold); R(x, 9, 3, 3, 4, E.yellow); R(x, 8, 2, 9, 1, E.wine); R(x, 10, 0, 5, 2, E.red);
    // A palm, a shell and the pier.
    for (let r = 0; r < 15; r++) R(x, 34 + Math.round(Math.sin(r / 6) * 2), 12 + r, 2, 1, r % 3 ? E.brown1 : E.brown2);
    for (const [dx, dy, w] of [[-9, 2, 9], [-7, -2, 8], [1, -3, 8], [2, 1, 9], [-3, -5, 6]] as const) { R(x, 35 + dx, 11 + dy, w, 2, E.green2); R(x, 35 + dx, 11 + dy, w - 3, 1, E.green); R(x, dx < 0 ? 34 + dx : 34 + dx + w, 13 + dy, 2, 2, E.green3); }
    R(x, 22, 28, 5, 3, E.rose); R(x, 23, 27, 3, 1, E.rose); R(x, 24, 28, 1, 3, E.white);
    R(x, 38, 27, 11, 2, E.brown1); R(x, 38, 27, 11, 1, E.tan); R(x, 41, 29, 1, 4, E.brown2); R(x, 46, 29, 1, 4, E.brown2);
  }),
  doll: () => sprite(11, 16, (x) => {
    R(x, 1, 0, 9, 7, E.skin); R(x, 2, -1, 7, 1, E.skin); R(x, 1, 0, 8, 1, E.parch); R(x, 8, 1, 2, 6, E.skin2); R(x, 3, 3, 1, 2, E.ink); R(x, 7, 3, 1, 2, E.ink);
    R(x, 1, 8, 9, 5, E.wine); R(x, 1, 8, 6, 5, E.red); R(x, 1, 11, 9, 1, E.ink); R(x, 0, 9, 1, 3, E.skin); R(x, 10, 9, 1, 3, E.skin2); R(x, 2, 13, 3, 3, E.brown2); R(x, 6, 13, 3, 3, E.brown2);
  }, 1),
  gate: () => sprite(24, 20, (x) => { R(x, 3, 9, 18, 11, E.grey2); tower(x, 1, 6, 6, 20, 0); tower(x, 17, 6, 6, 20, 0); tower(x, 9, 3, 6, 20, 0); flag(x, 12, -4); R(x, 10, 14, 4, 6, E.black); }, 4),
  fountain: () => sprite(23, 21, (x) => fountainAt(x, 11, 21, 11)),
  board: () => sprite(20, 17, (x) => {
    for (const X of [1, 17]) R(x, X, 4, 2, 13, E.brown1);
    R(x, 1, 4, 18, 9, E.brown1); R(x, 2, 5, 16, 7, E.brown2); R(x, 0, 2, 20, 2, E.wine); R(x, 2, 0, 16, 2, E.red);
    R(x, 3, 6, 4, 4, E.parch); R(x, 8, 6, 4, 5, E.white); R(x, 13, 6, 4, 3, E.gold);
  }),
  stall: () => sprite(24, 18, (x) => booth(x, 0, 0, 24, 18, E.green2, E.green3)),
  lock: () => sprite(11, 12, (x) => {
    R(x, 2, 0, 7, 6, E.tan); R(x, 3, -1, 5, 1, E.tan); x.clearRect(4, 1, 3, 4);
    R(x, 0, 5, 11, 7, E.gold); R(x, 0, 5, 11, 1, E.yellow); R(x, 0, 10, 11, 2, E.orange); R(x, 5, 7, 1, 3, E.ink); R(x, 4, 7, 3, 1, E.ink);
  }, 1),
};

const canvases = new Map<string, HTMLCanvasElement | null>();
const urls = new Map<string, string>();
const keyOf = (id: MapArt, dim: boolean): string => (dim ? `${id}:dim` : id);

/** A place that is not open yet: its own picture in muted blue-grey. */
function dimmed(c: HTMLCanvasElement): HTMLCanvasElement | null {
  const made = canvas(c.width, c.height);
  if (!made) return null;
  const [out, x] = made;
  x.drawImage(c, 0, 0);
  const img = x.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const l = (d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11) / 255;
    d[i] = 30 + l * 92;
    d[i + 1] = 36 + l * 104;
    d[i + 2] = 58 + l * 116;
  }
  x.putImageData(img, 0, 0);
  return out;
}

/** The drawing itself; null without a 2D canvas (tests). */
export function mapArtCanvas(id: MapArt, dim = false): HTMLCanvasElement | null {
  const key = keyOf(id, dim);
  if (!canvases.has(key)) {
    let c: HTMLCanvasElement | null = null;
    try {
      c = DRAW[id]();
      if (c && dim) c = dimmed(c);
    } catch { c = null; }
    canvases.set(key, c);
  }
  return canvases.get(key) ?? null;
}

/** An <img> of the drawing at `scale` css px per art px (crisp: .map-px = image-rendering pixelated). Empty img without a canvas. */
export function mapArtImg(id: MapArt, scale: number, cls = '', dim = false): HTMLImageElement {
  const img = document.createElement('img');
  img.className = `map-px ${cls}`.trim();
  img.alt = '';
  img.draggable = false;
  img.setAttribute('aria-hidden', 'true');
  const c = mapArtCanvas(id, dim);
  if (!c) return img;
  const key = keyOf(id, dim);
  let url = urls.get(key);
  if (!url) {
    try { url = c.toDataURL('image/png'); } catch { url = ''; }
    urls.set(key, url);
  }
  if (url) img.src = url;
  img.width = c.width * scale;
  img.height = c.height * scale;
  return img;
}

export type Road = readonly (readonly [number, number])[];

/** Paints the country behind the places, in art px. `keep` = the places' middles (no tree on them or on the word under them). */
export function paintWorldBoard(c: HTMLCanvasElement, W: number, H: number, keep: readonly { x: number; y: number }[], roads: readonly Road[]): void {
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  if (!x) return;
  x.imageSmoothingEnabled = false;
  const sky = Math.round(Math.min(20, H * 0.09));
  const sea = Math.round(H * 0.94);
  const img = x.createImageData(W, H);
  const d = img.data;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const h = hash(i, j);
      const hill = sky + Math.sin(i / 17) * 3 + Math.sin(i / 7 + 2) * 1.5;
      const far = sky - 6 + Math.sin(i / 11 + 1) * 4;
      const shore = sea + Math.sin(i / 14) * 2.5;
      const sand = shore - 9 - Math.sin(i / 9 + 1) * 2;
      let col: string = E.green;
      if (j < far) col = j < 4 ? E.blue : E.cyan;
      else if (j < hill) col = j < far + 1 ? E.green2 : E.green3;
      else if (j > shore + 2) col = h > 0.95 ? E.cyan : j > shore + 7 ? E.blue2 : E.blue;
      else if (j > shore) col = E.white;
      else if (j > sand) col = h > 0.9 ? E.tan : E.parch;
      else {
        const wob = Math.min(...roads.map((r) => lineDist(i, j, r)), 99) + hash(i >> 2, j >> 2) - 0.5;
        // Broad soft patches of darker grass, and tufts.
        const patch = Math.sin(i / 13 + Math.sin(j / 9) * 2) + Math.sin(j / 11 + i / 23);
        if (wob < 2.6) col = h > 0.86 ? E.skin : h < 0.04 ? E.tan : E.parch;
        else if (wob < 3.7) col = E.brown1;
        else if ((patch > 1.25 && (i + j) % 2 === 0) || h > 0.965) col = E.green2;
      }
      setPx(d, (j * W + i) * 4, col);
    }
  }
  x.putImageData(img, 0, 0);
  // Clouds in the strip of sky.
  for (let k = 0; k < 3; k++) { const cx = W * (0.16 + k * 0.34); const y = 5 + (k % 2) * 3; R(x, cx - 5, y, 12, 2, E.white); R(x, cx - 2, y - 2, 6, 2, E.white); }
  // Trees, then stones and flowers: a fixed scatter, clear of the places, their words and the roads; drawn from back to front.
  const TREES = 90;
  const spots: { i: number; j: number; k: number }[] = [];
  for (let k = 0; k < 260; k++) {
    const i = 3 + hash(k, 1) * (W - 6);
    const j = sky + 8 + hash(k, 2) * (sea - sky - 24);
    const small = k > TREES;
    if (keep.some((p) => Math.abs(p.x - i) < (small ? 26 : 33) && j > p.y - 18 && j < p.y + (small ? 28 : 42))) continue;
    if (roads.some((r) => lineDist(i, j, r) < (small ? 5 : 8))) continue;
    if (!small && spots.some((s) => Math.hypot(s.i - i, s.j - j) < 9)) continue;
    spots.push({ i, j, k });
  }
  for (const { i, j, k } of spots.sort((a, b) => a.j - b.j)) {
    if (k > TREES) {
      const col = [E.white, E.rose, E.yellow][k % 3]!;
      if (k % 4 === 0) { R(x, i, j, 3, 2, E.grey2); R(x, i, j, 2, 1, E.grey1); } else { R(x, i, j, 1, 1, col); R(x, i + 2, j + 1, 1, 1, col); R(x, i + 1, j + 1, 1, 1, E.green3); }
      continue;
    }
    const s = sprite(16, 20, (t) => (k % 3 ? oak(t, 8, 20, 7) : pine(t, 8, 20, 17)));
    if (s) x.drawImage(s, Math.round(i - 9), Math.round(j - 21));
  }
}
