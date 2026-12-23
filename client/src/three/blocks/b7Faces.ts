// B7 (23 Dec, artist; owner: "many blocks are still really ugly, the icons and the models"): the faces that were noise, redrawn with ONE big
// feature each, and all of them SEAMLESS: what leaves the tile on one side comes back on the other, so on the land (realm/realmChunks.ts
// draws RUN faces without their one-texel bevel) a wall is one wall and not a stack of boxes.
//   rock work     brick, stone, cobbles, gravel, flint: stones by a wrapped Voronoi plan (cells), lit top-left, shaded bottom-right
//   roofs         two rows of broad tiles: round (clay, dyed), square (shingles) or pointed (slate)
//   made work     octagon glaze, delft flower, plaster sweeps, wicker weave, a shell fan, dye cakes with a paper band
//   overlays      one crack and two worn corners (weathered), three rosettes (lichen), one glowing Y vein that runs on (embers), two strata (bands)
// Palette names only (kit.hex + whole ramp steps), whole texels, hard edges.
import { hex } from '../kit.ts';
import { shiftStep } from '../core/ramps.ts';
import type { BlockLook, BlockOverlay } from './blockLooks.ts';
import { down as down2, paint, rect, seg, up } from './b2Faces.ts';

type G = CanvasRenderingContext2D;
const S = 32;
const wrap = (v: number): number => ((v % S) + S) % S;
const is = (a: string, n: Parameters<typeof hex>[0]): boolean => a.toLowerCase() === hex(n).toLowerCase();
/** A lighter step that never turns white or silver stone into cyan, nor gold and butter into lime. */
const lit = (c: string): string => (is(c, 'white') || is(c, 'silver') || is(c, 'butter') ? hex('white') : is(c, 'rose') ? hex('skin') : is(c, 'gold') ? hex('butter') : up(c));
/** A darker step that stays in the family: butter goes to gold (its ramp's next step is lime), plum to outline. */
export const down = (c: string): string => (is(c, 'butter') ? hex('gold') : is(c, 'plum') ? hex('outline') : down2(c));

/** The patterns that run on over the block's edge: on the land they lose their bevel. */
export const RUN_PATTERNS: ReadonlySet<string> = new Set([
  'planks', 'stone', 'strata', 'soil', 'reed', 'timber', 'logs', 'marble', 'fleck', 'brick', 'cobble', 'gravel', 'nodule', 'knapped', 'ashlar', 'cloth', 'plain',
  'shingles', 'pantile', 'hextile', 'mosaic', 'plaster', 'painted', 'parquet', 'herringbone', 'lattice', 'moss', 'ripple', 'trowel', 'sea_brick', 'delft', 'limewash', 'rune', 'dock',
]);
/** True when this look has no edge of its own on the land. Framed work (gilded, rimed) and cut stones keep theirs. */
export const runsOn = (look: BlockLook): boolean => RUN_PATTERNS.has(look.pattern) && !look.gem && look.overlay !== 'gilt';

/** Stones round the points `pts`, wrapped over the tile edges. `gap` = the joint width (0 = none), `rim` = the width of the lit and shaded edge. */
function cells(g: G, pts: readonly (readonly [number, number])[], gap: number, rim: number, joint: string, tone: (i: number) => { face: string; hi: string; lo: string }): void {
  paint(g, (x, y) => {
    let a = Infinity, b = Infinity, ia = 0, ax = 0, ay = 0, bx = 0, by = 0;
    pts.forEach(([px, py], i) => {
      const dx = wrap(x - px + S / 2) - S / 2;
      const dy = wrap(y - py + S / 2) - S / 2;
      const d = Math.hypot(dx, dy);
      if (d < a) { b = a; bx = ax; by = ay; a = d; ia = i; ax = dx; ay = dy; }
      else if (d < b) { b = d; bx = dx; by = dy; }
    });
    const edge = b - a;
    if (edge < gap) return joint;
    const c = tone(ia);
    if (edge > gap + rim) return c.face;
    // which way the near edge looks: from this stone's heart towards the next one
    const w = ax - bx + (ay - by) * 1.3;
    return w < -2 ? c.hi : w > 2 ? c.lo : c.face;
  });
}
const toneOf = (c: string): { face: string; hi: string; lo: string } => ({ face: c, hi: lit(c), lo: down(c) });

/** Courses: `rows` rows of stones, joints away from the tile's sides so a wall runs on. `widths` = the joint places of each row. */
function courses(g: G, base: string, joint: string, rows: readonly (readonly number[])[]): void {
  const h = S / rows.length;
  rect(g, 0, 0, S, S, joint);
  rows.forEach((at, r) => at.forEach((x0, i) => {
    const w = (at[(i + 1) % at.length]! - x0 + S) % S || S;
    const y = Math.round(r * h);
    const tall = Math.round((r + 1) * h) - y - 1;
    for (let k = 1; k < w; k++) {
      const x = wrap(x0 + k);
      rect(g, x, y, 1, tall, base);
      if (k < w - 1) rect(g, x, y, 1, 1, lit(base));
      if (k > 1) rect(g, x, y + tall - 1, 1, 1, down(base));
    }
    // one brick in five carries a worn, darker face
    if ((r * 3 + i * 2) % 5 === 1) for (let k = 3; k < w - 3; k++) rect(g, wrap(x0 + k), y + 2, 1, tall - 4, down(base));
  }));
}

/** Two rows of broad roof tiles, each over the one below, with a foot of its own shape. */
function roofTiles(g: G, base: string, gap: string, foot: 'round' | 'square' | 'point'): void {
  rect(g, 0, 0, S, S, gap);
  const inside = (u: number, v: number): boolean => {
    if (u < 0 || u > 14 || v < 0) return false;
    if (foot === 'square') return u <= 13 && v <= (u < 7 ? 15 : 14);
    if (foot === 'point') return v <= 15 - Math.max(0, Math.abs(u - 7) - 2) * 0.75;
    return v <= 8 ? true : Math.hypot(u - 7, v - 8) <= 7.4;
  };
  for (let row = 2; row >= -1; row--)
    for (let k = 0; k < 2; k++)
      for (let v = 0; v < 22; v++)
        for (let u = 0; u < 15; u++) {
          const y = row * 16 + v - 5;
          const vv = v - 5;
          if (y < 0 || y >= S || !inside(u, Math.max(0, vv))) continue;
          const low = !inside(u, vv + 2);
          rect(g, wrap(k * 16 + (row % 2 ? 8 : 0) + u), y, 1, 1, low ? down(base) : (u === 2 || u === 3) && vv > 0 && vv < 9 ? lit(base) : base);
        }
}

/** A thick line through points, lit by `c` of the distance to its heart. */
function vein(g: G, paths: readonly (readonly (readonly [number, number])[])[], c: (d: number) => string | null): void {
  paint(g, (x, y) => {
    let d = Infinity;
    for (const p of paths) for (let i = 0; i + 1 < p.length; i++) d = Math.min(d, seg(x, y, p[i]![0], p[i]![1], p[i + 1]![0], p[i + 1]![1]));
    return c(d);
  });
}

/** Draws the face when its pattern lives here (the base colour is already filled in). */
export function drawB7Face(g: G, look: BlockLook, top: boolean): boolean {
  const base = hex(top ? look.top : look.base);
  const detail = hex(look.detail);
  const joint = look.mortar ? hex(look.mortar) : down(base);
  switch (look.pattern) {
    case 'brick':
      // only red and charred brick keep their pale lime joint; stone, sand and rose lie in a joint one step under their own colour
      courses(g, base, is(base, 'crimson') || is(base, 'outline') ? joint : down(down(base)), [[4, 20], [12, 28], [4, 20], [12, 28]]);
      return true;
    case 'knapped':
      courses(g, is(base, 'ink') ? hex('night') : base, hex('steel'), [[2, 13, 22], [7, 17, 28], [1, 11, 24]]);
      return true;
    case 'stone':
      // living rock: four big planes without a joint, each lit on its upper edge
      cells(g, top ? [[6, 8], [23, 5], [15, 20], [30, 24]] : [[8, 5], [25, 10], [12, 22], [28, 27]], 0, 2.2, base, () => toneOf(base));
      return true;
    case 'cobble':
      if (look.overlay === 'embers') {
        cells(g, [[7, 7], [23, 9], [14, 23], [30, 25]], 1.6, 1.6, hex('ink'), () => ({ face: hex('night'), hi: hex('dusk'), lo: hex('night') }));
        return true;
      }
      cells(g, [[7, 6], [22, 4], [30, 14], [14, 17], [5, 26], [23, 26]], 2, 2, hex('dusk'), (i) => toneOf(i % 3 === 1 ? down(base) : base));
      return true;
    case 'gravel':
      // river pebbles: twelve round stones, a few in the second colour
      cells(g, [[4, 4], [14, 3], [25, 5], [9, 12], [20, 13], [30, 14], [3, 21], [13, 21], [24, 22], [8, 29], [18, 29], [29, 29]], 1.6, 1.6, down(base), (i) => toneOf(i % 5 === 1 ? detail : i % 3 === 2 ? lit(base) : base));
      return true;
    case 'nodule':
      if (look.gem) return false;
      cells(g, [[8, 7], [25, 6], [16, 18], [31, 20], [6, 27], [22, 29]], 2.6, 1.6, hex('steel'), () => ({ face: hex('night'), hi: hex('slate'), lo: hex('ink') }));
      return true;
    case 'shingles':
      roofTiles(g, base, joint, is(base, 'slate') ? 'point' : is(base, 'tan') ? 'square' : 'round');
      return true;
    case 'pantile':
      roofTiles(g, base, down(down(base)), 'round');
      return true;
    case 'cloth':
      // wicker: four by four strands, over and under
      paint(g, (x, y) => {
        const across = ((x >> 3) + (y >> 3)) % 2 === 0;
        const u = across ? x % 8 : y % 8;
        const v = across ? y % 8 : x % 8;
        if (v === 0 || v === 7) return down(down(base));
        if (u === 0 || u === 7) return down(base);
        return v <= 2 ? lit(base) : v === 6 ? down(base) : null;
      });
      return true;
    case 'hextile':
      // glazed octagons, four to a face, a small diamond where they meet, one glint on each
      paint(g, (x, y) => {
        const cx = (x + 8) % 16, cy = (y + 8) % 16;
        const ex = Math.min(cx, 15 - cx), ey = Math.min(cy, 15 - cy);
        if (ex + ey < 3) return look.pattern === 'hextile' && look.overlay !== 'gilt' ? detail : hex('gold');
        if (ex + ey < 5 || ex < 1 || ey < 1) return is(joint, 'steel') ? joint : hex('sand');
        if (cy <= 3 && cx >= 4 && cx <= 7) return hex('white');
        const col = (((x + 8) >> 4) + ((y + 8) >> 4)) % 2 ? down(base) : base;
        return cy === 14 || cx === 14 ? down(col) : cy === 1 || cx === 1 ? lit(col) : col;
      });
      return true;
    case 'plaster': {
      // a coloured lime wall: two broad trowel sweeps, one lit and one shaded
      for (const [cx, cy, r, w] of [[10, 16, 11, 1], [25, 29, 10, -1]] as const)
        paint(g, (x, y) => {
          const dx = wrap(x - cx + S / 2) - S / 2;
          const dy = y - cy;
          if (dy > -2 || Math.abs(dx) > r * 0.86) return null;
          const d = Math.hypot(dx, dy) - r;
          return Math.abs(d) < 1.2 ? (w > 0 ? lit(base) : down(base)) : null;
        });
      return true;
    }
    case 'delft':
      // painted porcelain: one flower to a tile, a leaf in every corner
      paint(g, (x, y) => {
        if (x === 0 || y === 0) return joint;
        const dx = x - 16, dy = y - 16;
        const r = Math.hypot(dx, dy);
        if (r < 2.4) return hex('gold');
        const petal = Math.min(...([[0, -6], [6, 0], [0, 6], [-6, 0]] as const).map(([px, py]) => Math.hypot(dx - px, dy - py)));
        if (petal < 4.2) return petal < 2 && dx + dy < 0 ? lit(detail) : detail;
        const leaf = Math.abs(Math.abs(dx) - 11) + Math.abs(Math.abs(dy) - 11);
        return leaf < 2.6 ? down(detail) : null;
      });
      return true;
    case 'limewash':
      // whitewash over brick: two broad brush strokes and ONE place where it fell off
      for (const [x, y, w] of [[3, 5, 15], [16, 26, 13]] as const) { rect(g, x, y, w, 2, hex('white')); rect(g, x + 2, y + 2, w - 1, 1, hex('sand')); }
      paint(g, (x, y) => {
        const d = Math.hypot((x - 19) * 0.7, y - 16) + Math.sin(x * 1.1) * 0.7 + Math.sin(y * 1.9) * 0.6;
        if (d > 6.4) return null;
        if (d > 5.2) return hex('sand');
        return y % 4 === 3 || (x + (y >> 2) * 5) % 9 === 0 ? hex('sand') : hex('tan');
      });
      return true;
    case 'scallop':
      // one great shell fan
      paint(g, (x, y) => {
        const dx = x - 15.5, dy = 27 - y;
        const r = Math.hypot(dx, dy);
        if (y >= 25 && y <= 28 && Math.abs(dx) < 5) return detail;
        if (dy < 0 || r > 23) return null;
        const a = Math.atan2(dx, dy);
        if (Math.abs(a) > 1.02) return null;
        const k = (a + 1.02) / (2.04 / 6);
        const rib = Math.abs(k - Math.round(k));
        const edge = 20.5 + 2 * Math.sin(Math.PI * (k - Math.floor(k)));
        if (r > edge) return null;
        if (r > edge - 1.6 || (rib < 0.13 && r > 6)) return detail;
        return Math.floor(k) % 2 ? hex('skin') : is(base, 'cream') ? hex('white') : hex('cream');
      });
      return true;
    case 'dyecake': {
      // a pressed cake of dye in a paper band with a drop on it; the top is a heap of the powder
      if (top) {
        paint(g, (x, y) => { const d = Math.hypot(x - 15.5, y - 15.5); return d < 5 ? lit(base) : d < 6.5 ? null : d > 10 && d < 12 ? down(base) : null; });
        return true;
      }
      rect(g, 0, 2, S, 2, lit(base));
      rect(g, 0, 10, S, 14, hex('cream'));
      rect(g, 0, 22, S, 2, hex('sand'));
      rect(g, 0, 24, S, 1, down(base));
      paint(g, (x, y) => {
        const dx = Math.abs(x - 15.5);
        return (y >= 11 && y < 16 && dx < (y - 10) * 0.62) || (y >= 15 && Math.hypot(dx, y - 17) < 3.6) ? (y > 18 ? down(base) : base) : null;
      });
      return true;
    }
    case 'crystal':
      if (look.gem) return false;
      // rock salt: big cleaved planes in four tones round one point
      paint(g, (x, y) => {
        const a = ((Math.atan2(y - 13, x - 14) + Math.PI) / (Math.PI * 2)) * 6;
        const c = [hex('white'), lit(base), base, down(base), base, lit(base)][Math.floor(a) % 6]!;
        const r = Math.max(Math.abs(x - 14), Math.abs(y - 13));
        return a % 1 < 0.05 * (10 / Math.max(4, r)) ? hex('white') : c;
      });
      return true;
    case 'glow': {
      if (!is(hex(look.base), 'walnut')) return false;
      // the campfire as a block (on the land): a ring of field stones with the fire burning in it, the embers glow on top
      cells(g, [[5, 5], [16, 3], [27, 6], [4, 16], [28, 17], [6, 27], [17, 29], [27, 27]], 1.8, 1.8, hex('night'), (i) => toneOf(i % 3 === 1 ? hex('steel') : hex('slate')));
      if (top) {
        paint(g, (x, y) => { const d = Math.hypot(x - 16, y - 16) + Math.sin(Math.atan2(y - 16, x - 16) * 7) * 0.9; return d < 3.5 ? hex('butter') : d < 7 ? hex('gold') : d < 10 ? hex('orange') : d < 11.6 ? hex('ink') : null; });
        for (const [x, y, w, h] of [[8, 14, 7, 3], [18, 17, 7, 3], [14, 8, 3, 6], [16, 20, 3, 5]] as const) { rect(g, x, y, w, h, hex('walnut')); rect(g, x, y, w > h ? w : 1, w > h ? 1 : h, hex('oak')); }
        return true;
      }
      paint(g, (x, y) => {
        const dx = Math.abs(x - 15.5);
        if (y > 26 || dx > 9 || (y < 14 && Math.hypot(dx, y - 14) > 9)) return null;
        const f = (dx / 7) ** 1.4 * 9 + (26 - y) * 0.62 + Math.sin(x * 1.5) * 1.3; // a flame: wide at the foot, licking up
        return f < 5 ? hex('butter') : f < 7.6 ? hex('gold') : f < 10.2 ? hex('orange') : hex('ink');
      });
      rect(g, 7, 24, 18, 3, hex('walnut'));
      rect(g, 7, 24, 18, 1, hex('oak'));
      return true;
    }
    case 'rune': {
      // one angular sign cut into the rock, glowing from within
      cells(g, [[8, 5], [25, 10], [12, 22], [28, 27]], 0, 1.4, base, () => ({ face: base, hi: hex('slate'), lo: base }));
      // a lozenge with a spark in it on a stem (our own sign, no letter)
      const strokes = [[[16, 7], [23, 14], [16, 21], [9, 14], [16, 7]], [[16, 14], [16, 14.2]], [[16, 21], [16, 28]]] as const;
      vein(g, strokes, (d) => (d < 0.7 ? hex('rose') : d < 1.8 ? hex('orchid') : d < 2.8 ? hex('night') : null));
      return true;
    }
    case 'metal':
      if (!is(hex(look.base), 'pine')) return false;
      // old copper: green all over, run down in tongues, the bright metal still at the foot
      rect(g, 0, 0, S, S, hex('forest'));
      if (!top) for (let x = 0; x < S; x++) {
        const h = 20 + Math.round(3.5 * Math.sin((x / S) * Math.PI * 4) + 2 * Math.sin((x / S) * Math.PI * 6 + 1));
        rect(g, x, h, 1, S - h, hex('clay'));
        rect(g, x, h, 1, 1, hex('pine'));
        rect(g, x, S - 3, 1, 3, hex('rust'));
      }
      paint(g, (x, y) => (y < 16 && [11, 12, 13, 24].includes((x + y) % 32) ? hex('green') : null));
      for (const x of [3, 26]) for (const y of [3, 26]) { rect(g, x, y, 3, 3, y > 9 && !top ? hex('sand') : hex('green')); rect(g, x + 1, y + 2, 2, 1, hex('pine')); }
      return true;
  }
  return false;
}

/** Draws the overlay when it lives here. */
export function drawB7Overlay(g: G, look: BlockLook, overlay: BlockOverlay, top: boolean): boolean {
  const base = hex(top ? look.top : look.base);
  switch (overlay) {
    case 'bands':
      // two beds of another tone that roll through the wall
      if (!top) for (let x = 0; x < S; x++) for (const [y0, ph] of [[9, 0], [22, 2]] as const) {
        const y = y0 + Math.round(1.5 * Math.sin((x / S) * Math.PI * 2 + ph));
        rect(g, x, y, 1, 3, down(base));
        rect(g, x, y + 3, 1, 1, lit(base));
      }
      return true;
    case 'lichen':
      for (const [cx, cy, r, name] of [[9, 9, 5.4, 'green'], [24, 14, 4.2, 'gold'], [13, 24, 4.4, 'butter']] as const) {
        const c = hex(name);
        paint(g, (x, y) => {
          const d = Math.hypot(x - cx, y - cy) + Math.cos(Math.atan2(y - cy, x - cx) * 7) * 0.35;
          return d > r ? null : d > r - 1.5 ? shiftStep(c, -1) : d < 1.6 ? shiftStep(c, -1) : c;
        });
      }
      return true;
    case 'weathered': {
      if (look.pattern === 'metal') return true; // the patina is its weather
      // two worn places where the face fell away (their upper edge in shadow) and one long crack
      for (const [cx, cy, rx, ry] of [[8, 8, 6, 4], [24, 23, 6, 5]] as const)
        paint(g, (x, y) => {
          const w = Math.sin(x * 1.3) * 0.12 + Math.sin(y * 1.7) * 0.1;
          const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + w;
          if (d > 1) return null;
          return y < cy && d > 0.62 ? down(down(base)) : y > cy && d > 0.72 ? lit(base) : down(base);
        });
      if (look.pattern !== 'brick') vein(g, [[[26, 0], [22, 7], [24, 13], [15, 18], [12, 26]]], (d) => (d < 0.9 ? down(down(base)) : null));
      return true;
    }
    case 'silvered': {
      // wood left out in the sun: every board bleached silver along its middle, one long split, a rusty nail
      const split = down(down(hex(look.base)));
      const pale = is(base, 'silver') ? hex('white') : hex('silver');
      if (look.pattern === 'logs') {
        if (top) vein(g, [[[16, 13], [17, 2]], [[18, 17], [28, 22]], [[14, 18], [5, 26]]], (d) => (d < 0.8 ? split : null));
        else for (const [x, y, h] of [[5, 3, 14], [12, 20, 11], [21, 5, 18], [29, 16, 13]] as const) rect(g, x, y, 2, h, pale);
        return true;
      }
      if (look.pattern === 'parquet') {
        for (const [x, y, w, h] of [[3, 5, 10, 2], [20, 3, 2, 9], [6, 19, 2, 10], [19, 25, 10, 2]] as const) rect(g, x, y, w, h, pale);
        return true;
      }
      for (const [x, y, w] of [[2, 2, 17], [12, 13, 18], [4, 24, 15]] as const) {
        rect(g, x, y, w, 2, pale);
        rect(g, x + 5, y + 4, w - 4, 1, split);
      }
      for (const [x, y] of [[27, 3], [4, 14], [26, 25]] as const) { rect(g, x, y, 2, 2, hex('rust')); if (!top) rect(g, x, y + 2, 1, 3, hex('clay')); }
      return true;
    }
    case 'embers': {
      // one glowing vein that forks: it enters and leaves at the same places on every face, so it runs through a whole wall
      vein(g, [[[10, 0], [13, 9], [11, 18], [10, 31]], [[13, 9], [22, 13], [31, 20]], [[0, 20], [11, 18]]], (d) => (d < 0.75 ? hex('butter') : d < 1.9 ? hex('orange') : d < 3 ? hex('outline') : null));
      return true;
    }
  }
  return false;
}
