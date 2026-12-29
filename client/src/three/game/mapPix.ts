// MAPS 24 DEC: the pixel brushes both maps share (game/mapArt.ts World page, square/townArt.ts Town page): Endesga 32 by role, whole-pixel
// shapes, a dark warm outline added by code, and the little buildings and trees. Light from the top-left. Drawing only, no rules.
import { PALETTE } from '@pixel-hotel/shared';

const P = (i: number): string => PALETTE[i] ?? '#ff00ff';
export const E = {
  rust: P(0), plum: P(27), plum1: P(24), orange1: P(1), parch: P(2), tan: P(3), brown1: P(4), brown2: P(5), ink: P(6), wine: P(7), red: P(8), orange: P(9), gold: P(10),
  yellow: P(11), green: P(12), green2: P(13), green3: P(14), green4: P(15), blue2: P(16), blue: P(17), cyan: P(18), white: P(19), grey1: P(20), grey2: P(21),
  grey3: P(22), grey4: P(23), black: P(25), rose: P(29), skin: P(30), skin2: P(31),
};
export type Ctx = CanvasRenderingContext2D;
/** Light, middle, dark. */
export type Tones = readonly [string, string, string];

export const ROOFS = {
  crimson: [E.red, E.wine, E.ink], red: [E.orange, E.red, E.wine], rust: [E.orange, E.rust, E.brown2], slate: [E.grey2, E.grey3, E.grey4],
  moss: [E.green3, E.green4, E.black], brick: [E.rust, E.brown2, E.ink], brown: [E.brown1, E.brown2, E.ink],
  thatch: [E.gold, E.tan, E.brown1], shingle: [E.brown1, E.brown2, E.ink], dusk: [E.grey3, E.grey4, E.black], navy: [E.blue, E.blue2, E.grey4], plum: [E.plum, E.plum1, E.ink],
} satisfies Record<string, Tones>;

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (!x) return null;
  x.imageSmoothingEnabled = false;
  return [c, x];
}
export const R = (x: Ctx, X: number, Y: number, W: number, H: number, col: string): void => {
  x.fillStyle = col;
  x.fillRect(Math.round(X), Math.round(Y), Math.round(W), Math.round(H));
};
/** A filled pixel ellipse (rows of whole pixels). */
export function ell(x: Ctx, cx: number, cy: number, rx: number, ry: number, col: string): void {
  x.fillStyle = col;
  for (let y = -Math.round(ry); y <= ry; y++) {
    const s = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.01))));
    x.fillRect(Math.round(cx - s), Math.round(cy + y), 2 * s + 1, 1);
  }
}
/** The 1 px dark warm outline round every opaque pixel. */
function outline(c: HTMLCanvasElement, x: Ctx): void {
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const W = c.width;
  const H = c.height;
  const op = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < W && j < H && (d[(j * W + i) * 4 + 3] ?? 0) > 0;
  x.fillStyle = E.ink;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!op(i, j) && (op(i - 1, j) || op(i + 1, j) || op(i, j - 1) || op(i, j + 1))) x.fillRect(i, j, 1, 1);
}
/** One sprite: a w x h drawing with room for its outline and `head` px above it (flags, smoke). */
export function sprite(w: number, h: number, draw: (x: Ctx) => void, head = 0): HTMLCanvasElement | null {
  const made = canvas(w + 2, h + 2 + head);
  if (!made) return null;
  const [c, x] = made;
  x.translate(1, 1 + head);
  draw(x);
  x.setTransform(1, 0, 0, 1, 0, 0);
  outline(c, x);
  return c;
}

/** A fixed noise value 0..1 for a pixel. */
export const hash = (i: number, j: number): number => {
  let h = (i * 374761393 + j * 668265263) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
/** Distance from p to a bent line. */
export function lineDist(px: number, py: number, pts: readonly (readonly [number, number])[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[i + 1]!;
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + dx * t - px, ay + dy * t - py));
  }
  return best;
}
/** Writes one pixel of an ImageData. */
export function setPx(d: Uint8ClampedArray, i: number, hex: string): void {
  const n = Number.parseInt(hex.slice(1), 16);
  d[i] = n >> 16;
  d[i + 1] = (n >> 8) & 255;
  d[i + 2] = n & 255;
  d[i + 3] = 255;
}

/** A tiled roof: `h` rows from (X, Y), the top row `slope` px narrower on both sides. */
export function roof(x: Ctx, X: number, Y: number, w: number, h: number, slope: number, [li, mid, dk]: Tones): void {
  for (let r = 0; r < h; r++) {
    const s = Math.round(slope * (1 - r / Math.max(1, h - 1)));
    R(x, X + s, Y + r, w - 2 * s, 1, r % 3 === 2 ? dk : mid);
    if (r % 3 === 2) continue;
    for (let i = X + s; i < X + w - s; i++) {
      if (r % 3 === 1 && (i + (((r / 3) | 0) % 2) * 2) % 4 === 0) R(x, i, Y + r, 1, 1, dk);
      else if (hash(i, r + w) > 0.72 || i < X + s + 2) R(x, i, Y + r, 1, 1, li);
    }
  }
  R(x, X + slope, Y, w - 2 * slope, 1, li);
}
/** A lit window with its frame. */
export function win(x: Ctx, X: number, Y: number, w = 4, h = 4): void {
  R(x, X - 1, Y - 1, w + 2, h + 2, E.brown2);
  R(x, X, Y, w, h, E.gold);
  R(x, X, Y, w - 1, 1, E.yellow);
  if (w > 3) R(x, X + (w >> 1), Y, 1, h, E.brown2);
}
/** A plaster wall with its timber frame. */
export function wall(x: Ctx, X: number, Y: number, w: number, h: number): void {
  R(x, X, Y, w, h, E.parch);
  R(x, X, Y, w, 1, E.tan);
  R(x, X + w - 3, Y, 2, h, E.skin);
  R(x, X, Y, 1, h, E.brown2);
  R(x, X + w - 1, Y, 1, h, E.brown2);
  R(x, X, Y + h - 1, w, 1, E.grey2);
}
/** A gable (a triangle of wall under two roof edges) with its point at (X, Y), `h` rows. */
export function gable(x: Ctx, X: number, Y: number, h: number, [li, , dk]: Tones): void {
  for (let r = 0; r < h; r++) {
    R(x, X - r, Y + r, 2 * r + 1, 1, E.parch);
    R(x, X - r - 1, Y + r, 2, 1, li);
    R(x, X + r, Y + r, 2, 1, dk);
  }
}
export function door(x: Ctx, X: number, Y: number, w: number, h: number): void {
  R(x, X, Y, w, h, E.brown2);
  R(x, X, Y, 1, h, E.brown1);
  R(x, X + 1, Y, w - 2, 1, E.brown1);
  R(x, X + w - 2, Y + (h >> 1), 1, 1, E.gold);
}
/** A round tree crown from a few clumps, three greens, light on the top left. */
export function crown(x: Ctx, cx: number, cy: number, r: number, [li, mid, dk]: Tones = [E.green, E.green2, E.green3]): void {
  const k = Math.max(1, Math.round(r * 0.55));
  for (const [dx, dy] of [[-0.55, 0.25], [0.55, 0.25], [0, -0.25]] as const) ell(x, cx + dx * r, cy + dy * r + 1, k + 1, k, dk);
  for (const [dx, dy] of [[-0.55, 0.1], [0.5, 0.1], [0, -0.35]] as const) ell(x, cx + dx * r, cy + dy * r, k, Math.max(1, k - 1), mid);
  for (let i = 0; i < r * 4; i++) {
    const a = hash(i, r) * 6.3;
    const d = hash(r, i) * r * 0.7;
    R(x, cx - r * 0.25 + Math.cos(a) * d, cy - r * 0.3 + Math.sin(a) * d * 0.7, 2, 1, li);
  }
}
export function oak(x: Ctx, cx: number, foot: number, r: number, tones?: Tones): void {
  const t = Math.max(1, Math.round(r / 4));
  R(x, cx - t, foot - r, 2 * t, r, E.brown2);
  R(x, cx - t, foot - r, 1, r, E.brown1);
  crown(x, cx, foot - Math.round(r * 1.5), r, tones);
}
export function pine(x: Ctx, cx: number, foot: number, h: number, snow = false): void {
  R(x, cx - 1, foot - 2, 2, 2, E.brown2);
  const rows = h - 2;
  for (let r = 0; r < rows; r++) {
    const s = Math.round(((r % 4) / 4 + r / 4) * 0.62 * (18 / Math.max(18, h)) * 1.3) + (r > 0 ? 1 : 0);
    const y = foot - 2 - rows + r;
    R(x, cx - s, y, 2 * s + 1, 1, r % 4 === 3 ? E.green4 : E.green3);
    R(x, cx - s, y, Math.max(1, s), 1, snow && r % 4 < 2 ? E.white : r % 4 === 3 ? E.green3 : E.green2);
  }
}
/** A striped awning over a counter. */
export function booth(x: Ctx, X: number, Y: number, w: number, h: number, col: string, dark: string): void {
  const top = Math.round(h * 0.45);
  R(x, X + 1, Y + top, w - 2, h - top, E.ink);
  for (let i = 0; i < w; i++) {
    const pale = (i >> 2) % 2 === 1;
    const s = i < 2 || i >= w - 2 ? 1 : 0;
    R(x, X + i, Y + s, 1, top - s, pale ? E.parch : col);
    R(x, X + i, Y + top, 1, pale ? 1 : 2, pale ? E.tan : dark);
  }
  R(x, X, Y + h - 5, w, 5, E.brown1);
  R(x, X, Y + h - 5, w, 1, E.tan);
  for (let i = 3; i < w; i += 4) R(x, X + i, Y + h - 4, 1, 4, E.brown2);
}
