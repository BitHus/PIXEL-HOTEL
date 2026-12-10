// AD2 SMALLER FIRST START (audit 9 Dec): the PixiJS-free half of styleArt.ts. Floor and wall styles painted on a canvas (placeholder
// art, step 7) and the small preview for the catalog, stalls and room panel (the 3D page needs only this; styleArt.ts wraps the canvases
// in PixiJS textures for the 2D room). Floors are seamless 64x64; walls a 64 px piece of the wall band that repeats sideways.

import { FLOOR_TEXTURE_SIZE, PALETTE, WALL_BAND } from '@pixel-hotel/shared';
import { BARE_WALL_COLOR, BARE_WALL_EDGE, BORDER_COLOR, createBareFloorCanvas } from './bareStyles.ts';
import { desaturate, shade } from './colors.ts';
import { spriteUrlOf } from './spriteLookup.ts';

type Paint = (ctx: CanvasRenderingContext2D, size: number) => void;

const rect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void => {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
};

const FLOORS: Record<string, Paint> = {
  wood_planks: (ctx, n) => {
    const base = PALETTE[4];
    const rows = 4;
    const h = n / rows;
    for (let r = 0; r < rows; r++) {
      rect(ctx, 0, r * h, n, h, shade(base, r % 2 ? 0.95 : 1.02));
      rect(ctx, 0, r * h + h - 1, n, 1, shade(base, 0.62));
      // Plank ends, staggered per row (all inside the tile, so it repeats).
      const off = (r * 24) % n;
      rect(ctx, off, r * h, 1, h - 1, shade(base, 0.62));
      rect(ctx, (off + 40) % n, r * h + 5, 6, 1, shade(base, 0.85));
      rect(ctx, (off + 12) % n, r * h + 10, 4, 1, shade(base, 1.1));
    }
  },
  stone_tiles: (ctx, n) => {
    const base = desaturate(PALETTE[3], 0.65);
    const t = n / 2;
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        rect(ctx, x * t, y * t, t, t, shade(base, (x + y) % 2 ? 0.92 : 1));
        rect(ctx, x * t, y * t, t, 1, shade(base, 1.12));
        rect(ctx, x * t, y * t, 1, t, shade(base, 1.08));
        rect(ctx, x * t, y * t + t - 1, t, 1, shade(base, 0.6));
        rect(ctx, x * t + t - 1, y * t, 1, t, shade(base, 0.6));
      }
    }
    rect(ctx, 9, 13, 3, 1, shade(base, 0.8));
    rect(ctx, 44, 40, 2, 2, shade(base, 0.82));
  },
  red_carpet: (ctx, n) => {
    const base = PALETTE[7];
    rect(ctx, 0, 0, n, n, base);
    const dot = shade(base, 0.8);
    for (let y = 0; y < n; y += 16) {
      for (let x = 0; x < n; x += 16) {
        const o = (y / 16) % 2 ? 8 : 0;
        rect(ctx, (x + o + 7) % n, y + 6, 2, 4, dot);
        rect(ctx, (x + o + 6) % n, y + 7, 4, 2, dot);
      }
    }
    rect(ctx, 0, 0, n, 1, shade(base, 1.08));
  },
  // The lake floor (step 9f, crafted): pale pebbles and a few shells on sand, seamless.
  lake_pebbles: (ctx, n) => {
    const sand = PALETTE[2];
    rect(ctx, 0, 0, n, n, shade(sand, 0.96));
    const pebbles: [number, number, number, number][] = [[4, 6, 6, 4], [22, 3, 5, 3], [40, 10, 7, 4], [54, 4, 5, 4], [10, 22, 5, 4], [30, 26, 7, 4], [48, 30, 6, 4], [4, 42, 7, 4], [24, 46, 5, 3], [38, 52, 6, 4], [54, 48, 6, 4], [14, 58, 5, 3]];
    pebbles.forEach(([x, y, w, h], i) => {
      const c = i % 3 === 0 ? PALETTE[20] : i % 3 === 1 ? PALETTE[3] : PALETTE[21];
      rect(ctx, x, y, w, h, shade(c, 0.78));
      rect(ctx, x, y, w - 1, h - 1, c);
      rect(ctx, x + 1, y, 2, 1, shade(c, 1.15));
    });
    rect(ctx, 33, 40, 3, 2, PALETTE[29]);
    rect(ctx, 9, 36, 2, 2, PALETTE[29]);
  },
  // The farm's ground (step 9b): soft green with tufts and a few flowers, seamless.
  grass: (ctx, n) => {
    const base = PALETTE[13];
    rect(ctx, 0, 0, n, n, base);
    const tufts: [number, number][] = [[5, 7], [22, 3], [41, 12], [57, 25], [12, 30], [33, 37], [50, 49], [8, 52], [27, 58], [44, 61]];
    for (const [x, y] of tufts) {
      rect(ctx, x, y, 1, 2, shade(base, 1.25));
      rect(ctx, x + 2, y - 1, 1, 3, shade(base, 1.25));
      rect(ctx, x + 1, y + 2, 3, 1, shade(base, 0.8));
    }
    for (const [x, y] of [[17, 18], [53, 6], [38, 50]] as const) rect(ctx, x, y, 1, 1, PALETTE[11]);
    rect(ctx, 30, 22, 2, 1, shade(base, 0.85));
  },
  // Tilled soil (step BG6): brown with furrows and a few pebbles, seamless. Seeds grow here.
  soil: (ctx, n) => {
    const base = PALETTE[5];
    rect(ctx, 0, 0, n, n, base);
    for (let y = 4; y < n; y += 16) {
      rect(ctx, 0, y, n, 3, shade(base, 0.72));
      rect(ctx, 0, y + 3, n, 1, shade(base, 1.22));
    }
    for (const [x, y] of [[6, 11], [21, 25], [40, 9], [55, 41], [13, 52], [33, 36], [47, 58]] as const) {
      rect(ctx, x, y, 2, 1, shade(base, 1.3));
      rect(ctx, x + 1, y + 1, 1, 1, shade(base, 0.8));
    }
  },
};

const WALLS: Record<string, Paint> = {
  // The farm's back band (step 9b): a hedge with a wooden fence in front of it.
  hedge: (ctx, n) => {
    const leaf = PALETTE[14];
    rect(ctx, 0, 0, n, WALL_BAND, shade(PALETTE[15], 1));
    rect(ctx, 0, 6, n, WALL_BAND - 6, leaf);
    for (let x = 0; x < n; x += 8) {
      rect(ctx, x + 1, 4 + ((x / 8) % 2) * 2, 6, 3, leaf);
      rect(ctx, x + 2, 8 + ((x / 8) % 3) * 9, 3, 2, shade(leaf, 1.3));
      rect(ctx, x + 5, 14 + ((x / 8) % 2) * 11, 2, 2, shade(leaf, 0.75));
    }
    // The fence: two rails and posts every 32 px.
    const wood = PALETTE[4];
    rect(ctx, 0, WALL_BAND - 26, n, 3, wood);
    rect(ctx, 0, WALL_BAND - 17, n, 3, wood);
    rect(ctx, 0, WALL_BAND - 23, n, 1, shade(wood, 0.65));
    rect(ctx, 0, WALL_BAND - 14, n, 1, shade(wood, 0.65));
    for (let x = 4; x < n; x += 32) {
      rect(ctx, x, WALL_BAND - 32, 4, 26, shade(wood, 1.05));
      rect(ctx, x + 3, WALL_BAND - 32, 1, 26, shade(wood, 0.65));
    }
  },
  // The lake wall (step 9f, crafted): standing reeds on a pale wooden fence.
  reed_wall: (ctx, n) => {
    const base = shade(PALETTE[3], 0.9);
    rect(ctx, 0, 0, n, WALL_BAND, base);
    for (let x = 0; x < n; x += 4) {
      const h = 22 + ((x * 7) % 18);
      rect(ctx, x, WALL_BAND - h - 6, 2, h, shade(PALETTE[12], 0.85 + ((x / 4) % 3) * 0.1));
      rect(ctx, x + 2, WALL_BAND - h - 2, 1, h - 6, shade(PALETTE[13], 0.9));
    }
    rect(ctx, 0, WALL_BAND - 14, n, 3, PALETTE[31]);
    rect(ctx, 0, WALL_BAND - 11, n, 1, shade(PALETTE[31], 0.65));
    rect(ctx, 0, WALL_BAND - 10, n, 10, PALETTE[5]);
    rect(ctx, 0, WALL_BAND - 10, n, 1, PALETTE[4]);
  },
  plaster: (ctx, n) => {
    const base = shade(PALETTE[2], 0.92);
    rect(ctx, 0, 0, n, WALL_BAND, base);
    for (const [x, y] of [[7, 9], [30, 22], [51, 14], [18, 38], [44, 33]] as const) rect(ctx, x, y, 2, 1, shade(base, 0.9));
    // Wooden skirting board.
    rect(ctx, 0, WALL_BAND - 12, n, 8, PALETTE[5]);
    rect(ctx, 0, WALL_BAND - 12, n, 1, PALETTE[4]);
  },
  wood_panels: (ctx, n) => {
    const base = PALETTE[5];
    rect(ctx, 0, 0, n, WALL_BAND, base);
    for (let x = 0; x < n; x += 16) {
      rect(ctx, x, 0, 1, WALL_BAND, shade(base, 0.7));
      rect(ctx, x + 1, 0, 1, WALL_BAND, shade(base, 1.18));
      rect(ctx, x + 5, 14, 6, 1, shade(base, 0.85));
    }
    rect(ctx, 0, 20, n, 2, PALETTE[4]);
  },
  brick: (ctx, n) => {
    const mortar = desaturate(PALETTE[3], 0.5);
    rect(ctx, 0, 0, n, WALL_BAND, mortar);
    const bh = 8;
    for (let r = 0; r * bh < WALL_BAND; r++) {
      const off = r % 2 ? 8 : 0;
      for (let x = -16; x < n; x += 16) {
        const c = shade(PALETTE[0], 0.85 + ((r * 7 + x) % 3) * 0.07);
        const x0 = Math.max(0, x + off);
        const x1 = Math.min(n, x + off + 15);
        if (x1 > x0) rect(ctx, x0, r * bh, x1 - x0, bh - 1, c);
      }
    }
  },
};

function paintCanvas(w: number, h: number, paint: Paint): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas not available');
  paint(ctx, w);
  return canvas;
}

const floorCache = new Map<string, HTMLCanvasElement>();
const wallCache = new Map<string, HTMLCanvasElement>();

/** The seamless code-drawn floor of a style on a canvas (unknown styles look bare). */
export function floorCanvas(id: string): HTMLCanvasElement {
  let c = floorCache.get(id);
  if (!c) {
    const paint = FLOORS[id];
    c = paint ? paintCanvas(FLOOR_TEXTURE_SIZE, FLOOR_TEXTURE_SIZE, paint) : createBareFloorCanvas();
    floorCache.set(id, c);
  }
  return c;
}

/** A code-drawn piece of the wall band of a style, repeating sideways, with the dark edge at the bottom. */
export function wallCanvas(id: string): HTMLCanvasElement {
  let c = wallCache.get(id);
  if (!c) {
    const paint = WALLS[id];
    c = paintCanvas(FLOOR_TEXTURE_SIZE, WALL_BAND, (ctx, n) => {
      if (paint) paint(ctx, n);
      else rect(ctx, 0, 0, n, WALL_BAND, BARE_WALL_COLOR);
      rect(ctx, 0, WALL_BAND - BARE_WALL_EDGE, n, BARE_WALL_EDGE, BORDER_COLOR);
    });
    wallCache.set(id, c);
  }
  return c;
}

let previewFallback: ((kind: 'floor' | 'wall', id: string) => string | null) | null = null;
/** MI-4: the 3D page registers its own style painter for previews of styles the 2D painter does not know. */
export function registerStylePreview(fn: (kind: 'floor' | 'wall', id: string) => string | null): void {
  previewFallback = fn;
}

/** A small preview of a style for the catalog and the room panel (data URL): its sprite PNG when the 2D store has one, else the code art. */
export function stylePreviewUrl(kind: 'floor' | 'wall', id: string): string {
  const url = spriteUrlOf(kind === 'floor' ? 'floors' : 'walls', id);
  if (url) return url;
  // MI-4: a style with no 2D painter (the 2D game is frozen) shows its 3D look (three/room/styleLooks.ts registers itself).
  if (!(kind === 'floor' ? FLOORS[id] : WALLS[id]) && previewFallback) {
    const own = previewFallback(kind, id);
    if (own) return own;
  }
  return (kind === 'floor' ? floorCanvas(id) : wallCanvas(id)).toDataURL();
}
