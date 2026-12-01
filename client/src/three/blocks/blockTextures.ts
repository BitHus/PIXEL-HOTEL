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
    case 'planks':
      for (let row = 0; row < 4; row++) {
        g.fillStyle = shade(base, (rnd() - 0.5) * 0.22);
        g.fillRect(0, row * 8, S, 8);
        g.fillStyle = dark;
        g.fillRect(0, row * 8, S, 1);
        g.fillRect((row * 11 + 5) % S, row * 8, 1, 8);
      }
      speckle(g, rnd, shade(detail, 0.2), 8);
      break;
    case 'brick':
      courses(g, rnd, base, mortar, 4, 2, 0.3);
      break;
    case 'stone':
      courses(g, rnd, base, mortar, 2, 2, 0.25);
      speckle(g, rnd, shade(base, -0.2), 12);
      break;
    case 'tile':
      courses(g, rnd, base, mortar, 2, 2, 0.08);
      break;
    case 'glass':
    case 'crystal':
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
      speckle(g, rnd, shade(base, -0.25), 40, 2);
      speckle(g, rnd, shade(detail, 0.15), 18);
      if (top) speckle(g, rnd, hex('green'), 5, 2);
      break;
    case 'straw':
      for (let i = 0; i < 70; i++) {
        g.fillStyle = shade(i % 3 ? base : detail, (rnd() - 0.5) * 0.3);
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
    case 'plain':
      speckle(g, rnd, shade(base, -0.12), 14);
      break;
  }
  switch (look.overlay) {
    case 'moss':
      speckle(g, rnd, detail, 26, 3);
      break;
    case 'speckle':
      speckle(g, rnd, shade(detail, 0.1), 14, 2);
      break;
    case 'veins':
      g.strokeStyle = shade(detail, -0.1);
      g.beginPath();
      g.moveTo(0, 8);
      g.bezierCurveTo(10, 14, 18, 2, S, 20);
      g.stroke();
      break;
    case 'frost':
      speckle(g, rnd, hex('white'), 16);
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

/** A see-through crack overlay for crack stage 1..3 (more and longer lines per stage). */
export function crackTexture(stage: number): THREE.CanvasTexture {
  let t = cracks.get(stage);
  if (!t) {
    t = pixelTexture(S, (g, rnd) => {
      g.clearRect(0, 0, S, S);
      g.fillStyle = hex('outline');
      for (let line = 0; line < stage * 2; line++) {
        let x = 6 + Math.floor(rnd() * 20);
        let y = 6 + Math.floor(rnd() * 20);
        for (let i = 0; i < 5 + stage * 3; i++) {
          g.fillRect(x, y, 1, 1);
          x = Math.max(1, Math.min(S - 2, x + Math.floor(rnd() * 3) - 1));
          y = Math.max(1, Math.min(S - 2, y + (rnd() < 0.5 ? 1 : -1)));
        }
      }
    });
    cracks.set(stage, t);
  }
  return t;
}
