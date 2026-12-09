// 3D blocks: hand-drawn pixel textures (code, never smoothed) for the reusable block PATTERNS and OVERLAYS, and the crack overlays.
// Cached by the look key, so every block with the same look shares one side and one top texture. Colours: palette names via kit.hex.
import * as THREE from 'three';
import { hex, pixelTexture } from '../kit.ts';
import { rampShade, shiftStep } from '../core/ramps.ts';
import { bevelEdge } from './bevel.ts';
import type { BlockLook } from './blockLooks.ts';

const S = 32;
type G = CanvasRenderingContext2D;

/** A colour k lighter (+) or darker (-): a whole Endesga ramp step (core/ramps.ts), never a lerp to white or black. */
export const shade = rampShade;

function speckle(g: G, rnd: () => number, color: string, n: number, size = 1): void {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) g.fillRect(Math.floor(rnd() * S), Math.floor(rnd() * S), size, size);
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

export function drawPattern(g: G, rnd: () => number, look: BlockLook, top: boolean): void {
  const base = hex(top ? look.top : look.base);
  const detail = hex(look.detail);
  const dark = shade(hex(look.base), -0.45);
  const mortar = look.mortar ? hex(look.mortar) : dark;
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  switch (look.pattern) {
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
    case 'none':
      break;
  }
  if (look.rarity !== 'none') {
    // A diagonal glint stripe: the rarity reads even on a still picture.
    g.fillStyle = shiftStep(base, 2);
    for (let i = 0; i < 6; i++) g.fillRect(20 + i, 2 + i, 2, 1);
  }
  bevel(g, base);
}

const faces = new Map<string, { side: THREE.CanvasTexture; top: THREE.CanvasTexture }>();

/** The side and top textures of a look (made once per look key, shared by every block with that look). */
export function lookFaces(look: BlockLook): { side: THREE.CanvasTexture; top: THREE.CanvasTexture } {
  let f = faces.get(look.key);
  if (!f) {
    f = { side: pixelTexture(S, (g, rnd) => drawPattern(g, rnd, look, false)), top: pixelTexture(S, (g, rnd) => drawPattern(g, rnd, look, true)) };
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
