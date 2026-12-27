// 3D furniture ROUND 5 (artist 3 Dec, docs/ART-FURNITURE-3D.md): the last old builds chunky and rounded (fireplace, pillar, window curtains,
// the candy settles and tables, all the rugs and runners, the claw cabinet) + SH13 the feast table and its bench.
// Rules CH1-CH8: fat parts, rounded, 3 tones, no black; ids, footprints, seats and fire() spots unchanged.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { matLook } from '../kit.ts';
import { brass, bx, cy, fire, glow, type Build } from './common.ts';
import { fatCandle, rb, sph, tankard } from './chunky.ts';
import { glazedTableCraft, jellySettleCraft, sweetSettleCraft } from './setCraft.ts';
import { spinningRugCraft, tableForTwoCraft } from './setSweets.ts';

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
  for (const y of [1.14, 1.64]) rb(g, 0.62, 0.05, 0.04, brass(), 0, y, 0.42, 0.015);
  for (const s of [-1, 1]) sph(g, 0.07, brass(), s * 0.2, 0.84, 0.41);
}

// ---- rugs ----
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
// ---- the sign of the claw's close-up panel (tavern/claw3d.ts) ----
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

export const CHUNKY5_MODELS: Record<string, Build> = {
  stone_fireplace: (g, w) => fireplace(g, w),
  brick_pillar: brickPillar,
  jelly_settle: jellySettleCraft,
  sweetheart_settle: sweetSettleCraft,
  glazed_table: glazedTableCraft,
  table_for_two: tableForTwoCraft,
  // 21 Dec look round (point 7): the hearth rug is the runner's weave in a second dye: a muted navy field, crimson centre, gold edge.
  // BIG-TAV-0 slice D (20 Dec): the tavern rug's field is forest wool, not bright green (madder centre, gold border and coin stay).
  rug_runner: rugRunner,
  thatch_rug: thatchRug,
  swirl_rug: spinningRugCraft,
};
