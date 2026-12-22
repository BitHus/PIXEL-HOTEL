// BIG-ALL-8 THE MAPS (docs/PLAN-MAPS-18DEC.md, design sheet docs/art-sheets/maps-18dec option A): the little code-drawn pictures of the
// Map screen: one drawing per place (tavern, castle square, your land, mine, crypt, lake, town park, Grand Hotel), a cloud for a place
// that is not open yet, the 'you are here' doll, a compass, trees, and the parchment board behind them. Endesga 32 only (shared PALETTE),
// a 1 px dark warm outline added by code, light from the top-left, nearest-neighbour scaling (CSS image-rendering: pixelated).
// Drawn lazily on a canvas the first time a picture is asked for and cached as a data URL. No rules, nothing stored.
import { PALETTE } from '@pixel-hotel/shared';

const P = (i: number): string => PALETTE[i] ?? '#ff00ff';
/** Endesga 32 by role (indexes into the shared PALETTE). */
const E = {
  red1: P(0), plum: P(27), plum1: P(24), orange1: P(1), parch: P(2), tan: P(3), brown1: P(4), brown2: P(5), ink: P(6), wine: P(7), red: P(8), orange: P(9), gold: P(10),
  yellow: P(11), green: P(12), green2: P(13), green3: P(14), blue2: P(16), blue: P(17), cyan: P(18), white: P(19), grey1: P(20), grey2: P(21),
  grey3: P(22), grey4: P(23), black: P(25), rose: P(29), skin: P(30), skin2: P(31),
};

export type MapArt = 'tavern' | 'square' | 'land' | 'mine' | 'crypt' | 'lake' | 'park' | 'woods' | 'hotel' | 'cloud' | 'doll' | 'compass' | 'fountain' | 'tree' | 'pine';

type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  if (!x) return null;
  x.imageSmoothingEnabled = false;
  return [c, x];
}
const R = (x: Ctx, X: number, Y: number, W: number, H: number, col: string): void => {
  x.fillStyle = col;
  x.fillRect(Math.round(X), Math.round(Y), Math.round(W), Math.round(H));
};
/** A filled pixel ellipse (rows of whole pixels). */
function ell(x: Ctx, cx: number, cy: number, rx: number, ry: number, col: string): void {
  x.fillStyle = col;
  for (let y = -ry; y <= ry; y++) {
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
/** One sprite: a w x h drawing with room for its outline and a flag pole above (5 px). */
function sprite(w: number, h: number, draw: (x: Ctx) => void, lined = true): HTMLCanvasElement | null {
  const made = canvas(w + 2, h + 6);
  if (!made) return null;
  const [c, x] = made;
  x.translate(1, 5);
  draw(x);
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (lined) outline(c, x);
  return c;
}

const DRAW: Record<MapArt, () => HTMLCanvasElement | null> = {
  tavern: () => sprite(22, 20, (x) => {
    R(x, 14, 0, 3, 5, E.grey3); R(x, 14, 0, 1, 5, E.grey2);
    for (let i = 0; i < 8; i++) R(x, 7 - i, 2 + i, 8 + 2 * i, 1, i < 3 ? E.plum : E.plum1);
    R(x, 0, 10, 22, 1, E.ink); R(x, 20, 11, 1, 6, E.red);
    R(x, 2, 11, 18, 9, E.brown1); R(x, 2, 11, 2, 9, E.orange1); R(x, 2, 14, 18, 1, E.brown2); R(x, 2, 17, 18, 1, E.brown2);
    R(x, 9, 15, 4, 5, E.brown2); R(x, 4, 12, 4, 3, E.gold); R(x, 14, 12, 4, 3, E.gold); R(x, 4, 12, 1, 1, E.yellow); R(x, 14, 12, 1, 1, E.yellow);
  }),
  square: () => sprite(24, 20, (x) => {
    const T = (X: number, Y: number, h: number): void => { R(x, X, Y, 6, h, E.grey1); R(x, X + 4, Y, 2, h, E.grey2); R(x, X, Y - 2, 2, 2, E.grey1); R(x, X + 4, Y - 2, 2, 2, E.grey2); };
    R(x, 3, 9, 18, 11, E.grey2); R(x, 3, 9, 18, 2, E.grey1); T(0, 6, 14); T(18, 6, 14); T(9, 2, 18);
    R(x, 11, -4, 1, 4, E.ink); R(x, 12, -4, 4, 2, E.red);
    R(x, 10, 14, 4, 6, E.black); R(x, 11, 7, 2, 2, E.black); R(x, 2, 9, 2, 2, E.black); R(x, 20, 9, 2, 2, E.black);
  }),
  land: () => sprite(24, 18, (x) => {
    ell(x, 12, 10, 11, 7, E.green2); ell(x, 11, 9, 10, 6, E.green);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { R(x, 3 + k * 3, 7 + r * 3, 2, 1, E.green3); R(x, 3 + k * 3, 6 + r * 3, 1, 1, E.yellow); }
    R(x, 14, 4, 4, 4, E.brown1); R(x, 14, 4, 4, 1, E.tan); R(x, 14, 8, 4, 4, E.grey2); R(x, 14, 8, 4, 1, E.grey1); R(x, 18, 8, 4, 4, E.green2); R(x, 18, 8, 4, 1, E.green);
    for (let k = 1; k < 23; k += 4) R(x, k, 14, 1, 4, E.brown2);
    R(x, 0, 15, 24, 1, E.brown1);
  }),
  mine: () => sprite(24, 20, (x) => {
    for (let y = 0; y < 20; y++) {
      const s = Math.min(12, 2 + y * 0.62);
      R(x, 12 - s, y, 2 * s, 1, y < 4 ? E.white : y < 9 ? E.grey2 : E.grey3);
      R(x, 12 - s, y, Math.max(1, s * 0.6), 1, y < 4 ? E.white : E.grey1);
    }
    R(x, 8, 11, 8, 9, E.brown1); R(x, 9, 12, 6, 8, E.black); R(x, 15, 16, 7, 4, E.brown2); R(x, 16, 15, 5, 2, E.orange);
  }),
  crypt: () => sprite(22, 18, (x) => {
    R(x, 4, 4, 14, 14, E.grey3); R(x, 4, 4, 3, 14, E.grey2);
    for (let i = 0; i < 4; i++) R(x, 3 + i, 4 - i, 16 - 2 * i, 1, E.grey4);
    R(x, 8, 9, 6, 9, E.black); R(x, 9, 10, 4, 8, E.blue2); R(x, 10, 11, 2, 7, E.cyan); R(x, 0, 12, 3, 6, E.grey2); R(x, 19, 13, 3, 5, E.grey2);
  }),
  lake: () => sprite(26, 16, (x) => {
    ell(x, 12, 8, 12, 7, E.blue2); ell(x, 12, 8, 11, 6, E.blue);
    R(x, 6, 6, 3, 1, E.white); R(x, 14, 10, 4, 1, E.cyan); R(x, 18, 4, 8, 2, E.brown1); R(x, 19, 6, 1, 2, E.brown2); R(x, 24, 6, 1, 2, E.brown2);
  }),
  park: () => sprite(24, 18, (x) => {
    const tree = (X: number, Y: number, r: number): void => { R(x, X, Y, 2, 5, E.brown2); ell(x, X + 1, Y - r + 1, r, r, E.green2); ell(x, X, Y - r, r - 1, r - 1, E.green); };
    ell(x, 12, 14, 12, 4, E.green2);
    ell(x, 17, 15, 5, 2, E.blue);
    tree(5, 12, 5); tree(19, 10, 4); tree(11, 8, 4);
    R(x, 6, 15, 7, 1, E.brown1); R(x, 6, 16, 1, 2, E.brown2); R(x, 12, 16, 1, 2, E.brown2);
  }),
  // R22-PLACE: three spruces and a round oak, a path to a little stone bridge over the river.
  woods: () => sprite(26, 20, (x) => {
    const pine = (X: number, Y: number): void => {
      R(x, X, Y, 2, 3, E.brown2);
      for (let k = 0; k < 9; k++) { const s = 1 + (k % 3) + Math.floor(k / 3); R(x, X + 1 - s, Y - 9 + k, 2 * s, 1, E.green3); R(x, X + 1 - s, Y - 9 + k, s, 1, E.green2); }
    };
    ell(x, 12, 14, 12, 5, E.green2); ell(x, 11, 13, 10, 4, E.green);
    pine(4, 9); pine(12, 7); R(x, 20, 7, 2, 4, E.brown2); ell(x, 21, 4, 4, 4, E.green3); ell(x, 20, 3, 3, 3, E.green2);
    R(x, 1, 13, 24, 3, E.blue); R(x, 3, 14, 3, 1, E.white); R(x, 19, 14, 3, 1, E.cyan);
    R(x, 11, 12, 5, 5, E.grey1); R(x, 11, 12, 1, 5, E.grey2); R(x, 15, 12, 1, 5, E.grey3); R(x, 12, 17, 4, 2, E.tan); R(x, 12, 10, 3, 2, E.tan);
    pine(7, 15);
  }),
  hotel: () => sprite(20, 24, (x) => {
    R(x, 1, 6, 18, 18, E.skin); R(x, 1, 6, 3, 18, E.parch);
    for (let i = 0; i < 5; i++) R(x, i, 6 - i, 20 - 2 * i, 1, E.grey3);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) R(x, 3 + k * 4, 9 + r * 4, 2, 2, (r + k) % 3 ? E.gold : E.blue2);
    R(x, 8, 19, 4, 5, E.wine); R(x, 9, -4, 1, 4, E.ink); R(x, 10, -4, 3, 2, E.blue);
  }),
  cloud: () => sprite(30, 16, (x) => {
    ell(x, 8, 10, 7, 5, E.grey1); ell(x, 18, 8, 9, 7, E.grey1); ell(x, 24, 11, 5, 4, E.grey1); ell(x, 17, 6, 8, 5, E.white); ell(x, 8, 9, 5, 3, E.white);
  }),
  doll: () => sprite(10, 16, (x) => {
    R(x, 1, 0, 8, 7, E.skin); R(x, 2, -1, 6, 1, E.skin); R(x, 1, 0, 8, 1, E.parch); R(x, 3, 3, 1, 2, E.ink); R(x, 6, 3, 1, 2, E.ink);
    R(x, 1, 8, 8, 5, E.blue); R(x, 1, 8, 2, 5, E.cyan); R(x, 0, 9, 1, 3, E.skin); R(x, 9, 9, 1, 3, E.skin); R(x, 2, 13, 2, 3, E.brown2); R(x, 6, 13, 2, 3, E.brown2);
  }),
  compass: () => sprite(15, 15, (x) => {
    R(x, 7, 0, 1, 15, E.brown2); R(x, 0, 7, 15, 1, E.brown2); R(x, 6, 1, 3, 6, E.red); R(x, 6, 8, 3, 6, E.ink); R(x, 6, 6, 3, 3, E.gold);
  }, false),
  fountain: () => sprite(22, 16, (x) => {
    ell(x, 11, 11, 11, 5, E.grey3); ell(x, 11, 10, 10, 4, E.grey1); ell(x, 11, 10, 8, 3, E.blue); R(x, 6, 9, 3, 1, E.white);
    R(x, 9, 2, 4, 8, E.grey2); R(x, 9, 2, 1, 8, E.grey1); R(x, 10, -2, 2, 4, E.cyan);
  }),
  tree: () => sprite(8, 10, (x) => { R(x, 3, 6, 2, 4, E.brown2); ell(x, 4, 4, 4, 4, E.green2); ell(x, 3, 3, 3, 3, E.green); }),
  pine: () => sprite(7, 10, (x) => { for (let i = 0; i < 7; i++) R(x, 3 - (i >> 1), i, 1 + 2 * (i >> 1), 1, i < 2 ? E.green : E.green2); R(x, 3, 7, 1, 3, E.brown2); }),
};

const canvases = new Map<MapArt, HTMLCanvasElement | null>();
const urls = new Map<MapArt, string>();

function art(id: MapArt): HTMLCanvasElement | null {
  if (!canvases.has(id)) {
    let c: HTMLCanvasElement | null = null;
    try { c = DRAW[id](); } catch { c = null; } // no 2D canvas (tests): no picture
    canvases.set(id, c);
  }
  return canvases.get(id) ?? null;
}

/** The drawing's size in art px (0 x 0 without a canvas). */
export function mapArtSize(id: MapArt): { w: number; h: number } {
  const c = art(id);
  return c ? { w: c.width, h: c.height } : { w: 0, h: 0 };
}

/** An <img> of the drawing at `scale` css px per art px (crisp: .map-px = image-rendering pixelated). Empty img without a canvas. */
export function mapArtImg(id: MapArt, scale: number, cls = ''): HTMLImageElement {
  const img = document.createElement('img');
  img.className = `map-px ${cls}`.trim();
  img.alt = '';
  img.draggable = false;
  img.setAttribute('aria-hidden', 'true');
  const c = art(id);
  if (!c) return img;
  let url = urls.get(id);
  if (!url) {
    try { url = c.toDataURL('image/png'); } catch { url = ''; }
    urls.set(id, url);
  }
  if (url) img.src = url;
  img.width = c.width * scale;
  img.height = c.height * scale;
  return img;
}

const hash = (i: number, j: number): number => {
  let h = (i * 374761393 + j * 668265263) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

/** Paints the parchment, a scatter of trees (kept clear of `keep` points, art px), the compass and the dotted roads on a board canvas. */
export function paintWorldBoard(c: HTMLCanvasElement, W: number, H: number, keep: readonly { x: number; y: number }[], roads: readonly [number, number, number, number][]): void {
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  if (!x) return;
  x.imageSmoothingEnabled = false;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const d = Math.max(Math.abs(i / W - 0.5), Math.abs(j / H - 0.5)) * 2;
      const h = hash(i, j);
      let col = E.parch;
      if (d > 0.94 + h * 0.04) col = E.tan;
      else if ((d > 0.88 + h * 0.08 && h > 0.5) || h > 0.992) col = E.skin;
      if (col !== E.parch) R(x, i, j, 1, 1, col);
    }
  }
  // The parchment fill underneath (one rect, then the speckles above it: cheaper than a rect per pixel).
  x.globalCompositeOperation = 'destination-over';
  R(x, 0, 0, W, H, E.parch);
  x.globalCompositeOperation = 'source-over';
  // Dotted roads between the places (brown, 2 of every 4 px).
  x.fillStyle = E.brown2;
  for (const [ax, ay, bx, by] of roads) {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay)) || 1;
    for (let k = 0; k <= n; k++) {
      if (k % 4 > 1) continue;
      const t = k / n;
      x.fillRect(Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t), 1, 1);
    }
  }
  const put = (id: MapArt, cx: number, by: number): void => {
    const s = art(id);
    if (s) x.drawImage(s, Math.round(cx - s.width / 2), Math.round(by - s.height));
  };
  // Trees: a fixed scatter (by their foot point), never on a place's drawing, its doll or the word under it.
  const clear = (i: number, j: number): boolean => keep.every((p) => Math.abs(p.x - i) > 34 || j < p.y - 14 || j > p.y + 40);
  for (let k = 0; k < 90; k++) {
    const i = 6 + hash(k, 1) * (W - 12);
    const j = 14 + hash(k, 2) * (H - 18);
    if (clear(i, j) && !(i < 24 && j < 30)) put(k % 3 ? 'tree' : 'pine', i, j);
  }
  put('compass', 12, 22);
}
