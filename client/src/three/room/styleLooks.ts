// 3D floor and wall STYLES: style id -> pattern + palette colours (styleLooks.json), drawn as small pixel textures.
// One cached material per look, so a room costs one draw call per floor style in use. No game rules here.
import * as THREE from 'three';
import { isPaletteName, type PaletteName, type RoomKind } from '@pixel-hotel/shared';
import { registerStylePreview } from '../../render/stylePaint.ts';
import { BODY, cobbleField, coursesField, type FieldTone, flagsField, GAP, grassField, herringboneField, paintField, panelsField, planksField, plasterField, sandField, tilesField, trueHex, turned } from '../fx/surfaceTiles.ts';
import { hex, pixelTexture } from '../kit.ts';
import data from './styleLooks.json';

export const FLOOR_PATTERNS = ['planks', 'tiles', 'carpet', 'flagstones', 'grass', 'soil', 'pebbles', 'basket', 'checker', 'rush', 'slate', 'glaze', 'pavers', 'quarry', 'boards', 'herringbone', 'parquet', 'hearthstone', 'hallstone'] as const;
export const WALL_PATTERNS = ['plaster', 'panels', 'brick', 'bone', 'hedge', 'reed', 'stone', 'batten', 'fieldstone', 'wainscot', 'ivy', 'copper', 'nightsky', 'bakery'] as const;

/**
 * MI-4 CALM FLOORS (owner: loud repeating floors are disliked): these floor patterns paint ONE BIG 256 px texture that covers 8 x 8 cells
 * (texture repeat 1/4 on the 2-cell floor UVs, still 32 px per cell), every plank, tile and stone with its own quiet tone, so the eye
 * finds no 2-cell rhythm. Contrast stays low (tones within about +-6%).
 */
export const BIG_FLOORS: readonly string[] = ['planks', 'flagstones', 'tiles', 'carpet', 'grass', 'soil', 'pebbles', 'basket', 'checker', 'rush', 'slate', 'glaze', 'pavers', 'quarry', 'boards', 'herringbone', 'parquet', 'hearthstone', 'hallstone'];
/** SURFACES 24 DEC: these walls are laid in WORLD size over 4 x 4 units (128 px), so nothing is stretched and no cell repeats its neighbour
 * (world.ts wallUv). The others are drawn once per wall piece, foot to top. */
export const WORLD_WALLS: readonly string[] = ['plaster', 'panels', 'brick', 'fieldstone', 'hedge', 'batten', 'ivy'];
export const WALL_SPAN = 4;
const BIG = 256;
export type StyleKind = 'floor' | 'wall';

export interface StyleLook {
  pattern: string;
  colors: [PaletteName, PaletteName, PaletteName];
}

const table = data as unknown as {
  floor: Record<string, StyleLook>;
  wall: Record<string, StyleLook>;
  kindBare: Partial<Record<RoomKind, { floor: StyleLook; wall: StyleLook }>>;
};

/** Keyword fallback for a style id without a line (a new style still gets a sensible look). */
const KEYWORDS: [RegExp, StyleKind, StyleLook][] = [
  [/carpet|rug/, 'floor', { pattern: 'carpet', colors: ['plum', 'magenta', 'gold'] }],
  [/flag|crypt|cobble/, 'floor', { pattern: 'flagstones', colors: ['slate', 'dusk', 'night'] }],
  [/tile|marble|stone/, 'floor', { pattern: 'tiles', colors: ['silver', 'steel', 'slate'] }],
  [/grass|moss/, 'floor', { pattern: 'grass', colors: ['green', 'forest', 'lime'] }],
  [/soil|dirt|mud/, 'floor', { pattern: 'soil', colors: ['walnut', 'rust', 'outline'] }],
  [/pebble|sand|gravel/, 'floor', { pattern: 'pebbles', colors: ['sand', 'silver', 'tan'] }],
  [/brick/, 'wall', { pattern: 'brick', colors: ['rust', 'clay', 'sand'] }],
  [/panel|wood|log/, 'wall', { pattern: 'panels', colors: ['walnut', 'oak', 'outline'] }],
  [/bone|skull/, 'wall', { pattern: 'bone', colors: ['cream', 'slate', 'night'] }],
  [/hedge|leaf|ivy/, 'wall', { pattern: 'hedge', colors: ['forest', 'green', 'lime'] }],
  [/reed|bamboo/, 'wall', { pattern: 'reed', colors: ['lime', 'green', 'tan'] }],
  [/stone|rock|crypt/, 'wall', { pattern: 'stone', colors: ['slate', 'dusk', 'steel'] }],
];

/** The look of a style id; 'bare' depends on the room kind (hotel and cellar have their own interior). */
export function lookFor(kind: StyleKind, id: string, room?: RoomKind): StyleLook {
  if (id === 'bare' && room) {
    const own = table.kindBare[room];
    if (own) return own[kind];
  }
  const line = table[kind][id];
  if (line) return line;
  for (const [re, k, look] of KEYWORDS) if (k === kind && re.test(id)) return look;
  return table[kind].bare!;
}

/** True when the look is valid data (tests). */
export function validLook(kind: StyleKind, l: StyleLook): boolean {
  const pats: readonly string[] = kind === 'floor' ? FLOOR_PATTERNS : WALL_PATTERNS;
  return pats.includes(l.pattern) && l.colors.length === 3 && l.colors.every((c) => isPaletteName(c));
}

/** The style ids with an explicit line (tests). */
export const lookIds = (kind: StyleKind): string[] => Object.keys(table[kind]);

type G = CanvasRenderingContext2D;

function tone(name: PaletteName, k: number): string {
  const c = new THREE.Color(hex(name));
  c.multiplyScalar(k);
  return `#${c.getHexString()}`;
}

/** A colour between two palette names. */
const mixHex = (a: PaletteName, b: PaletteName, t: number): string => `#${new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t).getHexString()}`;
/** The colours of a painted field: the body (`k` of the way to a second colour), its joint, and what light on it leans to. */
const toneOf = (a: PaletteName, line: PaletteName, b: PaletteName, k: number, lit: PaletteName, grey = 0): FieldTone => ({ body: trueHex(mixHex(a, b, k), grey), shade: trueHex(hex(line), grey), lit: trueHex(hex(lit), grey), gap: trueHex(mixHex(line, a, 0.12), grey) });
/** 24 DEC (owner: not too yellow): how much of the palette's own tint a material loses. The candles and the sun bring the warmth, not the tile. */
const GREY = { wood: 0.12, stone: 0.62, lime: 0.26, clay: 0.2, sand: 0.28, leaf: 0.12 } as const;

/** SURFACES 24 DEC: planks, stones, tiles and the outdoor floors are drawn by fx/surfaceTiles.ts (whole pixels, wrap on all sides). */
const PAINT: Record<string, (g: G, rnd: () => number, c: StyleLook['colors'], n: number) => void> = {
  planks(g, _r, [a, line, b], n) {
    // Old oak: wandering grain, a knot here and there, a dark seam (fx/surfaceTiles.ts).
    paintField(g, planksField(n, n, { board: 16, min: 46, seed: 3 }), toneOf(a, line, b, 0.1, 'sand', GREY.wood));
  },
  boards(g, _r, [a, line, b], n) {
    // The tavern's floor: wide old boards that read on a phone: every board its own tone, two-pixel seams, grain and nails.
    // 24 Dec (sheet herberg-leven): oak, calm (the boards differ a little, the seams stay thin), so dolls, rugs and tables stand out on it. The floor is
    // the darkest big surface of the room (plan section 4, value order): in pale honey (#b88a58) it threw the lamps back and lit the whole hall.
    void [a, line, b];
    paintField(g, planksField(n, n, { board: 16, min: 54, gap: 1, seam: 0.5, nails: true, tones: [0.86, 1, 1.1, 0.93, 1.04], seed: 5 }), { body: '#80593f', shade: '#5b4031', lit: '#a67c56', gap: '#3f2a21' });
  },
  herringbone(g, _r, [a, line, b], n) {
    // Herringbone oak: long narrow boards on the diagonal (the Grand Hotel's own floor).
    paintField(g, herringboneField(n), toneOf(a, line, b, 0.12, 'sand', GREY.wood));
  },
  parquet(g, _r, _c, n) {
    // Your own room (world.ts HOME_PARQUET): the same bond in brown oak, its seams soft.
    paintField(g, herringboneField(n), { body: '#94714c', shade: '#76573b', lit: '#b18d62', gap: '#5f4531' });
  },
  tiles(g, _r, [a, b, grout], n) {
    // One tile a cell with soft corners, a lit upper edge and a tone of its own.
    paintField(g, tilesField(n, n, 32, 2), toneOf(a, grout, b, 0.3, 'white', a === 'oak' ? GREY.clay : GREY.stone));
  },
  carpet(g, _r, [base, motif, edge], n) {
    // Woven rug: stepped diamonds with a heart, on a fine weave (every row of knots a hair lighter or darker).
    for (let y = 0; y < n; y++) {
      g.fillStyle = tone(base, y % 4 < 2 ? 1 : 0.94);
      g.fillRect(0, y, n, 1);
    }
    for (let gy = 0; gy < n; gy += 16) for (let gx = (gy / 16) % 2 ? 16 : 0; gx < n; gx += 32) {
      for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
        const d = 2 * Math.floor((Math.abs(dx) + 1) / 2) + 2 * Math.floor((Math.abs(dy) + 1) / 2);
        if (d > 8 || (d > 2 && d < 6)) continue;
        g.fillStyle = d <= 2 ? hex(edge) : hex(motif);
        g.fillRect((gx + dx + n) % n, (gy + dy + n) % n, 1, 1);
      }
    }
  },
  flagstones(g, _r, [a, b, grout], n) {
    // Worn flagstones: uneven rows, hand-cut edges, one flat chisel plane a stone.
    paintField(g, flagsField(n, n, 21, 32, 4), toneOf(a, grout, b, 0.35, 'silver', GREY.stone));
  },
  hearthstone(g, _r, _c, n) {
    // The tavern kitchen: old brown sandstone flags, worn by the cook (24 Dec, owner: medieval and warm). Its own tones: the room's dusk light is
    // lilac, so a neutral grey stone read as the street outside and turned pink under the fire.
    paintField(g, flagsField(n, n, 21, 32, 4), { body: '#9b7d5b', shade: '#775d44', lit: '#b7986f', gap: '#57422f' });
  },
  hallstone(g, _r, _c, n) {
    // The castle's great hall (25 Dec, sheet zaal): the same uneven flags in warm grey, a shade darker than its walls.
    paintField(g, flagsField(n, n, 21, 32, 4), { body: '#969088', shade: '#7e7972', lit: '#aca69e', gap: '#69645d' });
  },
  grass(g, _r, [a, b, c], n) {
    paintField(g, grassField(n, n, Math.round((n * n) / 1300), 2), { ...toneOf(a, b, c, 0.08, 'lime', GREY.leaf), accent: mixHex(a, c, 0.55) });
  },
  soil(g, _r, [a, b, c], n) {
    // Raked earth: broad low ridges.
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = (y + Math.round(Math.sin((x / n) * Math.PI * 8 + Math.floor(y / 16)) * 1.4) + 32) % 16;
      g.fillStyle = trueHex(k < 2 ? mixHex(a, 'oak', 0.3) : k < 9 ? mixHex(a, b, 0.06) : k < 13 ? mixHex(a, c, 0.3) : mixHex(a, c, 0.6), 0.28);
      g.fillRect(x, y, 1, 1);
    }
  },
  pebbles(g, _r, [a, b, c], n) {
    // Lake sand with wind ripples and a few round pebbles.
    paintField(g, sandField(n, n, 3, Math.round((n * n) / 1500)), { ...toneOf(a, c, 'cream', 0.25, 'white', GREY.sand), accent: trueHex(mixHex(b, c, 0.35), GREY.stone) });
  },
  plaster(g, _r, [a, b], n) {
    paintField(g, plasterField(n, n, 4, 0.12), toneOf(a, b, a, 0, 'white', GREY.lime));
  },
  panels(g, _r, [a, b, line], n) {
    // Painted or oiled boards with a groove and worn streaks, a thin rail once a wall height.
    paintField(g, panelsField(n, n, 16, 3), toneOf(a, line, b, 0.08, b, GREY.wood));
  },
  brick(g, _r, [a, b, mortar], n) {
    paintField(g, coursesField(n, n, 16, 8, { seed: 3, tones: [0.84, 1, 1.08, 0.93, 1.02], gapV: 0.8 }), { ...toneOf(a, 'walnut', b, 0.12, b, GREY.clay), gap: mixHex(mortar, a, 0.4) });
  },
  bone(g, rnd, [a, b, c], n) {
    g.fillStyle = hex(c);
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rnd() * (n - 10));
      const y = Math.floor(rnd() * (n - 4));
      g.fillStyle = hex(a);
      g.fillRect(x, y + 1, 10, 2);
      g.fillRect(x, y, 2, 4);
      g.fillRect(x + 8, y, 2, 4);
    }
    g.fillStyle = hex(b);
    g.fillRect(0, n - 2, n, 2);
  },
  hedge(g, _r, [a, b, c], n) {
    // Clipped box: round leaf clumps with a lit crown.
    paintField(g, cobbleField(n, n, n / 8, n / 8, 6, [0.92, 1, 1.12, 1], 0.6, 0.53), { body: mixHex(a, b, 0.45), shade: hex('forest'), lit: mixHex(b, c, 0.7), gap: tone(a, 0.86) });
  },
  reed(g, _r, [a, b, c], n) {
    g.fillStyle = hex(c);
    g.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 4) {
      g.fillStyle = hex((x / 4) % 2 ? a : b);
      g.fillRect(x, 0, 2, n);
    }
  },
  stone(g, rnd, [a, b, c], n) {
    g.fillStyle = hex(b);
    g.fillRect(0, 0, n, n);
    for (let r = 0; r < n / 10; r++) {
      const off = r % 2 ? 7 : 0;
      for (let x = -14; x < n; x += 14) {
        g.fillStyle = rnd() < 0.2 ? hex(c) : tone(a, 0.9 + rnd() * 0.2);
        const x0 = Math.max(0, x + off);
        const x1 = Math.min(n, x + off + 13);
        if (x1 > x0) g.fillRect(x0, r * 10, x1 - x0, 9);
      }
    }
  },
  // ---- MI-4 floors (BIG_FLOORS: one 256 px texture over 8 x 8 cells, quiet tones) ----
  basket(g, _r, [a, line, b], n) {
    // Basket-weave oak: every cell three boards with grain, the direction turning cell by cell.
    const f = planksField(n, n, { board: 32, min: n, seed: 9 });
    for (let cy = 0; cy < n; cy += 32) for (let cx = 0; cx < n; cx += 32) {
      const across = ((cx + cy) / 32) % 2 === 0;
      const p = planksField(32, 33, { board: 11, min: 32, seed: cx * 3 + cy * 7 + 1, tones: [0.94, 1, 1.05, 0.98] });
      const q = across ? p : turned(p);
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const edge = x === 0 || y === 0;
        const i = y * q.w + x;
        f.v[(cy + y) * n + cx + x] = q.v[i]!;
        f.part[(cy + y) * n + cx + x] = edge ? GAP : (across ? x : y) < 2 && q.part[i] === GAP && !((across ? y : x) % 11 === 10) ? BODY : q.part[i]!;
      }
    }
    paintField(g, f, toneOf(a, line, b, 0.12, 'sand', GREY.wood));
  },
  checker(g, rnd, [a, b, grout], n) {
    // Checker tiles: two soft stone tones, each tile a touch lighter or darker, a hairline grout and a rare worn corner.
    g.fillStyle = hex(grout);
    g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 32) for (let x = 0; x < n; x += 32) {
      const base = ((x + y) / 32) % 2 ? b : a;
      g.fillStyle = trueHex(tone(base, 0.97 + rnd() * 0.05), 0.4);
      g.fillRect(x + 1, y + 1, 31, 31);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(x + 1, y + 1, 31, 1);
      if (rnd() < 0.18) {
        g.fillStyle = 'rgba(40,30,20,0.08)';
        g.fillRect(x + 2 + Math.floor(rnd() * 22), y + 2 + Math.floor(rnd() * 22), 3 + Math.floor(rnd() * 4), 2);
      }
    }
  },
  rush(g, rnd, [a, _b, seam], n) {
    // Rush matting: long woven strips (32 px wide), a fine plait of short stitches, each strip its own straw tone, a soft seam between.
    for (let sx = 0; sx < n; sx += 32) {
      const base = trueHex(tone(a, 0.95 + rnd() * 0.08), GREY.sand);
      g.fillStyle = base;
      g.fillRect(sx, 0, 32, n);
      for (let y = 0; y < n; y += 4) {
        const off = (y / 4) % 2 ? 4 : 0;
        g.fillStyle = 'rgba(60,40,20,0.10)';
        for (let x = off; x < 32; x += 8) g.fillRect(sx + x, y + 3, 4, 1);
        g.fillStyle = 'rgba(255,230,170,0.07)';
        for (let x = off; x < 32; x += 8) g.fillRect(sx + x, y, 3, 1);
      }
      g.globalAlpha = 0.4;
      g.fillStyle = hex(seam);
      g.fillRect(sx, 0, 1, n);
      g.globalAlpha = 1;
    }
  },
  slate(g, _r, [a, b, grout], n) {
    // Slate flags: big slabs in uneven rows, one split plane each.
    paintField(g, flagsField(n, n, 32, 51, 8, [0.92, 1, 1.05, 0.96], 0.5, 0.05), toneOf(a, grout, b, 0.45, 'steel', GREY.stone));
  },
  glaze(g, rnd, [a, b, grout], n) {
    // Blue-glaze tiles: 32 px tiles of one glaze that pooled a little lighter or deeper on each, a soft shine in one corner, cream grout.
    g.fillStyle = hex(grout);
    g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 32) for (let x = 0; x < n; x += 32) {
      const t = rnd();
      g.fillStyle = t < 0.85 ? tone(a, 1.3 + rnd() * 0.12) : tone(b, 0.62 + rnd() * 0.06);
      g.fillRect(x + 1, y + 1, 30, 30);
      g.fillStyle = 'rgba(255,255,255,0.09)';
      g.fillRect(x + 3, y + 3, 6, 2);
      g.fillRect(x + 3, y + 5, 2, 3);
      g.fillStyle = 'rgba(0,0,30,0.07)';
      g.fillRect(x + 1, y + 28, 30, 3);
    }
  },
  pavers(g, rnd, [a, b, moss], n) {
    // Garden pavers: round flat stones of many sizes, jittered on a loose grid, moss between them.
    g.fillStyle = hex(moss);
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = 'rgba(160,200,90,0.10)';
      g.fillRect(Math.floor(rnd() * n), Math.floor(rnd() * n), 2, 1);
    }
    const disc = (cx: number, cy: number, r: number): void => {
      for (let dy = -r; dy <= r; dy++) {
        const half = Math.round(Math.sqrt(r * r - dy * dy));
        for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) g.fillRect(cx - half + ox, cy + dy + oy, half * 2, 1);
      }
    };
    for (let gy = 0; gy < n; gy += 32) for (let gx = 0; gx < n; gx += 32) {
      const r = 12 + Math.floor(rnd() * 4);
      const cx = gx + 16 + Math.floor((rnd() - 0.5) * 8);
      const cy = gy + 16 + Math.floor((rnd() - 0.5) * 8);
      g.fillStyle = tone(rnd() < 0.7 ? a : b, 0.86 + rnd() * 0.1);
      disc(cx, cy, r);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      disc(cx - 2, cy - 2, Math.max(2, r - 7));
    }
  },
  quarry(g, rnd, [a, b, grout], n) {
    // KITCHEN K1 (22 Dec): fired clay floor tiles laid on the diagonal (22 px a side), close warm tones, a soft joint: the floor stays
    // calmer and darker than the stove and the serving hatch that stand on it.
    g.fillStyle = trueHex(tone(grout, 0.62), 0.3);
    g.fillRect(0, 0, n, n);
    for (let gy = 0; gy < n; gy += 16) for (let gx = (gy / 16) % 2 ? 16 : 0; gx < n; gx += 32) {
      const body = trueHex(rnd() < 0.3 ? tone(b, 0.8 + rnd() * 0.06) : tone(a, 0.66 + rnd() * 0.1), 0.3);
      const edge = [trueHex(mixHex(a, 'cream', 0.28), 0.3), trueHex(mixHex(b, 'walnut', 0.55), 0.3)];
      for (let dy = -14; dy <= 14; dy++) {
        const half = 14 - Math.abs(dy);
        // Tiles on the edge wrap round, so the texture repeats without a seam.
        for (const ox of [0, n]) for (const oy of [0, n]) {
          g.fillStyle = body;
          g.fillRect(gx - half + ox, gy + dy + oy, half * 2 + 1, 1);
          // The upper edges catch the light, the lower ones lie in the shade.
          g.globalAlpha = 0.5;
          g.fillStyle = edge[dy < 0 ? 0 : 1]!;
          g.fillRect(gx - half + ox, gy + dy + oy, 1, 1);
          g.fillRect(gx + half + ox, gy + dy + oy, 1, 1);
          g.globalAlpha = 1;
        }
      }
    }
  },
  // ---- MI-4 walls (32 px per cell, low contrast) ----
  batten(g, _r, [a, b, line], n) {
    // Plank and batten: upright boards with grain, a narrow lit cover strip over every joint.
    paintField(g, panelsField(n, n, 16, 7), toneOf(a, line, b, 0.05, b, GREY.wood));
    for (let x = 0; x < n; x += 16) {
      g.fillStyle = mixHex(a, b, 0.8);
      g.fillRect(x, 0, 3, n);
      g.fillStyle = mixHex(b, 'cream', 0.25);
      g.fillRect(x, 0, 1, n);
      g.fillStyle = mixHex(a, line, 0.6);
      g.fillRect(x + 3, 0, 1, n);
    }
  },
  fieldstone(g, _r, [a, b, mortar], n) {
    // Fieldstone: rough stones of mixed size with a chisel plane, soft mortar between.
    paintField(g, flagsField(n, n, 11, 16, 6, [0.88, 1, 1.06, 0.94], 0.5, 0.06), toneOf(a, mortar, b, 0.35, 'white', GREY.stone));
  },
  wainscot(g, rnd, [paint, plaster, rail], n) {
    // Green wainscot: plaster above, a painted panelled lower part below an oak rail.
    g.fillStyle = trueHex(hex(plaster), GREY.lime);
    g.fillRect(0, 0, n, n);
    g.fillStyle = trueHex(tone(plaster, 0.95), GREY.lime);
    for (let i = 0; i < 4; i++) g.fillRect(Math.floor(rnd() * (n - 2)), Math.floor(rnd() * 14), 2, 1);
    g.fillStyle = hex(paint);
    g.fillRect(0, 17, n, n - 17);
    g.fillStyle = tone(paint, 0.86);
    g.fillRect(3, 20, n - 6, 1);
    g.fillRect(3, 20, 1, n - 23);
    g.fillStyle = tone(paint, 1.12);
    g.fillRect(3, n - 3, n - 6, 1);
    g.fillRect(n - 4, 20, 1, n - 23);
    g.fillStyle = hex(rail);
    g.fillRect(0, 15, n, 2);
    g.fillStyle = 'rgba(255,230,180,0.18)';
    g.fillRect(0, 15, n, 1);
  },
  bakery(g, _r, [a, b, rail], n) {
    // Checked bakery wall (THE OLD BAKEHOUSE): plaster above an oak rail, 8 px glazed tiles below, two close soft tones in turn.
    g.fillStyle = trueHex(hex(a), GREY.lime);
    g.fillRect(0, 0, n, n);
    for (let y = 16; y < n; y += 8) for (let x = 0; x < n; x += 8) {
      const dark = (x + y) % 16 !== 0;
      g.fillStyle = dark ? mixHex(a, b, 0.55) : tone(a, 0.98);
      g.fillRect(x, y, 8, 8);
      g.fillStyle = dark ? mixHex(a, b, 0.4) : hex('white');
      g.fillRect(x + 1, y, 6, 1);
      g.fillStyle = mixHex(a, b, 0.75);
      g.fillRect(x, y + 7, 8, 1);
      g.fillRect(x + 7, y, 1, 8);
    }
    g.fillStyle = hex(rail);
    g.fillRect(0, 13, n, 3);
    g.fillStyle = mixHex(rail, 'cream', 0.3);
    g.fillRect(0, 13, n, 1);
  },
  ivy(g, rnd, [a, mortar, leaf], n) {
    // Ivy brick: warm brick with a few climbing tendrils from the top (most of the wall stays brick).
    PAINT.brick!(g, rnd, [a, 'clay', mortar], n);
    for (let sx = 6; sx < n; sx += 20) {
      let x = sx;
      const len = 14 + Math.floor(rnd() * 26);
      for (let y = 0; y < len; y++) {
        x += rnd() < 0.3 ? (rnd() < 0.5 ? -1 : 1) : 0;
        g.fillStyle = tone(leaf, 0.7);
        g.fillRect(x, y, 1, 1);
        if (y % 3 === 1) {
          g.fillStyle = tone(leaf, 0.9 + rnd() * 0.2);
          g.fillRect(x + (y % 2 ? 1 : -2), y, 2, 2);
        }
      }
    }
  },
  copper(g, rnd, [a, b, rivet], n) {
    // Copper panels: four riveted sheets per cell, each a slightly different warm shine.
    for (let y = 0; y < n; y += 16) for (let x = 0; x < n; x += 16) {
      g.fillStyle = tone(a, 0.66 + rnd() * 0.08);
      g.fillRect(x, y, 16, 16);
      g.fillStyle = 'rgba(255,240,200,0.10)';
      g.fillRect(x + 1, y + 1, 14, 1);
      g.fillStyle = tone(b, 0.85);
      g.fillRect(x, y + 15, 16, 1);
      g.fillRect(x + 15, y, 1, 16);
      g.fillStyle = hex(rivet);
      for (const [px, py] of [[2, 2], [12, 2], [2, 12], [12, 12]] as const) g.fillRect(x + px, y + py, 1, 1);
    }
  },
  nightsky(g, rnd, [a, b, star], n) {
    // Night-sky plaster: deep blue with soft cloud bands; the stars are painted on its glow map (NIGHT_STARS) so they shine.
    g.fillStyle = hex(a);
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = tone(b, 1.1);
      g.globalAlpha = 0.25;
      g.fillRect(0, Math.floor(rnd() * n), n, 2 + Math.floor(rnd() * 2));
    }
    g.globalAlpha = 1;
    nightStars(g, star);
  },
};

/** The fixed star spots of the night-sky wall (painted on the colour map AND on the glow map, so they line up). */
const NIGHT_STARS: readonly [number, number, number][] = [[4, 5, 1], [13, 2, 0], [24, 8, 1], [9, 15, 0], [19, 19, 2], [28, 23, 0], [6, 27, 1], [15, 29, 0]];
function nightStars(g: G, star: PaletteName): void {
  g.fillStyle = hex(star);
  for (const [x, y, s] of NIGHT_STARS) {
    g.fillRect(x, y, 1, 1);
    if (s === 2) {
      g.fillRect(x - 1, y, 3, 1);
      g.fillRect(x, y - 1, 1, 3);
    } else if (s === 1) g.fillRect(x + 1, y, 1, 1);
  }
}

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** One shared material per look (floor or wall), with its pixel texture. */
export function styleMaterial(kind: StyleKind, look: StyleLook): THREE.MeshStandardMaterial {
  const key = `${kind}:${look.pattern}:${look.colors.join(',')}`;
  let m = mats.get(key);
  if (!m) {
    const big = kind === 'floor' && BIG_FLOORS.includes(look.pattern);
    const n = big ? BIG : kind === 'floor' ? 64 : WORLD_WALLS.includes(look.pattern) ? WALL_SPAN * 32 : 32;
    const paint = PAINT[look.pattern] ?? PAINT.plaster!;
    const tex = pixelTexture(n, (g, rnd) => paint(g, rnd, look.colors, n));
    // MI-4: a big floor texture spans 8 x 8 cells (the floor UVs give 2 cells per texture), still 32 px per cell.
    if (big) tex.repeat.set(64 / BIG, 64 / BIG);
    m = new THREE.MeshStandardMaterial({ map: tex, roughness: look.pattern === 'copper' ? 0.45 : look.pattern === 'glaze' ? 0.55 : 0.9, metalness: look.pattern === 'copper' ? 0.35 : 0 });
    m.userData.worldWall = kind === 'wall' && WORLD_WALLS.includes(look.pattern);
    if (look.pattern === 'nightsky') {
      // The stars glow (ultra rare looks rare): a glow map with only the star pixels.
      m.emissiveMap = pixelTexture(n, (g) => {
        g.fillStyle = '#000';
        g.fillRect(0, 0, n, n);
        nightStars(g, look.colors[2]);
      });
      m.emissive = new THREE.Color(0xffffff);
      m.emissiveIntensity = 0.9;
    }
    mats.set(key, m);
  }
  return m;
}

/** MI-4: a small preview picture of a style look (catalog, stall, Workshop cards): the 3D painter on a canvas, a 64 px corner of it. */
export function lookPreviewUrl(kind: StyleKind, id: string): string | null {
  const look = lookFor(kind, id);
  const paint = PAINT[look.pattern];
  if (!paint || typeof document === 'undefined') return null;
  const big = kind === 'floor' && BIG_FLOORS.includes(look.pattern);
  const n = big ? BIG : kind === 'floor' ? 64 : WORLD_WALLS.includes(look.pattern) ? WALL_SPAN * 32 : 32;
  const src = document.createElement('canvas');
  src.width = src.height = n;
  let seed = 7;
  paint(src.getContext('2d')!, () => (seed = (seed * 16807) % 2147483647) / 2147483647, look.colors, n);
  if (n === 64) return src.toDataURL();
  const out = document.createElement('canvas');
  out.width = out.height = 64;
  const g = out.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  if (n > 64) g.drawImage(src, 0, 0, 64, 64, 0, 0, 64, 64);
  else for (let y = 0; y < 64; y += n) for (let x = 0; x < 64; x += n) g.drawImage(src, x, y);
  return out.toDataURL();
}
registerStylePreview((kind, id) => (table[kind][id] ? lookPreviewUrl(kind, id) : null));
