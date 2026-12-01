// F1 THE TAVERN CLAW: the claw cabinet (2 x 1 cells): a wooden base with a prize chute flap, a glass case with a little pile of
// colourful prizes and the claw hanging from a brass rail, a lit sign on top. Original design, chunky like the other tavern pieces.
import { bl, brass, bx, cy, glass, glow, iron, rod, type Build } from './common.ts';

const cabinet: Build = (m, w, d) => {
  const W = w * 0.94;
  const D = d * 0.9;
  bx(m, W, 1.05, D, 'crimson', 0, 0, 0, 0.05);
  bx(m, W * 0.96, 0.06, D * 0.96, 'oak', 0, 1.05, 0);
  // Chute flap and coin slot on the front.
  bx(m, W * 0.3, 0.34, 0.04, 'outline', -W * 0.28, 0.32, D / 2 + 0.01);
  bx(m, W * 0.3, 0.05, 0.05, brass(), -W * 0.28, 0.68, D / 2 + 0.01);
  bx(m, 0.18, 0.08, 0.04, brass(), W * 0.3, 0.78, D / 2 + 0.01);
  bx(m, 0.24, 0.12, 0.08, 'crimson', W * 0.3, 0.55, D / 2 + 0.02);
  // The glass case.
  bx(m, W * 0.96, 1.1, D * 0.92, glass('sky', 0.22), 0, 1.11, 0, 0.02);
  for (const x of [-1, 1]) for (const z of [-1, 1]) bx(m, 0.06, 1.1, 0.06, 'oak', (x * W * 0.96) / 2, 1.11, (z * D * 0.92) / 2, 0.01);
  // A little pile of prizes inside.
  bx(m, W * 0.9, 0.04, D * 0.85, 'crimson', 0, 1.11, 0);
  bl(m, 0.13, 'rose', -0.35, 1.26, 0.05);
  bl(m, 0.12, 'lime', 0.0, 1.25, -0.08);
  bx(m, 0.18, 0.18, 0.18, 'sky', 0.32, 1.15, 0.08, 0.02);
  bl(m, 0.11, 'orange', 0.55, 1.24, -0.1);
  cy(m, 0.08, 0.08, 0.16, 'gold', -0.1, 1.15, 0.15, 10);
  // Rail and claw.
  bx(m, W * 0.9, 0.05, 0.06, brass(), 0, 2.08, 0);
  rod(m, [0.1, 2.08, 0], [0.1, 1.72, 0], 0.015, iron('silver'));
  cy(m, 0.07, 0.09, 0.08, brass(), 0.1, 1.66, 0, 12);
  for (const a of [0, 2.1, 4.2]) rod(m, [0.1 + Math.cos(a) * 0.06, 1.67, Math.sin(a) * 0.06], [0.1 + Math.cos(a) * 0.12, 1.52, Math.sin(a) * 0.12], 0.012, iron('silver'));
  // Roof with a lit sign.
  bx(m, W, 0.14, D, 'oak', 0, 2.21, 0, 0.04);
  bx(m, W * 0.7, 0.26, 0.06, 'walnut', 0, 2.35, D * 0.25);
  bx(m, W * 0.6, 0.16, 0.03, glow('butter', 1.4), 0, 2.4, D * 0.25 + 0.04);
};

export const CLAW_MODELS: Record<string, Build> = { claw_cabinet: cabinet };
