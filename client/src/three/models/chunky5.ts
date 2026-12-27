// 3D furniture ROUND 5 (artist 3 Dec, docs/ART-FURNITURE-3D.md): the last old builds chunky and rounded (fireplace, pillar, window curtains,
// the candy settles and tables, all the rugs and runners, the claw cabinet) + SH13 the feast table and its bench.
// Rules CH1-CH8: fat parts, rounded, 3 tones, no black; ids, footprints, seats and fire() spots unchanged.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { matLook } from '../kit.ts';
import { bx, type Build } from './common.ts';
import { rb } from './chunky.ts';
import { brickPillarCraft, fireplaceCraft } from './hearthCraft.ts';
import { glazedTableCraft, jellySettleCraft, sweetSettleCraft } from './setCraft.ts';
import { spinningRugCraft, tableForTwoCraft } from './setSweets.ts';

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
  stone_fireplace: (g, w) => fireplaceCraft(g, w),
  brick_pillar: brickPillarCraft,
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
