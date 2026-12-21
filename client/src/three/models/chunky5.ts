// 3D furniture ROUND 5 (artist 3 Dec, docs/ART-FURNITURE-3D.md): the last old builds chunky and rounded (fireplace, pillar, window curtains,
// the candy settles and tables, all the rugs and runners, the claw cabinet) + SH13 the feast table and its bench.
// Rules CH1-CH8: fat parts, rounded, 3 tones, no black; ids, footprints, seats and fire() spots unchanged.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { matLook } from '../kit.ts';
import { bl, brass, bx, cy, fire, glow, rod, type Build } from './common.ts';
import { fatCandle, rb, sph, tankard } from './chunky.ts';
import { cyX, disc, dot, ex, starPts } from './chunky2.ts';

const WALL = -0.06;
const heartPts = (s: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    out.push([((16 * Math.sin(t) ** 3) * s) / 17, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s) / 17]);
  }
  return out;
};

function fireplace(g: THREE.Group, w: number): void {
  // Hearth slab, two fat brick piers, a firebox, a walnut mantel and a chimney breast.
  // BIG-TAV-0 slice B (20 Dec, ART-TAVERN-STYLE 2): brick = oak and tan courses (one rust brick; the rounded edges make the joint), warm
  // stone hearth (was rust / clay / slate).
  rb(g, w * 0.98, 0.1, 0.8, 'tan', 0, 0, -0.04, 0.04);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.27);
    for (let r = 0; r < 3; r++) rb(g, 0.5, 0.34, 0.66, s < 0 && r === 1 ? 'rust' : r % 2 ? 'tan' : 'oak', x, 0.1 + r * 0.34, -0.1, 0.06, 2 - 1);
  }
  rb(g, w * 0.62, 0.3, 0.62, 'oak', 0, 1.0, -0.1, 0.06);
  rb(g, w * 0.5, 0.82, 0.5, 'night', 0, 0.1, -0.1, 0.05);
  rb(g, w * 0.6, 0.1, 0.5, 'sand', 0, 0.02, 0.28, 0.04);
  for (const x of [-0.2, 0.14]) { const l = cy(g, 0.08, 0.08, 0.5, 'walnut', x, 0.2, 0.18, 7); l.rotation.z = Math.PI / 2 + x * 0.6; }
  sph(g, 0.17, glow('orange', 1.8), 0, 0.36, 0.14).scale.set(1, 1.2, 0.8);
  sph(g, 0.1, glow('gold', 2), 0.1, 0.42, 0.18);
  rb(g, w * 1.04, 0.16, 0.92, 'walnut', 0, 1.28, -0.04, 0.06, 2);
  const course = 0.36;
  for (let r = 0; r < 2; r++) rb(g, 0.74, course, 0.5, r % 2 ? 'oak' : 'tan', 0, 1.44 + r * course, -0.2, 0.06);
  rb(g, 0.8, 0.12, 0.56, 'walnut', 0, 1.44 + 2 * course, -0.2, 0.04);
  // A pale ear of grain on a walnut shield between mug and candle.
  ex(g, [[-0.27, 0.274], [0.27, 0.274], [0.27, -0.085], [0.194, -0.203], [0, -0.302],
    [-0.194, -0.203], [-0.27, -0.085]], 0.046, 'walnut', 0, 1.81, 0.043, 0.017);
  ex(g, [[0, 0.23], [0.062, 0.13], [0, 0.046], [-0.062, 0.13]], 0.023, 'sand', 0, 1.81, 0.102, 0);
  for (const s of [-1, 1]) for (const y of [1.804, 1.671]) {
    ex(g, [[s * 0.015, 0.023], [s * 0.174, 0.11], [s * 0.16, 0.004], [s * 0.015, -0.076]],
      0.023, 'sand', 0, y, 0.102, 0);
  }
  fatCandle(g, w / 2 - 0.16, 1.44, 0.12, 0.16, 0, 0.05);
  tankard(g, -w / 2 + 0.2, 1.44, 0.1, 'walnut', false);
  fire(g, 0, 0.4, 0.2, 0.15, 3, 4.5);
}

function brickPillar(g: THREE.Group): void {
  // BIG-TAV-0 slice B (20 Dec): warm stone base and cap, oak and tan brick courses, one rust course (was pure red / rust on slate).
  rb(g, 0.9, 0.2, 0.9, 'tan', 0, 0, 0, 0.06);
  const course = 0.37;
  for (let r = 0; r < 5; r++) rb(g, 0.72, course, 0.72, r === 2 ? 'rust' : r % 2 ? 'tan' : 'oak', 0, 0.2 + r * course, 0, 0.07);
  rb(g, 0.94, 0.22, 0.94, 'sand', 0, 0.2 + 5 * course, 0, 0.07, 2);
  rb(g, 0.6, 0.62, 0.08, 'crimson', 0, 1.1, 0.38, 0.04);
  disc(g, 0.15, 0.08, brass(), 0, 1.45, 0.46, 12);
  for (const s of [-1, 1]) sph(g, 0.07, brass(), s * 0.2, 0.84, 0.44);
}

/** Wall: a fat window frame with a dark leaded pane, a brass rod and two gathered madder curtains with gold ties.
 *  BIG-TAV-0 slice C (20 Dec, ART-TAVERN-STYLE 2 GLASS): thick dark navy glass, matte, no glow, a dusk lead cross and diamond and ONE
 *  cream glint; crimson cloth with plum folds (was a glowing blue pane and bright green cloth). */
function curtains(g: THREE.Group, w: number): void {
  const fw = w * 0.62;
  rb(g, fw, 1.28, 0.1, 'walnut', 0, 0.28, WALL + 0.05, 0.05);
  rb(g, fw - 0.24, 1.04, 0.05, 'navy', 0, 0.4, WALL + 0.1, 0.02);
  rb(g, 0.08, 1.02, 0.08, 'walnut', 0, 0.41, WALL + 0.11, 0.03); // 0.08 deep: its back sits behind the glass back (no shared plane)
  rb(g, fw - 0.2, 0.08, 0.08, 'walnut', 0, 0.9, WALL + 0.11, 0.03);
  // Leadwork: a diamond round the cross (dusk strips just in front of the pane).
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) bx(g, 0.53, 0.03, 0.02, 'dusk', sx * 0.11, 0.925 + sy * 0.24, WALL + 0.135, 0).rotation.z = -sx * sy * 1.14;
  bx(g, 0.07, 0.12, 0.02, 'cream', -0.3, 1.18, WALL + 0.13, 0).rotation.z = -0.6; // the glint, top-left (light from the top-left)
  rb(g, fw + 0.14, 0.1, 0.22, 'oak', 0, 0.2, WALL + 0.11, 0.04);
  cyX(g, 0.045, w * 0.98, brass(), 0, 1.68, WALL + 0.16, 8);
  for (const s of [-1, 1]) {
    sph(g, 0.07, brass(), s * w * 0.5, 1.68, WALL + 0.16);
    const x = s * w * 0.38;
    const hw = w * 0.13;
    ex(g, [[-hw, 1.62], [hw, 1.62], [hw * 0.8, 0.62], [hw * 1.1, 0.1], [-hw * 1.1, 0.1], [-hw * 0.8, 0.62]], 0.1, 'crimson', x, 0, WALL + 0.1, 0.03);
    rb(g, w * 0.3, 0.1, 0.17, 'gold', x, 0.74, WALL + 0.12, 0.04);
    for (const f of [-1, 1]) rb(g, 0.07, 1.4, 0.06, 'plum', x + f * w * 0.05, 0.12, WALL + 0.23, 0.025);
  }
}

// ---- candy line ----
/** Confectioner's settles share a carved oak frame, turned walnut feet and a wool seat. */
function settle(g: THREE.Group, w: number, cushion: PaletteName, top: (z: number) => void): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) dot(g, 0.1, 'walnut', sx * (w / 2 - 0.2), 0.1, sz * 0.2);
  rb(g, w * 0.92, 0.34, 0.66, 'oak', 0, 0.12, 0.02, 0.12, 2);
  rb(g, w * 0.86, 0.12, 0.54, cushion, 0, 0.46, 0.08, 0.06, 2);
  rb(g, w * 0.98, 0.86, 0.2, 'oak', 0, 0.3, -0.26, 0.1, 2);
  for (const s of [-1, 1]) {
    rb(g, 0.24, 0.5, 0.64, 'tan', s * (w / 2 - 0.12), 0.12, 0.04, 0.1, 2);
    dot(g, 0.15, 'walnut', s * (w / 2 - 0.12), 0.64, 0.04).scale.x = 0.8;
  }
  top(-0.26);
}
function jellySettle(g: THREE.Group, w: number): void {
  const pin = matLook('gold', { rough: 0.55, metal: 0.4 });
  settle(g, w, 'forest', (z) => {
    for (const x of [-0.5, 0, 0.5]) {
      dot(g, 0.22, 'tan', x * w * 0.6, 1.2, z).scale.set(1.2, 0.8, 0.6);
      dot(g, 0.055, pin, x * w * 0.6, 1.2, z + 0.12);
    }
    rb(g, w * 0.6, 0.4, 0.06, 'cream', 0, 0.62, z + 0.12, 0.03);
    disc(g, 0.075, 0.03, matLook('steel', { rough: 0.65, metal: 0.3 }), 0, 0.3, 0.35, 10);
    dot(g, 0.045, pin, 0, 0.3, 0.37);
  });
}
function sweetheartSettle(g: THREE.Group, w: number): void {
  const gilt = matLook('gold', { rough: 0.55, metal: 0.4 });
  settle(g, w, 'crimson', (z) => {
    ex(g, heartPts(0.4), 0.14, 'walnut', 0, 1.38, z - 0.04, 0.04);
    ex(g, heartPts(0.33), 0.04, gilt, 0, 1.38, z + 0.11, 0.02);
    ex(g, heartPts(0.28), 0.035, 'crimson', 0, 1.38, z + 0.165, 0.015);
    ex(g, [[0, 0.09], [0.07, 0], [0, -0.09], [-0.07, 0]], 0.03, 'cream', 0, 1.36, z + 0.215, 0.008);
  });
}

// Honey glaze drips over the carved skirt. Keep the oak serving surface clear.
function glazedTable(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.94, D = d * 0.88;
  const pin = matLook('gold', { rough: 0.55, metal: 0.4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (W / 2 - 0.18), z = sz * (D / 2 - 0.16);
    cy(g, 0.1, 0.13, 0.5, 'oak', x, 0.1, z, 10);
    dot(g, 0.14, 'walnut', x, 0.1, z).scale.y = 0.1 / 0.14;
  }
  rb(g, W, 0.14, D, 'oak', 0, 0.58, 0, 0.07, 2);
  rb(g, W * 0.96, 0.08, D * 0.94, 'tan', 0, 0.7, 0, 0.04, 2);
  for (const s of [-1, 1]) {
    rb(g, W * 0.9, 0.055, 0.07, 'sand', 0, 0.682, s * (D / 2 - 0.025), 0.023);
    for (const x of [-0.62, -0.22, 0.22, 0.62]) {
      const long = Math.abs(x) < 0.3;
      dot(g, 0.07, 'sand', x * W / 2, 0.65, s * (D / 2 - 0.012)).scale.set(1, long ? 1.8 : 1.2, 0.8);
    }
    disc(g, 0.073, 0.03, matLook('steel', { rough: 0.65, metal: 0.3 }), 0, 0.65, s * D / 2, 10);
    for (const x of [-0.79, 0, 0.79]) dot(g, 0.044, pin, x * W / 2, 0.65, s * (D / 2 + 0.014));
  }
}

function tableForTwo(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.92, D = d * 0.86;
  const gilt = matLook('gold', { rough: 0.55, metal: 0.4 });
  for (const s of [-1, 1]) {
    rb(g, 0.46, 0.12, 0.62, 'walnut', s * W * 0.28, 0, 0, 0.06);
    cy(g, 0.12, 0.16, 0.5, 'oak', s * W * 0.28, 0.1, 0, 10);
  }
  rb(g, W, 0.15, D, 'oak', 0, 0.6, 0, 0.07, 2);
  rb(g, 0.4, 0.04, D, 'sand', 0, 0.72, 0, 0.012);
  for (const s of [-1, 1]) ex(g, heartPts(0.08), 0.03, 'crimson', s * W * 0.27, 0.62, D / 2 - 0.005, 0.01);
  // Candle in its turned holder. The flame keeps the original height and light.
  cy(g, 0.11, 0.09, 0.08, 'walnut', 0, 0.75, 0, 10);
  cy(g, 0.084, 0.096, 0.04, gilt, 0, 0.8, 0, 10);
  cy(g, 0.04, 0.043, 0.12, 'cream', 0, 0.84, 0, 8);
  fire(g, 0, 0.96, 0, 0.065, 1.4, 3);
  // A gilt outline and enamel heart echo the sweetheart settle.
  ex(g, heartPts(0.2), 0.05, gilt, 0, 0.97, -0.2, 0.02);
  ex(g, heartPts(0.15), 0.02, 'crimson', 0, 0.97, -0.136, 0.008);
  for (const s of [-1, 1]) cy(g, 0.15, 0.13, 0.03, 'cream', s * W * 0.3, 0.75, 0, 12);
}

// ---- rugs ----
/** A woven rug: a gold-trimmed rounded slab, a base field, a mid band, a centre lozenge and fat tassels on the short ends. */
function rug(g: THREE.Group, w: number, d: number, base: PaletteName, edge: PaletteName, mid: PaletteName, centre: 'diamond' | 'coin'): void {
  rb(g, w * 0.94, 0.05, d * 0.9, edge, 0, 0, 0, 0.022);
  rb(g, w * 0.84, 0.06, d * 0.78, base, 0, 0, 0, 0.022);
  rb(g, w * 0.54, 0.07, d * 0.44, mid, 0, 0, 0, 0.025);
  // ICONS R12: rug and shop rug were one shape in two colours: the rug's centre is a gold-edged DIAMOND, the shop rug's a big gold COIN.
  if (centre === 'diamond') {
    const s = Math.min(w, d) * 0.3;
    rb(g, s, 0.08, s, edge, 0, 0, 0, 0.025).rotation.y = Math.PI / 4;
    rb(g, s * 0.6, 0.09, s * 0.6, base, 0, 0, 0, 0.02).rotation.y = Math.PI / 4;
    for (const sx of [-1, 1]) rb(g, 0.16, 0.08, 0.16, edge, sx * w * 0.2, 0, 0, 0.025).rotation.y = Math.PI / 4;
  } else {
    const r = Math.min(w, d) * 0.17;
    cy(g, r, r, 0.08, edge, 0, 0, 0, 16);
    cy(g, r * 0.7, r * 0.7, 0.09, 'butter', 0, 0, 0, 14);
    cy(g, r * 0.32, r * 0.32, 0.1, edge, 0, 0, 0, 10);
  }
  for (const s of [-1, 1]) rb(g, 0.08, 0.035, d * 0.74, 'cream', s * (w * 0.47 + 0.04), 0, 0, 0.016);
}

// The narrow runner lies lengthwise. Keep its wool fringe on the short ends, inside the 1x3 footprint.
function rugRunner(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.94, 0.04, d * 0.92, 'gold', 0, 0, 0, 0.018);
  rb(g, w * 0.8, 0.05, d * 0.87, 'forest', 0, 0, 0, 0.02);
  // The hall's lozenge flanked by two smaller repeats, readable from either direction.
  const stitch = (z: number, size: number, y: number, dye: PaletteName) =>
    bx(g, size, 0.01, size, dye, 0, y, z, 0).rotation.set(0, Math.PI / 4, 0);
  stitch(0, 0.52, 0.05, 'gold');
  stitch(0, 0.38, 0.06, 'crimson');
  stitch(0, 0.15, 0.07, 'cream');
  for (const end of [-1, 1]) {
    stitch(end * 0.74, 0.32, 0.05, 'gold');
    stitch(end * 0.74, 0.16, 0.06, 'crimson');
    bx(g, 0.62, 0.01, 0.08, 'crimson', 0, 0.05, end * 1.15, 0);
    for (let i = -2; i <= 2; i++) bx(g, 0.1, 0.025, 0.12, 'cream', i * 0.16, 0, end * (d * 0.46 + 0.05), 0);
  }
}
function thatchRug(g: THREE.Group, w: number, d: number): void {
  const n = 5;
  for (let i = 0; i < n; i++) rb(g, w * 0.92, 0.05, (d * 0.9) / n - 0.025, i % 2 ? 'sand' : 'butter', 0, 0, -d * 0.45 + ((d * 0.9) / n) * (i + 0.5), 0.02);
  for (const x of [-0.3, 0, 0.3]) rb(g, 0.1, 0.07, d * 0.92, 'tan', x * w, 0, 0, 0.03);
}
function swirlRug(g: THREE.Group, w: number, d: number): void {
  const R = Math.min(w, d) * 0.46;
  cy(g, R, R, 0.05, 'sand', 0, 0, 0, 24);
  cy(g, R * 0.86, R * 0.86, 0.018, 'crimson', 0, 0.043, 0, 24);
  // A continuous cream yarn spiral, two turns from the centre to the border.
  const band: [number, number][] = [];
  for (let i = 0; i <= 56; i++) {
    const a = i * Math.PI / 14, r = (0.12 + 0.65 * i / 56) * R;
    const x = Math.cos(a), y = Math.sin(a);
    band.push([x * (r + 0.06), y * (r + 0.06)]);
    band.unshift([x * (r - 0.06), y * (r - 0.06)]);
  }
  ex(g, band, 0.015, 'cream', 0, 0.057, 0, 0).rotation.x = -Math.PI / 2;
  cy(g, 0.136, 0.136, 0.028, matLook('steel', { rough: 0.65, metal: 0.3 }), 0, 0.052, 0, 12);
  cy(g, 0.086, 0.086, 0.015, matLook('gold', { rough: 0.55, metal: 0.4 }), 0, 0.075, 0, 10);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    dot(g, 0.07, i % 2 ? 'cream' : 'crimson', Math.cos(a) * R, 0.039, Math.sin(a) * R).scale.y = 0.55;
  }
}
/**
 * FIXLIST S-17 (owner: "brass rails lie ACROSS the blue blanket like a cage"; two runners side by side read as a bed): a flat WOVEN
 * RUNNER. A gold binding round a navy field, a sky line inside each long edge, a chain of sky-and-butter lozenges down the middle,
 * cream fringe on both short ends, and ONE brass rod with knobs at the head and ONE at the foot only (the rods that hold a runner).
 * Everything stays low (rods 0.11 high): it reads as a rug on the floor, never as a mattress or a ladder.
 */
function stairRunner(g: THREE.Group, w: number, d: number): void {
  const L = d * 0.86;
  rb(g, w * 0.84, 0.035, L, 'gold', 0, 0, 0, 0.015);
  rb(g, w * 0.74, 0.045, L - 0.06, 'navy', 0, 0, 0, 0.015);
  for (const s of [-1, 1]) bx(g, 0.035, 0.05, L - 0.14, 'sky', s * w * 0.29, 0, 0, 0.012);
  // The lozenge chain: one per half cell, joined by a thin sky stem.
  const n = Math.max(2, Math.round(d * 2));
  bx(g, 0.03, 0.05, L - 0.24, 'sky', 0, 0, 0, 0.01);
  for (let i = 0; i < n; i++) {
    const z = -(L - 0.24) / 2 + ((L - 0.24) * (i + 0.5)) / n;
    const s = Math.min(w * 0.3, 0.3);
    bx(g, s, 0.055, s, 'sky', 0, 0, z, 0.012).rotation.y = Math.PI / 4;
    bx(g, s * 0.45, 0.062, s * 0.45, 'butter', 0, 0, z, 0.01).rotation.y = Math.PI / 4;
  }
  for (const e of [-1, 1]) {
    const z = e * (L / 2 - 0.04);
    cyX(g, 0.032, w * 0.88, brass(), 0, 0.075, z, 8);
    for (const s of [-1, 1]) dot(g, 0.048, brass(), s * w * 0.45, 0.075, z);
    // Fringe: short cream tassels past the rod.
    for (let k = -3; k <= 3; k++) bx(g, 0.045, 0.025, 0.09, 'cream', k * w * 0.1, 0, e * (L / 2 + 0.035), 0.01);
  }
}

// ---- the claw cabinet ----
/** Claw redesign 9 Dec: the marquee face, hand-set PIXEL letters CLAW (no font needed) in candle gold on plum, a ring of painted
 *  bulbs. The close-up panel keeps the painted letters. */
let clawSign: THREE.Material | null = null;
const SIGN_GLYPHS: Record<string, string[]> = {
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
};
export function clawSignMat(): THREE.Material {
  if (clawSign) return clawSign;
  if (typeof document === 'undefined') return matLook('butter', {}); // node tests have no canvas
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 26;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3e2731';
  g.fillRect(0, 0, 64, 26);
  g.fillStyle = '#68386c';
  g.fillRect(2, 2, 60, 22);
  // Bulbs round the edge: gold and cream by turns.
  for (let x = 2; x < 62; x += 5) for (const y of [0, 24]) { g.fillStyle = (x + y) % 2 ? '#fee761' : '#ead4aa'; g.fillRect(x, y, 2, 2); }
  for (let y = 5; y < 22; y += 5) for (const x of [0, 62]) { g.fillStyle = y % 2 ? '#fee761' : '#ead4aa'; g.fillRect(x, y, 2, 2); }
  // CLAW: 5 x 7 glyphs at 2 px a cell, an ink drop shadow, then candle gold with a lit top row.
  const word = 'CLAW';
  const x0 = Math.round((64 - (word.length * 10 + (word.length - 1) * 3)) / 2);
  for (const [pass, col] of [[1, '#181425'], [0, '#feae34']] as const) {
    [...word].forEach((ch, i) => {
      SIGN_GLYPHS[ch]!.forEach((row, ry) => {
        [...row].forEach((cell, rx) => {
          if (cell !== '#') return;
          g.fillStyle = pass === 0 && ry < 2 ? '#fee761' : col;
          g.fillRect(x0 + i * 13 + rx * 2 + pass, 6 + ry * 2 + pass, 2, 2);
        });
      });
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  clawSign = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.55, roughness: 0.6 });
  return clawSign;
}
/** Small felt versions of the mouse, frog, cat and tankard for the room.
 * The close-up keeps the full prize models and moving claw. */
function clawPrizes(m: THREE.Group): void {
  for (const [body, x, y, z] of [
    ['silver', -0.22, 1.18, 0.06], ['forest', 0.11, 1.23, -0.15], ['orange', 0.62, 1.2, -0.09],
  ] as const) {
    bl(m, 0.13, body, x, y + 0.1, z, 0);
    bl(m, 0.085, 'cream', x, y + 0.1, z + 0.07, 0);
    bl(m, 0.14, body, x, y + 0.25, z, 0);
    for (const s of [-1, 1]) {
      if (body === 'orange') cy(m, 0, 0.055, 0.11, body, x + s * 0.078, y + 0.32, z, 4);
      else bl(m, 0.062, body === 'forest' ? 'cream' : body, x + s * 0.095, y + 0.35, z, 0);
      const frog = body === 'forest';
      bl(m, 0.024, 'dusk', x + s * (frog ? 0.095 : 0.05), y + (frog ? 0.36 : 0.27), z + (frog ? 0.05 : 0.11), 0);
    }
  }
  cy(m, 0.105, 0.115, 0.21, 'oak', 0.39, 1.18, 0.08, 8);
  cy(m, 0.119, 0.119, 0.035, matLook('steel', { rough: 0.65, metal: 0.3 }), 0.39, 1.22, 0.08, 8);
  bx(m, 0.09, 0.11, 0.05, 'oak', 0.52, 1.24, 0.08, 0);
  bl(m, 0.12, 'cream', 0.39, 1.39, 0.08, 0).scale.y = 0.5;
  for (const [i, x] of [-0.4, -0.32, -0.08, 0.04, 0.17, 0.27, 0.57, 0.72].entries()) {
    bl(m, 0.08, i % 2 ? 'forest' : 'orange', x, 1.23, i % 2 ? 0.1 : -0.08, 0);
  }
}

function claw(m: THREE.Group, w: number, d: number): void {
  const W = w * 0.94, D = d * 0.8;
  const gilt = matLook('gold', { rough: 0.55, metal: 0.4 });
  const front = D / 2 - 0.05;
  // Oak booth with worn rails, prize flap and coin slot.
  rb(m, W, 0.13, D, 'walnut', 0, 0, -0.05, 0.045);
  bx(m, W * 0.95, 0.85, D, 'oak', 0, 0.12, -0.05, 0);
  for (const y of [0.19, 0.86]) bx(m, W * 0.96, 0.04, D + 0.02, 'tan', 0, y, -0.05, 0);
  bx(m, 0.5, 0.44, 0.04, gilt, -0.5, 0.32, front, 0);
  bx(m, 0.4, 0.34, 0.03, 'dusk', -0.5, 0.37, front + 0.02, 0);
  bx(m, 0.38, 0.16, 0.04, 'crimson', -0.5, 0.53, front + 0.07, 0).rotation.x = -0.5;
  bx(m, 0.26, 0.3, 0.04, gilt, 0.51, 0.42, front, 0);
  bx(m, 0.05, 0.16, 0.03, glow('orange', 1.6), 0.51, 0.49, front + 0.025, 0);
  ex(m, starPts(0.13, 0.055), 0.02, gilt, 0, 0.54, front, 0);
  // Joystick and both buttons stay inside the front lip.
  rb(m, W, 0.1, 0.94, 'oak', 0, 0.96, 0.015, 0.045);
  cy(m, 0.09, 0.1, 0.04, 'dusk', -0.41, 1.06, 0.35, 8);
  rod(m, [-0.41, 1.06, 0.35], [-0.37, 1.26, 0.37], 0.022, matLook('steel', { rough: 0.65, metal: 0.3 }), 5);
  dot(m, 0.08, 'red', -0.37, 1.27, 0.37);
  for (const [x, r, color] of [[0.22, 0.12, 'orange'], [0.6, 0.07, 'lime']] as const) {
    cy(m, r, r, 0.04, gilt, x, 1.06, 0.35, 8);
    cy(m, r * 0.8, r * 0.8, 0.05, color, x, 1.095, 0.35, 8);
  }
  // Glazed case, felt bed, dark chute and a candlelit canopy.
  bx(m, 1.75, 1.045, 0.64, matLook('navy', { rough: 0.82, opacity: 0.12 }), 0, 1.09, -0.09, 0);
  bx(m, 1.76, 1.04, 0.04, 'tan', 0, 1.07, -0.41, 0);
  bx(m, 1.72, 0.12, 0.59, 'crimson', 0, 1.06, -0.08, 0);
  cy(m, 0.16, 0.16, 0.05, gilt, -0.61, 1.18, 0.02, 10);
  cy(m, 0.13, 0.13, 0.01, 'dusk', -0.61, 1.23, 0.02, 10);
  clawPrizes(m);
  for (const s of [-1, 1]) {
    ex(m, starPts(0.16, 0.07), 0.02, gilt, s * W * 0.475, 0.54, -0.05, 0).rotation.y = s * Math.PI / 2;
    for (const z of [-0.4, 0.22]) rb(m, 0.12, 1.06, 0.12, 'oak', s * 0.87, 1.06, z, 0.035);
    bx(m, 0.06, 0.06, 0.52, gilt, s * 0.79, 2.02, -0.09, 0);
  }
  bx(m, 1.6, 0.035, 0.05, glow('butter', 1.6), 0, 2.08, 0.18, 0);
  rb(m, W, 0.13, D, 'walnut', 0, 2.12, -0.07, 0.04);
  // Pale wood inlay faces the room camera and stays under the old 2.28 cap.
  bx(m, W * 0.96, 0.02, D * 0.96, 'walnut', 0, 2.25, -0.07, 0);
  ex(m, starPts(0.34, 0.16), 0.015, 'cream', 0, 2.265, -0.05, 0).rotation.x = -Math.PI / 2;
  // Fixed carriage and three hooked fingers above the mouse.
  bx(m, 1.62, 0.05, 0.07, gilt, 0, 1.99, 0.02, 0);
  bx(m, 0.16, 0.1, 0.12, 'crimson', -0.17, 1.96, 0.02, 0);
  cy(m, 0.016, 0.016, 0.18, matLook('steel', { rough: 0.65, metal: 0.3 }), -0.17, 1.78, 0.02, 5);
  cy(m, 0.065, 0.095, 0.09, gilt, -0.17, 1.74, 0.02, 8);
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3 + Math.PI / 6;
    const joint: [number, number, number] = [-0.17 + 0.18 * Math.cos(a), 1.68, 0.02 + 0.18 * Math.sin(a)];
    rod(m, [-0.17, 1.78, 0.02], joint, 0.024, gilt, 5);
    rod(m, joint, [-0.17 + 0.12 * Math.cos(a), 1.58, 0.02 + 0.12 * Math.sin(a)], 0.022, matLook('steel', { rough: 0.65, metal: 0.3 }), 5);
  }
}
// ---- SH13 feast table + bench ----
function feastLongTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.98, 0.15, d * 0.94, 'clay', 0, 0.67, 0, 0.06, 2);
  rb(g, w * 0.9, 0.11, d * 0.7, 'oak', 0, 0.56, 0, 0.03);
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) {
    rb(g, 0.22, 0.58, d * 0.82, 'walnut', x, 0, 0, 0.06);
    rb(g, 0.34, 0.1, d * 0.9, 'walnut', x, 0, 0, 0.04);
  }
  rb(g, w - 0.7, 0.1, 0.12, 'walnut', 0, 0.2, 0, 0.04);
  rb(g, w * 0.94, 0.03, d * 0.5, 'crimson', 0, 0.82, 0, 0.012);
  for (const s of [-1, 1]) rb(g, w * 0.94, 0.034, 0.05, 'gold', 0, 0.82, s * d * 0.25, 0.01);
  for (const x of [-w * 0.3, 0, w * 0.3]) fatCandle(g, x, 0.85, 0, 0.18, 0, 0.055);
  for (const x of [-w * 0.16, w * 0.17]) tankard(g, x, 0.85, 0.07, 'walnut', false);
  rb(g, 0.34, 0.14, 0.2, 'tan', w * 0.4, 0.85, -0.05, 0.07, 2);
}
function feastBench(g: THREE.Group, w: number): void {
  rb(g, w * 0.98, 0.13, 0.58, 'oak', 0, 0.33, 0, 0.06, 2);
  for (const x of [-w / 2 + 0.26, 0, w / 2 - 0.26]) rb(g, 0.17, 0.34, 0.48, 'walnut', x, 0, 0, 0.05);
  rb(g, w - 0.6, 0.09, 0.09, 'walnut', 0, 0.12, 0, 0.03);
  for (let i = 0; i < 4; i++) {
    const x = -w * 0.375 + i * w * 0.25;
    rb(g, w * 0.2, 0.08, 0.46, 'crimson', x, 0.46, 0, 0.04, 2);
    sph(g, 0.04, 'gold', x, 0.55, 0);
  }
}

export const CHUNKY5_SURFACES: Record<string, number> = { feast_long_table: 0.85 };

export const CHUNKY5_MODELS: Record<string, Build> = {
  stone_fireplace: (g, w) => fireplace(g, w),
  brick_pillar: brickPillar,
  window_curtains: (g, w) => curtains(g, w),
  jelly_settle: (g, w) => jellySettle(g, w),
  sweetheart_settle: (g, w) => sweetheartSettle(g, w),
  glazed_table: glazedTable,
  table_for_two: tableForTwo,
  // 21 Dec look round (point 7): the hearth rug is the runner's weave in a second dye: a muted navy field, crimson centre, gold edge.
  rug: (g, w, d) => rug(g, w, d, 'navy', 'gold', 'crimson', 'diamond'),
  // BIG-TAV-0 slice D (20 Dec): the tavern rug's field is forest wool, not bright green (madder centre, gold border and coin stay).
  shop_rug: (g, w, d) => rug(g, w, d, 'forest', 'gold', 'crimson', 'coin'),
  rug_runner: rugRunner,
  thatch_rug: thatchRug,
  swirl_rug: swirlRug,
  stair_runner: stairRunner,
  claw_cabinet: claw,
  feast_long_table: feastLongTable,
  feast_long_bench: (g, w) => feastBench(g, w),
};
