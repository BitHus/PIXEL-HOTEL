// 3D floor and wall STYLES: style id -> pattern + palette colours (styleLooks.json), drawn as small pixel textures.
// One cached material per look, so a room costs one draw call per floor style in use. No game rules here.
import * as THREE from 'three';
import { isPaletteName, type PaletteName, type RoomKind } from '@pixel-hotel/shared';
import { registerStylePreview } from '../../render/stylePaint.ts';
import { cobbleField, type FieldTone, flagsField, grassField, herringboneField, paintField, planksField, plasterField, tilesField, trueHex } from '../fx/surfaceTiles.ts';
import { hex, pixelTexture } from '../kit.ts';
import data from './styleLooks.json';
import { FLOOR_PAINTS, SHINE, WALL_PAINTS, WALL_PX, WIDE_FLOORS, WIDE_WALLS } from './stylePaints.ts';

export const FLOOR_PATTERNS: readonly string[] = ['planks', 'tiles', 'flagstones', 'grass', 'soil', 'quarry', 'boards', 'herringbone', 'parquet', 'hearthstone', 'hallstone', 'pavers', ...Object.keys(FLOOR_PAINTS)];
export const WALL_PATTERNS: readonly string[] = ['plaster', 'hedge', 'stone', 'fieldstone', 'bone', 'copper', ...Object.keys(WALL_PAINTS)];

/**
 * MI-4 CALM FLOORS (owner: loud repeating floors are disliked): these floor patterns paint ONE BIG 256 px texture that covers 8 x 8 cells
 * (texture repeat 1/4 on the 2-cell floor UVs, still 32 px per cell), every plank, tile and stone with its own quiet tone, so the eye
 * finds no 2-cell rhythm. Contrast stays low (tones within about +-6%).
 */
export const BIG_FLOORS: readonly string[] = FLOOR_PATTERNS;
/** SURFACES 24 DEC: these walls are laid in WORLD size over 4 x 4 units (128 px), so nothing is stretched and no cell repeats its neighbour
 * (world.ts wallUv). The others are drawn once per wall piece, foot to top. */
export const WORLD_WALLS: readonly string[] = ['plaster', 'fieldstone', 'hedge', ...Object.keys(WALL_PAINTS)];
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
const GREY = { wood: 0.12, stone: 0.62, lime: 0.26, clay: 0.2, leaf: 0.12 } as const;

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
  plaster(g, _r, [a, b], n) {
    paintField(g, plasterField(n, n, 4, 0.12), toneOf(a, b, a, 0, 'white', GREY.lime));
  },
  hedge(g, _r, [a, b, c], n) {
    // Clipped box: round leaf clumps with a lit crown.
    paintField(g, cobbleField(n, n, n / 8, n / 8, 6, [0.92, 1, 1.12, 1], 0.6, 0.53), { body: mixHex(a, b, 0.45), shade: hex('forest'), lit: mixHex(b, c, 0.7), gap: tone(a, 0.86) });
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
  fieldstone(g, _r, [a, b, mortar], n) {
    // Fieldstone: rough stones of mixed size with a chisel plane, soft mortar between.
    paintField(g, flagsField(n, n, 11, 16, 6, [0.88, 1, 1.06, 0.94], 0.5, 0.06), toneOf(a, mortar, b, 0.35, 'white', GREY.stone));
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
  // Two walls whose new look waits for the owner's pick (29 Dec): still the 32 px picture per wall piece.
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
  // The styles a player picks (29 Dec).
  ...FLOOR_PAINTS,
  ...WALL_PAINTS,
};

/** The side of a look's texture in pixels: a floor covers 8 x 8 cells (WIDE_FLOORS 16 x 16), a wall 4 x 4 units (WIDE_WALLS 8 x 8). */
const sizeOf = (kind: StyleKind, pattern: string): number => (kind === 'floor' ? (WIDE_FLOORS.includes(pattern) ? BIG * 2 : BIG) : pattern in WALL_PAINTS ? WALL_SPAN * WALL_PX * (WIDE_WALLS.includes(pattern) ? 2 : 1) : WORLD_WALLS.includes(pattern) ? WALL_SPAN * 32 : 32);

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** One shared material per look (floor or wall), with its pixel texture. */
export function styleMaterial(kind: StyleKind, look: StyleLook): THREE.MeshStandardMaterial {
  const key = `${kind}:${look.pattern}:${look.colors.join(',')}`;
  let m = mats.get(key);
  if (!m) {
    const n = sizeOf(kind, look.pattern);
    const paint = PAINT[look.pattern] ?? PAINT.plaster!;
    const texture = (draw: (g: G, rnd: () => number) => void): THREE.CanvasTexture => {
      const tex = pixelTexture(n, draw);
      // MI-4: a big floor texture spans 8 x 8 cells, a wide one 16 x 16 (the floor UVs give 2 cells per texture), still 32 px per cell.
      if (kind === 'floor') tex.repeat.set(64 / n, 64 / n);
      else if (WIDE_WALLS.includes(look.pattern)) tex.repeat.set(0.5, 0.5);
      if (n > 32) tex.anisotropy = 4; // seen at a slant: joints stay thin lines instead of a blur
      return tex;
    };
    const [roughness, metalness] = SHINE[look.pattern] ?? [0.9, 0];
    m = new THREE.MeshStandardMaterial({ map: texture((g, rnd) => paint(g, rnd, look.colors, n)), roughness, metalness });
    m.userData.worldWall = kind === 'wall' && WORLD_WALLS.includes(look.pattern);
    if (kind === 'wall' && look.pattern in WALL_PAINTS) m.userData.dress = look.pattern; // foot to top, with its own timbers (room/shell/styleDress.ts)
    mats.set(key, m);
  }
  return m;
}

/** MI-4: a small preview picture of a style look (catalog, stall, Workshop cards): the 3D painter itself. A floor shows 2 x 2 cells (one with big slabs 4 x 4), a wall the
 * two units over the floor line (its dado and what is above it). */
const swatches = new Map<string, string>(); // painted once: a stall shows a row of them
export function lookPreviewUrl(kind: StyleKind, id: string): string | null {
  const made = swatches.get(`${kind}:${id}`);
  if (made) return made;
  const look = lookFor(kind, id);
  const paint = PAINT[look.pattern];
  if (!paint || typeof document === 'undefined') return null;
  const n = sizeOf(kind, look.pattern);
  const src = document.createElement('canvas');
  src.width = src.height = n;
  let seed = 7;
  paint(src.getContext('2d')!, () => (seed = (seed * 16807) % 2147483647) / 2147483647, look.colors, n);
  const px = kind === 'floor' ? (n > BIG ? 128 : 64) : n <= 32 ? 64 : WIDE_WALLS.includes(look.pattern) ? n / 4 : n / 2;
  const out = document.createElement('canvas');
  out.width = out.height = px;
  if (n > 32) out.getContext('2d')!.drawImage(src, 0, kind === 'floor' ? 0 : n - px, px, px, 0, 0, px, px);
  else for (let y = 0; y < px; y += n) for (let x = 0; x < px; x += n) out.getContext('2d')!.drawImage(src, x, y);
  if (look.pattern === 'timber') {
    // Its timbers are real parts on the wall (room/shell/styleDress.ts): the swatch shows them too.
    const g = out.getContext('2d')!;
    g.fillStyle = '#69462f';
    for (const y of [56, 90]) g.fillRect(0, y, px, 6);
    for (const x of [0, 48]) {
      g.fillRect(x, 0, 6, px);
      for (let k = 0; k < 42; k++) for (const kx of [k, 41 - k]) g.fillRect(x + 6 + kx, 60 + Math.round(k * 0.68), 2, 5);
    }
  }
  const url = out.toDataURL();
  swatches.set(`${kind}:${id}`, url);
  return url;
}
registerStylePreview((kind, id) => (table[kind][id] ? lookPreviewUrl(kind, id) : null));
