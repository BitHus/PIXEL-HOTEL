// 3D blocks: hand-drawn pixel textures (code, never smoothed) for the reusable block PATTERNS and OVERLAYS, and the crack overlays.
// Cached by the look key, so every block with the same look shares one side and one top texture. Colours: palette names via kit.hex.
import * as THREE from 'three';
import { hex, pixelTexture } from '../kit.ts';
import { rampShade, shiftStep } from '../core/ramps.ts';
import { bevelEdge } from './bevel.ts';
import type { BlockLook } from './blockLooks.ts';
import { GEM_RAMPS, GEM_S, GLINT_AT, PRISM_FIRE, PRISM_OPAL, gemCutColor, gemZone, type GemKind } from './gemLooks.ts';
import { HEART_GLOW, heartGlowShares, heartTexels, type HeartKind } from './gemHearts.ts';
import { drawB7Face, drawB7Overlay } from './b7Faces.ts';
import { allBlockIds, blockLook } from './blockLooks.ts';
import { CHEEK_SIDE } from '../realm/realmMeshCore.ts';
import { faceTiles, FRAMED } from './faceVariants.ts';
import { FACE_INNER, FACE_PAD, faceSheet, faceSheetFailed, faceSlot, onFaceSheet, tileAt } from './faceAtlas.ts';
import { formOf } from '@pixel-hotel/shared';
import { drawB1Face } from './b1Faces.ts';
import { B2_PATTERNS, b2Edge, drawB2Face, fireflyLights, goldVein, mossCap } from './b2Faces.ts';
import { B5_PATTERNS, drawB5Face } from './b5Faces.ts';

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
  return { light: shiftStep(face, 1), dark: dim(face) };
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

/** B4 (22 Dec): shade() for a course, but WHITE never steps up into cyan (its ramp's next step): marble bricks had cyan bricks. */
function paleTone(base: string, k: number): string {
  const c = shade(base, k);
  return base.toLowerCase() === hex('white').toLowerCase() && c.toLowerCase() === hex('cyan').toLowerCase() ? base : c;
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
      g.fillStyle = paleTone(base, (rnd() - 0.5) * jitter);
      g.fillRect(Math.round(x) + 1, row * h + 1, w - 2, h - 2);
      g.fillStyle = paleTone(base, 0.16);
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

export function drawPattern(g: G, rnd: () => number, look: BlockLook, top: boolean, edge = true): void {
  const base = hex(top ? look.top : look.base);
  const detail = hex(look.detail);
  const dark = shade(hex(look.base), -0.45);
  const mortar = look.mortar ? hex(look.mortar) : dark;
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  // B1 (21 Dec): the ultra rare and legendary emblem faces and amber live in b1Faces.ts
  // B2 + B3 (21 Dec): the first-hour commons and the rare blocks live in b2Faces.ts
  if (!drawB7Face(g, look, top) && !drawB1Face(g, look, top) && !drawB2Face(g, look, top) && !drawB5Face(g, look, top)) switch (look.pattern) {
    case 'gem':
      // GEM BLOCKS 19 DEC: the table of a full gem face (the cut follows below)
      gemTable(g, look.gem ?? 'crystal', look.heart);
      break;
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
    case 'parquet': {
      // SPLICE TREE S2 (GLAZED work on wood; round 2: bigger for the icon): varnished PARQUET, a basket weave of four 4 px boards per
      // 16 px square, the squares turned in turn, dark joints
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
      // round 2 (CARVED porcelain): a cobalt FLOWER on a sunk ground (23 Dec: the vine scroll read as a scribble)
      carvedFrame(g, base, mortar);
      // one cobalt flower under the glaze (sky petals, a navy heart), a sprig in every corner
      for (const [dx, dy] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]] as const) raised(g, (x, y) => r2(x, y, C + dx, C + dy) <= 13, hex('sky'));
      raised(g, (x, y) => r2(x, y) <= 9, hex('navy'));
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
    case 'crystal':
      g.fillStyle = shade(base, 0.35);
      g.fillRect(4, 4, 3, 12);
      g.fillRect(4, 4, 10, 3);
      g.fillStyle = shade(detail, 0.1);
      g.fillRect(20, 22, 6, 2);
      g.strokeStyle = shade(detail, 0.2);
      g.beginPath();
      g.moveTo(2, S - 2);
      g.lineTo(S / 2, 6);
      g.lineTo(S - 3, S - 4);
      g.stroke();
      break;
    case 'leaves':
      for (let i = 0; i < 26; i++) {
        g.fillStyle = shade(i % 3 ? base : detail, (rnd() - 0.5) * 0.3);
        g.fillRect(Math.floor(rnd() * S), Math.floor(rnd() * S), 4, 3);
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
    // ---- C3 toy blocks ----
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
    // ---- nature ----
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
    // ---- cosy and festive ----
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
    case 'plain':
      // a clean face: one light band on top, one shade band at the foot of a side
      g.fillStyle = shade(base, 0.12);
      g.fillRect(0, 1, S, 3);
      if (!top) { g.fillStyle = shade(base, -0.12); g.fillRect(0, S - 6, S, 6); }
      break;
  }
  if (!drawB7Overlay(g, look, look.overlay, top)) switch (look.overlay) {
    case 'moss':
      // B3: a 6-texel cap with two drips (b2Faces.ts), a full green top
      mossCap(g, top);
      break;
    case 'speckle':
      if (look.pattern !== 'fleck') speckle(g, rnd, shade(detail, 0.1), 6, 2); // granite draws its own six coarse crystals
      break;
    case 'veins':
      if (look.pattern !== 'marble') goldVein(g); // worked marble keeps marble's one gold vein
      break;
    case 'frost':
      speckle(g, rnd, hex('white'), 7);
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
    case 'fireflies':
      // B3: three lights a face, big enough for 32 px
      fireflyLights(g);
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
  if (look.rarity !== 'none' && !B5_PATTERNS.has(look.pattern) && (!B2_PATTERNS.has(look.pattern) || look.overlay === 'rime')) {
    // A diagonal glint stripe: the rarity reads even on a still picture.
    g.fillStyle = shiftStep(base, 2);
    for (let i = 0; i < 6; i++) g.fillRect(20 + i, 2 + i, 2, 1);
  }
  if (edge) bevel(g, b2Edge(look, top) ?? base);
}

/** The face textures of a look; glowSide / glowTop = the emissive masks of a look with glowOnly colours (absent: the whole face glows). */
export interface LookFaces {
  /** A block with more than one side face (faceVariants.ts): all of them, `side` first. */
  sides?: { map: THREE.CanvasTexture; glow?: THREE.CanvasTexture }[];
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
function glowMask(src: THREE.CanvasTexture, glow: readonly string[], tableOnly = false): THREE.CanvasTexture {
  const from = src.image as HTMLCanvasElement;
  return pixelTexture(S, (g) => {
    const img = from.getContext('2d')!.getImageData(0, 0, S, S);
    const d = img.data;
    // B1: a gem-cut look glows only in its table (the emblem), never in the cut round it
    for (let i = 0; i < d.length; i += 4) if (!isGlowPixel(d[i]!, d[i + 1]!, d[i + 2]!, glow) || (tableOnly && gemZone((i / 4) % S, Math.floor(i / 4 / S)).zone !== 'table')) d[i] = d[i + 1] = d[i + 2] = 0;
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

let slots: Map<string, number> | null = null;
const idOfSlot = new Map<number, string>();
/** The baked tiles of a look (faceAtlas.ts); a grown shape wears its material's. -1 = no baked face (a new look, a toy model): the 32 px drawing. */
export function slotOfLook(look: BlockLook): number {
  if (!slots) {
    slots = new Map();
    for (const id of allBlockIds()) {
      const own = faceSlot(id);
      const slot = own >= 0 ? own : faceSlot(formOf(id)?.material ?? id);
      const key = blockLook(id).key;
      if (slot >= 0 && !slots.has(key)) {
        slots.set(key, slot);
        idOfSlot.set(slot, own >= 0 ? id : (formOf(id)?.material ?? id));
      }
    }
  }
  return slots.get(look.key) ?? -1;
}

/** A texture cut out of the baked sheet: smooth, with mipmaps. While the sheet loads it shows `stand` (the 32 px drawing). */
function sheetTexture(paint: (g: G) => boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = FACE_INNER;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  paint(g);
  if (!faceSheet() && !faceSheetFailed()) onFaceSheet(() => { if (paint(g)) t.needsUpdate = true; });
  return t;
}
/** The pixels of a baked tile: rgb = the face, a = its light (255 = none). */
function tilePixels(g: G, slot: number, side: boolean, edge: Edge | null = null): ImageData | null {
  const img = faceSheet();
  if (!img) return null;
  const { x, y } = tileAt(slot, side);
  g.clearRect(0, 0, FACE_INNER, FACE_INNER);
  g.drawImage(img, x + FACE_PAD, y + FACE_PAD, FACE_INNER, FACE_INNER, 0, 0, FACE_INNER, FACE_INNER);
  const px = g.getImageData(0, 0, FACE_INNER, FACE_INNER);
  if (edge) paintEdge(px.data, edge);
  return px;
}
/** NO COPIES (faceVariants.ts): the edge the land draws round a group of joined blocks; a room block is a loose cube, so its face gets it here.
 *  `open` = left, right, bottom, top. */
interface Edge { spec: (typeof FRAMED)[string]; open: readonly [boolean, boolean, boolean, boolean]; top?: boolean }
function paintEdge(d: Uint8ClampedArray, { spec, open, top }: Edge): void {
  const rgbOf = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const trim = rgbOf(spec.trim), lip = rgbOf(spec.lip ?? spec.trim), n = FACE_INNER;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const far = [x, n - 1 - x, n - 1 - y, y].map((v, i) => (open[i] ? (v + 0.5) / n : 9));
    const near = Math.min(...far), e = far.indexOf(near), i = (y * n + x) * 4;
    if (near < spec.w) {
      const c = top ? lip : trim;
      for (let k = 0; k < 3; k++) d[i + k] = c[k]!;
      d[i + 3] = spec.glow ? 198 : 255;
    } else if (near < spec.w + spec.cheek) for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, d[i + k]! * Math.pow(CHEEK_SIDE[e]!, 1 / 2.2));
  }
}
/** The bag icon (blockIconBake.ts): the face a loose block wears in the world, `pick` = which of its sides; its gold line twice as wide, so it lives at 32 px. */
export function iconFace(g: G, look: BlockLook, top: boolean, pick: (sides: number) => number): ImageData {
  const slot = slotOfLook(look), id = idOfSlot.get(slot) ?? '';
  const tiles = faceTiles(id, 'side') ?? [slot * 2 + 1];
  const t = top ? slot * 2 : tiles[id === 'tidestone' ? 0 : pick(tiles.length)]!;
  const f = FRAMED[id];
  return tilePixels(g, t >> 1, (t & 1) === 1, f ? { spec: { ...f, w: Math.max(f.w, 0.065), glow: false }, open: [true, true, true, top || id !== 'tidestone'], top } : null)!;
}
function bakedFace(look: BlockLook, slot: number, side: boolean, edge: Edge | null = null): THREE.CanvasTexture {
  return sheetTexture((g) => {
    const px = tilePixels(g, slot, side, edge);
    if (!px) {
      g.drawImage(pixelTexture(S, (q, rnd) => drawPattern(q, rnd, look, !side)).image as HTMLCanvasElement, 0, 0, FACE_INNER, FACE_INNER);
      return false;
    }
    for (let i = 3; i < px.data.length; i += 4) px.data[i] = 255;
    g.putImageData(px, 0, 0);
    return true;
  });
}
/** The light of a baked face: its own colour where it shines, black elsewhere; a face without a light of its own shines as a whole. */
function bakedGlow(slot: number, side: boolean, edge: Edge | null = null): THREE.CanvasTexture {
  return sheetTexture((g) => {
    const px = tilePixels(g, slot, side, edge);
    if (!px) {
      g.fillStyle = '#000000';
      g.fillRect(0, 0, FACE_INNER, FACE_INNER);
      return false;
    }
    const d = px.data;
    let any = false;
    for (let i = 3; i < d.length && !any; i += 4) any = d[i]! < 240;
    for (let i = 0; i < d.length; i += 4) {
      const k = any ? Math.pow(Math.min(1, (1 - d[i + 3]! / 255) * 2), 1 / 2.2) : 1; // the stored colour is sRGB
      for (let c = 0; c < 3; c++) d[i + c] = d[i + c]! * k;
      d[i + 3] = 255;
    }
    g.putImageData(px, 0, 0);
    return true;
  });
}

/** The side and top textures of a look (made once per look key, shared by every block with that look). */
export function lookFaces(look: BlockLook): LookFaces {
  let f = faces.get(look.key);
  const slot = f ? -1 : slotOfLook(look);
  if (!f && slot >= 0) {
    const id = idOfSlot.get(slot) ?? '';
    const stream = look.pattern === 'tide';
    const edge = (part: number): Edge | null => (FRAMED[id] ? { spec: FRAMED[id]!, open: stream ? [true, true, part === 0 || part === 3, false] : [true, true, true, true] } : null);
    const all = [true, true, true, true] as const;
    const topEdge = FRAMED[id] ? { spec: FRAMED[id]!, open: all, top: true } : null;
    const tiles = faceTiles(id, 'side') ?? [slot * 2 + 1];
    const sides = tiles.map((t, i) => ({ map: bakedFace(look, t >> 1, (t & 1) === 1, edge(i)), ...(look.glow > 0 ? { glow: bakedGlow(t >> 1, (t & 1) === 1, edge(i)) } : {}) }));
    f = { side: sides[0]!.map, top: bakedFace(look, slot, false, topEdge) };
    if (sides.length > 1) f.sides = sides;
    if (look.glow > 0) Object.assign(f, { glowSide: sides[0]!.glow, glowTop: bakedGlow(slot, false, topEdge) });
    faces.set(look.key, f);
  }
  if (!f) {
    f = { side: pixelTexture(S, (g, rnd) => drawPattern(g, rnd, look, false)), top: pixelTexture(S, (g, rnd) => drawPattern(g, rnd, look, true)) };
    if (look.glowOnly.length > 0) {
      const glow = look.glowOnly.map((n) => hex(n).toLowerCase());
      f.glowSide = glowMask(f.side, glow, look.gem !== null);
      f.glowTop = glowMask(f.top, glow, look.gem !== null);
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
