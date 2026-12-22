// 3D floor and wall STYLES: style id -> pattern + palette colours (styleLooks.json), drawn as small pixel textures.
// One cached material per look, so a room costs one draw call per floor style in use. No game rules here.
import * as THREE from 'three';
import { isPaletteName, type PaletteName, type RoomKind } from '@pixel-hotel/shared';
import { registerStylePreview } from '../../render/stylePaint.ts';
import { hex, pixelTexture } from '../kit.ts';
import data from './styleLooks.json';

export const FLOOR_PATTERNS = ['planks', 'tiles', 'carpet', 'flagstones', 'grass', 'soil', 'pebbles', 'basket', 'checker', 'rush', 'slate', 'glaze', 'pavers', 'quarry', 'boards'] as const;
export const WALL_PATTERNS = ['plaster', 'panels', 'brick', 'bone', 'hedge', 'reed', 'stone', 'batten', 'fieldstone', 'wainscot', 'ivy', 'copper', 'nightsky'] as const;

/**
 * MI-4 CALM FLOORS (owner: loud repeating floors are disliked): these floor patterns paint ONE BIG 256 px texture that covers 8 x 8 cells
 * (texture repeat 1/4 on the 2-cell floor UVs, still 32 px per cell), every plank, tile and stone with its own quiet tone, so the eye
 * finds no 2-cell rhythm. Contrast stays low (tones within about +-6%).
 */
export const BIG_FLOORS: readonly string[] = ['basket', 'checker', 'rush', 'slate', 'glaze', 'pavers', 'quarry', 'boards'];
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

/** Floor textures are 64 px = 2 x 2 cells (as in 2D); wall textures 32 px = one cell wide. */
const PAINT: Record<string, (g: G, rnd: () => number, c: StyleLook['colors'], n: number) => void> = {
  planks(g, rnd, [a, line, b], n) {
    const tones = [tone(a, 1), tone(a, 0.93), tone(a, 1.1), tone(b, 0.97)];
    for (let row = 0; row < n / 16; row++) {
      g.fillStyle = tones[Math.floor(rnd() * 4)]!;
      g.fillRect(0, row * 16, n, 16);
      g.fillStyle = hex(line);
      g.fillRect(0, row * 16, n, 1);
      g.fillRect((row * 23 + 9) % n, row * 16, 1, 16);
      g.fillStyle = 'rgba(255,200,150,0.07)';
      for (let i = 0; i < 7; i++) g.fillRect(Math.floor(rnd() * (n - 8)), row * 16 + 2 + Math.floor(rnd() * 12), 3 + Math.floor(rnd() * 8), 1);
    }
  },
  boards(g, rnd, [a, line, b], n) {
    // The tavern's floor (DRAW1b 22 Dec): wide boards that read on a phone: every board its own tone, two-pixel seams, a lit edge, nails.
    const mix = (k: number, t: number): string => `#${new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t).multiplyScalar(k).getHexString()}`;
    const tones = [mix(0.82, 0), mix(1, 0.08), mix(1, 0.2), mix(1, 0.34), mix(0.92, 0.14), mix(1.05, 0.26)];
    let last = -1;
    for (let y = 0; y < n; y += 16) {
      let x = Math.floor(rnd() * 60);
      const stop = x + n;
      while (x < stop) {
        const w = stop - x < 130 ? stop - x : 64 + Math.floor(rnd() * 50);
        let k = Math.floor(rnd() * tones.length);
        if (k === last) k = (k + 1) % tones.length;
        last = k;
        // A board over the edge of the picture goes on at the other side, so the floor tiles.
        for (const ox of [x, x - n]) {
          g.fillStyle = tones[k]!;
          g.fillRect(ox, y, w, 16);
          g.fillStyle = 'rgba(255,205,150,0.16)';
          g.fillRect(ox + 2, y + 2, w - 2, 1);
          g.fillStyle = 'rgba(30,12,16,0.22)';
          for (const [gx, gy, gw] of [[0.1, 6, 0.34], [0.5, 9, 0.4], [0.18, 12, 0.3]] as const) g.fillRect(ox + Math.round(w * gx), y + gy, Math.round(w * gw), 1);
          g.fillStyle = hex(line);
          g.fillRect(ox, y, w, 2);
          g.fillRect(ox, y, 2, 16);
          for (const nx of [4, w - 4]) for (const ny of [5, 12]) g.fillRect(ox + nx, y + ny, 1, 1);
        }
        x += w;
      }
    }
  },
  tiles(g, rnd, [a, b, grout], n) {
    g.fillStyle = hex(grout);
    g.fillRect(0, 0, n, n);
    const tones = [tone(a, 1), tone(b, 1), tone(a, 0.9)];
    for (let y = 0; y < n; y += 32) for (let x = 0; x < n; x += 32) {
      g.fillStyle = tones[Math.floor(rnd() * 3)]!;
      g.fillRect(x + 1, y + 1, 30, 30);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.fillRect(x + 1, y + 1, 30, 2);
    }
  },
  carpet(g, _r, [base, motif, edge], n) {
    g.fillStyle = hex(base);
    g.fillRect(0, 0, n, n);
    g.fillStyle = hex(motif);
    for (let y = 0; y < n; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < n; x += 16) {
      g.fillRect(x + 6, y + 4, 4, 8);
      g.fillRect(x + 4, y + 6, 8, 4);
    }
    g.fillStyle = hex(edge);
    for (let y = 0; y < n; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < n; x += 16) g.fillRect(x + 7, y + 7, 2, 2);
  },
  flagstones(g, rnd, [a, b, grout], n) {
    g.fillStyle = hex(grout);
    g.fillRect(0, 0, n, n);
    const tones = [tone(a, 1), tone(b, 1.1), tone(a, 0.88)];
    const rows = [0, 20, 44, n];
    for (let r = 0; r < 3; r++) {
      let x = r % 2 ? -10 : 0;
      while (x < n) {
        const w = 18 + Math.floor(rnd() * 14);
        g.fillStyle = tones[Math.floor(rnd() * 3)]!;
        g.fillRect(Math.max(0, x + 1), rows[r]! + 1, Math.min(n, x + w) - Math.max(0, x + 1) - 1, rows[r + 1]! - rows[r]! - 2);
        x += w;
      }
    }
  },
  grass(g, rnd, [a, b, c], n) {
    g.fillStyle = hex(a);
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = hex(i % 3 ? b : c);
      g.fillRect(Math.floor(rnd() * n), Math.floor(rnd() * n), 1, 2 + Math.floor(rnd() * 2));
    }
  },
  soil(g, rnd, [a, b, c], n) {
    g.fillStyle = hex(a);
    g.fillRect(0, 0, n, n);
    for (let y = 4; y < n; y += 8) {
      g.fillStyle = tone(c, 1);
      g.fillRect(0, y, n, 1);
      g.fillStyle = tone(b, 0.8);
      g.fillRect(0, y + 1, n, 1);
    }
    g.fillStyle = hex(b);
    for (let i = 0; i < 12; i++) g.fillRect(Math.floor(rnd() * n), Math.floor(rnd() * n), 2, 1);
  },
  pebbles(g, rnd, [a, b, c], n) {
    g.fillStyle = hex(a);
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = hex(i % 2 ? b : c);
      g.fillRect(Math.floor(rnd() * (n - 6)), Math.floor(rnd() * (n - 4)), 4 + Math.floor(rnd() * 3), 3);
    }
  },
  plaster(g, rnd, [a, b], n) {
    g.fillStyle = hex(a);
    g.fillRect(0, 0, n, n);
    g.fillStyle = tone(b, 0.95);
    for (let i = 0; i < 5; i++) g.fillRect(Math.floor(rnd() * (n - 2)), Math.floor(rnd() * n), 2, 1);
  },
  panels(g, _r, [a, b, line], n) {
    g.fillStyle = hex(a);
    g.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 16) {
      g.fillStyle = hex(line);
      g.fillRect(x, 0, 1, n);
      g.fillStyle = tone(a, 1.18);
      g.fillRect(x + 1, 0, 1, n);
    }
    g.fillStyle = hex(b);
    g.fillRect(0, 12, n, 2);
  },
  brick(g, rnd, [a, b, mortar], n) {
    g.fillStyle = tone(mortar, 0.8);
    g.fillRect(0, 0, n, n);
    for (let r = 0; r < n / 8; r++) {
      const off = r % 2 ? 8 : 0;
      for (let x = -16; x < n; x += 16) {
        g.fillStyle = rnd() < 0.25 ? hex(b) : tone(a, 0.88 + rnd() * 0.2);
        const x0 = Math.max(0, x + off);
        const x1 = Math.min(n, x + off + 15);
        if (x1 > x0) g.fillRect(x0, r * 8, x1 - x0, 7);
      }
    }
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
  hedge(g, rnd, [a, b, c], n) {
    g.fillStyle = hex(a);
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = hex(i % 4 ? b : c);
      g.fillRect(Math.floor(rnd() * n), Math.floor(rnd() * n), 3, 2);
    }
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
  basket(g, rnd, [a, line, b], n) {
    // Basket-weave oak: every cell three planks, the direction turning cell by cell; each plank its own soft tone.
    const tones = [tone(a, 1), tone(a, 0.96), tone(a, 1.04), tone(b, 1.0), tone(a, 0.98)];
    for (let cy = 0; cy < n; cy += 32) for (let cx = 0; cx < n; cx += 32) {
      const across = ((cx + cy) / 32) % 2 === 0;
      for (let k = 0; k < 3; k++) {
        g.fillStyle = tones[Math.floor(rnd() * tones.length)]!;
        const o = k * 11;
        const s = k === 2 ? 10 : 11;
        if (across) g.fillRect(cx, cy + o, 32, s);
        else g.fillRect(cx + o, cy, s, 32);
        g.fillStyle = 'rgba(255,220,170,0.06)';
        if (across) g.fillRect(cx + 2 + Math.floor(rnd() * 20), cy + o + 3 + Math.floor(rnd() * 5), 4 + Math.floor(rnd() * 6), 1);
        else g.fillRect(cx + o + 3 + Math.floor(rnd() * 5), cy + 2 + Math.floor(rnd() * 20), 1, 4 + Math.floor(rnd() * 6));
      }
      g.globalAlpha = 0.35;
      g.fillStyle = hex(line);
      for (const k of [11, 22]) {
        if (across) g.fillRect(cx, cy + k, 32, 1);
        else g.fillRect(cx + k, cy, 1, 32);
      }
      g.globalAlpha = 0.55;
      g.fillRect(cx, cy, 32, 1);
      g.fillRect(cx, cy, 1, 32);
      g.globalAlpha = 1;
    }
  },
  checker(g, rnd, [a, b, grout], n) {
    // Checker tiles: two soft stone tones, each tile a touch lighter or darker, a hairline grout and a rare worn corner.
    g.fillStyle = hex(grout);
    g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 32) for (let x = 0; x < n; x += 32) {
      const base = ((x + y) / 32) % 2 ? b : a;
      g.fillStyle = tone(base, 0.97 + rnd() * 0.05);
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
      const base = tone(a, 0.95 + rnd() * 0.08);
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
  slate(g, rnd, [a, b, grout], n) {
    // Slate flags: big irregular slabs in rows of different heights, each slab its own dark tone; no two rows line up.
    g.fillStyle = hex(grout);
    g.fillRect(0, 0, n, n);
    let y = 0;
    while (y < n) {
      const h = Math.min(n - y, 26 + Math.floor(rnd() * 18));
      let x = -Math.floor(rnd() * 30);
      while (x < n) {
        const w = 30 + Math.floor(rnd() * 34);
        g.fillStyle = tone(rnd() < 0.5 ? a : b, 0.95 + rnd() * 0.1);
        const x0 = Math.max(0, x + 1);
        const x1 = Math.min(n, x + w);
        if (x1 > x0) g.fillRect(x0, y + 1, x1 - x0, h - 1);
        g.fillStyle = 'rgba(255,255,255,0.04)';
        if (x1 > x0 + 6) g.fillRect(x0 + 2 + Math.floor(rnd() * Math.max(1, x1 - x0 - 6)), y + 3 + Math.floor(rnd() * Math.max(1, h - 6)), 5, 1);
        x += w;
      }
      y += h;
    }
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
    g.fillStyle = tone(grout, 0.9);
    g.fillRect(0, 0, n, n);
    for (let gy = 0; gy < n; gy += 16) for (let gx = (gy / 16) % 2 ? 16 : 0; gx < n; gx += 32) {
      g.fillStyle = rnd() < 0.3 ? tone(b, 0.8 + rnd() * 0.06) : tone(a, 0.66 + rnd() * 0.1);
      for (let dy = -14; dy <= 14; dy++) {
        const half = 14 - Math.abs(dy);
        // Tiles on the edge wrap round, so the texture repeats without a seam.
        for (const ox of [0, n]) for (const oy of [0, n]) g.fillRect(gx - half + ox, gy + dy + oy, half * 2 + 1, 1);
      }
    }
  },
  // ---- MI-4 walls (32 px per cell, low contrast) ----
  batten(g, rnd, [a, b, line], n) {
    // Plank and batten: upright boards with a narrow cover strip over every joint, the strip lit on its left.
    for (let x = 0; x < n; x += 16) {
      g.fillStyle = tone(a, 0.96 + rnd() * 0.08);
      g.fillRect(x, 0, 16, n);
    }
    for (let x = 0; x < n; x += 16) {
      g.fillStyle = tone(b, 1.05);
      g.fillRect(x, 0, 3, n);
      g.fillStyle = 'rgba(255,230,180,0.14)';
      g.fillRect(x, 0, 1, n);
      g.globalAlpha = 0.5;
      g.fillStyle = hex(line);
      g.fillRect(x + 3, 0, 1, n);
      g.globalAlpha = 1;
    }
  },
  fieldstone(g, rnd, [a, b, mortar], n) {
    // Fieldstone: rough rounded stones of mixed size, soft mortar between, one warm stone now and then.
    g.fillStyle = hex(mortar);
    g.fillRect(0, 0, n, n);
    let y = 0;
    while (y < n) {
      const h = 7 + Math.floor(rnd() * 4);
      let x = -Math.floor(rnd() * 6);
      while (x < n) {
        const w = 8 + Math.floor(rnd() * 8);
        g.fillStyle = tone(rnd() < 0.85 ? a : b, 0.86 + rnd() * 0.12);
        const x0 = Math.max(0, x + 1);
        const x1 = Math.min(n, x + w);
        if (x1 > x0 + 1) {
          g.fillRect(x0 + 1, y + 1, x1 - x0 - 2, h - 1);
          g.fillRect(x0, y + 2, x1 - x0, h - 3);
          g.fillStyle = 'rgba(255,255,255,0.07)';
          g.fillRect(x0 + 1, y + 1, Math.max(1, x1 - x0 - 3), 1);
        }
        x += w;
      }
      y += h;
    }
  },
  wainscot(g, rnd, [paint, plaster, rail], n) {
    // Green wainscot: plaster above, a painted panelled lower part below an oak rail.
    g.fillStyle = hex(plaster);
    g.fillRect(0, 0, n, n);
    g.fillStyle = tone(plaster, 0.95);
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
  ivy(g, rnd, [a, mortar, leaf], n) {
    // Ivy brick: warm brick with a few climbing tendrils from the top (most of the wall stays brick).
    g.fillStyle = tone(mortar, 0.8);
    g.fillRect(0, 0, n, n);
    for (let r = 0; r < n / 8; r++) {
      const off = r % 2 ? 8 : 0;
      for (let x = -16; x < n; x += 16) {
        g.fillStyle = tone(a, 0.9 + rnd() * 0.14);
        const x0 = Math.max(0, x + off);
        const x1 = Math.min(n, x + off + 15);
        if (x1 > x0) g.fillRect(x0, r * 8, x1 - x0, 7);
      }
    }
    for (const sx of [6, 22]) {
      let x = sx;
      const len = 10 + Math.floor(rnd() * 14);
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
    const n = big ? BIG : kind === 'floor' ? 64 : 32;
    const paint = PAINT[look.pattern] ?? PAINT.plaster!;
    const tex = pixelTexture(n, (g, rnd) => paint(g, rnd, look.colors, n));
    // MI-4: a big floor texture spans 8 x 8 cells (the floor UVs give 2 cells per texture), still 32 px per cell.
    if (big) tex.repeat.set(64 / BIG, 64 / BIG);
    m = new THREE.MeshStandardMaterial({ map: tex, roughness: look.pattern === 'copper' ? 0.45 : look.pattern === 'glaze' ? 0.55 : 0.9, metalness: look.pattern === 'copper' ? 0.35 : 0 });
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
  const n = big ? BIG : kind === 'floor' ? 64 : 32;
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
