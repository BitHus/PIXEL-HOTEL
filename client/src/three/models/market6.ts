// TW0 MARKET DECOR SET R1 (artist 4 Dec, docs/PLAN-TRADE-WORLDS.md TW0): eight original pieces for a player trade hub in the suite, in the
// chunky language of models/chunky*.ts (CH1-CH8: fat rounded parts, 3 tones per material, no black, light reads from the top-left key).
// Plain DECOR: no stock, no prices, no rules (stalls that sell are TW4 / TW6). Fires have light 0: the set never adds a point light (phone).
// Footprints and heights match shared/data/furniture.json (the market_* rows); the stall top is MARKET_SURFACES (onSurface decor stands on it).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { brass, bx, cy, fire, glow, iron, rod, type Build, type C } from './common.ts';
import { fatBarrel, rb, sph } from './chunky.ts';
import { disc, dot, ex } from './chunky2.ts';

const WALL = -0.06;

/** A flat board from (y0, z0) to (y1, z1) across x (awning cloth, sloped roofs): thickness t, width w, centred at x. */
function slab(g: THREE.Object3D, w: number, t: number, c: C, x: number, y0: number, z0: number, y1: number, z1: number): THREE.Mesh {
  const len = Math.hypot(y1 - y0, z1 - z0);
  const s = bx(g, w, t, len, c, 0, 0, 0, 0);
  s.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2);
  s.rotation.x = Math.atan2(y0 - y1, z1 - z0);
  return s;
}

/** A gold coin face-up (a cylinder with a lighter raised middle). */
function coin(g: THREE.Object3D, x: number, y: number, z: number, r = 0.07): void {
  cy(g, r, r, 0.03, 'gold', x, y, z, 10);
  cy(g, r * 0.6, r * 0.6, 0.012, 'butter', x, y + 0.025, z, 8);
}

/** A little cream price tag on a string (a paper card with a gold dot), hanging from (x, y, z). */
function tag(g: THREE.Object3D, x: number, y: number, z: number, tilt = 0.15): void {
  rod(g, [x, y, z], [x, y - 0.1, z], 0.01, 'walnut', 4);
  const t = rb(g, 0.14, 0.1, 0.025, 'cream', x, y - 0.2, z, 0.012);
  t.rotation.z = tilt;
  dot(g, 0.022, 'gold', x - 0.035, y - 0.15, z + 0.016);
}

// ---- 1. MARKET STALL (2 x 1, surface): a planked counter under a striped awning on two posts ----
const STALL_TOP = 0.94;

function marketStall(g: THREE.Group, w: number, d: number): void {
  const W = w * 0.96, D = d * 0.78;
  // Counter: dark kick plinth, oak body with fat plank seams, a thick tan top overhanging the front.
  rb(g, W * 0.96, 0.14, D * 0.9, 'walnut', 0, 0, -0.02, 0.04);
  rb(g, W * 0.94, 0.72, D * 0.84, 'oak', 0, 0.1, -0.02, 0.05);
  for (const f of [-0.47, -0.16, 0.16, 0.47]) rb(g, 0.05, 0.62, 0.04, 'walnut', f * W * 0.94, 0.15, D * 0.42 - 0.015, 0.015);
  rb(g, W, 0.12, D, 'tan', 0, STALL_TOP - 0.12, 0, 0.05, 2);
  // A green runner cloth over the front edge with a gold fringe band, and a tied price tag.
  rb(g, W * 0.5, 0.025, D * 0.5, 'green', -W * 0.12, STALL_TOP - 0.005, 0.12, 0.01);
  rb(g, W * 0.5, 0.22, 0.03, 'green', -W * 0.12, STALL_TOP - 0.21, D / 2 + 0.01, 0.012);
  rb(g, W * 0.5, 0.05, 0.035, 'gold', -W * 0.12, STALL_TOP - 0.25, D / 2 + 0.012, 0.012);
  tag(g, W * 0.3, STALL_TOP - 0.1, D / 2 + 0.008, -0.2);
  // Two posts at the back corners (out of the way of the goods), cross bar on top.
  const px = W / 2 - 0.08, pz = -D / 2 + 0.06;
  for (const s of [-1, 1]) {
    rb(g, 0.13, 2.28, 0.13, 'oak', s * px, 0, pz, 0.04);
    sph(g, 0.08, brass(), s * px, 2.33, pz);
  }
  rb(g, W + 0.06, 0.1, 0.12, 'oak', 0, 2.12, pz, 0.04);
  // The awning: striped red and cream cloth sloping forward; cream strips are thinner so no two faces share a plane.
  const n = 7;
  const sw = (W + 0.16) / n;
  const yb = 2.2, zb = pz, yf = 1.78, zf = D / 2 + 0.3;
  for (let i = 0; i < n; i++) {
    const x = -((W + 0.16) / 2) + sw * (i + 0.5);
    const red = i % 2 === 0;
    slab(g, sw + (red ? 0.02 : 0), red ? 0.07 : 0.05, red ? 'red' : 'cream', x, yb, zb, yf, zf + (red ? 0.014 : 0));
    // Scalloped front valance: a rounded flap under each strip.
    const flap = dot(g, sw * 0.5, red ? 'red' : 'cream', x, yf - 0.08, zf - 0.01);
    flap.scale.set(1, 0.7, 0.28);
  }
  // Front pole holding the awning up, from the counter top corners (thin iron rods).
  for (const s of [-1, 1]) rod(g, [s * (W / 2 - 0.05), STALL_TOP - 0.03, D / 2 - 0.06], [s * (W / 2 + 0.06), yf - 0.04, zf - 0.08], 0.03, iron('dusk'), 5);
  // A little brass bell hanging under the awning (the hub's "shop open" mark).
  rod(g, [-W * 0.36, 1.92, D / 2 + 0.12], [-W * 0.36, 1.7, D / 2 + 0.12], 0.012, 'walnut', 4);
  cy(g, 0.03, 0.08, 0.1, brass(), -W * 0.36, 1.6, D / 2 + 0.12, 10);
}

// ---- 2. PRICE EASEL (1 x 1): an A-frame with a green chalk board: three price rows (goods dot, chalk dash, coin) ----
function priceEasel(g: THREE.Group): void {
  // Legs: two front legs splayed, one back prop.
  for (const s of [-1, 1]) rod(g, [s * 0.34, 0, 0.16], [s * 0.2, 1.5, -0.02], 0.05, 'oak', 6);
  rod(g, [0, 0, -0.36], [0, 1.4, -0.08], 0.045, 'walnut', 6);
  rod(g, [-0.3, 0.42, 0.13], [0.3, 0.42, 0.13], 0.04, 'walnut', 6); // ledge bar
  const board = new THREE.Group();
  board.position.set(0, 0.48, 0.12);
  board.rotation.x = -0.12;
  g.add(board);
  rb(board, 0.74, 0.86, 0.08, 'oak', 0, 0, 0, 0.04, 2); // frame
  rb(board, 0.6, 0.72, 0.04, 'pine', 0, 0.07, 0.03, 0.02); // chalk board
  // Header: a crimson pennant strip with a gold coin.
  rb(board, 0.5, 0.14, 0.04, 'crimson', 0, 0.86, 0.01, 0.03);
  disc(board, 0.05, 0.02, 'gold', 0, 0.93, 0.04, 10);
  const goods: PaletteName[] = ['red', 'sky', 'lime'];
  goods.forEach((c, i) => {
    const y = 0.62 - i * 0.2;
    dot(board, 0.045, c, -0.2, y, 0.06);
    bx(board, 0.18, 0.03, 0.012, 'cream', 0.0, y - 0.015, 0.055, 0);
    disc(board, 0.04, 0.015, 'gold', 0.19, y, 0.058, 8);
  });
  // Chalk stub on the ledge.
  cy(g, 0.025, 0.025, 0.1, 'white', 0.18, 0.47, 0.16, 6).rotation.z = Math.PI / 2;
}

// ---- 3. CRATE STACK (1 x 1): a big crate, a smaller one cocked on top full of fruit, a burlap sack leaning in front ----
function slatCrate(g: THREE.Object3D, s: number, x: number, y: number, z: number, rotY: number, body: PaletteName = 'tan'): THREE.Group {
  const c = new THREE.Group();
  c.position.set(x, y, z);
  c.rotation.y = rotY;
  g.add(c);
  const S = 0.8 * s, H = 0.62 * s;
  rb(c, S, H, S, body, 0, 0.02, 0, 0.03);
  for (const yy of [0, H - 0.1 * s]) for (const k of [-1, 1]) {
    bx(c, S + 0.06, 0.11 * s, 0.09, 'oak', 0, yy, k * (S / 2 - 0.01), 0);
    bx(c, 0.09, 0.11 * s, S + 0.06, 'oak', k * (S / 2 - 0.01), yy + 0.005, 0, 0);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(c, 0.1, H + 0.04, 0.1, 'oak', sx * (S / 2 - 0.02), 0, sz * (S / 2 - 0.02), 0.03);
  return c;
}

function crateStack(g: THREE.Group): void {
  slatCrate(g, 1, 0, 0, -0.02, 0.06);
  const top = slatCrate(g, 0.72, 0.03, 0.635, -0.06, -0.22, 'sand');
  // Fruit heaped in the top crate (red, green, orange), above its rim.
  const fruit: [number, number, PaletteName][] = [[-0.14, -0.1, 'red'], [0.06, -0.12, 'red'], [0.17, 0.05, 'orange'], [-0.08, 0.1, 'lime'], [0.07, 0.12, 'red'], [-0.18, 0.04, 'orange'], [0, 0, 'green']];
  for (const [fx, fz, c] of fruit) dot(top, 0.1, c, fx, 0.46 + (fx === 0 && fz === 0 ? 0.06 : 0), fz);
  dot(top, 0.03, 'forest', 0.06, 0.6, -0.12);
  // A rope-tied sack leaning on the front right.
  const sack = sph(g, 0.22, 'sand', 0.26, 0.231, 0.36);
  sack.scale.set(0.9, 1.05, 0.75);
  sph(g, 0.1, 'sand', 0.26, 0.44, 0.34).scale.set(1, 0.7, 1);
  cy(g, 0.075, 0.08, 0.05, 'clay', 0.26, 0.36, 0.35, 8);
  // A chalk-slate price card on the big crate's front.
  rb(g, 0.26, 0.17, 0.03, 'walnut', -0.16, 0.24, 0.408, 0.015);
  bx(g, 0.14, 0.03, 0.012, 'cream', -0.18, 0.31, 0.426, 0);
  disc(g, 0.03, 0.012, 'gold', -0.06, 0.325, 0.429, 8);
}

// ---- 4. MERCHANT SCALES (decor on a surface): a balance on a walnut block, a coin stack on one pan, an apple on the other ----
function scales(g: THREE.Group): void {
  rb(g, 0.5, 0.1, 0.3, 'walnut', 0, 0, 0, 0.04);
  rb(g, 0.42, 0.05, 0.24, 'oak', 0, 0.09, 0, 0.02);
  cy(g, 0.035, 0.045, 0.56, brass(), 0, 0.13, 0, 8);
  sph(g, 0.055, brass(), 0, 0.72, 0);
  // The beam, tipped a little toward the coins (they weigh more).
  const tilt = 0.12;
  const half = 0.3;
  const beam = rb(g, half * 2 + 0.04, 0.04, 0.05, brass(), 0, 0.66, 0, 0.015);
  beam.rotation.z = -tilt;
  const ends: [number, number][] = [[-half, 0.68 + Math.sin(tilt) * half], [half, 0.68 - Math.sin(tilt) * half]];
  ends.forEach(([ex0, ey], i) => {
    const panY = ey - 0.36;
    for (const a of [-1, 1]) rod(g, [ex0, ey, 0], [ex0 + a * 0.08, panY + 0.03, 0], 0.008, iron('dusk'), 4);
    rod(g, [ex0, ey, 0], [ex0, panY + 0.03, 0.08], 0.008, iron('dusk'), 4);
    cy(g, 0.12, 0.07, 0.05, brass(), ex0, panY, 0, 12);
    if (i === 1) {
      for (let k = 0; k < 3; k++) coin(g, ex0 + (k === 2 ? 0.02 : 0), panY + 0.05 + k * 0.03, 0, 0.065);
    } else {
      sph(g, 0.075, 'red', ex0, panY + 0.11, 0);
      rod(g, [ex0, panY + 0.17, 0], [ex0 + 0.02, panY + 0.22, 0], 0.012, 'walnut', 4);
      dot(g, 0.03, 'green', ex0 + 0.045, panY + 0.21, 0).scale.set(1.3, 0.5, 0.8);
    }
  });
}

// ---- 5. BANNER POLE (1 x 1): a tall pole in a stone-weighted tub, a long two-tailed streamer and a hanging trade token ----
function bannerPole(g: THREE.Group): void {
  cy(g, 0.3, 0.26, 0.3, 'oak', 0, 0, 0, 12);
  cy(g, 0.31, 0.31, 0.06, iron('steel'), 0, 0.05, 0, 12);
  cy(g, 0.31, 0.31, 0.06, iron('steel'), 0, 0.22, 0, 12);
  for (const [x, z, r] of [[-0.12, -0.08, 0.1], [0.12, 0.06, 0.09], [0.02, 0.14, 0.08], [-0.08, 0.12, 0.07]] as const) sph(g, r, 'slate', x, 0.31, z).scale.y = 0.6;
  cy(g, 0.06, 0.07, 2.5, 'walnut', 0, 0.2, 0, 8);
  sph(g, 0.1, brass(), 0, 2.74, 0);
  cy(g, 0, 0.06, 0.14, brass(), 0, 2.8, 0, 6);
  // The streamer: a crossarm and a long cloth with a swallowtail, gold above, forest below, a coin emblem on it.
  rod(g, [0, 2.5, 0.02], [0.62, 2.5, 0.02], 0.03, 'walnut', 6);
  // Two bands that only touch at their seam (never overlap: no shared face), each ending in one tail of the swallowtail.
  ex(g, [[0, 0], [0.74, -0.02], [0.6, -0.18], [0, -0.18]], 0.04, 'gold', 0.05, 2.46, -0.02, 0.015);
  ex(g, [[0, 0], [0.6, 0], [0.74, -0.2], [0, -0.17]], 0.04, 'forest', 0.05, 2.28, -0.02, 0.015);
  disc(g, 0.09, 0.03, 'crimson', 0.3, 2.28, 0.05, 12);
  disc(g, 0.05, 0.02, 'butter', 0.3, 2.28, 0.07, 10);
  // A hanging round trade token halfway up: a brass ring, a crimson disc, a gold coin face.
  rod(g, [0, 1.62, 0.06], [0, 1.5, 0.14], 0.012, 'walnut', 4);
  disc(g, 0.19, 0.05, 'crimson', 0, 1.3, 0.16, 16);
  disc(g, 0.13, 0.03, 'gold', 0, 1.3, 0.2, 14);
  disc(g, 0.07, 0.02, 'butter', 0, 1.3, 0.222, 10);
}

// ---- 6. HANGING LANTERN SIGN (wall, 40 px): a scrolled iron bracket, a shield-shaped trade board, a warm lantern under it ----
function lanternSign(g: THREE.Group, w: number): void {
  rb(g, 0.16, 0.34, 0.07, iron('dusk'), -w * 0.34, 1.32, WALL + 0.035, 0.03);
  rod(g, [-w * 0.34, 1.6, WALL + 0.04], [-w * 0.34, 1.6, 0.34], 0.04, iron('dusk'), 6);
  rod(g, [-w * 0.34, 1.6, 0.34], [w * 0.34, 1.6, 0.34], 0.035, iron('dusk'), 6);
  rod(g, [-w * 0.34, 1.38, WALL + 0.06], [-w * 0.14, 1.6, 0.3], 0.025, iron('dusk'), 5); // diagonal brace
  sph(g, 0.05, iron('dusk'), w * 0.34, 1.6, 0.34);
  // The board hangs on two rings, its face to the room.
  for (const x of [-0.17, 0.17]) rod(g, [x, 1.6, 0.34], [x, 1.46, 0.34], 0.016, iron('dusk'), 4);
  const shield: [number, number][] = [[-0.3, 0.3], [0.3, 0.3], [0.3, 0.02], [0.16, -0.18], [0, -0.26], [-0.16, -0.18], [-0.3, 0.02]];
  ex(g, shield, 0.07, 'oak', 0, 1.16, 0.3, 0.025);
  ex(g, shield.map(([x, y]) => [x * 0.78, y * 0.78 + 0.02] as [number, number]), 0.02, 'crimson', 0, 1.16, 0.395, 0.012);
  // Emblem: a balance in gold (post, beam, two pans).
  bx(g, 0.03, 0.2, 0.015, 'gold', 0, 1.1, 0.435, 0);
  bx(g, 0.26, 0.03, 0.015, 'gold', 0, 1.3, 0.435, 0);
  for (const x of [-0.11, 0.11]) disc(g, 0.05, 0.015, 'gold', x, 1.22, 0.436, 10).scale.set(1, 0.5, 1);
  bx(g, 0.12, 0.03, 0.015, 'gold', 0, 1.08, 0.435, 0);
  // The lantern below the board.
  rod(g, [w * 0.34, 1.6, 0.34], [w * 0.34, 1.14, 0.34], 0.014, iron('dusk'), 4);
  cy(g, 0.04, 0.12, 0.08, iron('dusk'), w * 0.34, 1.06, 0.34, 4).rotation.y = Math.PI / 4;
  rb(g, 0.16, 0.2, 0.16, glow('butter', 1.1), w * 0.34, 0.86, 0.34, 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.025, 0.2, 0.025, iron('dusk'), w * 0.34 + sx * 0.08, 0.86, 0.34 + sz * 0.08, 0);
  rb(g, 0.2, 0.04, 0.2, iron('dusk'), w * 0.34, 0.83, 0.34, 0.015);
  fire(g, w * 0.34, 0.93, 0.34, 0.045, 0, 3);
}

// ---- 7. TRADE SIGN (2 x 1): a standing plank board on two posts under a little shingle roof, the word TRADE in raised gold ----
/** 3 x 5 block letters, rows top to bottom ('#' = filled). */
const LETTERS: Record<string, readonly string[]> = {
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
};

/** A word in raised block letters centred at (0, yTop) on the plane z; cell = one letter pixel. Rows become runs (few boxes). */
function blockWord(g: THREE.Object3D, word: string, cell: number, yTop: number, z: number, c: C): void {
  const lw = 3 * cell, gap = cell;
  const total = word.length * lw + (word.length - 1) * gap;
  [...word].forEach((ch, li) => {
    const rows = LETTERS[ch];
    if (!rows) return;
    const x0 = -total / 2 + li * (lw + gap);
    rows.forEach((row, ri) => {
      let start = -1;
      for (let i = 0; i <= row.length; i++) {
        const on = row[i] === '#';
        if (on && start < 0) start = i;
        if (!on && start >= 0) {
          const len = i - start;
          bx(g, len * cell, cell, 0.04, c, x0 + (start + len / 2) * cell, yTop - (ri + 1) * cell, z, 0);
          start = -1;
        }
      }
    });
  });
}

function tradeSign(g: THREE.Group, w: number): void {
  const W = w * 0.86;
  for (const s of [-1, 1]) {
    rb(g, 0.24, 0.1, 0.3, 'walnut', s * (W / 2 - 0.06), 0, 0, 0.04);
    rb(g, 0.13, 1.79, 0.13, 'oak', s * (W / 2 - 0.06), 0.06, 0, 0.04);
  }
  // Board: two fat planks, a walnut rim, the word on a cream field.
  rb(g, W, 0.66, 0.12, 'oak', 0, 0.9, 0, 0.05, 2);
  rb(g, W * 0.9, 0.5, 0.04, 'cream', 0, 0.98, 0.05, 0.02);
  blockWord(g, 'TRADE', 0.075, 1.4, 0.085, 'crimson');
  // Gold coins nailed to the posts under the board (a market mark that reads from afar).
  for (const s of [-1, 1]) disc(g, 0.07, 0.03, 'gold', s * (W / 2 - 0.06), 0.66, 0.075, 12);
  // Pitched shingle roof: two slabs meeting over the board (the front one a step thicker: no shared plane), a brass knob.
  for (const s of [-1, 1]) slab(g, W + (s > 0 ? 0.18 : 0.16), s > 0 ? 0.08 : 0.06, s > 0 ? 'rust' : 'clay', 0, 1.92, 0, 1.68, s * 0.32);
  sph(g, 0.07, brass(), 0, 1.98, 0);
}

// ---- 8. BARREL SEAT (1 x 1, one seat): a squat barrel with a crimson button cushion ----
function barrelSeat(g: THREE.Group): void {
  const b = fatBarrel(g, 0, 0, 0, 1, 'oak', iron('steel'), 'tan', false);
  b.scale.set(0.95, 0.6, 0.95);
  const cushion = sph(g, 0.34, 'crimson', 0, 0.6, 0);
  cushion.scale.set(1, 0.3, 1);
  dot(g, 0.05, 'gold', 0, 0.705, 0);
  // Gold tassels at two corners of the cushion.
  for (const s of [-1, 1]) {
    dot(g, 0.035, 'gold', s * 0.3, 0.56, 0.12);
    cy(g, 0.012, 0.03, 0.08, 'gold', s * 0.3, 0.47, 0.12, 5);
  }
}

/** The stall top in units (shared/data/furniture.json top.h 30 px / 32). */
export const MARKET_SURFACES: Record<string, number> = { market_stall: STALL_TOP };

/** TW0 market decor by furniture type id. */
export const MARKET_MODELS: Record<string, Build> = {
  market_stall: (g, w, d) => marketStall(g, w, d),
  market_price_easel: priceEasel,
  market_crate_stack: crateStack,
  market_scales: scales,
  market_banner_pole: bannerPole,
  market_lantern_sign: (g, w) => lanternSign(g, w),
  market_trade_sign: (g, w) => tradeSign(g, w),
  market_barrel_seat: barrelSeat,
};
