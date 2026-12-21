// 3D blocks: hand-drawn pixel textures (code, never smoothed) for the reusable block PATTERNS and OVERLAYS, and the crack overlays.
// Cached by the look key, so every block with the same look shares one side and one top texture. Colours: palette names via kit.hex.
import * as THREE from 'three';
import { hex, pixelTexture } from '../kit.ts';
import { rampShade, shiftStep } from '../core/ramps.ts';
import { bevelEdge } from './bevel.ts';
import type { BlockLook } from './blockLooks.ts';
import { GEM_RAMPS, GEM_S, GLINT_AT, PRISM_FIRE, PRISM_OPAL, gemCutColor, gemZone, type GemKind } from './gemLooks.ts';
import { HEART_GLOW, heartGlowShares, heartTexels, type HeartKind } from './gemHearts.ts';

const S = 32;
type G = CanvasRenderingContext2D;

/** A colour k lighter (+) or darker (-): a whole Endesga ramp step (core/ramps.ts), never a lerp to white or black. */
export const shade = rampShade;

function speckle(g: G, rnd: () => number, color: string, n: number, size = 1): void {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) g.fillRect(Math.floor(rnd() * S), Math.floor(rnd() * S), size, size);
}

/** One step darker on its ramp; white steps to silver (its water ramp would turn it cyan). */
function dim(color: string): string {
  return color.toLowerCase() === hex('white').toLowerCase() ? hex('silver') : shiftStep(color, -1);
}

/** The bevel colours of a face colour: one step lighter (top, left) and one step darker (bottom, right). */
export function bevelColors(face: string): { light: string; dark: string } {
  return { light: shiftStep(face, 1), dark: shiftStep(face, -1) };
}

/** R7 bevel: 1 texel, lit top + left, shaded bottom + right (bevel.ts). */
function bevel(g: G, face: string): void {
  const { light, dark } = bevelColors(face);
  for (let i = 0; i < S; i++)
    for (const [x, y] of [[i, 0], [0, i], [i, S - 1], [S - 1, i]] as const) {
      g.fillStyle = bevelEdge(x, y, S) === 'dark' ? dark : light;
      g.fillRect(x, y, 1, 1);
    }
}

/** Courses of bricks or stones: rows per face, half-offset every other row. */
function courses(g: G, rnd: () => number, base: string, mortar: string, rows: number, perRow: number, jitter: number): void {
  g.fillStyle = mortar;
  g.fillRect(0, 0, S, S);
  const h = S / rows;
  const w = S / perRow;
  for (let row = 0; row < rows; row++) {
    const off = row % 2 ? w / 2 : 0;
    for (let x = -off; x < S; x += w) {
      g.fillStyle = shade(base, (rnd() - 0.5) * jitter);
      g.fillRect(Math.round(x) + 1, row * h + 1, w - 2, h - 2);
      g.fillStyle = shade(base, 0.16);
      g.fillRect(Math.round(x) + 1, row * h + 1, w - 2, 1);
    }
  }
}

// ---------- SPLICE TREE S2 round 2: CARVING helpers (masks, light from the top-left) ----------
type Mask = (x: number, y: number) => boolean;
const C = 15.5;
const r2 = (x: number, y: number, cx = C, cy = C): number => (x - cx) ** 2 + (y - cy) ** 2;

/** A RAISED carving: the face colour, lit on its top and left edge, shaded on its bottom and right. */
function raised(g: G, m: Mask, face: string): void {
  const lit = shiftStep(face, 1) === face ? hex('white') : shiftStep(face, 1);
  const dk = shade(face, -0.3);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      if (!m(x, y)) continue;
      g.fillStyle = !m(x, y - 1) || !m(x - 1, y) ? lit : !m(x, y + 1) || !m(x + 1, y) ? dk : face;
      g.fillRect(x, y, 1, 1);
    }
}

/** A SUNK carving: the recess colour, its top and left wall in shadow, a lit lip on its bottom and right edge. */
function sunk(g: G, m: Mask, recess: string, face: string): void {
  const shadow = shade(recess, -0.25);
  const lip = shiftStep(face, 1) === face ? hex('white') : shiftStep(face, 1);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      if (!m(x, y)) continue;
      g.fillStyle = !m(x, y - 1) || !m(x - 1, y) ? shadow : !m(x, y + 1) || !m(x + 1, y) ? lip : recess;
      g.fillRect(x, y, 1, 1);
    }
}

/** The carved frame every carving sits in: a lit moulding round a sunk field, and four GILT studs at the corners (carved = rare). */
function carvedFrame(g: G, face: string, recess: string, field = true): void {
  g.fillStyle = shiftStep(face, 1) === face ? hex('white') : shiftStep(face, 1);
  g.fillRect(1, 1, S - 2, 1);
  g.fillRect(1, 1, 1, S - 2);
  if (field) sunk(g, (x, y) => x >= 4 && x <= S - 5 && y >= 4 && y <= S - 5, recess, face);
  gilt(g);
}

/** Four gilt studs (gold, a butter spark top-left, a rust foot): the mark of a rare carved block. */
function gilt(g: G): void {
  for (const [x, y] of [[1, 1], [S - 4, 1], [1, S - 4], [S - 4, S - 4]] as const) {
    g.fillStyle = hex('gold');
    g.fillRect(x, y, 3, 3);
    g.fillStyle = hex('butter');
    g.fillRect(x, y, 2, 1);
    g.fillRect(x, y, 1, 2);
    g.fillStyle = hex('rust');
    g.fillRect(x + 1, y + 2, 2, 1);
    g.fillRect(x + 2, y + 1, 1, 1);
  }
}

/** A quatrefoil: four round lobes round a square heart (the stone carving and the top of the tall carvings). */
const quatrefoil: Mask = (x, y) =>
  ([[-5.5, 0], [5.5, 0], [0, -5.5], [0, 5.5]] as const).some(([dx, dy]) => r2(x, y, C + dx, C + dy) <= 19) || (Math.abs(x - C) <= 3 && Math.abs(y - C) <= 3);

/** The fleur-de-lis of the terracotta tile (16 x 18, '#' = raised). */
const FLEUR = [
  '.......##.......',
  '......####......',
  '......####......',
  '.....######.....',
  '.....######.....',
  '.##..######..##.',
  '###..######..###',
  '##...######...##',
  '##....####....##',
  '.##...####...##.',
  '..###..##..###..',
  '....##.##.##....',
  '..############..',
  '..############..',
  '......####......',
  '.....##..##.....',
  '....##....##....',
  '...##......##...',
];

/** GEM BLOCKS 19 DEC: the TABLE of a full gem face (gemLooks.ts): the face colour, a lit L reflection on its top-left corner, the family's
 * four-point star glint, a small lower-right reflection; crystal shows inner refraction lines, the prism an opal with fire flecks. */
function gemTable(g: G, kind: GemKind, heart: HeartKind | null = null): void {
  const r = GEM_RAMPS[kind];
  const px = (x: number, y: number, c: string): void => {
    if (gemZone(x, y).zone !== 'table') return;
    g.fillStyle = c;
    g.fillRect(x, y, 1, 1);
  };
  // the lower-right half of the table one step deeper (a flat table reflects the light on its top-left half)
  if (kind !== 'prism') for (let y = 0; y < GEM_S; y++) for (let x = 0; x < GEM_S; x++) if (x + y > 36) px(x, y, shade(hex(r.face), -0.2));
  if (kind === 'crystal') {
    // inner refraction: two faint facet lines through the clear table
    for (let i = 0; i < 12; i++) { px(13 + Math.floor(i / 3), 10 + i, hex('cyan')); px(20, 12 + i, hex('white')); }
  }
  if (kind === 'prism') {
    // an opal: pale diagonal bands from the lit corner, then a few short fire flecks (anti-diagonal, the same on every prism)
    for (let y = 0; y < GEM_S; y++) for (let x = 0; x < GEM_S; x++) px(x, y, hex(PRISM_OPAL[Math.min(PRISM_OPAL.length - 1, Math.max(0, Math.floor((x + y - 14) / 5)))]!));
    const flecks: readonly [number, number][] = [[19, 10], [10, 19], [16, 17], [22, 15], [15, 22]];
    flecks.forEach(([x, y], i) => { const c = hex(PRISM_FIRE[i % PRISM_FIRE.length]!); px(x, y, c); px(x + 1, y - 1, c); });
  }
  // JEWEL HEARTS 19 DEC: the jewel's own glowing heart (gemHearts.ts), set low-right of the glint
  if (heart) for (const t of heartTexels(heart)) px(t.x, t.y, hex(t.c));
  // the L reflection along the table's top and left edge
  for (let i = 0; i < 7; i++) { px(9 + i, 7, hex(r.light)); px(7, 9 + i, hex(r.light)); }
  // the star glint
  const { x: gx, y: gy } = GLINT_AT;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) px(gx + dx, gy + dy, hex(r.glint));
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]] as const) px(gx + dx, gy + dy, hex(r.light));
  for (const [dx, dy] of [[0, -3], [0, 3]] as const) px(gx + dx, gy + dy, hex(r.mid));
  px(gx, gy, hex(r.glint));
  // a small reflection low on the right (a heart sits there instead)
  if (!heart) { px(22, 21, hex(r.mid)); px(23, 20, hex(r.mid)); px(21, 22, hex(r.mid)); }
}

/** GEM BLOCKS 19 DEC: the cut round a face (rim, outer bevel, reversed inner step); the table stays as drawn. */
function gemCut(g: G, kind: GemKind): void {
  for (let y = 0; y < GEM_S; y++)
    for (let x = 0; x < GEM_S; x++) {
      const c = gemCutColor(kind, x, y);
      if (!c) continue;
      g.fillStyle = hex(c);
      g.fillRect(x, y, 1, 1);
    }
}

export function drawPattern(g: G, rnd: () => number, look: BlockLook, top: boolean): void {
  const base = hex(top ? look.top : look.base);
  const detail = hex(look.detail);
  const dark = shade(hex(look.base), -0.45);
  const mortar = look.mortar ? hex(look.mortar) : dark;
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  switch (look.pattern) {
    case 'gem':
      // GEM BLOCKS 19 DEC: the table of a full gem face (the cut follows below)
      gemTable(g, look.gem ?? 'crystal', look.heart);
      break;
    // LEGENDARY ROAD 9 DEC: the five precious blocks each get their own emblem face (precious blocks must look it).
    case 'sunburst': {
      // sunstone: a sun with 8 rays on warm glass
      const c = S / 2 - 0.5;
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const dx = x - c, dy = y - c, r = Math.hypot(dx, dy);
          const ray = Math.abs(Math.sin(Math.atan2(dy, dx) * 4)) < 0.22 && r > 6 && r < 14;
          if (ray) { g.fillStyle = detail; g.fillRect(x, y, 1, 1); }
          if (r < 6) { g.fillStyle = r < 3 ? hex('white') : r < 5 ? hex('butter') : detail; g.fillRect(x, y, 1, 1); }
        }
      break;
    }
    case 'starfield': {
      // starcore: night glass with a field of tiny stars and one bright four-point star at the heart
      speckle(g, rnd, shade(detail, -0.1), 10);
      speckle(g, rnd, hex('white'), 4);
      g.fillStyle = detail;
      g.fillRect(15, 6, 2, 20);
      g.fillRect(6, 15, 20, 2);
      g.fillRect(13, 12, 6, 8);
      g.fillRect(12, 13, 8, 6);
      g.fillStyle = hex('white');
      g.fillRect(14, 14, 4, 4);
      break;
    }
    case 'tide': {
      // tidestone: three rolling waves with foam on the crests
      for (let x = 0; x < S; x++)
        for (const y0 of [6, 16, 26]) {
          const y = Math.round(y0 + Math.sin((x / S) * Math.PI * 4) * 2.5);
          g.fillStyle = detail;
          g.fillRect(x, y, 1, 2);
          g.fillStyle = shade(base, 0.2);
          g.fillRect(x, y + 2, 1, 1);
          if (Math.sin((x / S) * Math.PI * 4) > 0.85) { g.fillStyle = hex('white'); g.fillRect(x, y - 1, 1, 1); }
        }
      break;
    }
    case 'hearth': {
      // hearthstar: a gold frame round a radiant eight-point star with a white heart
      g.fillStyle = detail;
      g.fillRect(3, 3, S - 6, 2);
      g.fillRect(3, S - 5, S - 6, 2);
      g.fillRect(3, 3, 2, S - 6);
      g.fillRect(S - 5, 3, 2, S - 6);
      const c = S / 2 - 0.5;
      for (let y = 6; y < S - 6; y++)
        for (let x = 6; x < S - 6; x++) {
          const dx = x - c, dy = y - c, r = Math.hypot(dx, dy);
          const a = Math.atan2(dy, dx);
          const edge = 3.5 + 6 * Math.pow(Math.abs(Math.cos(a * 4)), 6);
          if (r < edge) { g.fillStyle = r < 2.6 ? hex('white') : r < 4.4 ? hex('butter') : hex('orange'); g.fillRect(x, y, 1, 1); }
        }
      break;
    }
    case 'moon': {
      // moonwell: a silver crescent over still water rings, two small stars
      const cx = 15.5, cy = 12.5;
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const r1 = Math.hypot(x - cx, y - cy);
          const r2 = Math.hypot(x - cx - 3, y - cy + 2);
          if (r1 < 7.5 && r2 > 6.5) { g.fillStyle = r1 < 6 ? detail : hex('white'); g.fillRect(x, y, 1, 1); }
          const ring = Math.hypot((x - 15.5) / 1.8, y - 26);
          if (Math.abs(ring - 3) < 0.6 || Math.abs(ring - 5.6) < 0.6) { g.fillStyle = shade(base, 0.35); g.fillRect(x, y, 1, 1); }
        }
      g.fillStyle = hex('white');
      for (const [x, y] of [[5, 5], [26, 8], [7, 18]] as const) { g.fillRect(x, y, 1, 1); }
      g.fillStyle = detail;
      g.fillRect(25, 18, 1, 1);
      break;
    }
    case 'scallop': {
      // Mirrored half shell. Each tessera takes two texels, with cream grout between the ribs.
      speckle(g, rnd, hex('sand'), 22);
      const shell = ['     ##', '  ## #o', ' #oo#oo', ' #oo#o+', '#+oo#o+', '#+oo+#+', ' #+oo#+', '  #+o#+', '   #+#o', '   #o+o', '  #oooo', '  #####'];
      for (const [j, row] of shell.entries()) {
        for (let i = 0; i < row.length; i++) {
          const c = row[i];
          if (c === ' ') continue;
          g.fillStyle = c === '#' ? mortar : c === 'o' ? detail : base;
          for (const x of [2 + i * 2, 28 - i * 2]) g.fillRect(x, 4 + j * 2, 2, 2);
        }
      }
      g.fillStyle = mortar;
      for (const x of [2, 27]) for (const y of [2, 27]) g.fillRect(x, y, 3, 3);
      break;
    }
    case 'hawser': {
      if (top) {
        // Sawn end grain and a split running in from the rim.
        for (const inset of [3, 7, 11]) {
          for (const edge of [inset, 30 - inset]) {
            g.fillStyle = hex('oak');
            g.fillRect(edge, inset + 2, 2, 28 - inset * 2);
            g.fillRect(inset + 2, edge, 28 - inset * 2, 2);
          }
        }
        g.fillStyle = mortar;
        g.fillRect(15, 14, 4, 3);
        g.fillRect(9, 21, 2, 10);
        g.fillRect(11, 18, 2, 5);
        break;
      }
      for (const x of [2, 7, 14, 17, 25, 30]) {
        g.fillStyle = mortar;
        g.fillRect(x, 0, 1, S);
        g.fillStyle = hex('tan');
        g.fillRect(x + 1, Math.floor(rnd() * 12), 1, 14);
      }
      // Two turns of twisted rope, with a cast shadow beneath each band.
      for (const y of [4, 21]) {
        g.fillStyle = mortar;
        g.fillRect(0, y - 1, S, 9);
        for (let j = 0; j < 6; j++) {
          g.fillStyle = j < 3 ? detail : hex('sand');
          g.fillRect(0, y + j, S, 1);
          for (let x = -8; x < S; x += 8) {
            g.fillStyle = hex('oak');
            g.fillRect(x + j, y + j, 2, 1);
            g.fillStyle = detail;
            g.fillRect(x + j + 2, y + j, 1, 1);
          }
        }
      }
      break;
    }
    case 'sea_brick': {
      // Offset blue and green courses with salt-pale joints and a glazed upper edge.
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      const accent = hex(top ? 'pine' : 'navy');
      for (let row = 0; row < 4; row++) {
        const y = row * 8;
        for (let x = row % 2 ? -8 : 0; x < S; x += 16) {
          g.fillStyle = (x === 8 || (row === 2 && x === 0)) ? accent : base;
          g.fillRect(x, y, 15, 7);
          g.fillStyle = detail;
          g.fillRect(x + 1, y, 13, 1);
          g.fillRect(x, y + 1, 1, 4);
          g.fillStyle = hex('cyan');
          g.fillRect(x + 2, y, 3, 1);
        }
      }
      break;
    }
    case 'limewash': {
      // Short trowel marks over plaster. Small broken edges expose the brick below.
      speckle(g, rnd, mortar, 13);
      for (const [x, y, w] of [[4, 6, 8], [14, 6, 4], [8, 10, 5], [22, 21, 7], [19, 25, 5]] as const) {
        g.fillStyle = mortar;
        g.fillRect(x - 1, y, w + 2, 2);
        g.fillRect(x + 1, y - 1, w - 2, 4);
        g.fillStyle = detail;
        g.fillRect(x, y, w, 1);
        g.fillRect(x + 1, y + 1, w - 2, 1);
      }
      g.fillStyle = hex('white');
      for (const [x, y] of [[2, 15], [21, 9], [9, 24], [24, 24]] as const) g.fillRect(x, y, 4, 1);
      break;
    }
    case 'trellis': {
      // Each fence post and rail takes a whole face. Keep the lattice open and fruit in bold clusters.
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y++) {
        for (let x = -16; x < S; x += 16) {
          g.fillStyle = base;
          g.fillRect(x + y % 16, y, 4, 1);
          g.fillRect(x + 15 - y % 16, y, 4, 1);
          g.fillStyle = hex('cream');
          g.fillRect(x + 15 - y % 16, y, 1, 1);
        }
      }
      for (const [x, y] of [[8, 7], [23, 15]] as const) {
        g.fillStyle = hex('forest');
        g.fillRect(x - 8, y - 3, 10, 3);
        g.fillRect(x - 1, y - 2, 3, 6);
        g.fillRect(x, y, 9, 3);
        g.fillStyle = hex('green');
        g.fillRect(x + 1, y - 5, 6, 6);
        g.fillRect(x - 6, y - 2, 5, 5);
        g.fillStyle = hex('lime');
        g.fillRect(x + 3, y - 5, 4, 2);
        g.fillRect(x - 6, y - 2, 3, 2);
        for (const [dx, dy] of [[-5, 3], [0, 3], [5, 3], [-3, 7], [2, 7], [0, 11]] as const) {
          g.fillStyle = detail;
          g.fillRect(x + dx - 2, y + dy, 5, 5);
          g.fillStyle = hex('orchid');
          g.fillRect(x + dx - 2, y + dy, 4, 3);
          g.fillStyle = hex('rose');
          g.fillRect(x + dx - 1, y + dy, 2, 1);
        }
      }
      break;
    }
    case 'coping': {
      // Paired fired-clay caps. Carry the centre joint over the rounded lip to the slab face.
      speckle(g, rnd, hex(top ? 'rust' : 'clay'), 26);
      for (const y of top ? [2, 27] : [2, 10]) {
        g.fillStyle = detail;
        g.fillRect(0, y, S, 1);
        g.fillStyle = hex('rust');
        g.fillRect(0, y + 1, S, 2);
      }
      if (!top) {
        g.fillStyle = hex('clay');
        g.fillRect(0, 3, S, 7);
        g.fillStyle = mortar;
        g.fillRect(0, 12, S, 3);
        g.fillRect(0, 28, S, 2);
      }
      for (const x of [0, 16]) {
        g.fillStyle = mortar;
        g.fillRect(x, 0, 2, S);
        g.fillStyle = detail;
        g.fillRect(x + 2, 1, 1, top ? 28 : 9);
      }
      break;
    }
    case 'dock':
    case 'landing': {
      // The same woven ropes cross the dock boards, stair treads and risers.
      for (let y = 0; y < S; y += 8) {
        g.fillStyle = dark;
        g.fillRect(0, y, S, 1);
        g.fillStyle = shade(base, 0.18);
        g.fillRect(0, y + 1, S, 1);
        g.fillStyle = dark;
        for (const x of [3, 27]) g.fillRect(x, y + 4, 2, 2);
      }
      for (const x of [7, 21]) {
        g.fillStyle = dark;
        g.fillRect(x - 1, 0, 6, S);
        g.fillStyle = hex('sand');
        g.fillRect(x, 0, 4, S);
        g.fillStyle = detail;
        for (let y = -1; y < S; y += 4) {
          g.fillRect(x, y + 1, 2, 2);
          g.fillRect(x + 2, y, 2, 2);
        }
      }
      break;
    }
    case 'gravel': {
      // Rounded river chips bedded in sand, with scattered cool stones.
      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 5; col++) {
          const x = col * 6 + (row % 2 ? 3 : 1);
          const y = row * 5 + 1;
          const w = rnd() < 0.5 ? 4 : 5;
          g.fillStyle = (row + 2 * col) % 5 === 0 ? detail : shade(base, -0.22);
          g.fillRect(x + 1, y + 1, w - 2, 3);
          g.fillRect(x, y + 1, w, 2);
          g.fillStyle = shade(base, 0.2);
          g.fillRect(x + 1, y, w - 2, 1);
        }
      }
      break;
    }
    case 'planks':
      for (let row = 0; row < 4; row++) {
        g.fillStyle = shade(base, (rnd() - 0.5) * 0.22);
        g.fillRect(0, row * 8, S, 8);
        g.fillStyle = dark;
        g.fillRect(0, row * 8, S, 1);
        g.fillRect((row * 11 + 5) % S, row * 8, 1, 8);
        // one soft highlight line under the seam (3 tones: seam, board, light), no speckle
        g.fillStyle = shade(base, 0.16);
        g.fillRect(0, row * 8 + 1, S, 1);
      }
      // two knots
      g.fillStyle = dark;
      g.fillRect(8, 11, 2, 2);
      g.fillRect(22, 27, 2, 2);
      break;
    case 'brick':
      courses(g, rnd, base, mortar, 4, 2, 0.3);
      break;
    case 'stone':
      courses(g, rnd, base, mortar, 2, 2, 0.25);
      // three designed chips instead of random speckle
      g.fillStyle = shade(base, -0.2);
      for (const [x, y] of [[6, 9], [22, 5], [12, 24]] as const) g.fillRect(x, y, 3, 2);
      break;
    case 'tile':
      courses(g, rnd, base, mortar, 2, 2, 0.08);
      break;
    case 'mosaic': {
      // SPLICE TREE S1 (art pass 17 Dec): a grid of small square tiles, four by four, CHECKERED in two tones of the stone, each tile lit
      // on its top edge, in thin joints: reads as laid tiles at a glance (polished bricks: granite tiles, chalk tiles)
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      const alt = dim(base);
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 4; col++) {
          const c = (row + col) % 2 ? alt : base;
          g.fillStyle = c;
          g.fillRect(col * 8, row * 8, 7, 7);
          g.fillStyle = shiftStep(c, 1);
          g.fillRect(col * 8, row * 8, 6, 1);
        }
      break;
    }
    case 'slab': {
      // SPLICE TREE art pass 17 Dec: POLISHED stone. One big smooth slab (two on a side, a hairline joint) with a glossy diagonal
      // reflection (a wide band and a thin one), so polish reads at a glance and never as rough stone.
      const gleam = shiftStep(base, 1) === base ? dim(base) : shiftStep(base, 1);
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const d = x + y;
          if ((d >= 20 && d <= 24) || d === 29) {
            g.fillStyle = gleam;
            g.fillRect(x, y, 1, 1);
          }
        }
      g.fillStyle = shiftStep(gleam, 1);
      g.fillRect(8, 13, 2, 1);
      g.fillRect(9, 12, 1, 3);
      if (!top) {
        g.fillStyle = mortar;
        g.fillRect(0, 15, S, 1);
        g.fillRect(20, 16, 1, 16);
      }
      break;
    }
    case 'nodule': {
      // SPLICE TREE art pass 17 Dec: raw FLINT: dark glassy nodules bedded in their pale chalky rind (the mortar colour), each with a
      // lit facet and a white glint
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      speckle(g, rnd, dim(mortar), 5);
      const lumps = [[1, 1, 12, 9], [15, 2, 15, 8], [1, 12, 9, 9], [12, 12, 11, 8], [25, 12, 6, 9], [2, 23, 12, 8], [16, 22, 14, 9]] as const;
      for (const [x, y, w, h] of lumps) {
        g.fillStyle = base;
        g.fillRect(x + 1, y, w - 2, h);
        g.fillRect(x, y + 1, w, h - 2);
        g.fillStyle = detail;
        g.fillRect(x + 2, y + 1, w - 5, 1);
        g.fillRect(x + 1, y + 2, 2, h - 5);
        g.fillStyle = hex('white');
        g.fillRect(x + 2, y + 2, 1, 1);
      }
      break;
    }
    case 'knapped': {
      // SPLICE TREE art pass 17 Dec: KNAPPED FLINT walling: squared black flints of mixed widths, coursed in pale lime mortar, each split
      // face lit with a facet and a white glint (flushwork)
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      const widths = [[7, 9, 6, 10], [9, 6, 8, 9], [6, 10, 7, 9], [8, 7, 9, 8]] as const;
      for (let row = 0; row < 4; row++) {
        let x = row % 2 ? -3 : 0;
        for (let i = 0; x < S; i = (i + 1) % 4) {
          const w = widths[row]![i]!;
          const c = rnd() < 0.3 ? detail : base;
          g.fillStyle = c;
          g.fillRect(x + 1, row * 8 + 1, w - 2, 6);
          g.fillStyle = shiftStep(c, 1);
          g.fillRect(x + 1, row * 8 + 1, w - 3, 1);
          g.fillRect(x + 1, row * 8 + 2, 1, 2);
          if ((row + i) % 2 === 0) {
            g.fillStyle = hex('white');
            g.fillRect(x + 2, row * 8 + 2, 1, 1);
          }
          x += w;
        }
      }
      break;
    }
    case 'trowel': {
      // SPLICE TREE art pass 17 Dec: MORTAR: wet lime, smoothed in sweeping trowel ridges (a lit crest over a shaded trough), a little grit
      for (let k = 0; k < 5; k++) {
        const y0 = 3 + k * 7;
        for (let x = 0; x < S; x++) {
          const y = y0 + Math.round(1.6 * Math.sin((x + k * 5) / 4.5));
          g.fillStyle = shiftStep(base, 1) === base ? hex('white') : shiftStep(base, 1);
          g.fillRect(x, y, 1, 1);
          g.fillStyle = dim(base);
          g.fillRect(x, y + 1, 1, 1);
        }
      }
      speckle(g, rnd, detail, 7);
      break;
    }
    case 'ripple': {
      // SPLICE TREE art pass 17 Dec: SAND: wind ripples on top (lit crest, soft trough); the sides are loose sand with grains, darker at
      // the foot
      if (top) {
        for (let k = 0; k < 6; k++) {
          const y0 = 2 + Math.round(k * 5.3);
          for (let x = 0; x < S; x++) {
            const y = y0 + Math.round(1.2 * Math.sin(x / 3.2 + k * 1.3));
            g.fillStyle = shiftStep(base, 1);
            g.fillRect(x, y, 1, 1);
            g.fillStyle = dim(base);
            g.fillRect(x, y + 1, 1, 1);
          }
        }
      } else {
        g.fillStyle = dim(base);
        g.fillRect(0, S - 7, S, 7);
        g.fillStyle = shiftStep(base, 1);
        g.fillRect(0, 1, S, 2);
        speckle(g, rnd, detail, 14);
        speckle(g, rnd, shiftStep(base, 1), 8);
      }
      break;
    }
    case 'hextile': {
      // SPLICE TREE S2 (GLAZED work): an OCTAGON-AND-DOT tile floor: a straight grid of glazed octagons in pale grout, a small diamond of the
      // detail colour where four corners meet, each tile lit on its top edge with a white glaze glint (never bricks, never the square mosaic)
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      const alt = dim(base);
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 4; col++) {
          const c = (row + col) % 2 ? alt : base;
          for (let v = 0; v < 7; v++)
            for (let u = 0; u < 7; u++) {
              if (Math.min(u, 6 - u) + Math.min(v, 6 - v) < 2) continue; // the cut corners
              g.fillStyle = v <= 1 && Math.min(u, 6 - u) + v >= 2 && v === Math.max(0, 2 - Math.min(u, 6 - u)) ? shiftStep(c, 1) : v === 6 || (v === 5 && Math.min(u, 6 - u) < 1) ? dim(c) : c;
              g.fillRect(col * 8 + u, row * 8 + v, 1, 1);
            }
          g.fillStyle = hex('white');
          g.fillRect(col * 8 + 2, row * 8 + 2, 2, 1);
        }
      // the dots: a little diamond where four tiles meet
      g.fillStyle = detail;
      for (let row = 0; row <= 4; row++)
        for (let col = 0; col <= 4; col++) {
          const x = col * 8 - 1;
          const y = row * 8 - 1;
          g.fillRect(x, y - 1, 1, 3);
          g.fillRect(x - 1, y, 3, 1);
        }
      break;
    }
    case 'parquet': {
      // SPLICE TREE S2 (GLAZED work on wood; round 2: bigger for the icon): varnished PARQUET, a basket weave of four 4 px boards per
      // 16 px square, the squares turned in turn, dark joints, and a varnish gleam running across the whole face
      for (let by = 0; by < 2; by++)
        for (let bx = 0; bx < 2; bx++) {
          const across = (bx + by) % 2 === 0;
          for (let k = 0; k < 4; k++) {
            g.fillStyle = shade(base, (((bx * 3 + by * 5 + k * 7) % 5) - 2) * 0.06);
            if (across) g.fillRect(bx * 16, by * 16 + k * 4, 16, 4);
            else g.fillRect(bx * 16 + k * 4, by * 16, 4, 16);
            g.fillStyle = shade(base, -0.22);
            if (across) g.fillRect(bx * 16, by * 16 + k * 4 + 3, 16, 1);
            else g.fillRect(bx * 16 + k * 4 + 3, by * 16, 1, 16);
          }
          g.fillStyle = dark;
          g.fillRect(bx * 16, by * 16, 16, 1);
          g.fillRect(bx * 16, by * 16, 1, 16);
        }
      // the varnish gleam: a diagonal band one step lighter, never on a joint
      const gleam = shiftStep(base, 1) === base ? hex('white') : shiftStep(base, 1);
      for (let y = 1; y < S; y++)
        for (let x = 1; x < S; x++) {
          const d = x + y;
          if (x % 16 === 0 || y % 16 === 0) continue;
          if ((d >= 16 && d <= 18) || d === 22) {
            g.fillStyle = gleam;
            g.fillRect(x, y, 1, 1);
          }
        }
      break;
    }
    case 'relief': {
      // SPLICE TREE S2 (CARVED stone; round 2): a QUATREFOIL boss raised out of a sunk field, a pierced heart with a detail-colour dot
      carvedFrame(g, base, mortar);
      raised(g, quatrefoil, base);
      sunk(g, (x, y) => r2(x, y) <= 5 || ([[-5.5, 0], [5.5, 0], [0, -5.5], [0, 5.5]] as const).some(([dx, dy]) => r2(x, y, C + dx, C + dy) <= 2.3), mortar, base);
      g.fillStyle = detail;
      g.fillRect(15, 15, 2, 2);
      break;
    }
    case 'tracery': {
      // round 2 (CARVED stone bricks): a gothic TWIN LANCET window: a shallow pointed arch, two deep pierced lancets and a round oculus
      // (the top: the quatrefoil)
      carvedFrame(g, base, mortar, top);
      if (top) {
        raised(g, quatrefoil, base);
        break;
      }
      const arch = (x: number, y: number, cx: number, w: number, r: number, spring: number, foot: number): boolean =>
        y <= foot && Math.abs(x - cx) <= w && (y >= spring || (r2(x, y, cx - w + r, spring) <= r * r && r2(x, y, cx + w - r, spring) <= r * r));
      sunk(g, (x, y) => arch(x, y, C, 10.5, 13.5, 15, 28), dim(base), base);
      sunk(g, (x, y) => arch(x, y, 10.5, 3, 4.2, 17, 26) || arch(x, y, 20.5, 3, 4.2, 17, 26) || r2(x, y, C, 8.5) <= 6.5, mortar, base);
      g.fillStyle = shade(hex(look.base), -0.2);
      g.fillRect(4, 27, S - 8, 1);
      break;
    }
    case 'sunwheel': {
      // round 2 (CARVED granite): a SPOKED WHEEL: a raised rim, a hub and eight spokes in a sunk roundel
      carvedFrame(g, base, mortar);
      raised(g, (x, y) => {
        const q = r2(x, y);
        if (q > 11 * 11) return false;
        if (q >= 8.4 * 8.4 || q <= 3.2 * 3.2) return true;
        const a = Math.atan2(y - C, x - C);
        const k = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
        return Math.abs(Math.sqrt(q) * Math.sin(a - k)) <= 0.85;
      }, base);
      g.fillStyle = detail;
      g.fillRect(15, 15, 2, 2);
      break;
    }
    case 'chevron': {
      // round 2 (CARVED sandstone): Norman CHEVRON mouldings, three raised zigzag bands across a sunk field
      carvedFrame(g, base, mortar);
      raised(g, (x, y) => {
        if (x < 5 || x > S - 6) return false;
        const t = Math.abs((((x - 4) % 8) + 8) % 8 - 4) - 2;
        return [9, 16, 23].some((yc) => Math.abs(y - (yc + t)) <= 1);
      }, base);
      break;
    }
    case 'spiral': {
      // round 2 (CARVED chalk): a raised drum carved with a deep SPIRAL groove (two and a half turns)
      carvedFrame(g, base, mortar);
      const disk: Mask = (x, y) => r2(x, y) <= 10.6 * 10.6;
      raised(g, disk, base);
      sunk(g, (x, y) => {
        const r = Math.sqrt(r2(x, y));
        if (r > 9.4 || r < 0.8) return false;
        const a = (Math.atan2(y - C, x - C) + 2 * Math.PI) % (2 * Math.PI);
        const s = r - (3.6 * a) / (2 * Math.PI);
        return Math.abs(s - Math.round(s / 3.6) * 3.6) < 0.95;
      }, mortar, base);
      break;
    }
    case 'fluted': {
      // round 2 (CARVED marble): a classical PILASTER, capital and base mouldings, three sunk flutes, gilt volutes (the top: the quatrefoil)
      carvedFrame(g, base, mortar);
      if (top) {
        raised(g, quatrefoil, base);
        break;
      }
      raised(g, (x, y) => (x >= 9 && x <= 22 && y >= 8 && y <= 23) || (x >= 6 && x <= 25 && ((y >= 5 && y <= 7) || (y >= 24 && y <= 26))), base);
      sunk(g, (x, y) => [11, 15, 19].some((fx) => x >= fx && x <= fx + 1) && y >= 10 && y <= 21 && !((y === 10 || y === 21) && x % 2 === 0), mortar, base);
      g.fillStyle = hex('gold');
      for (const [x, y] of [[6, 5], [24, 5]] as const) g.fillRect(x, y, 2, 2);
      break;
    }
    case 'fleur': {
      // round 2 (CARVED terracotta): a pressed tile with a raised FLEUR-DE-LIS on a sunk ground
      carvedFrame(g, base, mortar);
      raised(g, (x, y) => FLEUR[y - 7]?.[x - 8] === '#', base);
      g.fillStyle = detail;
      g.fillRect(15, 18, 2, 2);
      break;
    }
    case 'diaper': {
      // round 2 (CARVED brick): rubbed brick courses under a raised DIAMOND DIAPER lattice, a detail dot in each diamond
      courses(g, rnd, base, mortar, 4, 2, 0.2);
      raised(g, (x, y) => x >= 3 && x <= S - 4 && y >= 3 && y <= S - 4 && (((x + y) % 12) < 2 || ((((x - y) % 12) + 12) % 12) < 2), shiftStep(base, 1) === base ? base : shiftStep(base, 1));
      g.fillStyle = detail;
      for (const [x, y] of [[9, 3], [15, 9], [9, 15], [21, 15], [15, 21], [21, 3], [3, 9], [27, 9], [3, 21], [27, 21], [9, 27], [21, 27]] as const) g.fillRect(x, y + 3, 2, 2);
      gilt(g);
      break;
    }
    case 'vinescroll': {
      // round 2 (CARVED porcelain): a VINE SCROLL: a raised wavy stem with leaves in the detail colour on a sunk ground
      carvedFrame(g, base, mortar);
      const vy = (x: number): number => C + 5 * Math.sin(((x - 4) / 22) * 2 * Math.PI);
      // the scroll is painted in cobalt under the glaze (navy stem, sky leaves), the way blue-and-white porcelain is
      raised(g, (x, y) => x >= 5 && x <= S - 6 && Math.abs(y - vy(x)) <= 1, hex('navy'));
      for (const [lx, side] of [[8, 1], [13, -1], [19, 1], [24, -1]] as const) {
        const ly = vy(lx) + side * 3.4;
        raised(g, (x, y) => ((x - lx) / 2.6) ** 2 + ((y - ly) / 1.7) ** 2 <= 1, hex('sky'));
      }
      break;
    }
    case 'panel': {
      // SPLICE TREE S2 (CARVED planks): a framed wainscot PANEL: grained stiles round a raised field with a carved linenfold (three
      // folds, lit crests and shaded troughs), bevelled into the frame; round 2: gilt studs
      for (let x = 0; x < S; x += 4) {
        g.fillStyle = shade(base, -0.12);
        g.fillRect(x, 0, 1, S);
      }
      g.fillStyle = dark;
      g.fillRect(5, 5, S - 10, S - 10);
      g.fillStyle = shiftStep(base, 1) === base ? hex('white') : shiftStep(base, 1);
      g.fillRect(6, S - 6, S - 11, 1);
      g.fillRect(S - 6, 6, 1, S - 11);
      for (let y = 7; y < S - 7; y++)
        for (let x = 7; x < S - 7; x++) {
          const f = (x - 7) % 6;
          g.fillStyle = f === 0 ? shade(base, -0.3) : f === 1 ? shiftStep(base, 1) : f === 5 ? shade(base, -0.15) : base;
          g.fillRect(x, y, 1, 1);
        }
      g.fillStyle = dark;
      for (const x of [7, 13, 19]) {
        g.fillRect(x + 2, 7, 2, 1);
        g.fillRect(x + 2, S - 8, 2, 1);
      }
      gilt(g);
      break;
    }
    case 'leafboss': {
      // round 2 (CARVED oak): an OAK-LEAF boss: a raised lobed leaf with a sunk midrib and two acorns at its stem
      carvedFrame(g, base, mortar);
      const hw = (y: number): number => (y < 5 || y > 22 ? -1 : Math.sin((Math.PI * (y - 4)) / 19) * (4.2 + 2.3 * Math.sin((y - 5) * 1.1)));
      raised(g, (x, y) => Math.abs(x - C) <= hw(y) || (y >= 22 && y <= 26 && x >= 15 && x <= 16), base);
      sunk(g, (x, y) => x === 15 && y >= 7 && y <= 21, dim(base), base);
      for (const ax of [11, 20]) {
        raised(g, (x, y) => ((x - ax - 0.5) / 1.8) ** 2 + ((y - 24.5) / 2) ** 2 <= 1, shiftStep(base, 1) === base ? base : shiftStep(base, 1));
        g.fillStyle = detail;
        g.fillRect(ax - 1, 22, 4, 1);
      }
      break;
    }
    case 'knotwork': {
      // round 2 (CARVED bog oak): a KNOT of four interlaced rings round a ring heart, a GOLD inlay thread down every band
      carvedFrame(g, base, mortar);
      const rings = [[11, 11], [20, 11], [11, 20], [20, 20]] as const;
      const band = (x: number, y: number, cx: number, cy: number): boolean => Math.abs(Math.sqrt(r2(x, y, cx, cy)) - 4.6) <= 1.2;
      const knot: Mask = (x, y) => rings.some(([cx, cy]) => band(x, y, cx + 0.5, cy + 0.5)) || Math.abs(Math.sqrt(r2(x, y)) - 2.6) <= 0.9;
      raised(g, knot, shiftStep(base, 2) === base ? shiftStep(base, 1) : shiftStep(base, 2));
      g.fillStyle = hex('gold');
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++)
          if (rings.some(([cx, cy]) => Math.abs(Math.sqrt(r2(x, y, cx + 0.5, cy + 0.5)) - 4.6) <= 0.35)) g.fillRect(x, y, 1, 1);
      break;
    }
    // ---------- SPLICE TREE S3: the dyed families (each its own face) and the pigment cake ----------
    case 'plaster': {
      // DYED PLASTER (mortar + a pigment): a coloured lime wall, a few broad trowel sweeps one step lighter, and on the sides a STENCILLED
      // FRIEZE under the top (a deep band between two cream lines with cream lozenges and dots) and a deep skirting at the foot
      const lit = shiftStep(base, 1) === base ? hex('white') : shiftStep(base, 1);
      for (const [x0, y0, len] of [[3, 14, 11], [17, 19, 12], [6, 24, 9], [20, 12, 8]] as const)
        for (let i = 0; i < len; i++) {
          g.fillStyle = lit;
          g.fillRect(x0 + i, y0 + Math.round(1.4 * Math.sin(i / 3)), 1, 1);
        }
      speckle(g, rnd, dim(base), 6);
      if (top) {
        g.fillStyle = mortar;
        g.fillRect(2, 2, S - 4, 1);
        g.fillRect(2, S - 3, S - 4, 1);
        g.fillRect(2, 2, 1, S - 4);
        g.fillRect(S - 3, 2, 1, S - 4);
        break;
      }
      g.fillStyle = detail;
      g.fillRect(0, 3, S, 7);
      g.fillRect(0, S - 4, S, 3);
      g.fillStyle = mortar;
      g.fillRect(0, 2, S, 1);
      g.fillRect(0, 10, S, 1);
      g.fillRect(0, S - 5, S, 1);
      for (let k = 0; k < 4; k++) {
        const cx = k * 8 + 4;
        g.fillRect(cx - 1, 5, 3, 3);
        g.fillRect(cx, 4, 1, 5);
        g.fillRect(cx - 2, 6, 5, 1);
        g.fillRect(k * 8, 6, 1, 1);
      }
      break;
    }
    case 'painted': {
      // PAINTED PLANKS: four UPRIGHT boards (plain planks lie flat), each in the paint with a lit left edge and a dark seam; the paint is
      // worn back to the bare oak at the board ends and in a few chips along the seams; two nail heads per board
      const lit = shiftStep(base, 1) === base ? hex('white') : shiftStep(base, 1);
      for (let k = 0; k < 4; k++) {
        const x0 = k * 8;
        g.fillStyle = dark;
        g.fillRect(x0, 0, 1, S);
        g.fillStyle = lit;
        g.fillRect(x0 + 1, 0, 1, S);
        g.fillStyle = mortar;
        for (const [dx, y, w, h] of [[2 + ((k * 3) % 4), 0, 3, 1], [3, 0, 1, 2], [1 + ((k * 5) % 5), S - 1, 4, 1], [5, S - 2, 2, 1]] as const) g.fillRect(x0 + dx, y, w, h);
        for (let n = 0; n < 2; n++) {
          const y = 6 + Math.floor(rnd() * 20);
          g.fillRect(x0 + 1, y, 1, 2 + n);
          if (rnd() < 0.6) g.fillRect(x0 + 2, y + 1, 1, 1);
        }
        g.fillStyle = detail;
        g.fillRect(x0 + 6, 2 + ((k * 7) % 5), 1, 9);
        g.fillRect(x0 + 5, 17 + ((k * 3) % 6), 1, 7);
        g.fillStyle = hex('ink');
        g.fillRect(x0 + 4, 3, 1, 1);
        g.fillRect(x0 + 4, S - 5, 1, 1);
        g.fillStyle = hex('silver');
        g.fillRect(x0 + 4, 2, 1, 1);
        g.fillRect(x0 + 4, S - 6, 1, 1);
      }
      break;
    }
    case 'kilim': {
      // DYED RUG: a flat-woven KILIM (the plain woven rug has a medallion): tan weft stripes at both ends, a deep line, and across the middle
      // a row of stepped lozenges in the deep colour with tan hearts, saw-teeth above and below; a fine horizontal weave over it all
      for (let y = 1; y < S; y += 2) for (let x = y % 4 === 1 ? 0 : 1; x < S; x += 2) {
        g.fillStyle = shade(base, -0.15);
        g.fillRect(x, y, 1, 1);
      }
      g.fillStyle = mortar;
      g.fillRect(0, 1, S, 2);
      g.fillRect(0, S - 3, S, 2);
      g.fillStyle = detail;
      g.fillRect(0, 4, S, 1);
      g.fillRect(0, S - 5, S, 1);
      for (let x = 0; x < S; x++) {
        if (x % 4 < 2) {
          g.fillRect(x, 8, 1, 1);
          g.fillRect(x, 23, 1, 1);
        }
        if (x % 4 === 0 || x % 4 === 3) {
          g.fillRect(x, 7, 1, 1);
          g.fillRect(x, 24, 1, 1);
        }
      }
      for (let y = 9; y <= 22; y++)
        for (let x = 0; x < S; x++) {
          const dx = Math.abs(((x + 8) % 16) - 7.5);
          const dy = Math.abs(y - 15.5);
          const d = Math.floor(dx / 2) * 2 + Math.floor(dy / 2) * 2;
          if (d >= 6 && d <= 8) {
            g.fillStyle = detail;
            g.fillRect(x, y, 1, 1);
          } else if (d <= 2) {
            g.fillStyle = mortar;
            g.fillRect(x, y, 1, 1);
          }
        }
      break;
    }
    case 'pantile': {
      // DYED ROOF TILES: round PANTILES (the plain roof is fish scales): four upright rolls, each lit on its left flank and shaded on its
      // right, every other roll a sunk pan one step darker; courses every 8 px end in a lit lip over a dark shadow; walnut gaps
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      // the ends of a ramp (plum, night) have no darker step: there the pans stay and the deep colour shades the right flank; plum lights
      // to orchid (its ramp's next step would be a red)
      const up = (c: string): string => (c === hex('plum') ? hex('orchid') : shiftStep(c, 1) === c ? hex('white') : shiftStep(c, 1));
      for (let k = 0; k < 4; k++) {
        const body = k % 2 ? dim(base) : base;
        const low = dim(body) === body ? detail : dim(body);
        const ramp = [mortar, up(body), body, body, body, body, low, dim(low) === low ? hex('ink') : dim(low)];
        for (let u = 1; u < 8; u++) {
          g.fillStyle = ramp[u]!;
          g.fillRect(k * 8 + u, 0, 1, S);
        }
        for (let row = 0; row < 4; row++) {
          const y = row * 8 + (k % 2 ? 4 : 0);
          g.fillStyle = dark;
          g.fillRect(k * 8 + 1, (y + 7) % S, 7, 1);
          g.fillStyle = detail;
          g.fillRect(k * 8 + 2, (y + 6) % S, 5, 1);
          g.fillStyle = up(body);
          g.fillRect(k * 8 + 2, y % S, 4, 1);
        }
      }
      break;
    }
    case 'delft': {
      // DYED PORCELAIN: four white glazed tiles in silver grout, each with a PAINTED FLOWER in the colour (four petals, a dark heart, a lit
      // petal edge) and quarter rings in the corners that close into a ring where four tiles meet; a glaze glint top-left
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, 1);
      g.fillRect(0, 16, S, 1);
      g.fillRect(0, 0, 1, S);
      g.fillRect(16, 0, 1, S);
      const deep = dim(detail) === detail ? hex('ink') : dim(detail);
      const lit = shiftStep(detail, 1) === detail ? hex('silver') : shiftStep(detail, 1);
      for (const [ox, oy] of [[0, 0], [16, 0], [0, 16], [16, 16]] as const)
        for (let y = 1; y < 16; y++)
          for (let x = 1; x < 16; x++) {
            const px = ox + x;
            const py = oy + y;
            const u = x - 8.5;
            const v = y - 8.5;
            const petal = ([[-3, 0], [3, 0], [0, -3], [0, 3]] as const).some(([a, b]) => (u - a) ** 2 + (v - b) ** 2 <= 3.6);
            const ring = Math.min(...([[0, 0], [16, 0], [0, 16], [16, 16]] as const).map(([cx, cy]) => Math.hypot(x - cx, y - cy)));
            if (Math.abs(u) <= 1 && Math.abs(v) <= 1) g.fillStyle = deep;
            else if (petal) g.fillStyle = (u < 0 && v < 0 && Math.abs(u) + Math.abs(v) > 3.2) ? lit : detail;
            else if (ring >= 3.5 && ring < 5) g.fillStyle = detail;
            else continue;
            g.fillRect(px, py, 1, 1);
          }
      g.fillStyle = hex('white');
      for (const [ox, oy] of [[0, 0], [16, 0], [0, 16], [16, 16]] as const) g.fillRect(ox + 2, oy + 2, 2, 1);
      break;
    }
    case 'dyecake': {
      // THE PIGMENTS: a pressed DYE CAKE: grainy colour, a lit rim at the top, a sunk round seal with the dye plant's leaf on every side;
      // the top is a heap of loose powder, lighter towards its peak
      speckle(g, rnd, detail, 14);
      speckle(g, rnd, hex(look.top), 8);
      const lit = shiftStep(base, 1) === base ? hex('white') : shiftStep(base, 1);
      if (top) {
        for (let y = 0; y < S; y++)
          for (let x = 0; x < S; x++) {
            const r = Math.hypot(x - 15.5, y - 15.5);
            if (r < 4) g.fillStyle = shiftStep(lit, 1) === lit ? hex('white') : shiftStep(lit, 1);
            else if (r < 9 && (x + y) % 3 !== 0) g.fillStyle = lit;
            else continue;
            g.fillRect(x, y, 1, 1);
          }
        break;
      }
      g.fillStyle = lit;
      g.fillRect(1, 1, S - 2, 2);
      sunk(g, (x, y) => Math.hypot(x - 15.5, y - 17) <= 8, dim(base), base);
      raised(g, (x, y) => {
        const dy = y - 17;
        return Math.abs(dy) <= 5 && Math.abs(x - 15.5) <= 3.2 - Math.abs(dy) * 0.55;
      }, mortar);
      g.fillStyle = dark;
      g.fillRect(15, 13, 1, 9);
      break;
    }
    case 'glass':
    case 'crystal':
      if (look.pattern === 'glass' && look.mortar) {
        // SH4 stained glass: lead came (the mortar colour) round the face and a cross, four panes; the shine stays in the top-left pane.
        g.fillStyle = mortar;
        g.fillRect(0, 0, S, 2); g.fillRect(0, S - 2, S, 2); g.fillRect(0, 0, 2, S); g.fillRect(S - 2, 0, 2, S);
        g.fillRect(S / 2 - 1, 0, 2, S); g.fillRect(0, S / 2 - 1, S, 2);
        g.fillStyle = shade(detail, 0.1);
        g.fillRect(S / 2 + 3, 4, 9, 9); g.fillRect(4, S / 2 + 3, 9, 9);
      }
      g.fillStyle = shade(base, 0.35);
      g.fillRect(4, 4, 3, 12);
      g.fillRect(4, 4, 10, 3);
      g.fillStyle = shade(detail, 0.1);
      g.fillRect(20, 22, 6, 2);
      if (look.pattern === 'crystal') {
        g.strokeStyle = shade(detail, 0.2);
        g.beginPath();
        g.moveTo(2, S - 2);
        g.lineTo(S / 2, 6);
        g.lineTo(S - 3, S - 4);
        g.stroke();
      }
      break;
    case 'metal':
      g.fillStyle = shade(base, -0.15);
      g.fillRect(0, S / 2 - 1, S, 2);
      g.fillRect(S / 2 - 1, 0, 2, S);
      g.fillStyle = shade(base, 0.3);
      g.fillRect(3, 3, 10, 1);
      g.fillStyle = detail;
      for (const [x, y] of [[4, 4], [S - 6, 4], [4, S - 6], [S - 6, S - 6]] as const) g.fillRect(x, y, 2, 2);
      break;
    case 'leaves':
      for (let i = 0; i < 26; i++) {
        g.fillStyle = shade(i % 3 ? base : detail, (rnd() - 0.5) * 0.3);
        g.fillRect(Math.floor(rnd() * S), Math.floor(rnd() * S), 4, 3);
      }
      break;
    case 'cloth':
      for (let row = 0; row < 8; row++) {
        g.fillStyle = shade(row % 2 ? base : detail, row % 2 ? 0 : -0.1);
        for (let x = (row % 2) * 2; x < S; x += 4) g.fillRect(x, row * 4, 2, 4);
      }
      break;
    case 'glow':
      g.fillStyle = base;
      g.fillRect(0, 0, S, S);
      g.fillStyle = detail;
      g.fillRect(6, 6, S - 12, S - 12);
      g.fillStyle = hex('orange');
      g.fillRect(11, 11, S - 22, S - 22);
      g.fillStyle = base;
      g.fillRect(S / 2 - 1, 0, 2, S);
      g.fillRect(0, S / 2 - 1, S, 2);
      break;
    case 'soil':
      // Calm soil: a few dark clods and light pebbles in fixed spots (no noise), one darker band at the foot of a side.
      g.fillStyle = shade(base, -0.22);
      for (const [x, y] of [[4, 6], [19, 4], [11, 15], [25, 18], [6, 24], [17, 26]] as const) g.fillRect(x, y, 4, 2);
      g.fillStyle = shade(base, 0.18);
      for (const [x, y] of [[13, 8], [26, 10], [4, 17], [21, 23]] as const) g.fillRect(x, y, 2, 2);
      if (!top) { g.fillStyle = shade(base, -0.14); g.fillRect(0, S - 6, S, 6); }
      break;
    case 'straw':
      // fewer, calmer straws (was 70 with a wide shade jitter: it read as noise at phone size)
      for (let i = 0; i < 26; i++) {
        g.fillStyle = shade(i % 3 ? base : detail, i % 2 ? 0.14 : -0.14);
        const x = Math.floor(rnd() * S);
        const y = Math.floor(rnd() * S);
        if (top) g.fillRect(x, y, 4, 1);
        else g.fillRect(x, y, 1, 4);
      }
      break;
    case 'rune':
      courses(g, rnd, base, mortar, 2, 2, 0.15);
      g.fillStyle = hex('orchid');
      g.fillRect(14, 6, 3, 20);
      g.fillRect(9, 11, 13, 3);
      g.fillRect(10, 20, 4, 3);
      break;
    // ---- C3 toy blocks ----
    case 'chime':
      if (top) {
        // Xylophone keys across the top: four notes of the scale on two dark rails.
        g.fillStyle = shade(detail, -0.2);
        g.fillRect(0, 6, S, 2);
        g.fillRect(0, S - 8, S, 2);
        ['red', 'gold', 'lime', 'sky'].forEach((n, i) => {
          const c = hex(n as 'red');
          g.fillStyle = c;
          g.fillRect(3 + i * 7, 3 + i, 5, S - 6 - i * 2);
          g.fillStyle = shade(c, 0.2);
          g.fillRect(3 + i * 7, 3 + i, 5, 1);
          g.fillStyle = hex('steel');
          g.fillRect(5 + i * 7, 7, 1, 1);
          g.fillRect(5 + i * 7, S - 8, 1, 1);
        });
      } else {
        // Wood with a band and a gold note on each side.
        g.fillStyle = shade(base, 0.12);
        g.fillRect(0, 1, S, 2);
        g.fillStyle = detail;
        g.fillRect(0, S - 5, S, 2);
        const note = hex('gold');
        g.fillStyle = note;
        g.fillRect(11, 17, 6, 5);
        g.fillRect(10, 18, 8, 3);
        g.fillRect(16, 7, 2, 12);
        g.fillRect(17, 7, 5, 2);
        g.fillRect(20, 9, 2, 3);
        g.fillStyle = shade(note, 0.25);
        g.fillRect(11, 18, 2, 1);
      }
      break;
    case 'cushion':
      if (top) {
        // A quilted cushion: diagonal stitching, four buttons, a soft light corner.
        g.fillStyle = shade(base, 0.12);
        g.fillRect(2, 2, 12, 12);
        g.fillStyle = shade(base, -0.18);
        for (let i = -S; i < S; i += 8) for (let k = 0; k < S; k += 2) {
          g.fillRect(i + k, k, 1, 1);
          g.fillRect(S - (i + k), k, 1, 1);
        }
        g.fillStyle = detail;
        for (const [x, y] of [[7, 7], [23, 7], [7, 23], [23, 23]] as const) g.fillRect(x, y, 3, 3);
        g.fillStyle = shade(detail, 0.25);
        for (const [x, y] of [[7, 7], [23, 7], [7, 23], [23, 23]] as const) g.fillRect(x, y, 1, 1);
      } else {
        // The cushion bulges over a wooden base with a gold coil.
        g.fillStyle = hex(look.top);
        g.fillRect(0, 0, S, 12);
        g.fillStyle = shade(hex(look.top), -0.2);
        g.fillRect(0, 11, S, 2);
        g.fillStyle = hex('oak');
        g.fillRect(0, 13, S, S - 13);
        g.fillStyle = shade(hex('oak'), -0.2);
        g.fillRect(0, S - 3, S, 3);
        g.fillStyle = detail;
        for (let x = 0; x < S; x++) g.fillRect(x, 16 + Math.abs(((x + 2) % 8) - 4) * 2, 1, 2);
      }
      break;
    case 'bell':
      if (top) {
        // The brass bell seen from above: a round dome with a light rim and the knob.
        g.fillStyle = shade(base, -0.1);
        g.fillRect(0, 0, S, S);
        g.fillStyle = detail;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if ((x - 15.5) ** 2 + (y - 15.5) ** 2 < 11 * 11) g.fillRect(x, y, 1, 1);
        g.fillStyle = shade(detail, 0.3);
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if ((x - 13) ** 2 + (y - 13) ** 2 < 4 * 4) g.fillRect(x, y, 1, 1);
        g.fillStyle = shade(detail, -0.3);
        g.fillRect(14, 14, 4, 4);
      } else {
        // Wood with a brass bell emblem and a brass foot band.
        g.fillStyle = detail;
        g.fillRect(0, S - 5, S, 3);
        g.fillRect(14, 4, 4, 2);
        g.fillRect(11, 6, 10, 4);
        g.fillRect(10, 10, 12, 6);
        g.fillRect(8, 16, 16, 3);
        g.fillStyle = shade(detail, 0.3);
        g.fillRect(12, 8, 2, 7);
        g.fillStyle = shade(detail, -0.3);
        g.fillRect(8, 18, 16, 1);
        g.fillRect(15, 19, 2, 2);
      }
      break;
    // ---- MORE BLOCKS 10 DEC: building sets ----
    case 'shingles':
      // fish-scale roof tiles: rows laid from the eaves up, each upper row over the one below, every tile with a ROUND foot, a dark
      // outline, a lit left flank and a shaded foot (reads as a roof, not as brick courses)
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      for (let row = 4; row >= -1; row--)
        for (let k = -1; k < 5; k++) {
          const x0 = k * 8 + (row % 2 ? 4 : 0);
          const y0 = row * 7 - 3;
          const c = shade(base, (((k * 5 + row * 3) % 4) - 1.5) * 0.06);
          const inside = (x: number, y: number): boolean => {
            const u = x - x0 - 3.5;
            const v = y - y0;
            return Math.abs(u) <= 3.6 && v >= 0 && (v <= 6 || Math.hypot(u, v - 6) <= 3.6);
          };
          for (let y = y0; y < y0 + 11; y++)
            for (let x = x0; x < x0 + 8; x++) {
              if (y < 0 || y >= S || !inside(x, y)) continue;
              const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y + 1);
              const v = y - y0;
              g.fillStyle = edge ? mortar : x - x0 <= 1 ? shade(c, 0.18) : v >= 7 ? shade(c, -0.2) : c;
              g.fillRect((x + S) % S, y, 1, 1);
            }
        }
      break;
    case 'cobble': {
      // rounded cobbles of many sizes in dark joints, each lit top-left and shaded bottom-right
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      // 21 Dec: SIX big round stones (was twelve) so the one feature that survives at 32 px is 'three big keien'
      const stones = [[1, 1, 14, 12], [16, 1, 15, 10], [1, 14, 11, 12], [13, 12, 18, 11], [1, 27, 14, 5], [16, 24, 15, 7]] as const;
      for (const [x, y, w, h] of stones) {
        const c = shade(base, (rnd() - 0.5) * 0.3);
        g.fillStyle = c;
        g.fillRect(x + 1, y, w - 2, h);
        g.fillRect(x, y + 1, w, h - 2);
        g.fillStyle = shade(c, 0.18);
        g.fillRect(x + 1, y + 1, w - 3, 1);
        g.fillStyle = shade(c, -0.2);
        g.fillRect(x + 2, y + h - 2, w - 3, 1);
      }
      break;
    }
    case 'ashlar': {
      // castle stone: three courses of big dressed blocks, each with a chiselled margin (light top-left, dark bottom-right)
      g.fillStyle = mortar;
      g.fillRect(0, 0, S, S);
      // 21 Dec: TWO courses with one broad joint in half-bond (was three): survives at 32 px
      const rows = [[0, 16, [20, 12]], [16, 16, [8, 24]]] as const;
      for (const [y, h, widths] of rows) {
        let x = 0;
        for (const w of widths) {
          const c = shade(base, (rnd() - 0.5) * 0.14);
          g.fillStyle = c;
          g.fillRect(x + 1, y + 1, w - 1, h - 1);
          g.fillStyle = shade(c, 0.14);
          g.fillRect(x + 1, y + 1, w - 1, 1);
          g.fillRect(x + 1, y + 1, 1, h - 1);
          g.fillStyle = shade(c, -0.16);
          g.fillRect(x + 2, y + h - 1, w - 2, 1);
          g.fillRect(x + w - 1, y + 2, 1, h - 2);
          x += w;
        }
      }
      break;
    }
    case 'timber':
      // rough lime plaster (a few dents) between dark oak beams
      g.fillStyle = shade(base, -0.1);
      for (const [x, y] of [[6, 6], [23, 8], [8, 22], [25, 24], [16, 26], [14, 5]] as const) g.fillRect(x, y, 2, 1);
      g.fillStyle = detail;
      if (top) {
        // seen from above: the wall plate (one beam along the middle) and its two cross ties
        g.fillRect(0, 13, S, 6);
        g.fillRect(4, 0, 4, S);
        g.fillRect(24, 0, 4, S);
        g.fillStyle = shade(detail, 0.15);
        g.fillRect(0, 13, S, 1);
      } else {
        // a half-timbered wall: sill and head beams, four posts, a middle rail, and a brace in each lower corner panel
        g.fillRect(0, 0, S, 3); g.fillRect(0, S - 3, S, 3);
        for (const x of [0, 10, 19, 29]) g.fillRect(x, 0, 3, S);
        g.fillRect(0, 14, S, 3);
        for (let i = 0; i < 7; i++) {
          g.fillRect(3 + i, S - 4 - i, 2, 1);
          g.fillRect(S - 5 - i, S - 4 - i, 2, 1);
        }
        g.fillStyle = shade(detail, 0.15);
        g.fillRect(0, 0, S, 1);
        g.fillRect(0, 14, S, 1);
      }
      break;
    case 'logs':
      if (top) {
        // the cut end: bark rim and growth rings round a dark heart
        g.fillStyle = hex(look.base);
        g.fillRect(0, 0, S, S);
        for (let y = 0; y < S; y++)
          for (let x = 0; x < S; x++) {
            const r = Math.hypot(x - 15.5, y - 15.5);
            if (r > 14.2) continue;
            g.fillStyle = r < 1.6 ? shade(base, -0.4) : Math.round(r) % 4 === 0 ? shade(base, -0.2) : base;
            g.fillRect(x, y, 1, 1);
          }
      } else {
        // bark: long ridges with dark grooves that wander a little
        for (let x = 0; x < S; x += 5) {
          for (let y = 0; y < S; y++) {
            const gx = x + (Math.floor(y / 6 + x) % 3 === 0 ? 1 : 0);
            g.fillStyle = dark;
            g.fillRect(gx, y, 1, 1);
            g.fillStyle = shade(base, 0.14);
            g.fillRect(gx + 2, y, 1, 1);
          }
        }
        g.fillStyle = dark;
        g.fillRect(9, 13, 3, 3);
      }
      break;
    case 'herringbone':
      // short boards set in a zigzag (two columns per face), a seam every four rows
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const col = Math.floor(x / 8);
          const u = x % 8;
          const v = col % 2 ? y + u : y - u + S;
          const board = Math.floor(v / 4);
          g.fillStyle = v % 4 === 0 ? dark : u === 0 ? shade(base, -0.25) : shade(base, ((board * 7 + col * 3) % 5) * 0.05 - 0.1);
          g.fillRect(x, y, 1, 1);
        }
      break;
    case 'lattice':
      // crossed slats on a dark back, in a slat frame
      g.fillStyle = detail;
      g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const a = (x + y) % 8 < 2;
          const b = (x - y + 64) % 8 < 2;
          if (a || b) {
            g.fillStyle = a && b ? shade(base, 0.14) : a ? base : shade(base, -0.1);
            g.fillRect(x, y, 1, 1);
          }
        }
      g.fillStyle = base;
      g.fillRect(0, 0, S, 2); g.fillRect(0, S - 2, S, 2); g.fillRect(0, 0, 2, S); g.fillRect(S - 2, 0, 2, S);
      break;
    case 'window':
      // a wooden frame with a cross, four leaded panes (thin diamond lead), a shine in each pane
      g.fillStyle = detail;
      g.fillRect(0, 0, S, S);
      if (!top) {
        for (const [px, py] of [[3, 3], [17, 3], [3, 17], [17, 17]] as const) {
          g.fillStyle = base;
          g.fillRect(px, py, 12, 12);
          g.fillStyle = shade(base, -0.28);
          for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if ((x + y) % 6 === 0 || (x - y + 12) % 6 === 0) g.fillRect(px + x, py + y, 1, 1);
          g.fillStyle = shade(base, 0.35);
          g.fillRect(px + 2, py + 2, 2, 1);
          g.fillRect(px + 2, py + 3, 1, 1);
        }
      } else {
        g.fillStyle = shade(detail, 0.15);
        g.fillRect(2, 2, S - 4, 1);
        g.fillStyle = shade(detail, -0.2);
        g.fillRect(2, S / 2, S - 4, 1);
      }
      break;
    // ---- nature ----
    case 'hedge':
      // clipped hedge: a grid of leaf tufts (lit top-left, dark under) with a few deep pockets
      g.fillStyle = shade(base, -0.18);
      g.fillRect(0, 0, S, S);
      for (let ty = 0; ty < 8; ty++)
        for (let tx = 0; tx < 8; tx++) {
          const x = tx * 4 + (ty % 2 ? 2 : 0);
          const y = ty * 4;
          g.fillStyle = shade(base, (rnd() - 0.5) * 0.16);
          g.fillRect(x, y, 3, 3);
          g.fillStyle = shade(base, 0.2);
          g.fillRect(x, y, 2, 1);
        }
      g.fillStyle = detail;
      for (const [x, y] of [[5, 6], [20, 3], [12, 17], [27, 14], [3, 25], [18, 27]] as const) g.fillRect(x, y, 3, 2);
      break;
    case 'snow':
      // packed snow: silver-blue shadows in soft drifts (top: wind ripples; sides: layers under a lumpy white cap), cyan glints
      if (top) {
        g.fillStyle = hex('silver');
        for (const [x, y, w] of [[3, 5, 11], [18, 2, 12], [8, 12, 14], [22, 17, 10], [0, 20, 12], [15, 26, 14], [26, 9, 6], [2, 28, 8]] as const) {
          g.fillRect(x, y, w, 3);
          g.fillRect(x + 2, y + 3, w - 4, 1);
        }
      } else {
        // the side is packed blue-grey snow in layers (it must read off a cream card too), under a lumpy white cap
        g.fillStyle = hex('silver');
        g.fillRect(0, 0, S, S);
        g.fillStyle = hex('steel');
        for (const y0 of [13, 22]) for (let x = 0; x < S; x++) g.fillRect(x, y0 + Math.round(Math.sin(x * 0.4 + y0) * 1.5), 1, 2);
        g.fillRect(0, S - 3, S, 3);
        g.fillStyle = hex(look.top);
        for (const y0 of [17, 26]) for (let x = 0; x < S; x++) g.fillRect(x, y0 + Math.round(Math.sin(x * 0.4 + y0) * 1.5), 1, 1);
        for (let x = 0; x < S; x++) g.fillRect(x, 0, 1, 6 + Math.round(Math.abs(Math.sin(x * 0.55)) * 3));
      }
      g.fillStyle = hex('cyan');
      for (const [x, y] of [[8, 3], [26, 9], [14, 17], [3, 15], [21, 25]] as const) g.fillRect(x, y, 1, 1);
      break;
    case 'moss':
      // a soft moss cushion: round tufts of light green, dark pockets between them
      g.fillStyle = shade(base, -0.12);
      g.fillRect(0, 0, S, S);
      for (const [cx, cy, r] of [[6, 6, 4], [17, 5, 5], [27, 8, 4], [10, 16, 5], [23, 18, 5], [5, 26, 4], [16, 27, 4], [28, 28, 3]] as const)
        for (let y = cy - r; y <= cy + r; y++)
          for (let x = cx - r; x <= cx + r; x++) {
            const d = Math.hypot(x - cx, y - cy);
            if (d > r) continue;
            g.fillStyle = d < r * 0.45 ? shade(base, 0.16) : base;
            g.fillRect((x + S) % S, (y + S) % S, 1, 1);
          }
      g.fillStyle = detail;
      for (const [x, y] of [[13, 11], [2, 18], [21, 25], [29, 14]] as const) g.fillRect(x, y, 2, 2);
      break;
    case 'flowers': {
      // a bed of small flowers (rose, butter, white, orchid) in leaves; the sides show the soil under them
      const flower = (x: number, y: number, c: string): void => {
        g.fillStyle = c;
        g.fillRect(x - 1, y, 3, 1);
        g.fillRect(x, y - 1, 1, 3);
        g.fillStyle = hex('gold');
        g.fillRect(x, y, 1, 1);
      };
      g.fillStyle = shade(base, -0.15);
      for (let i = 0; i < 18; i++) g.fillRect(Math.floor(rnd() * S), Math.floor(rnd() * S), 3, 2);
      const colours = [detail, hex('butter'), hex('white'), hex('orchid')];
      const spots = top
        ? [[5, 5], [14, 4], [24, 6], [9, 12], [19, 13], [28, 14], [4, 20], [14, 21], [24, 22], [8, 28], [19, 28], [28, 27]]
        : [[4, 4], [12, 6], [20, 3], [27, 6], [8, 12], [17, 13], [25, 12]];
      spots.forEach(([x, y], i) => flower(x!, y!, colours[i % 4]!));
      if (!top) {
        g.fillStyle = hex('walnut');
        g.fillRect(0, 19, S, S - 19);
        g.fillStyle = hex('oak');
        for (const [x, y] of [[4, 23], [15, 26], [24, 22], [9, 29]] as const) g.fillRect(x, y, 3, 2);
        g.fillStyle = shade(base, -0.15);
        for (let x = 0; x < S; x += 3) g.fillRect(x, 19, 2, 1);
      }
      break;
    }
    case 'toadstool': {
      // a red cap with white spots; the sides show the cap's rim over a cream stem
      const spots = top ? [[6, 6, 3], [19, 5, 2], [25, 15, 3], [12, 16, 3], [5, 24, 2], [19, 25, 3]] : [[5, 4, 2], [16, 6, 3], [26, 3, 2]];
      if (!top) {
        g.fillStyle = hex('cream');
        g.fillRect(0, 13, S, S - 13);
        g.fillStyle = shade(hex('cream'), -0.15);
        for (let x = 2; x < S; x += 4) g.fillRect(x, 16, 1, S - 16);
        g.fillStyle = shade(base, -0.35);
        g.fillRect(0, 12, S, 2);
      }
      g.fillStyle = detail;
      for (const [cx, cy, r] of spots)
        for (let y = cy! - r!; y <= cy! + r!; y++) for (let x = cx! - r!; x <= cx! + r!; x++) if (Math.hypot(x - cx!, y - cy!) <= r! - 0.2) g.fillRect(x, y, 1, 1);
      break;
    }
    case 'glowshroom': {
      // a night-dark block grown over with small glowing caps and spores (only the caps and spores glow: glowOnly)
      g.fillStyle = shade(base, 0.1);
      for (let i = 0; i < 14; i++) g.fillRect(Math.floor(rnd() * S), Math.floor(rnd() * S), 2, 1);
      const cap = (x: number, y: number, w: number): void => {
        if (!top) {
          g.fillStyle = hex('cream');
          g.fillRect(x + Math.floor(w / 2) - 1, y + 3, 2, 5);
        }
        g.fillStyle = shade(detail, -0.3);
        g.fillRect(x, y + 3, w, 1);
        g.fillStyle = detail;
        g.fillRect(x + 2, y, w - 4, 1);
        g.fillRect(x + 1, y + 1, w - 2, 1);
        g.fillRect(x, y + 2, w, 1);
        g.fillStyle = hex('white');
        g.fillRect(x + 2, y + 1, 2, 1);
        g.fillRect(x + w - 3, y + 2, 1, 1);
      };
      for (const [x, y, w] of [[2, 3, 10], [17, 7, 7], [25, 1, 6], [6, 15, 8], [19, 18, 10], [2, 25, 7], [13, 26, 6]] as const) cap(x, y, w);
      g.fillStyle = hex('sky');
      for (const [x, y] of [[12, 3], [29, 12], [2, 13], [13, 22], [28, 29], [10, 11]] as const) g.fillRect(x, y, 1, 1);
      break;
    }
    // ---- cosy and festive ----
    case 'gift': {
      // wrapping paper with a fine diagonal stripe, a ribbon cross on every face, a bow on top
      g.fillStyle = shade(base, 0.08);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if ((x + y) % 6 === 0) g.fillRect(x, y, 1, 1);
      g.fillStyle = detail;
      g.fillRect(14, 0, 4, S);
      g.fillRect(0, 14, S, 4);
      g.fillStyle = shade(detail, -0.25);
      g.fillRect(17, 0, 1, S);
      g.fillRect(0, 17, S, 1);
      if (top) {
        g.fillStyle = detail;
        for (const [x, y] of [[9, 9], [19, 9], [9, 19], [19, 19]] as const) g.fillRect(x, y, 4, 4);
        g.fillStyle = shade(detail, 0.25);
        g.fillRect(14, 14, 4, 4);
      }
      break;
    }
    case 'banner':
      if (top) {
        // the pole seen from above: a wooden rod over the cloth
        g.fillStyle = hex('oak');
        g.fillRect(0, 13, S, 6);
        g.fillStyle = shade(hex('oak'), 0.18);
        g.fillRect(0, 13, S, 1);
        g.fillStyle = detail;
        g.fillRect(2, 15, 2, 2); g.fillRect(S - 4, 15, 2, 2);
      } else {
        // a cloth hung from a pole: gold edge, a gold chevron and a small star, a fringe at the foot
        g.fillStyle = hex('oak');
        g.fillRect(0, 0, S, 3);
        g.fillStyle = detail;
        g.fillRect(2, 3, 1, 24); g.fillRect(S - 3, 3, 1, 24);
        for (let i = 0; i < 10; i++) {
          g.fillRect(6 + i, 12 + i, 2, 2);
          g.fillRect(S - 8 - i, 12 + i, 2, 2);
        }
        g.fillRect(15, 5, 2, 5); g.fillRect(13, 7, 6, 1);
        for (let x = 2; x < S - 2; x += 2) g.fillRect(x, 27, 1, 3 + (x % 4 ? 1 : 0));
        g.fillStyle = shade(base, -0.3);
        g.fillRect(0, 27, S, 1);
      }
      break;
    case 'rug':
      // a woven rug: two border bands, a diamond medallion with a gold heart, a fine weave
      g.fillStyle = shade(base, -0.06);
      for (let y = 0; y < S; y += 2) g.fillRect(0, y, S, 1);
      g.fillStyle = detail;
      g.fillRect(1, 1, S - 2, 2); g.fillRect(1, S - 3, S - 2, 2); g.fillRect(1, 1, 2, S - 2); g.fillRect(S - 3, 1, 2, S - 2);
      g.fillStyle = shade(base, -0.3);
      g.fillRect(4, 4, S - 8, 1); g.fillRect(4, S - 5, S - 8, 1); g.fillRect(4, 4, 1, S - 8); g.fillRect(S - 5, 4, 1, S - 8);
      for (let y = 6; y < S - 6; y++)
        for (let x = 6; x < S - 6; x++) {
          const d = Math.abs(x - 15.5) + Math.abs(y - 15.5);
          if (d < 9 && d >= 7) { g.fillStyle = detail; g.fillRect(x, y, 1, 1); }
          else if (d < 4) { g.fillStyle = d < 2 ? hex('gold') : shade(base, 0.18); g.fillRect(x, y, 1, 1); }
        }
      break;
    case 'gingerbread':
      // baked dough with crumbs, white icing (a scalloped edge on the sides, zigzags on top) and candy buttons
      g.fillStyle = shade(base, -0.14);
      for (const [x, y] of [[5, 12], [20, 10], [11, 22], [26, 24], [3, 28], [17, 17]] as const) g.fillRect(x, y, 2, 1);
      g.fillStyle = detail;
      if (top) {
        for (const y0 of [6, 16, 26]) for (let x = 0; x < S; x++) g.fillRect(x, y0 + Math.abs((x % 6) - 3) - 1, 1, 1);
      } else {
        for (let x = 0; x < S; x++) {
          const h = 4 + Math.round(Math.abs(Math.sin((x * Math.PI) / 8)) * 3);
          g.fillRect(x, 0, 1, h);
        }
        g.fillRect(7, 7, 1, 3); g.fillRect(23, 7, 1, 4);
      }
      for (const [x, y, c] of [[8, 15, 'red'], [22, 14, 'lime'], [14, 25, 'red'], [27, 22, 'lime']] as const) {
        g.fillStyle = hex(c);
        g.fillRect(x, y, 2, 2);
        g.fillStyle = hex('white');
        g.fillRect(x, y, 1, 1);
      }
      break;
    case 'starlight': {
      // a Midwinter lantern: night glass, iron corner brackets, one big glowing star and three small ones (only the stars glow: glowOnly)
      g.fillStyle = shade(base, 0.12);
      g.fillRect(3, 3, S - 6, S - 6);
      g.fillStyle = hex('ink');
      for (const [x, y] of [[0, 0], [S - 6, 0], [0, S - 6], [S - 6, S - 6]] as const) {
        g.fillRect(x, y + (y ? 4 : 0), 6, 2);
        g.fillRect(x + (x ? 4 : 0), y, 2, 6);
      }
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const dx = x - 15.5, dy = y - 16;
          const r = Math.hypot(dx, dy);
          const a = Math.atan2(dy, dx) + Math.PI / 2;
          const edge = 4 + 5.5 * Math.pow(Math.abs(Math.cos((a * 5) / 2)), 3);
          if (r < edge) { g.fillStyle = r < 2.5 ? hex('white') : detail; g.fillRect(x, y, 1, 1); }
        }
      g.fillStyle = detail;
      for (const [x, y] of [[7, 7], [24, 9], [9, 25]] as const) { g.fillRect(x, y - 1, 1, 3); g.fillRect(x - 1, y, 3, 1); }
      break;
    }
    case 'aurora':
      // night glass with three slow bands of northern light (lime, cyan, orchid) and a few stars (the bands and stars glow: glowOnly)
      g.fillStyle = shade(base, -0.2);
      g.fillRect(0, 0, S, S / 2);
      for (let x = 0; x < S; x++) {
        // three curtains: a bright crest, a glowing body and a dim tail that hangs down
        const bands = [[5, 2.5, 0, 'lime'], [14, 3, 1.7, 'cyan'], [23, 2.5, 3.4, 'orchid']] as const;
        for (const [y0, amp, ph, c] of bands) {
          const y = Math.round(y0 + Math.sin((x / S) * Math.PI * 2 + ph) * amp);
          g.fillStyle = shade(hex(c), -0.35);
          g.fillRect(x, y + 4, 1, 3);
          g.fillStyle = hex(c);
          g.fillRect(x, y, 1, 4);
          if ((x + Math.round(ph * 3)) % 5 === 0) g.fillRect(x, y + 4, 1, 2);
          g.fillStyle = shiftStep(hex(c), 1);
          g.fillRect(x, y, 1, 1);
        }
      }
      g.fillStyle = hex('white');
      for (const [x, y] of [[4, 2], [21, 3], [28, 27], [10, 28]] as const) g.fillRect(x, y, 1, 1);
      break;
    case 'plain':
      // a clean face: one light band on top, one shade band at the foot of a side
      g.fillStyle = shade(base, 0.12);
      g.fillRect(0, 1, S, 3);
      if (!top) { g.fillStyle = shade(base, -0.12); g.fillRect(0, S - 6, S, 6); }
      break;
  }
  switch (look.overlay) {
    case 'moss':
      // moss grows from the top edge and in two patches, not as noise
      g.fillStyle = detail;
      g.fillRect(0, 0, S, 3);
      for (const [x, y, w] of [[3, 3, 7], [18, 3, 9], [8, 16, 6], [22, 20, 5]] as const) g.fillRect(x, y, w, 3);
      break;
    case 'speckle':
      speckle(g, rnd, shade(detail, 0.1), 6, 2);
      break;
    case 'veins':
      g.strokeStyle = shade(detail, -0.1);
      g.beginPath();
      g.moveTo(0, 8);
      g.bezierCurveTo(10, 14, 18, 2, S, 20);
      g.stroke();
      break;
    case 'frost':
      speckle(g, rnd, hex('white'), 7);
      break;
    case 'bands':
      if (!top) {
        g.fillStyle = shade(detail, -0.2);
        g.fillRect(0, 9, S, 2);
        g.fillRect(0, 22, S, 2);
      }
      break;
    case 'lichen':
      // SPLICE TREE art pass 17 Dec: LICHEN: round crusty rosettes in lime, gold and butter (rim a step darker, a lit heart)
      for (const [cx, cy, r, name] of [[7, 7, 3, 'lime'], [22, 9, 4, 'gold'], [12, 21, 3, 'butter'], [26, 24, 2, 'lime'], [4, 27, 2, 'gold'], [18, 15, 1, 'lime']] as const) {
        const c = hex(name);
        for (let dy = -r; dy <= r; dy++)
          for (let dx = -r; dx <= r; dx++) {
            const q = dx * dx + dy * dy;
            if (q > r * r + 0.5) continue;
            g.fillStyle = q > (r - 1) * (r - 1) + 0.5 ? shiftStep(c, -1) : c;
            g.fillRect(cx + dx, cy + dy, 1, 1);
          }
        g.fillStyle = shiftStep(c, 1);
        g.fillRect(cx - 1, cy - 1, 1, 1);
      }
      break;
    case 'overgrown': {
      // SPLICE TREE art pass 17 Dec: MOSSY work: the stone stays visible; thick moss clumps on the top and a ragged fringe dripping down the
      // sides with a few tufts in the joints (green, a lime light, a forest shadow under each clump)
      const moss = hex('green');
      const light = hex('lime');
      const shadow = hex('forest');
      if (top) {
        const clumps = [[0, 0, 13, 8], [2, 8, 8, 4], [13, 0, 6, 4], [18, 15, 14, 10], [21, 25, 9, 5], [15, 18, 4, 5], [2, 22, 8, 6]] as const;
        for (const [x, y, w, h] of clumps) {
          g.fillStyle = shadow;
          g.fillRect(x + 1, y + h, w - 2, 1);
        }
        for (const [x, y, w, h] of clumps) {
          g.fillStyle = moss;
          g.fillRect(x, y, w, h);
          g.fillStyle = light;
          g.fillRect(x + 1, y, Math.max(1, w - 3), 1);
        }
        g.fillStyle = light;
        for (const [x, y] of [[4, 3], [9, 5], [23, 18], [27, 21], [5, 24], [25, 27]] as const) g.fillRect(x, y, 1, 1);
      } else {
        for (let x = 0; x < S; x++) {
          const len = 3 + ((x * 5 + (x >> 2) * 3) % 4) + (x % 11 === 3 ? 6 : 0) + (x % 7 === 5 ? 3 : 0);
          g.fillStyle = moss;
          g.fillRect(x, 0, 1, len);
          g.fillStyle = shadow;
          g.fillRect(x, len, 1, 1);
          g.fillStyle = light;
          g.fillRect(x, 0, 1, x % 3 === 0 ? 2 : 1);
        }
        for (const [x, y] of [[5, 19], [23, 26], [14, 13]] as const) {
          g.fillStyle = moss;
          g.fillRect(x, y, 4, 2);
          g.fillStyle = light;
          g.fillRect(x + 1, y, 2, 1);
          g.fillStyle = shadow;
          g.fillRect(x, y + 2, 4, 1);
        }
      }
      break;
    }
    case 'weathered': {
      // SPLICE TREE S2 (WEATHERED stone; round 2): what ROCK SALT does to stone: a honeycomb of salt pits (tafoni: the top-left wall of
      // each pit in shadow, its bottom-right wall lit), one crack, a chipped corner and, on the sides, a white SALT BLOOM at the foot
      const hole = shade(hex(look.base), -0.5);
      const lip = shiftStep(base, 1) === base ? hex('white') : shiftStep(base, 1);
      for (const [cx, cy, r] of [[7, 8, 2.8], [12, 5, 1.9], [11, 11, 2.2], [5, 14, 1.8], [16, 9, 1.5], [24, 19, 2.6], [20, 23, 1.7], [27, 25, 1.3]] as const)
        for (let y = Math.floor(cy - r); y <= cy + r; y++)
          for (let x = Math.floor(cx - r); x <= cx + r; x++) {
            const dx = x - cx;
            const dy = y - cy;
            if (dx * dx + dy * dy > r * r) continue;
            g.fillStyle = dx + dy < -r * 0.35 ? hole : dx + dy > r * 0.75 ? lip : shade(hex(look.base), -0.3);
            g.fillRect(x, y, 1, 1);
          }
      const crack = hole;
      for (const path of [[[27, 3], [24, 7], [25, 11], [21, 14]], [[4, 22], [8, 24], [9, 28]]] as const)
        for (let i = 0; i + 1 < path.length; i++) {
          const [ax, ay] = path[i]!;
          const [bx, by] = path[i + 1]!;
          const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
          for (let k = 0; k <= n; k++) {
            const x = Math.round(ax + ((bx - ax) * k) / n);
            const y = Math.round(ay + ((by - ay) * k) / n);
            g.fillStyle = crack;
            g.fillRect(x, y, 1, 1);
            g.fillStyle = lip;
            g.fillRect(x + 1, y + 1, 1, 1);
          }
        }
      // a chipped corner: a stepped bite out of the top-right, its broken face one step darker
      for (const [x, y, w, h] of [[S - 7, 0, 7, 2], [S - 4, 2, 4, 2], [S - 2, 4, 2, 1]] as const) {
        g.fillStyle = crack;
        g.fillRect(x, y, w, h);
      }
      g.fillStyle = shade(hex(look.base), -0.25);
      for (const [x, y, w, h] of [[S - 8, 0, 1, 2], [S - 5, 2, 1, 2], [S - 3, 4, 1, 1], [S - 2, 5, 2, 1]] as const) g.fillRect(x, y, w, h);
      if (!top) {
        // the salt bloom: a ragged white crust creeping up from the foot, a silver shadow line on its upper edge
        for (let x = 0; x < S; x++) {
          const h = 2 + ((x * 7 + (x >> 2) * 5) % 4) + (x % 9 === 4 ? 2 : 0);
          g.fillStyle = hex('white');
          g.fillRect(x, S - 1 - h, 1, h);
          g.fillStyle = hex('silver');
          g.fillRect(x, S - 2 - h, 1, 1);
        }
        g.fillStyle = dim(base);
        for (const [x, len] of [[14, 9], [22, 6]] as const) g.fillRect(x, 1, 1, len);
      } else {
        g.fillStyle = hex('white');
        for (const [x, y] of [[20, 4], [25, 9], [6, 25], [15, 28], [28, 15]] as const) g.fillRect(x, y, 1, 1);
      }
      break;
    }
    case 'silvered': {
      // SPLICE TREE S2 round 2 (WEATHERED wood): sun and salt open the GRAIN into long dark splits (a lit lip under each), the boards
      // shrink apart, rusty nail heads weep rust down the wood; logs split along the length, their end grain checks in radial cracks
      const split = shade(hex(look.base), -0.5);
      const lip = shiftStep(base, 1) === base ? hex('white') : shiftStep(base, 1);
      const logs = look.pattern === 'logs';
      const parquet = look.pattern === 'parquet';
      // sun-bleached: two broken silver streaks along every board (along the logs), so weathered wood reads grey even at icon size, its
      // own colour kept between them; a parquet gets a worn path instead, the varnish walked off one step lighter (no dither: it
      // shimmered close up)
      if (!(logs && top)) {
        const worn = shiftStep(base, 1) === base ? hex('white') : shiftStep(base, 1);
        for (let y = 0; y < S; y++)
          for (let x = 0; x < S; x++) {
            const u = logs ? y : x;
            const v = logs ? x : y;
            if (parquet ? Math.abs(x - y) <= 4 && x % 16 !== 0 && y % 16 !== 0 && (x * 7 + y * 3) % 9 !== 0 : (v % 8 === 4 || (v % 8 === 6 && u % 9 > 3)) && (u + v * 5) % 13 > 1) {
              g.fillStyle = parquet ? worn : hex('silver');
              g.fillRect(x, y, 1, 1);
            }
          }
      }
      if (logs && top) {
        for (const [ax, ay, bx, by] of [[16, 16, 16, 2], [16, 16, 28, 22], [16, 16, 5, 25], [16, 16, 4, 9]] as const) {
          const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
          for (let k = 3; k <= n; k++) {
            const x = Math.round(ax + ((bx - ax) * k) / n);
            const y = Math.round(ay + ((by - ay) * k) / n);
            g.fillStyle = split;
            g.fillRect(x, y, 1, 1);
          }
        }
        break;
      }
      for (let b = 0; b < 4; b++)
        for (const [off, x0, len] of [[3, (b * 13 + 2) % 20, 9 + (b % 3) * 3], [5, (b * 7 + 17) % 22, 7 + (b % 2) * 4]] as const) {
          for (let k = 0; k < len; k++) {
            const u = (x0 + k) % S;
            const v = b * 8 + off;
            const [x, y] = logs ? [v, u] : [u, v];
            g.fillStyle = split;
            g.fillRect(x, y, 1, 1);
            g.fillStyle = lip;
            if (logs) g.fillRect(x + 1, y, 1, 1);
            else g.fillRect(x, y + 1, 1, 1);
          }
        }
      if (!logs) {
        // the boards shrank apart: every seam one pixel wider
        g.fillStyle = split;
        for (let b = 1; b < 4; b++) g.fillRect(0, b * 8 - 1, S, 1);
        // rusty nails at the board ends, weeping rust down the face
        for (let b = 0; b < 4; b++)
          for (const x of [3, 27]) {
            const y = b * 8 + 2;
            g.fillStyle = hex('rust');
            g.fillRect(x, y, 2, 2);
            g.fillStyle = hex('orange');
            g.fillRect(x, y, 1, 1);
            if (!top && (b + x) % 2 === 0) {
              g.fillStyle = hex('clay');
              g.fillRect(x + 1, y + 2, 1, 3);
            }
          }
      }
      break;
    }
    case 'fireflies':
      // MORE BLOCKS 10 DEC: fireflies resting in a hedge (butter with a white heart; they glow through glowOnly)
      for (const [x, y] of [[6, 8], [19, 5], [27, 16], [11, 21], [22, 26], [4, 28], [15, 13]] as const) {
        g.fillStyle = hex('butter');
        g.fillRect(x, y, 2, 2);
        g.fillStyle = hex('white');
        g.fillRect(x, y, 1, 1);
      }
      break;
    case 'rime': {
      // SPLICE TREE S5 (RIMED, rare): HOARFROST: white feathers of ice grow down from the top edge (a ragged fringe, cyan tips) and stand
      // out of the face as small fern-like crystals; the top is iced over, cracked in sky lines with a white glint. The material shows between.
      const ice = hex('white');
      const tip = hex('cyan');
      const cold = hex('sky');
      const feather = (x0: number, y0: number, len: number, dir: 1 | -1): void => {
        // a stem going down with side barbs every 2 px (a frost fern)
        for (let k = 0; k < len; k++) {
          const x = x0 + Math.round((k * dir) / 3);
          const y = y0 + k;
          g.fillStyle = ice;
          g.fillRect(x, y, 1, 1);
          if (k % 2 === 1 && k < len - 1) {
            g.fillRect(x - 1, y - 1, 1, 1);
            g.fillRect(x + 1, y - 1, 1, 1);
          }
        }
        g.fillStyle = tip;
        g.fillRect(x0 + Math.round(((len - 1) * dir) / 3), y0 + len - 1, 1, 1);
      };
      if (top) {
        for (const [ax, ay, bx, by] of [[3, 6, 14, 12], [14, 12, 28, 8], [14, 12, 11, 27], [11, 27, 24, 24], [20, 3, 24, 9]] as const) {
          const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
          for (let k = 0; k <= n; k++) {
            g.fillStyle = cold;
            g.fillRect(Math.round(ax + ((bx - ax) * k) / n), Math.round(ay + ((by - ay) * k) / n), 1, 1);
          }
        }
        g.fillStyle = tip;
        for (const [x, y] of [[6, 18], [23, 16], [27, 27], [5, 28]] as const) g.fillRect(x, y, 2, 1);
        g.fillStyle = ice;
        for (const [x, y] of [[8, 3], [25, 20], [17, 22]] as const) {
          g.fillRect(x, y - 1, 1, 3);
          g.fillRect(x - 1, y, 3, 1);
        }
      } else {
        for (let x = 0; x < S; x++) {
          const len = 2 + ((x * 7 + (x >> 2) * 3) % 4) + (x % 6 === 2 ? 3 : 0);
          g.fillStyle = ice;
          g.fillRect(x, 0, 1, len);
          g.fillStyle = x % 3 === 0 ? tip : hex('silver');
          g.fillRect(x, len, 1, 1);
        }
        feather(6, 9, 9, 1);
        feather(20, 7, 11, -1);
        feather(27, 16, 7, -1);
        feather(12, 20, 8, 1);
        g.fillStyle = tip;
        for (const [x, y] of [[3, 24], [17, 28], [24, 27]] as const) g.fillRect(x, y, 1, 1);
      }
      break;
    }
    case 'embers': {
      // SPLICE TREE S5 (EMBER, ultra rare): the charred stone splits in GLOWING CRACKS: an orange seam with a butter-hot heart and a black
      // scorched lip; small coals glow in the joints. Only orange and butter glow (glowOnly), so the cracks light up and the stone stays dark.
      const hot = hex('butter');
      const glowC = hex('orange');
      const scorch = hex('outline');
      const paths = top
        ? [[[2, 9], [9, 12], [15, 10], [22, 15], [30, 13]], [[15, 10], [17, 4]], [[9, 12], [7, 21], [12, 28]], [[22, 15], [24, 24], [20, 30]]]
        : [[[5, 0], [7, 6], [4, 12], [8, 19], [6, 26], [9, 31]], [[8, 19], [16, 21], [22, 17]], [[24, 0], [22, 7], [26, 13], [22, 17], [25, 25], [23, 31]], [[16, 21], [14, 29]]];
      for (const path of paths)
        for (let i = 0; i + 1 < path.length; i++) {
          const [ax, ay] = path[i]!;
          const [bx, by] = path[i + 1]!;
          const n = Math.max(Math.abs(bx! - ax!), Math.abs(by! - ay!));
          for (let k = 0; k <= n; k++) {
            const x = Math.round(ax! + ((bx! - ax!) * k) / n);
            const y = Math.round(ay! + ((by! - ay!) * k) / n);
            g.fillStyle = scorch;
            g.fillRect(x - 1, y, 1, 1);
            g.fillRect(x + 2, y, 1, 1);
            g.fillStyle = glowC;
            g.fillRect(x, y, 2, 1);
            if (k % 3 === 1) {
              g.fillStyle = hot;
              g.fillRect(x, y, 1, 1);
            }
          }
        }
      // coals: a few glowing pits
      for (const [x, y] of (top ? [[26, 26], [4, 3], [27, 4]] : [[14, 8], [28, 22], [12, 13]]) as readonly (readonly [number, number])[]) {
        g.fillStyle = scorch;
        g.fillRect(x - 1, y - 1, 4, 3);
        g.fillStyle = glowC;
        g.fillRect(x, y, 2, 1);
        g.fillStyle = hot;
        g.fillRect(x, y, 1, 1);
      }
      break;
    }
    case 'gilt': {
      // SPLICE TREE S5 (GILDED, ultra rare): a GOLD FRAME round the face (butter lit on top and left, rust shade bottom and right), square
      // gold bosses on the corners and a thin gold filigree lozenge with a rosette in the middle; the rest is the material, polished.
      const gold = hex('gold');
      const lit = hex('butter');
      const deep = hex('rust');
      // a 4 px band (it must read at bag-icon size): lit outer line, two gold rows, a rust line where it meets the material
      g.fillStyle = gold;
      g.fillRect(1, 1, S - 2, 4);
      g.fillRect(1, S - 5, S - 2, 4);
      g.fillRect(1, 1, 4, S - 2);
      g.fillRect(S - 5, 1, 4, S - 2);
      g.fillStyle = lit;
      g.fillRect(1, 1, S - 2, 1);
      g.fillRect(1, 1, 1, S - 2);
      g.fillStyle = deep;
      g.fillRect(5, 5, S - 10, 1);
      g.fillRect(5, 5, 1, S - 10);
      g.fillRect(2, S - 2, S - 3, 1);
      g.fillRect(S - 2, 2, 1, S - 3);
      for (const [x, y] of [[1, 1], [S - 6, 1], [1, S - 6], [S - 6, S - 6]] as const) {
        g.fillStyle = gold;
        g.fillRect(x, y, 5, 5);
        g.fillStyle = lit;
        g.fillRect(x + 1, y + 1, 2, 2);
        g.fillStyle = deep;
        g.fillRect(x + 3, y + 3, 2, 2);
      }
      // the filigree lozenge (a diamond outline) with its tips touching the frame's middles
      for (let k = 0; k <= 10; k++) {
        for (const [x, y] of [[16 + k, 6 + k], [15 - k, 6 + k], [16 + k, 25 - k], [15 - k, 25 - k]] as const) {
          g.fillStyle = k % 4 === 0 ? lit : gold;
          g.fillRect(x, y, 1, 2);
        }
      }
      // the rosette
      g.fillStyle = gold;
      g.fillRect(14, 15, 5, 3);
      g.fillRect(15, 14, 3, 5);
      g.fillStyle = lit;
      g.fillRect(15, 15, 2, 2);
      g.fillStyle = deep;
      g.fillRect(17, 17, 1, 1);
      break;
    }
    case 'none':
      break;
  }
  if (look.gem) {
    // GEM BLOCKS 19 DEC: the gem cut replaces the plain bevel and the rarity stripe (it has its own glint)
    gemCut(g, look.gem);
    return;
  }
  if (look.rarity !== 'none') {
    // A diagonal glint stripe: the rarity reads even on a still picture.
    g.fillStyle = shiftStep(base, 2);
    for (let i = 0; i < 6; i++) g.fillRect(20 + i, 2 + i, 2, 1);
  }
  bevel(g, base);
}

/** The face textures of a look; glowSide / glowTop = the emissive masks of a look with glowOnly colours (absent: the whole face glows). */
export interface LookFaces {
  side: THREE.CanvasTexture;
  top: THREE.CanvasTexture;
  glowSide?: THREE.CanvasTexture;
  glowTop?: THREE.CanvasTexture;
}

const faces = new Map<string, LookFaces>();

/** True when the pixel (r, g, b) is one of the glowing colours (exact palette hex). */
export function isGlowPixel(r: number, g: number, b: number, glow: readonly string[]): boolean {
  const h = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  return glow.includes(h);
}

/** MORE BLOCKS 10 DEC: an emissive mask of a face: its glowing colours kept, everything else black (so only the lights glow). */
function glowMask(src: THREE.CanvasTexture, glow: readonly string[]): THREE.CanvasTexture {
  const from = src.image as HTMLCanvasElement;
  return pixelTexture(S, (g) => {
    const img = from.getContext('2d')!.getImageData(0, 0, S, S);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) if (!isGlowPixel(d[i]!, d[i + 1]!, d[i + 2]!, glow)) d[i] = d[i + 1] = d[i + 2] = 0;
    g.putImageData(img, 0, 0);
  });
}

/** JEWEL HEARTS 19 DEC: the emissive map of a jewel face: each texel its own colour x its glow share (gemHearts heartGlowShares: the
 * heart bright, a soft halo round it, the rest of the gem the family's faint inner glow). Used at emissiveIntensity HEART_GLOW. */
function heartGlow(src: THREE.CanvasTexture, heart: HeartKind): THREE.CanvasTexture {
  const from = src.image as HTMLCanvasElement;
  const share = heartGlowShares(heart);
  return pixelTexture(S, (g) => {
    const img = from.getContext('2d')!.getImageData(0, 0, S, S);
    const d = img.data;
    // the map is sRGB: a share k of the LIGHT is k^(1/2.2) of the stored value; drawn at emissiveIntensity HEART_GLOW
    for (let i = 0; i < S * S; i++) {
      const k = Math.pow(share[i]! / HEART_GLOW, 1 / 2.2);
      for (let ch = 0; ch < 3; ch++) d[i * 4 + ch] = Math.round(d[i * 4 + ch]! * k);
    }
    g.putImageData(img, 0, 0);
  });
}

/** The side and top textures of a look (made once per look key, shared by every block with that look). */
export function lookFaces(look: BlockLook): LookFaces {
  let f = faces.get(look.key);
  if (!f) {
    f = { side: pixelTexture(S, (g, rnd) => drawPattern(g, rnd, look, false)), top: pixelTexture(S, (g, rnd) => drawPattern(g, rnd, look, true)) };
    if (look.glowOnly.length > 0) {
      const glow = look.glowOnly.map((n) => hex(n).toLowerCase());
      f.glowSide = glowMask(f.side, glow);
      f.glowTop = glowMask(f.top, glow);
    } else if (look.heart) {
      f.glowSide = heartGlow(f.side, look.heart);
      f.glowTop = heartGlow(f.top, look.heart);
    }
    faces.set(look.key, f);
  }
  return f;
}

/** How many distinct block textures exist (the preview prints it). */
export function textureCount(): number {
  return faces.size * 2;
}

const cracks = new Map<number, THREE.CanvasTexture>();

/** A see-through crack overlay for crack stage 1..3, clearly different: 1 = a few short hairlines from the middle, 2 = longer with branches,
 * 3 = a web over the whole face with dark chips missing. Dark line with a light edge so it reads on dark and light blocks. */
export function crackTexture(stage: number): THREE.CanvasTexture {
  let t = cracks.get(stage);
  if (!t) {
    t = pixelTexture(S, (g, rnd) => {
      g.clearRect(0, 0, S, S);
      const arms = [3, 5, 7][Math.min(3, Math.max(1, stage)) - 1]!;
      const len = [5, 10, 15][Math.min(3, Math.max(1, stage)) - 1]!;
      const dark = hex('outline');
      const light = hex('white');
      const mid = S / 2;
      const draw = (x0: number, y0: number, ang: number, n: number, branch: boolean): void => {
        let x = x0;
        let y = y0;
        for (let i = 0; i < n; i++) {
          g.fillStyle = light;
          g.fillRect(Math.round(x) + 1, Math.round(y), 1, 1);
          g.fillStyle = dark;
          g.fillRect(Math.round(x), Math.round(y), 1, 1);
          ang += (rnd() - 0.5) * 0.9;
          x = Math.max(1, Math.min(S - 2, x + Math.cos(ang)));
          y = Math.max(1, Math.min(S - 2, y + Math.sin(ang)));
          if (branch && stage >= 2 && i === Math.floor(n / 2)) draw(x, y, ang + (rnd() < 0.5 ? 1 : -1) * 0.9, Math.floor(n / 2), false);
        }
      };
      for (let a = 0; a < arms; a++) draw(mid + (rnd() - 0.5) * 4, mid + (rnd() - 0.5) * 4, (a / arms) * Math.PI * 2 + rnd() * 0.5, len, true);
      if (stage >= 3) {
        g.fillStyle = dark;
        for (let i = 0; i < 8; i++) g.fillRect(4 + Math.floor(rnd() * (S - 8)), 4 + Math.floor(rnd() * (S - 8)), 2, 2);
      }
    });
    cracks.set(stage, t);
  }
  return t;
}
