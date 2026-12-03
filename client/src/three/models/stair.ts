// 3D furniture: staircase set pieces (STYLE slice 8; mood from the owner's stair photo, original art).
// Dark wood + a sand trim, ONE cool blue accent (navy base, sky highlight, ink edge stripes), brass with a glass ball.
import type * as THREE from 'three';
import { bl, brass, bx, cy, fire, glass, glow, ring, rod, type Build } from './common.ts';

/** A blue striped runner: navy base, sky centre band, ink edge stripes, a cream tread line every step, small tassels at the ends. */
function stairRunner(g: THREE.Group, w: number, d: number): void {
  bx(g, w * 0.84, 0.028, d * 0.95, 'navy', 0, 0, 0, 0.01);
  for (const s of [-1, 1]) {
    bx(g, 0.05, 0.034, d * 0.96, 'ink', s * w * 0.4, 0, 0, 0);
    bx(g, 0.03, 0.036, d * 0.96, 'sky', s * w * 0.3, 0, 0, 0);
  }
  bx(g, w * 0.34, 0.034, d * 0.96, 'sky', 0, 0, 0, 0);
  bx(g, w * 0.2, 0.038, d * 0.95, 'navy', 0, 0, 0, 0);
  // one fine tread line per half cell, as if the runner lay over steps
  const n = Math.round(d * 2);
  for (let i = 0; i < n; i++) bx(g, w * 0.83, 0.04, 0.018, 'cream', 0, 0, -d * 0.48 + (d * 0.96 * (i + 0.5)) / n, 0);
  for (const z of [-d * 0.48, d * 0.48]) for (let k = -3; k <= 3; k++) bx(g, 0.03, 0.02, 0.05, 'sand', k * w * 0.11, 0, z + Math.sign(z) * 0.03, 0);
}

/** A brass banister post: dark wood plinth, brass shaft with collars, a navy glass ball finial with a glint. */
function brassPost(g: THREE.Group): void {
  bx(g, 0.34, 0.1, 0.34, 'walnut', 0, 0, 0, 0.04);
  bx(g, 0.3, 0.025, 0.3, 'sand', 0, 0.1, 0, 0.01);
  cy(g, 0.075, 0.095, 0.1, brass(), 0, 0.125, 0, 10);
  cy(g, 0.055, 0.06, 0.62, brass(), 0, 0.225, 0, 10);
  for (const y of [0.4, 0.62]) ring(g, 0.07, 0.018, brass(), 0, y, 0, 10);
  cy(g, 0.085, 0.055, 0.05, brass(), 0, 0.845, 0, 10);
  bl(g, 0.115, glass('navy', 0.85), 0, 0.99, 0, 1);
  bl(g, 0.03, glow('white', 1.3), -0.045, 1.04, 0.05, 0);
  bl(g, 0.02, glow('cyan', 1.2), 0.04, 0.95, 0.06, 0);
}

/** A wall lantern: brass back plate and arm, a glass box with a candle inside, a small cap. Warm glow. */
function brassWallLantern(g: THREE.Group): void {
  const W = -0.06;
  bx(g, 0.12, 0.34, 0.04, brass(), 0, 0.7, W + 0.02, 0.01);
  rod(g, [0, 0.82, W + 0.04], [0, 0.82, 0.12], 0.02, brass());
  bx(g, 0.2, 0.03, 0.2, brass(), 0, 0.64, 0.14, 0.01);
  bx(g, 0.17, 0.2, 0.17, glass('butter', 0.45), 0, 0.67, 0.14, 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.02, 0.21, 0.02, brass(), sx * 0.085, 0.67, 0.14 + sz * 0.085, 0);
  cy(g, 0.03, 0.03, 0.09, 'cream', 0, 0.68, 0.14, 6);
  bl(g, 0.055, glow('butter', 1.5), 0, 0.8, 0.14, 0);
  fire(g, 0, 0.77, 0.14, 0.07, 1.8, 3.2);
  bx(g, 0.19, 0.04, 0.19, brass(), 0, 0.87, 0.14, 0.01);
  bl(g, 0.03, brass(), 0, 0.93, 0.14, 0);
}

/** A stepped block: two walnut steps, a sand trim line on each tread and a dark lip under it. */
function stepBlock(g: THREE.Group): void {
  bx(g, 0.94, 0.3, 0.94, 'walnut', 0, 0, 0, 0.05);
  bx(g, 0.94, 0.3, 0.47, 'walnut', 0, 0.3, -0.235, 0.05);
  // sand trim on the front edge of each tread, a dark lip on the riser right under it
  bx(g, 0.96, 0.034, 0.07, 'sand', 0, 0.3, 0.44, 0.01);
  bx(g, 0.95, 0.03, 0.02, 'outline', 0, 0.255, 0.475, 0);
  bx(g, 0.96, 0.034, 0.07, 'sand', 0, 0.6, -0.03, 0.01);
  bx(g, 0.95, 0.03, 0.02, 'outline', 0, 0.555, 0.005, 0);
}

export const STAIR_MODELS: Record<string, Build> = {
  stair_runner: stairRunner,
  brass_post: brassPost,
  brass_wall_lantern: brassWallLantern,
  step_block: stepBlock,
};
