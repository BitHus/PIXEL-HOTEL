// 3D furniture ROUND 3 (artist 2 Dec, docs/ART-FURNITURE-3D.md): the candy line's thin pieces, the brick oven, the heartwood throne
// and the stair set. Same rules as rounds 1 and 2: fat rounded parts, 3 tones, no black surfaces. Ids, footprints, fire spots unchanged.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat, matLook } from '../kit.ts';
import { brass, bx, cy, fire, glass, glow, ring, rod, type Build } from './common.ts';
import { rb, sph } from './chunky.ts';
import { cyX, disc, dot, ex } from './chunky2.ts';

/** A heart outline of half-width about s (the classic parametric heart, 16 points). */
const HEART = (s: number): [number, number][] => Array.from({ length: 16 }, (_, i) => {
  const t = (i / 16) * Math.PI * 2;
  return [((16 * Math.sin(t) ** 3) * s) / 17, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s) / 17] as [number, number];
});

// Warm sugar glass and frosted foliage keep their original transmission and lamp strength.
const sugarGlass = (c: PaletteName, opacity: number, glow: number): THREE.Material => matLook(c, { rough: 0.8, opacity, glow });
const gilt = (): THREE.Material => matLook('gold', { rough: 0.55, metal: 0.4 });
const pewter = (): THREE.Material => matLook('steel', { rough: 0.65, metal: 0.3 });

/** A small faceted sugar crystal. */
function crystal(p: THREE.Object3D, size: number, finish: THREE.Material, x: number, y: number, z: number): void {
  const bead = new THREE.Mesh(new THREE.OctahedronGeometry(size), finish);
  bead.position.set(x, y, z);
  p.add(bead);
}

/** A mid-poly ball (42 triangles) for the many sweets on a shelf. */
function mid(p: THREE.Object3D, r: number, c: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 4), c);
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}

// ---------- candy line ----------

/** Honey-coloured sugar glass under a coat of six sugar crystals. */
function gumdropLamp(g: THREE.Group): void {
  cy(g, 0.24, 0.26, 0.06, 'oak', 0, 0, 0, 10);
  const honey = sugarGlass('gold', 0.75, 0.6);
  cy(g, 0.15, 0.22, 0.26, honey, 0, 0.06, 0, 10);
  mid(g, 0.15, honey, 0, 0.32, 0).scale.y = 0.7;
  for (const [x, y, z] of [[0.14, 0.14, 0.13], [-0.1, 0.24, 0.13], [0.03, 0.1, -0.2], [-0.18, 0.13, -0.03], [0.1, 0.3, -0.1], [0.02, 0.4, 0.06]] as const) {
    crystal(g, 0.042, mat('cream'), x, y, z);
  }
  disc(g, 0.038, 0.02, pewter(), 0, 0.04, 0.245, 8);
  crystal(g, 0.032, gilt(), 0, 0.04, 0.256);
  fire(g, 0, 0.08, 0, 0.045, 1.3, 3);
}

/** A sea-glass vase on a pewter foot with three marzipan flowers. */
function sugarglassVase(g: THREE.Group): void {
  const bottle = sugarGlass('forest', 0.65, 0.25);
  cy(g, 0.072, 0.1, 0.05, matLook('silver', { rough: 0.65, metal: 0.3 }), 0, 0, 0, 10);
  sph(g, 0.2, bottle, 0, 0.215, 0);
  cy(g, 0.09, 0.12, 0.14, bottle, 0, 0.36, 0, 10);
  cy(g, 0.12, 0.095, 0.045, gilt(), 0, 0.49, 0, 10);
  const heads: [number, number, PaletteName][] = [[0.13, 0.05, 'crimson'], [-0.09, 0.09, 'cream'], [0.0, -0.12, 'tan']];
  for (const [x, z, c] of heads) {
    rod(g, [0, 0.48, 0], [x, 0.74, z], 0.028, 'forest', 5);
    mid(g, 0.085, mat(c), x, 0.78, z);
    crystal(g, 0.035, mat('sand'), x, 0.8, z + 0.07);
  }
}

/** Two butter-glass lamps on one turned yoke. The left bulb carries the real light. */
function twinLanterns(g: THREE.Group): void {
  rb(g, 0.56, 0.12, 0.56, 'oak', 0, 0, 0, 0.05);
  for (let i = 0; i < 6; i++) cy(g, 0.075, 0.075, 0.22, i % 2 ? 'tan' : 'oak', 0, 0.12 + i * 0.22, 0, 10);
  dot(g, 0.11, 'tan', 0, 1.52, 0);
  cyX(g, 0.055, 0.8, 'walnut', 0, 1.38, 0, 8);
  for (const s of [-1, 1]) {
    const x = s * 0.3;
    dot(g, 0.07, gilt(), s * 0.4, 1.38, 0);
    cy(g, 0.03, 0.03, 0.12, pewter(), x, 1.26, 0, 6);
    cy(g, 0.08, 0.17, 0.08, 'walnut', x, 1.18, 0, 12);
    cy(g, 0.16, 0.14, 0.32, sugarGlass('butter', 0.8, 0.7), x, 0.86, 0, 12);
    cy(g, 0.12, 0.15, 0.06, 'walnut', x, 0.8, 0, 12);
    crystal(g, 0.062, mat('crimson'), x, 1.03, 0.15);
    fire(g, x, 0.96, 0, 0.04, s < 0 ? 1.4 : 0, 3.2);
  }
}

/** Oak cupboard with twelve wrapped bonbons and gumdrops below a scalloped crest. */
function bonbonShelf(g: THREE.Group, w: number): void {
  const W = w * 0.94;
  const H = 1.9;
  rb(g, W - 0.04, 0.14, 0.66, 'walnut', 0, 0, -0.1, 0.05); // inside the side posts (a shared outer plane z-fights)
  bx(g, W * 0.9, H - 0.1, 0.06, 'walnut', 0, 0.08, -0.37, 0);
  for (const s of [-1, 1]) rb(g, 0.16, H, 0.62, 'oak', s * (W / 2 - 0.08), 0, -0.1, 0.07);
  rb(g, W + 0.06, 0.15, 0.7, 'oak', 0, H - 0.04, -0.1, 0.07);
  const cols: PaletteName[] = ['crimson', 'sand', 'forest', 'cream', 'tan'];
  for (let r = 0; r < 3; r++) {
    const y = 0.14 + r * 0.56;
    if (r > 0) bx(g, W * 0.88, 0.08, 0.56, 'oak', 0, y - 0.08, -0.1, 0.02);
    for (let i = 0; i < 4; i++) {
      const x = -W * 0.3 + (i * W * 0.6) / 3;
      const c = cols[(i * 2 + r * 3) % cols.length]!;
      if ((i + r) % 2 === 0) {
        // A wrapped bonbon: a ball with two twist ends.
        mid(g, 0.14, mat(c), x, y + 0.14, 0);
        for (const s of [-1, 1]) { const t = cy(g, 0.02, 0.08, 0.1, mat(c), 0, 0, 0, 6); t.rotation.z = (s * Math.PI) / 2; t.position.set(x + s * 0.17, y + 0.14, 0); }
      } else {
        // A gumdrop.
        cy(g, 0.09, 0.14, 0.2, mat(c), x, y, 0, 8);
        mid(g, 0.09, mat(c), x, y + 0.2, 0).scale.y = 0.7;
      }
    }
  }
  for (let i = 0; i < 4; i++) mid(g, 0.15, mat(i % 2 ? 'tan' : 'sand'), -W * 0.36 + (i * W * 0.72) / 3, H + 0.12, -0.02).scale.y = 0.8;
  rb(g, W, 0.05, 0.04, gilt(), 0, H - 0.002, 0.25, 0.016);
  crystal(g, 0.09, mat('crimson'), 0, H + 0.03, 0.27);
}

/** Oak dais, carved arms and a high padded back with a marzipan heart. */
function grandJellyThrone(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.9, D = d * 0.9;
  rb(g, W, 0.16, D, 'oak', 0, 0, 0, 0.07);
  for (let i = 0; i < 6; i++) {
    dot(g, 0.07, 'sand', -W * 0.42 + (i * W * 0.84) / 5, 0.093, D / 2 - 0.01).scale.set(0.9, 0.8 + (i % 3) * 0.25, 0.7);
  }
  rb(g, W * 0.8, 0.12, D * 0.34, 'oak', 0, 0.16, D * 0.27, 0.05);
  rb(g, W * 0.62, 0.44, D * 0.52, 'crimson', 0, 0.16, -0.04, 0.12, 2);
  rb(g, W * 0.74, 1.44, 0.32, 'oak', 0, 0.16, -D * 0.32, 0.14, 2);
  rb(g, W * 0.51, 0.82, 0.06, 'crimson', 0, 0.68, -D * 0.32 + 0.16, 0.03);
  ex(g, HEART(0.22), 0.04, 'cream', 0, 1.19, -D * 0.32 + 0.185, 0.016);
  for (const s of [-1, 1]) {
    rb(g, 0.26, 0.52, D * 0.56, 'tan', s * W * 0.36, 0.16, -0.04, 0.1);
    cy(g, 0.08, 0.15, 0.2, 'walnut', s * W * 0.36, 0.68, D * 0.16, 10);
    dot(g, 0.08, gilt(), s * W * 0.36, 0.88, D * 0.16).scale.y = 0.7;
  }
  const top = 1.6, crownZ = -D * 0.29;
  cy(g, 0.46, 0.44, 0.16, gilt(), 0, top, crownZ, 14);
  for (let i = 0; i < 5; i++) {
    const x = -0.36 + i * 0.18;
    cy(g, 0, 0.09, 0.3, gilt(), x, top + 0.16, crownZ + 0.12, 6);
    dot(g, 0.07, i % 2 ? 'crimson' : 'cream', x, top + 0.49, crownZ + 0.12);
  }
  const jewel = new THREE.Group();
  jewel.position.set(0, top + 0.08, crownZ + 0.45);
  jewel.userData = { live: true, beat: 0.8 };
  g.add(jewel);
  crystal(jewel, 0.09, glow('crimson', 0.35), 0, 0, 0);
}

// ---------- brick oven, heartwood throne, stair set ----------

/** Brick oven (2 x 1): a stone plinth, a fat brick dome with lighter brick courses, an arched glowing mouth, a chimney, a bread peel.
 *  BIG-TAV-0 slice B (20 Dec, ART-TAVERN-STYLE 2): warm stone plinth and slab, an oak brick dome with tan courses (one rust brick),
 *  sand stone voussoirs round the mouth (was a rust / clay dome on cold grey slate and silver). */
function brickOven(g: THREE.Group, w: number): void {
  rb(g, w * 0.96, 0.5, 0.9, 'tan', 0, 0, 0, 0.06);
  rb(g, w * 0.98, 0.1, 0.94, 'sand', 0, 0.44, 0, 0.04);
  const dome = sph(g, 0.6, 'oak', 0, 0.64, -0.04);
  dome.scale.set(1.42, 0.88, 0.7);
  // Brick courses: a few fat tan bricks proud of the dome (one rust).
  const bricks: [number, number][] = [[-0.62, 0.72], [-0.36, 0.88], [0.02, 0.98], [0.4, 0.87], [0.64, 0.7]];
  for (const [i, [x, y]] of bricks.entries()) {
    // each brick is bedded in the dome: its depth and its lean follow the ellipsoid
    const u = x / 0.852, v = (y + 0.055 - 0.64) / 0.528;
    const n = Math.sqrt(Math.max(0.05, 1 - u * u - v * v));
    const b = rb(g, 0.24, 0.11, 0.09, i === 3 ? 'rust' : 'tan', x, y, -0.055 + 0.42 * n, 0.025);
    b.rotation.set(-Math.atan2(v / 0.528, n / 0.42), Math.atan2(u / 0.852, n / 0.42), 0, 'YXZ');
  }
  // The mouth: a stone arch, a dark inside and the fire glow.
  disc(g, 0.33, 0.1, 'sand', 0, 0.62, 0.36, 14);
  rb(g, 0.66, 0.14, 0.1, 'sand', 0, 0.52, 0.36, 0.02);
  disc(g, 0.25, 0.1, 'night', 0, 0.62, 0.375, 14);
  rb(g, 0.4, 0.18, 0.04, glow('orange', 1.6), 0, 0.55, 0.42, 0.04);
  dot(g, 0.07, glow('butter', 1.8), 0, 0.66, 0.42).scale.set(1, 1.5, 0.4);
  rb(g, 0.8, 0.06, 0.24, 'walnut', 0, 0.47, 0.44, 0.03);
  // Chimney with a cap.
  cy(g, 0.16, 0.19, 0.6, 'oak', 0.42, 1.0, -0.2, 10);
  cy(g, 0.21, 0.21, 0.08, 'tan', 0.42, 1.58, -0.2, 10);
  // The peel with a loaf leaning at the right.
  rod(g, [0.62, 0.54, 0.5], [0.94, 1.2, 0.36], 0.035, 'tan', 6);
  rb(g, 0.3, 0.04, 0.26, 'tan', 0.56, 0.54, 0.5, 0.015);
  sph(g, 0.1, 'sand', 0.56, 0.63, 0.5).scale.set(1.2, 0.7, 1);
}

/** Heartwood throne (1 cell): gold plinth, a fat oak seat and tall rounded back, crimson cushions, gold finials and a heart crest. */
function heartwoodThrone(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.92, 0.14, d * 0.92, 'gold', 0, 0, 0, 0.05);
  rb(g, w * 0.72, 0.38, d * 0.62, 'oak', 0, 0.12, 0.03, 0.08, 2);
  rb(g, w * 0.54, 0.11, d * 0.48, 'crimson', 0, 0.46, 0.07, 0.05);
  rb(g, w * 0.76, 1.72, 0.2, 'oak', 0, 0.12, -d * 0.3, 0.12, 2);
  rb(g, w * 0.5, 1.02, 0.06, 'crimson', 0, 0.64, -d * 0.3 + 0.1, 0.05);
  for (const s of [-1, 1]) {
    rb(g, 0.16, 0.34, d * 0.6, 'walnut', s * w * 0.34, 0.46, 0.02, 0.06);
    sph(g, 0.09, 'gold', s * w * 0.34, 0.83, d * 0.28);
    cy(g, 0.07, 0.09, 0.24, 'gold', s * w * 0.28, 1.8, -d * 0.3, 8);
    sph(g, 0.1, 'gold', s * w * 0.28, 2.1, -d * 0.3);
  }
  // The crest: a gold disc with a red heart. ICONS R12: + a BIG gold-rimmed heart on the red back panel (the 'heart' of heartwood at 32 px).
  disc(g, 0.2, 0.08, 'gold', 0, 1.9, -d * 0.3 + 0.03, 14);
  for (const s of [-1, 1]) dot(g, 0.07, 'crimson', s * 0.05, 1.93, -d * 0.3 + 0.08).scale.z = 0.5;
  const tip = cy(g, 0.1, 0, 0.12, 'crimson', 0, 1.78, -d * 0.3 + 0.08, 4);
  tip.scale.z = 0.3;
  ex(g, HEART(0.34), 0.04, 'gold', 0, 1.14, -d * 0.3 + 0.15, 0.015);
  ex(g, HEART(0.26), 0.04, 'red', 0, 1.15, -d * 0.3 + 0.18, 0.015);
}

/** Brass banister post: a fat oak plinth, a thick brass shaft with two collars and a big navy glass ball with a glint. */
function brassPost(g: THREE.Group): void {
  rb(g, 0.46, 0.14, 0.46, 'oak', 0, 0, 0, 0.05);
  rb(g, 0.36, 0.05, 0.36, 'sand', 0, 0.13, 0, 0.02);
  cy(g, 0.11, 0.15, 0.12, brass(), 0, 0.17, 0, 12);
  cy(g, 0.085, 0.095, 0.54, brass(), 0, 0.29, 0, 12);
  for (const y of [0.44, 0.66]) ring(g, 0.1, 0.03, brass(), 0, y, 0, 12);
  cy(g, 0.13, 0.085, 0.07, brass(), 0, 0.82, 0, 12);
  sph(g, 0.16, glass('navy', 0.88), 0, 1.02, 0);
  dot(g, 0.04, glow('white', 1.3), -0.06, 1.1, 0.08);
  dot(g, 0.028, glow('cyan', 1.2), 0.06, 0.96, 0.1);
  // ICONS R12: a fat crimson rope swag hooked under the ball and sagging out to a brass clip (a post alone read as a lamp).
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    pts.push([0.1 + t * 0.26, 0.8 - Math.sin(t * Math.PI * 0.8) * 0.36, -0.02 - t * 0.3]);
  }
  for (let i = 0; i < 5; i++) rod(g, pts[i]!, pts[i + 1]!, 0.06, 'crimson', 6);
  for (let i = 1; i < 5; i++) sph(g, 0.06, 'crimson', ...pts[i]!);
  ring(g, 0.07, 0.028, brass(), 0.1, 0.82, -0.02, 8);
  const end = pts[5]!;
  sph(g, 0.065, brass(), end[0], end[1], end[2]);
}

/** Step block: two oak steps (0.3 and 0.6 high, as before) with rounded noses, a sand tread strip and a clay riser panel. */
function stepBlock(g: THREE.Group): void {
  rb(g, 0.94, 0.3, 0.94, 'oak', 0, 0, 0, 0.045);
  rb(g, 0.94, 0.3, 0.47, 'oak', 0, 0.3, -0.235, 0.045);
  for (const [y, z] of [[0.27, 0.44], [0.57, -0.03]] as const) {
    rb(g, 0.98, 0.06, 0.1, 'sand', 0, y - 0.025, z, 0.025);
    rb(g, 0.66, 0.15, 0.03, 'clay', 0, y - 0.21, z + 0.02, 0.012);
  }
  for (const s of [-1, 1]) bx(g, 0.03, 0.02, 0.9, 'walnut', s * 0.44, 0, 0, 0);
}

/** Round 3 (2 Dec): the rebuilt pieces by furniture type id. */
export const CHUNKY3_MODELS: Record<string, Build> = {
  gumdrop_lamp: gumdropLamp,
  sugarglass_vase: sugarglassVase,
  twin_lanterns: twinLanterns,
  bonbon_shelf: (g, w) => bonbonShelf(g, w),
  grand_jelly_throne: grandJellyThrone,
  brick_oven: (g, w) => brickOven(g, w),
  heartwood_throne: heartwoodThrone,
  brass_post: brassPost,
  step_block: stepBlock,
};
