// B1 (21 Dec, artist; vault 03 Ontwerp/Blokken uiterlijk, chapter 3): the faces of the ULTRA RARE and LEGENDARY blocks and of amber.
// Each one ONE big emblem set in the gem cut's TABLE (texels 7..24 of the 32 face; the cut is painted over the edge afterwards by
// blockTextures.ts), so it reads at 32 to 48 px: cinder = one glowing Y crack, lava glass = two lava waves, quartz = one crystal point,
// obsidian = a conchoidal fracture, sunstone = a disc with 8 rays, starcore = one big star and four small, tidestone = three waves,
// glowshroom = two glowing caps, aurora = three light bands, hearthstar = a four-point star in a double rim, moonwell = moon phases
// (side) and still water with a crescent (top). Amber is RARE: a honey block with one leaf inside and a soft 2-texel bevel, no cut.
// Toppers (gemShapes.ts) sample their colours from fixed texels of the TOP face: TOPPER_TEXELS below are painted by these faces.
// Palette names only (kit.hex), whole texels, no noise.
import { hex } from '../kit.ts';
import { shiftStep } from '../core/ramps.ts';
import type { BlockLook } from './blockLooks.ts';
import { gemZone } from './gemLooks.ts';

type G = CanvasRenderingContext2D;
const S = 32;
const C = 15.5;

/** The texels the toppers of gemShapes.ts take their colours from (x, y on the 32 top face, y down), all part of the face design. */
export const TOPPER_TEXELS = {
  // hearthstar: row 15 of the star's left arm reads walnut (inner rim), red (outline), orange, butter, white (heart)
  crown: { plinth: [7, 15], base: [10, 15], mid: [12, 15], tip: [14, 15] },
  // quartz: the orchid hexagon in the middle of the top, a white heart
  spires: { body: [12, 15], upper: [14, 15], tip: [15, 15] },
  // glowshroom: the cyan spore cluster in the middle, a cream spore below it
  caps: { cap: [16, 16], stem: [12, 23] },
} as const;

/** Distance of a texel from the cut's edge (gemZone: the table starts at 7). */
function depth(x: number, y: number): number {
  const m = S - 1;
  return Math.min(y, x, m - x, m - y, x + y - 6, m - x + y - 6, x + m - y - 6, m - x + m - y - 6);
}

function px(g: G, x: number, y: number, c: string): void {
  g.fillStyle = c;
  g.fillRect(x, y, 1, 1);
}

/** Every texel of the table (x, y, distance from the face centre, angle). */
function eachTable(fn: (x: number, y: number, r: number, a: number) => void): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) if (gemZone(x, y).zone === 'table') fn(x, y, Math.hypot(x - C, y - C), Math.atan2(y - C, x - C));
}

/** A thick line of whole texels from (x0, y0) to (x1, y1). */
function line(g: G, x0: number, y0: number, x1: number, y1: number, c: string, w = 1): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  g.fillStyle = c;
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w);
}

/** A four-point star (arms along the axes): r < core + arm * |cos 2a|^sharp. */
function inStar(r: number, a: number, core: number, arm: number, sharp = 10): boolean {
  return r < core + arm * Math.pow(Math.abs(Math.cos(2 * a)), sharp);
}

/** LEGENDARY: the second inner rim (2 texels just inside the cut's step): outer colour at depth 7, inner at depth 8. */
function innerRim(g: G, outer: string, inner: string): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = depth(x, y);
      if (d === 7) px(g, x, y, outer);
      else if (d === 8) px(g, x, y, inner);
    }
}

/** Draws the B1 face of `look` (true) or leaves the face to blockTextures (false). */
export function drawB1Face(g: G, look: BlockLook, top: boolean): boolean {
  const base = hex(top ? look.top : look.base);
  switch (look.pattern) {
    case 'cinder': {
      // charcoal stone: a few soft flecks, then ONE glowing crack in a Y (an orange crack, a butter core); the top cracks from the middle
      for (const [x, y] of [[9, 9], [20, 11], [11, 20], [21, 21], [16, 8]] as const) { px(g, x, y, hex('dusk')); px(g, x + 1, y, hex('dusk')); }
      const arms: readonly [number, number, number, number][] = top
        ? [[15, 15, 9, 9], [16, 15, 23, 10], [16, 16, 17, 24]]
        : [[15, 24, 15, 16], [15, 16, 9, 8], [16, 16, 22, 9]];
      for (const [x0, y0, x1, y1] of arms) line(g, x0, y0, x1, y1, hex('orange'), 2);
      for (const [x0, y0, x1, y1] of arms) line(g, x0, y0, x1, y1, hex('butter'), 1);
      px(g, 15, 16, hex('white'));
      return true;
    }
    case 'lava': {
      // lava glass: dark crimson glass with two rolling lava waves (orange body, butter crest, a red underside)
      eachTable((x, y) => px(g, x, y, hex('crimson')));
      for (let x = 0; x < S; x++)
        for (const y0 of [11, 19]) {
          const y = Math.round(y0 + Math.sin(((x + (y0 === 19 ? 4 : 0)) / 12) * Math.PI * 2) * 1.6);
          px(g, x, y - 1, hex('butter'));
          px(g, x, y, hex('orange'));
          px(g, x, y + 1, hex('orange'));
          px(g, x, y + 2, hex('red'));
        }
      return true;
    }
    case 'quartz': {
      if (top) {
        // the top: an orchid hexagon where the crystal points grow, a white heart (the spires take their colours here)
        eachTable((x, y, r, a) => {
          const hexR = 4.4 / Math.cos(((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6);
          if (r < hexR) px(g, x, y, hex(r < 1.6 ? 'white' : 'orchid'));
        });
        for (const [x, y] of [[9, 9], [22, 22], [9, 22]] as const) px(g, x, y, hex('sky'));
        return true;
      }
      // the side: ONE tall crystal point (lit half white, shaded half orchid, a plum line between) and a small sky crystal at its foot
      for (let y = 7; y <= 24; y++) {
        const half = y < 12 ? Math.max(0, Math.round((y - 7) * 0.9)) : 4;
        for (let x = 16 - half; x < 16 + half; x++) px(g, x, y, hex(x < 16 ? 'white' : 'orchid'));
        if (half > 0) px(g, 16, y, hex('plum'));
      }
      for (let y = 15; y <= 24; y++) {
        const half = y < 18 ? Math.round((y - 15) * 0.8) : 2;
        for (let x = 10 - half; x < 10 + half; x++) px(g, x, y, hex(x < 10 ? 'cyan' : 'sky'));
      }
      return true;
    }
    case 'conch': {
      // obsidian: black glass broken in a shell fracture (two arcs round the lower right, a lit lip on each), one small glint
      eachTable((x, y) => {
        const r = Math.hypot(x - 25, y - 25);
        if (Math.abs(r - 9) < 0.7 || Math.abs(r - 15) < 0.7) px(g, x, y, hex('night'));
        else if (Math.abs(r - 10.2) < 0.7 || Math.abs(r - 16.2) < 0.7) px(g, x, y, hex('steel'));
        else if ((r > 10.8 && r < 14.4) || r < 8.4) px(g, x, y, hex('night'));
      });
      for (const [x, y] of [[11, 10], [10, 11], [11, 11], [12, 11], [11, 12]] as const) px(g, x, y, hex(x === 11 && y === 11 ? 'white' : 'orchid'));
      return true;
    }
    case 'sunburst': {
      // sunstone: a round sun disc (white heart, butter, gold rim) with eight thick gold rays reaching the table's edge
      eachTable((x, y, r, a) => {
        if (r < 2) px(g, x, y, hex('white'));
        else if (r < 3.6) px(g, x, y, hex('butter'));
        else if (r < 5) px(g, x, y, hex('gold'));
        else if (r < 9.2 && Math.abs(Math.sin(a * 4)) < 0.32) px(g, x, y, hex(r > 8 ? 'butter' : 'gold'));
      });
      return true;
    }
    case 'starfield': {
      // starcore: ONE big four-point star (butter, a white heart) and four small stars in the corners of the table
      eachTable((x, y, r, a) => {
        if (inStar(r, a, 2.4, 6.2, 3)) px(g, x, y, hex(r < 2.4 ? 'white' : 'butter'));
        else if (inStar(r, a, 3.2, 6.6, 3)) px(g, x, y, hex('gold'));
      });
      for (const [x, y] of [[10, 10], [21, 10], [10, 21], [21, 21]] as const) {
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) px(g, x + dx, y + dy, hex('butter'));
        px(g, x, y, hex('white'));
      }
      return true;
    }
    case 'tide': {
      // tidestone: three rolling waves (cyan, a sky underside, white foam on the crests); no moon (that is moonwell)
      for (let x = 0; x < S; x++)
        for (const y0 of [10, 15, 20]) {
          const s = Math.sin((x / 12) * Math.PI * 2);
          const y = Math.round(y0 - s * 1.4);
          px(g, x, y, hex('cyan'));
          px(g, x, y + 1, hex('cyan'));
          px(g, x, y + 2, hex('sky'));
          if (s > 0.85) px(g, x, y - 1, hex('white'));
        }
      return true;
    }
    case 'glowshroom': {
      // glowshroom: a night-dark clod; the side has two glowing caps on cream stems, the top a cyan spore cluster (the caps model grows there)
      for (const [x, y] of [[9, 9], [21, 12], [12, 19], [19, 22], [23, 17]] as const) { px(g, x, y, shiftStep(base, 1)); px(g, x + 1, y, shiftStep(base, 1)); }
      const cap = (x: number, y: number, w: number): void => {
        g.fillStyle = hex('cream');
        g.fillRect(x + Math.floor(w / 2) - 1, y + 3, 2, 6);
        g.fillStyle = hex('sky');
        g.fillRect(x, y + 3, w, 1);
        g.fillStyle = hex('cyan');
        g.fillRect(x + 2, y, w - 4, 1);
        g.fillRect(x + 1, y + 1, w - 2, 1);
        g.fillRect(x, y + 2, w, 1);
        px(g, x + 2, y + 1, hex('white'));
        px(g, x + 3, y + 1, hex('white'));
      };
      if (top) {
        eachTable((x, y) => { if (Math.hypot(x - 16, y - 16) < 2.3) px(g, x, y, hex('cyan')); });
        px(g, 15, 15, hex('white'));
        for (const [x, y] of [[9, 12], [22, 20], [20, 9], [12, 23]] as const) px(g, x, y, hex(x === 12 ? 'cream' : 'cyan'));
      } else {
        cap(8, 8, 10);
        cap(17, 14, 8);
        for (const [x, y] of [[20, 9], [10, 22], [23, 24], [13, 18]] as const) px(g, x, y, hex('cyan'));
      }
      return true;
    }
    case 'aurora': {
      // aurora glass: night glass with three curtains of light (lime, cyan, orchid), each a bright crest and a dim tail, two stars
      eachTable((x, y) => { if (y < 13) px(g, x, y, shiftStep(base, -1)); });
      const bands = [[8, 1.6, 0, 'lime'], [13, 1.8, 1.7, 'cyan'], [18, 1.6, 3.4, 'orchid']] as const;
      for (let x = 0; x < S; x++)
        for (const [y0, amp, ph, c] of bands) {
          const y = Math.round(y0 + Math.sin((x / S) * Math.PI * 2 + ph) * amp);
          px(g, x, y, shiftStep(hex(c), 1));
          px(g, x, y + 1, hex(c));
          px(g, x, y + 2, hex(c));
          px(g, x, y + 3, shiftStep(hex(c), -1));
        }
      px(g, 10, 23, hex('white'));
      px(g, 21, 24, hex('white'));
      return true;
    }
    case 'hearth': {
      // hearthstar (legendary): a four-point star with a white heart in a red outline, set in a double rim (walnut, butter); the flame
      // crown (gemShapes.ts) stands on the top and takes its colours from the star's left arm (TOPPER_TEXELS.crown)
      eachTable((x, y, r, a) => {
        if (inStar(r, a, 2.4, 5.4, 8)) px(g, x, y, hex(r < 2 ? 'white' : r < 5 ? 'butter' : 'orange'));
        else if (inStar(r, a, 3.3, 5.8, 8)) px(g, x, y, hex('red'));
      });
      innerRim(g, hex('walnut'), hex('butter'));
      return true;
    }
    case 'moon': {
      if (top) {
        // moonwell's top: still water (navy, two sky ripple rings) with a silver crescent mirrored in it; the bowl model rims it
        eachTable((x, y) => {
          const ring = Math.hypot(x - 15.5, y - 15.5);
          if (Math.abs(ring - 6.5) < 0.5 || Math.abs(ring - 8.8) < 0.5) px(g, x, y, hex('sky'));
          const r1 = Math.hypot(x - 15, y - 14);
          const r2 = Math.hypot(x - 17.5, y - 12.5);
          if (r1 < 4.6 && r2 > 4) px(g, x, y, hex(r1 < 3.6 ? 'silver' : 'white'));
        });
        px(g, 21, 20, hex('cyan'));
        px(g, 10, 20, hex('white'));
      } else {
        // the side: three moon phases in a row (a waxing crescent, the full moon, a waning crescent), two stars
        eachTable((x, y) => {
          const full = Math.hypot(x - 15.5, y - 15.5);
          if (full < 3.6) px(g, x, y, hex(full < 2.6 ? 'white' : 'silver'));
          for (const [cx, sx] of [[9.5, 1.6], [21.5, -1.6]] as const) {
            const r1 = Math.hypot(x - cx, y - 15.5);
            const r2 = Math.hypot(x - cx - sx, y - 15.5);
            if (r1 < 2.6 && r2 > 2.2) px(g, x, y, hex('silver'));
          }
        });
        for (const [x, y] of [[11, 9], [20, 22], [15, 22]] as const) px(g, x, y, hex('cyan'));
      }
      innerRim(g, hex('silver'), hex('night'));
      return true;
    }
    case 'honey': {
      // amber (rare): a honey block with ONE leaf caught inside, a gold glow in its lit corner, two bubbles, a soft round 2-texel bevel
      for (let y = 2; y < 16; y++) for (let x = 2; x < 16; x++) if (x + y < 18) px(g, x, y, hex('gold'));
      const leaf = (top ? [[8, 23], [23, 8]] : [[7, 24], [24, 7]]) as readonly (readonly [number, number])[];
      const [[ax, ay], [bx, by]] = leaf as [[number, number], [number, number]];
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          // a leaf = points close to the segment a-b, widest in the middle
          const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
          const d = Math.hypot(x - (ax + (bx - ax) * t), y - (ay + (by - ay) * t));
          const w = 4.6 * Math.sin(Math.PI * t);
          if (d < w) px(g, x, y, hex(d < 0.8 && t > 0.1 ? 'oak' : d > w - 1 ? 'rust' : 'walnut'));
        }
      line(g, ax - 2, ay + 2, ax, ay, hex('walnut'));
      for (const [x, y] of [[22, 20], [8, 9]] as const) { px(g, x, y, hex('butter')); px(g, x + 1, y, hex('white')); }
      // the soft bevel: 2 texels, light on the top and left, rust on the bottom and right
      const light = hex('butter');
      const dark = hex('rust');
      for (let i = 0; i < S; i++)
        for (const k of [0, 1]) {
          px(g, i, k, k === 0 ? light : hex('gold'));
          px(g, k, i, k === 0 ? light : hex('gold'));
          px(g, i, S - 1 - k, k === 0 ? dark : shiftStep(hex('orange'), -1));
          px(g, S - 1 - k, i, k === 0 ? dark : shiftStep(hex('orange'), -1));
        }
      return true;
    }
  }
  return false;
}
