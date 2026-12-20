// 3D furniture ROUND 5 (artist 3 Dec, docs/ART-FURNITURE-3D.md): the last old builds chunky and rounded (fireplace, pillar, window curtains,
// the candy settles and tables, all the rugs and runners, the claw cabinet) + SH13 the feast table and its bench.
// Rules CH1-CH8: fat parts, rounded, 3 tones, no black; ids, footprints, seats and fire() spots unchanged.
import * as THREE from 'three';
import { getFurnitureType, type PaletteName } from '@pixel-hotel/shared';
import { matLook, U } from '../kit.ts';
import { furnitureModel } from '../models.ts'; // lazy use only (inside claw()); the import cycle is fine at load time
import { brass, bx, cy, fire, glass, glow, iron, rod, type Build } from './common.ts';
import { fatCandle, rb, sph, tankard } from './chunky.ts';
import { cyX, disc, dot, ex, starPts } from './chunky2.ts';
import { clawHead, PILE_COLORS } from './clawParts.ts';

const WALL = -0.06;
const gloss = (c: PaletteName): THREE.Material => matLook(c, { rough: 0.16, metal: 0.04 });
const jelly = (c: PaletteName, opacity = 0.75, glowAmt = 0.3): THREE.Material => matLook(c, { rough: 0.08, opacity, glow: glowAmt });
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
  for (let r = 0; r < 2; r++) rb(g, 0.74, 0.4, 0.5, r % 2 ? 'oak' : 'tan', 0, 1.44 + r * 0.4, -0.2, 0.06);
  rb(g, 0.8, 0.1, 0.56, 'walnut', 0, 2.26, -0.2, 0.04);
  fatCandle(g, w / 2 - 0.16, 1.44, 0.12, 0.16, 0, 0.05);
  tankard(g, -w / 2 + 0.2, 1.44, 0.1, 'walnut', false);
  fire(g, 0, 0.4, 0.2, 0.15, 3, 4.5);
}

function brickPillar(g: THREE.Group): void {
  // BIG-TAV-0 slice B (20 Dec): warm stone base and cap, oak and tan brick courses, one rust course (was pure red / rust on slate).
  rb(g, 0.9, 0.2, 0.9, 'tan', 0, 0, 0, 0.06);
  for (let r = 0; r < 5; r++) rb(g, 0.72, 0.4, 0.72, r === 2 ? 'rust' : r % 2 ? 'tan' : 'oak', 0, 0.2 + r * 0.41, 0, 0.07);
  rb(g, 0.94, 0.22, 0.94, 'sand', 0, 2.26, 0, 0.07, 2);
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
/** The candy settle (2 x 1): puffy base, fat arms with balls, a rounded back, a soft cushion, ball feet. */
function settle(g: THREE.Group, w: number, body: PaletteName, cushion: PaletteName, foot: PaletteName, top: (z: number) => void): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) dot(g, 0.1, gloss(foot), sx * (w / 2 - 0.2), 0.1, sz * 0.2);
  rb(g, w * 0.92, 0.34, 0.66, gloss(body), 0, 0.12, 0.02, 0.12, 2);
  rb(g, w * 0.86, 0.12, 0.54, gloss(cushion), 0, 0.46, 0.08, 0.06, 2);
  rb(g, w * 0.98, 0.86, 0.2, gloss(body), 0, 0.3, -0.26, 0.1, 2);
  for (const s of [-1, 1]) {
    rb(g, 0.24, 0.5, 0.64, gloss(body), s * (w / 2 - 0.12), 0.12, 0.04, 0.1, 2);
    dot(g, 0.15, gloss(body), s * (w / 2 - 0.12), 0.64, 0.04);
  }
  top(-0.26);
}
function jellySettle(g: THREE.Group, w: number): void {
  settle(g, w, 'magenta', 'rose', 'butter', (z) => {
    for (const x of [-0.5, 0, 0.5]) dot(g, 0.22, gloss('magenta'), x * w * 0.6, 1.2, z).scale.set(1.2, 0.8, 0.6);
    rb(g, w * 0.6, 0.4, 0.06, jelly('rose'), 0, 0.62, z + 0.12, 0.03);
    dot(g, 0.07, 'white', -w * 0.28, 1.32, z + 0.14).scale.set(1.3, 0.55, 1);
  });
}
function sweetheartSettle(g: THREE.Group, w: number): void {
  settle(g, w, 'crimson', 'rose', 'rose', (z) => {
    ex(g, heartPts(0.4), 0.14, gloss('crimson'), 0, 1.38, z - 0.04, 0.04);
    ex(g, heartPts(0.28), 0.05, jelly('rose', 0.9), 0, 1.38, z + 0.12, 0.02);
  });
}

function glazedTable(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.94, D = d * 0.88;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (W / 2 - 0.18), z = sz * (D / 2 - 0.16);
    cy(g, 0.1, 0.13, 0.5, gloss('cream'), x, 0.1, z, 10);
    dot(g, 0.14, gloss('butter'), x, 0.1, z).scale.y = 0.7;
  }
  rb(g, W, 0.14, D, gloss('cream'), 0, 0.58, 0, 0.07, 2);
  rb(g, W * 0.96, 0.08, D * 0.94, gloss('rose'), 0, 0.7, 0, 0.04, 2);
  for (const x of [-0.7, -0.2, 0.3, 0.75]) dot(g, 0.07, gloss('rose'), x * (W / 2), 0.62, D / 2 - 0.01).scale.set(1, 1.6, 0.8);
  const cols: PaletteName[] = ['butter', 'lime', 'cyan', 'white', 'orchid'];
  for (let i = 0; i < 8; i++) rb(g, 0.14, 0.012, 0.05, gloss(cols[i % 5]!), (((i * 37) % 100) / 100 - 0.5) * W * 0.8, 0.77, (((i * 53) % 100) / 100 - 0.5) * D * 0.7, 0.01).rotation.y = i * 0.9;
}

function tableForTwo(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.92, D = d * 0.86;
  for (const s of [-1, 1]) {
    rb(g, 0.46, 0.12, 0.62, gloss('plum'), s * W * 0.28, 0, 0, 0.06, 2);
    cy(g, 0.12, 0.16, 0.5, gloss('plum'), s * W * 0.28, 0.1, 0, 10);
  }
  rb(g, W, 0.15, D, gloss('crimson'), 0, 0.6, 0, 0.07, 2);
  rb(g, 0.4, 0.04, D, gloss('cream'), 0, 0.72, 0, 0.012); // 0.01 proud of the top (a shared plane z-fights)
  for (const s of [-1, 1]) ex(g, heartPts(0.08), 0.03, gloss('rose'), s * W * 0.27, 0.62, D / 2 - 0.005, 0.01);
  cy(g, 0.11, 0.09, 0.08, jelly('rose', 0.75, 0.4), 0, 0.75, 0, 10);
  fatCandle(g, 0, 0.8, 0, 0.12, 1.4, 0.04);
  // ICONS R12: a big standing rose heart behind the candle and two plates, so it reads as a table FOR TWO at 32 px.
  ex(g, heartPts(0.2), 0.05, gloss('rose'), 0, 0.97, -0.2, 0.02);
  for (const s of [-1, 1]) cy(g, 0.15, 0.13, 0.03, gloss('cream'), s * W * 0.3, 0.75, 0, 12);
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
  cy(g, R, R, 0.05, gloss('cream'), 0, 0, 0, 24);
  cy(g, R * 0.78, R * 0.78, 0.06, gloss('magenta'), 0, 0, 0, 24);
  cy(g, R * 0.52, R * 0.52, 0.07, gloss('cream'), 0, 0, 0, 20);
  cy(g, R * 0.3, R * 0.3, 0.08, gloss('magenta'), 0, 0, 0, 16);
  cy(g, R * 0.14, R * 0.14, 0.09, gloss('butter'), 0, 0, 0, 12);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; dot(g, 0.07, gloss(i % 2 ? 'butter' : 'rose'), Math.cos(a) * R, 0.035, Math.sin(a) * R).scale.y = 0.55; }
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
 *  bulbs. Shared by the cabinet and the close-up panel. */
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
/** S-15: the real prize models (shrunk) sit on top of the pile, the same pieces the close-up panel shows. */
const CLAW_SHOWN: readonly { id: string; x: number; z: number; rot: number; y: number }[] = [
  { id: 'claw_plush_mouse', x: -0.2, z: 0.1, rot: 0.5, y: 0.1 },
  { id: 'claw_plush_frog', x: 0.18, z: -0.12, rot: -0.4, y: 0.14 },
  { id: 'claw_mini_mug', x: 0.48, z: 0.14, rot: 0.2, y: 0.06 },
  { id: 'claw_plush_cat', x: 0.66, z: -0.1, rot: -0.6, y: 0.08 },
];
/** Filler balls of the pile (decor): x (share of the half width), z, y, radius. A mound, higher in the middle. */
const CLAW_FILL: readonly [number, number, number, number][] = [
  [-0.05, -0.2, 0.06, 0.07], [0.12, 0.05, 0.07, 0.075], [0.3, -0.18, 0.08, 0.07], [0.35, 0.12, 0.05, 0.065], [0.55, -0.02, 0.06, 0.07],
  [0.72, 0.16, 0.04, 0.06], [0.78, -0.2, 0.05, 0.065], [-0.02, 0.2, 0.04, 0.06], [0.2, 0.24, 0.03, 0.055], [0.05, -0.02, 0.1, 0.065],
  [0.42, -0.04, 0.11, 0.06], [-0.28, -0.16, 0.04, 0.06], [0.62, -0.18, 0.1, 0.055], [0.86, 0.02, 0.03, 0.06],
];
function claw(m: THREE.Group, w: number, d: number): void {
  const W = w * 0.94, D = d * 0.9;
  const F = D / 2; // the front face
  // ---- the body: walnut plinth, a crimson cabinet with a gold band, a jutting control deck ----
  rb(m, W, 0.12, D, 'walnut', 0, 0, 0, 0.05);
  rb(m, W * 0.97, 0.9, D * 0.94, gloss('crimson'), 0, 0.1, 0, 0.09);
  rb(m, W * 0.985, 0.07, D * 0.955, brass(), 0, 0.2, 0, 0.03);
  rb(m, W * 0.985, 0.07, D * 0.955, brass(), 0, 0.86, 0, 0.03);
  // Front, left: the prize chute door (a dark mouth in a brass frame with a red flap that hangs half open).
  rb(m, 0.5, 0.44, 0.06, brass(), -W * 0.27, 0.32, F - 0.01, 0.05);
  rb(m, 0.4, 0.34, 0.06, 'ink', -W * 0.27, 0.37, F + 0.005, 0.04);
  const flap = rb(m, 0.38, 0.16, 0.04, gloss('red'), -W * 0.27, 0.53, F + 0.06, 0.03);
  flap.rotation.x = -0.5;
  // Front, right: a brass coin plate with a glowing slot and a big star badge.
  rb(m, 0.26, 0.3, 0.05, brass(), W * 0.27, 0.42, F, 0.05);
  rb(m, 0.05, 0.16, 0.03, glow('orange', 1.6), W * 0.27, 0.49, F + 0.035, 0.015);
  ex(m, starPts(0.11, 0.05), 0.04, gloss('butter'), W * 0.05, 0.54, F + 0.01, 0.012);
  // The control deck: an oak ledge, a fat joystick with a red ball, a big candle button and a small green one.
  rb(m, W * 0.97, 0.1, 0.34, 'oak', 0, 0.96, F - 0.08, 0.05);
  rb(m, W * 0.97, 0.04, 0.06, 'tan', 0, 1.03, F + 0.04, 0.015);
  cy(m, 0.09, 0.11, 0.04, 'ink', -W * 0.22, 1.06, F + 0.0, 12);
  rod(m, [-W * 0.22, 1.06, F], [-W * 0.22 + 0.04, 1.24, F + 0.02], 0.022, iron('silver'), 6);
  sph(m, 0.075, gloss('red'), -W * 0.22 + 0.045, 1.27, F + 0.025);
  cy(m, 0.12, 0.13, 0.04, brass(), W * 0.12, 1.06, F + 0.0, 16);
  cy(m, 0.1, 0.1, 0.05, gloss('orange'), W * 0.12, 1.09, F + 0.0, 16);
  cy(m, 0.065, 0.07, 0.035, brass(), W * 0.32, 1.06, F + 0.0, 12);
  cy(m, 0.05, 0.05, 0.04, gloss('lime'), W * 0.32, 1.085, F + 0.0, 12);
  // ---- the glass case on top ----
  const cb = 1.06; // case bottom
  const ch = 1.06; // case height
  const cd = D * 0.82;
  const cz = -0.06;
  rb(m, W * 0.94, 0.06, cd, 'oak', 0, cb, cz, 0.02);
  // A lit back panel (plum with a soft glow) so the case reads as a lit arcade box, day and night.
  rb(m, W * 0.88, ch * 0.92, 0.04, matLook('plum', { rough: 0.6, glow: 0.75 }), 0, cb + 0.05, cz - cd / 2 + 0.05, 0.02);
  // A warm light strip under the front of the roof (the case glows at night).
  rb(m, W * 0.86, 0.035, 0.05, glow('butter', 1.6), 0, cb + ch - 0.05, cz + cd / 2 - 0.06, 0.012);
  for (let i = 0; i < 5; i++) ex(m, starPts(0.05, 0.022), 0.015, glow('butter', 1.6), -W * 0.36 + i * W * 0.18, cb + 0.75 + (i % 2) * 0.12, cz - cd / 2 + 0.075, 0.006);
  // The pile: a crimson felt mound, bright filler balls, the real prize models on top.
  rb(m, W * 0.88, 0.08, cd * 0.92, 'crimson', 0, cb + 0.05, cz, 0.03);
  CLAW_FILL.forEach(([fx, fz, fy, r], i) => dot(m, r, gloss(PILE_COLORS[i % 5]!), fx * (W / 2), cb + 0.13 + fy, cz + fz * (cd / 0.75) * 0.5));
  for (const pz of CLAW_SHOWN) {
    let t;
    try { t = getFurnitureType(pz.id); } catch { t = undefined; }
    if (!t) continue;
    const prize = furnitureModel(pz.id, t.w, t.d);
    prize.scale.setScalar(0.4 / Math.max(0.33, t.w / U, t.d / U, t.height / U));
    prize.position.set(pz.x * (W / 2), cb + 0.13 + pz.y, cz + pz.z);
    prize.rotation.y = pz.rot;
    m.add(prize);
  }
  // The chute well (front left inside): a clear wall and a brass rim.
  cy(m, 0.14, 0.14, 0.02, 'ink', -W * 0.34, cb + 0.13, cz + cd * 0.18, 14);
  cy(m, 0.15, 0.15, 0.17, glass('cyan', 0.22), -W * 0.34, cb + 0.06, cz + cd * 0.18, 14);
  cy(m, 0.155, 0.155, 0.025, gloss('red'), -W * 0.34, cb + 0.23, cz + cd * 0.18, 14);
  // Glass: one pane box, four rounded oak posts with brass ball tops, two glints on the front pane.
  rb(m, W * 0.93, ch, cd * 0.97, glass('sky', 0.16), 0, cb + 0.005, cz, 0.02);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    rb(m, 0.11, ch + 0.04, 0.11, 'oak', (x * W * 0.94) / 2, cb, cz + (z * cd) / 2, 0.04);
  }
  const shine = matLook('white', { rough: 0.1, opacity: 0.4, glow: 0.4 });
  for (const [gx, gw, gh] of [[-0.45, 0.05, 0.5], [-0.33, 0.025, 0.32], [0.5, 0.04, 0.36]] as const) {
    const s = bx(m, gw, gh, 0.005, shine, gx * W, cb + 0.38, cz + cd / 2 + 0.01, 0);
    s.rotation.z = -0.6;
  }
  // ---- the gantry and the claw ----
  for (const x of [-1, 1]) rb(m, 0.06, 0.06, cd * 0.86, brass(), (x * W * 0.84) / 2, cb + ch - 0.1, cz + 0.02, 0.02);
  const hx = -0.1;
  const hz = cz + 0.1;
  rb(m, W * 0.86, 0.05, 0.07, brass(), 0, cb + ch - 0.12, hz, 0.02);
  rb(m, 0.14, 0.1, 0.12, gloss('red'), hx, cb + ch - 0.16, hz, 0.03);
  rod(m, [hx, cb + ch - 0.16, hz], [hx, cb + 0.72, hz], 0.014, iron('steel'), 5);
  const head = clawHead();
  head.setOpen(0.75);
  head.group.position.set(hx, cb + 0.66, hz);
  head.group.scale.setScalar(1.45);
  m.add(head.group);
  // The right side: a big gold star badge.
  const side = ex(m, starPts(0.16, 0.07), 0.04, gloss('butter'), W * 0.485 + 0.005, 0.52, 0, 0.012);
  side.rotation.y = Math.PI / 2;
  // ---- the crown: a walnut roof, the CLAW marquee board ringed with lit bulbs, a gold star crest ----
  rb(m, W, 0.14, D * 0.9, 'oak', 0, cb + ch, cz + 0.02, 0.05);
  rb(m, W * 0.96, 0.04, D * 0.86, brass(), 0, cb + ch + 0.14, cz + 0.02, 0.02);
  const mz = F * 0.35;
  rb(m, W * 0.78, 0.44, 0.1, 'walnut', 0, cb + ch + 0.12, mz, 0.08);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.66, W * 0.66 * (26 / 64)), clawSignMat());
  face.position.set(0, cb + ch + 0.34, mz + 0.052);
  m.add(face);
  for (let i = 0; i < 9; i++) {
    const x = (-0.5 + i / 8) * W * 0.72;
    dot(m, 0.03, glow(i % 2 ? 'butter' : 'orange', 1.6), x, cb + ch + 0.56, mz + 0.03);
  }
  ex(m, starPts(0.1, 0.045), 0.05, brass(), 0, cb + ch + 0.7, mz, 0.015);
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
  rug: (g, w, d) => rug(g, w, d, 'crimson', 'gold', 'navy', 'diamond'),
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
