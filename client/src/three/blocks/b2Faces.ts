// B2 + B3 (21 Dec, artist; vault 03 Ontwerp/Blokken uiterlijk, chapters 1 to 3): the faces of the FIRST HOUR commons and of the RARE blocks.
// One big feature per block that survives at 32 px, lines at least 2 texels, no speckle noise. Commons use neighbour tones of one ramp;
// a rare block wears its family's FITTING (gold vein, corner nails, lead frame, moss cap, rime cap, star window). Rank sits in the build.
// Patterns that other blocks share (planks, stone, logs, hedge, a worked block) take their colours from the look; one-block faces name them.
// Palette names only (kit.hex), whole texels, hard edges.
import { hex } from '../kit.ts';
import { shiftStep } from '../core/ramps.ts';
import type { BlockLook } from './blockLooks.ts';

type G = CanvasRenderingContext2D;
const S = 32;

/** The patterns drawn here. Their icons need no help lines and hardly any calming (blockIconBake.ts), and they carry no rarity stripe. */
export const B2_PATTERNS: ReadonlySet<string> = new Set([
  'planks', 'steps', 'stone', 'strata', 'fleck', 'soil', 'tilled', 'reed', 'bale', 'timber', 'logs', 'hedge',
  'glass', 'window', 'lamp', 'starlight', 'marble', 'metal', 'icebrick', 'rune', 'flowers', 'toadstool', 'banner', 'gift', 'chime',
]);

const same = (a: string, n: Parameters<typeof hex>[0]): boolean => a.toLowerCase() === hex(n).toLowerCase();
/** One quiet step lighter: oak goes to tan (its ramp's next step, sand, shouts on a wall). */
export const up = (c: string): string => (same(c, 'oak') ? hex('tan') : same(c, 'tan') ? hex('sand') : shiftStep(c, 1));
/** One step darker; white goes to silver, cream to sand, sand and skin to tan. */
export const down = (c: string): string =>
  same(c, 'white') ? hex('silver') : same(c, 'cream') ? hex('sand') : same(c, 'sand') || same(c, 'skin') ? hex('tan') : same(c, 'tan') ? hex('oak') : shiftStep(c, -1);

export function rect(g: G, x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
}
/** Paints every texel for which `f` gives a colour. */
export function paint(g: G, f: (x: number, y: number) => string | null): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const c = f(x, y);
      if (c) rect(g, x, y, 1, 1, c);
    }
}
/** Distance of a texel to the segment a-b. */
export function seg(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  return Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t);
}
/** A picture of rows: each character maps to a colour (space = nothing). */
function sprite(g: G, x0: number, y0: number, rows: readonly string[], cols: Readonly<Record<string, string>>): void {
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (cols[ch]) rect(g, x0 + i, y0 + j, 1, 1, cols[ch]!); }));
}

/** Three broad boards with 2-texel seams and two pegs; `turn` = the boards run front to back (the top face). */
function boards(g: G, base: string, turn: boolean): void {
  const r = (x: number, y: number, w: number, h: number, c: string): void => (turn ? rect(g, y, x, h, w, c) : rect(g, x, y, w, h, c));
  const seam = down(base);
  for (const y of [9, 20, 30]) {
    r(0, y, S, 2, seam);
    r(0, (y + 2) % S, S, 1, up(base));
  }
  for (const [x, y, h] of [[26, 1, 8], [9, 12, 8], [20, 23, 7]] as const) r(x, y, 1, h, seam); // the board ends
  for (const [x, y] of [[5, 4], [23, 15]] as const) {
    r(x, y, 3, 3, seam);
    r(x, y, 1, 1, up(base));
  }
  // one short grain line per board
  for (const [x, y, w] of [[13, 5, 9], [13, 16, 9], [4, 26, 12]] as const) r(x, y, w, 1, up(base));
}

/** A lump of earth: the ground's own colour, lit along its top, a rounded shadow under it (a dark patch would read as a hole). */
function clod(g: G, x: number, y: number, w: number, h: number, dark: string, light: string): void {
  rect(g, x + 1, y, w - 3, 1, light);
  rect(g, x, y + 1, 1, h - 3, light);
  rect(g, x + 1, y + h - 2, w - 1, 2, dark);
  rect(g, x + w - 1, y + 2, 1, h - 2, dark);
  rect(g, x + w, y + 3, 1, h - 4, dark);
}

/** The gold vein of marble: enters at the top left, forks once and ends inside the face. */
export function goldVein(g: G): void {
  paint(g, (x, y) => {
    const d = Math.min(seg(x, y, 6, 0, 11, 9), seg(x, y, 11, 9, 9, 16), seg(x, y, 9, 16, 20, 24), seg(x, y, 11, 9, 20, 13));
    return d < 1.25 ? hex('gold') : null;
  });
}

/** The moss cap of mossy stone: 6 texels deep with two drips on a side, a full green top with darker cushions. */
export function mossCap(g: G, top: boolean): void {
  const [green, forest, lime] = [hex('green'), hex('forest'), hex('lime')];
  if (top) {
    rect(g, 0, 0, S, S, green);
    for (const [cx, cy, r] of [[9, 10, 6], [23, 8, 5], [20, 23, 7], [6, 25, 4]] as const)
      paint(g, (x, y) => { const d = Math.hypot(x - cx, y - cy); return d < r + 0.4 && d > r - 1.4 && x + y > cx + cy ? forest : null; });
    for (const [x, y] of [[7, 7], [21, 5], [17, 19], [4, 23]] as const) rect(g, x, y, 3, 2, lime);
    return;
  }
  const depth = (x: number): number => (x >= 5 && x <= 10 ? 14 - (x === 5 || x === 10 ? 2 : 0) : x >= 20 && x <= 25 ? 18 - (x === 20 || x === 25 ? 2 : 0) : 6 + (x % 7 < 3 ? 1 : 0));
  for (let x = 0; x < S; x++) {
    rect(g, x, 0, 1, depth(x), green);
    rect(g, x, depth(x), 1, 2, forest);
  }
  for (const x of [2, 14, 22, 28]) rect(g, x, 2, 3, 2, lime);
}

/** The three lights of a firefly hedge: a white heart in a butter cross, big enough for 32 px. */
export function fireflyLights(g: G): void {
  for (const [x, y] of [[7, 9], [23, 6], [17, 23]] as const) {
    rect(g, x - 2, y - 1, 6, 4, hex('butter'));
    rect(g, x - 1, y - 2, 4, 6, hex('butter'));
    rect(g, x, y, 2, 2, hex('white'));
  }
}

/** A six-armed snow flake of radius r. */
function flake(g: G, cx: number, cy: number, r: number, c: string): void {
  paint(g, (x, y) => {
    const dx = x - cx, dy = y - cy;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI + Math.PI / 2;
      const along = Math.abs(dx * Math.cos(a) + dy * Math.sin(a));
      const off = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
      if (along <= r && (off < 0.8 || (Math.abs(along - r * 0.62 - off * 0.7) < 0.8 && off < r * 0.38))) return c;
    }
    return null;
  });
}

/** The colour the 1-texel bevel steps from: the frame of a framed face, else the face itself (null). */
export function b2Edge(look: BlockLook, top: boolean): string | null {
  if (look.pattern === 'timber' && !top) return hex(look.detail);
  if (look.pattern === 'bale' && top) return hex('sand');
  if (look.pattern === 'glass' && look.mortar) return hex(look.mortar === 'ink' ? 'slate' : look.mortar);
  if (look.pattern === 'window') return hex(look.detail);
  if (look.pattern === 'icebrick' && !top) return hex('sky');
  if (look.pattern === 'flowers' && !top) return hex('walnut');
  if (look.pattern === 'toadstool' && !top) return hex('cream');
  return null;
}

/** Draws the face when its pattern lives here (the base colour is already filled in); false = not one of these patterns. */
export function drawB2Face(g: G, look: BlockLook, top: boolean): boolean {
  if (!B2_PATTERNS.has(look.pattern)) return false;
  const base = hex(top ? look.top : look.base);
  const detail = hex(look.detail);
  switch (look.pattern) {
    // ---------- B2: the first hour ----------
    case 'planks':
      boards(g, base, top);
      return true;
    case 'steps':
      // stairs: the same boards, on a tread a pale worn NOSE along the front edge (both treads map their front to the last rows)
      boards(g, base, false);
      if (top) {
        rect(g, 0, 23, S, 2, down(base));
        rect(g, 0, 25, S, 7, detail);
      }
      return true;
    case 'stone': {
      // natural stone: ONE slanting crack with a lit lip and two worn planes, no joints (joints = laid stone)
      const crack = down(base), lit = up(base);
      paint(g, (x, y) => {
        if (top ? x + y * 0.6 < 15 && x > 2 && y > 2 : x * 0.7 + y < 12 && x > 2 && y > 2) return lit;
        if (!top && x - y * 0.5 > 17 && y > 20) return crack;
        return null;
      });
      const pts = top ? [[31, 9], [22, 13], [17, 21], [9, 25]] : [[23, 0], [19, 9], [22, 15], [14, 25]];
      const near = (x: number, y: number): number => Math.min(...pts.slice(1).map((p, i) => seg(x, y, pts[i]![0]!, pts[i]![1]!, p[0]!, p[1]!)));
      paint(g, (x, y) => (near(x, y) < 1.05 ? crack : near(x - 1.6, y - 0.8) < 0.8 ? lit : null));
      return true;
    }
    case 'strata': {
      // sandstone: three uneven layers of old sea bed, their borders roll gently; a smooth top with one drift line
      const line = down(base);
      const wave = (x: number, y0: number, ph: number): number => Math.round(y0 + Math.sin((x / S) * Math.PI * 2 + ph) * 1.6);
      if (top) {
        for (let x = 4; x < 28; x++) rect(g, x, wave(x, 14, 0.6), 1, 2, line);
        return true;
      }
      const pale = up(base);
      for (let x = 0; x < S; x++) {
        const a = wave(x, 8, 0), b = wave(x, 20, 2.1);
        rect(g, x, a, 1, b - a, pale);
        rect(g, x, a, 1, 2, line);
        rect(g, x, b, 1, 3, line);
      }
      return true;
    }
    case 'fleck':
      // granite: six coarse dark crystals and a few pale ones in a jointless face
      for (const [x, y, w, h] of [[4, 5, 5, 4], [18, 3, 4, 4], [25, 11, 4, 5], [11, 14, 5, 4], [3, 23, 4, 4], [19, 23, 6, 4]] as const) {
        rect(g, x, y + 1, w, h - 2, detail);
        rect(g, x + 1, y, w - 2, h, detail);
      }
      for (const [x, y] of [[12, 6], [20, 12], [5, 16], [13, 25], [27, 21]] as const) rect(g, x, y, 3, 2, hex(top ? 'rose' : 'skin'));
      return true;
    case 'soil': {
      // earth: five loose clods, never a straight line; the top has two pebbles
      const dark = down(base), light = up(base);
      const at = top ? [[4, 6, 8, 5], [19, 4, 7, 5], [12, 15, 8, 5], [3, 24, 7, 4], [22, 22, 7, 5]] : [[3, 5, 8, 6], [20, 3, 8, 5], [12, 13, 9, 6], [2, 22, 7, 5], [21, 21, 8, 6]];
      for (const [x, y, w, h] of at) clod(g, x!, y!, w!, h!, dark, light);
      if (top) for (const [x, y] of [[24, 13], [9, 20]] as const) { rect(g, x, y, 4, 3, hex('sand')); rect(g, x + 1, y + 2, 3, 1, hex('tan')); }
      return true;
    }
    case 'tilled': {
      // rich soil: dark moist sides under a green fringe; the top is tilled in three furrows with two seedlings
      if (!top) {
        for (const [x, y, w, h] of [[4, 11, 8, 5], [19, 13, 8, 6], [9, 22, 9, 5], [23, 24, 6, 4]] as const) clod(g, x, y, w, h, hex('outline'), hex('oak'));
        for (let x = 0; x < S; x++) {
          const h = 5 + ([0, 1, 2, 1, 0, 2, 3, 1][x >> 2] ?? 0);
          rect(g, x, 0, 1, h, hex('forest'));
          rect(g, x, h, 1, 1, hex('pine'));
        }
        return true;
      }
      for (const y of [3, 13, 23]) {
        rect(g, 0, y, S, 6, detail);
        rect(g, 0, y, S, 2, hex('forest'));
      }
      for (const [x, y] of [[8, 9], [21, 19]] as const) {
        rect(g, x, y + 1, 2, 5, hex('green'));
        rect(g, x - 4, y - 1, 4, 3, hex('lime'));
        rect(g, x + 2, y - 2, 4, 3, hex('lime'));
      }
      return true;
    }
    case 'reed': {
      // thatch: three slanting coats of reed, each with a ragged foot and a shadow under it; no rope (that is the hay bale)
      const shadow = hex('walnut');
      if (top) {
        // the ridge: reed laid across, one tied roll along the middle
        paint(g, (x, y) => ((x + (y < 16 ? y : -y) * 0.5 + 64) % 6 < 2 ? detail : null));
        rect(g, 0, 12, S, 7, detail);
        rect(g, 0, 19, S, 2, hex('oak'));
        return true;
      }
      for (let coat = 2; coat >= 0; coat--) {
        const y0 = coat * 11 - 2;
        paint(g, (x, y) => {
          const straw = Math.floor((x + (y - y0) * 0.5) / 4);
          const foot = y0 + 9 + [0, 3, 1, 3, 2][((straw * 3) % 5 + 5) % 5]!;
          if (y < y0 || y >= foot + 2) return null;
          return y >= foot ? shadow : straw % 2 === 0 ? base : detail;
        });
      }
      return true;
    }
    case 'bale': {
      // hay bale: standing stalks tied with TWO ropes; the top is rolled up in a spiral
      if (top) {
        paint(g, (x, y) => {
          const dx = x - 15.5, dy = y - 15.5;
          const r = Math.hypot(dx, dy);
          if (r > 15) return hex('tan');
          const turn = (((r - ((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 5) % 5) + 5) % 5;
          return turn < 1.7 ? hex('tan') : null;
        });
        return true;
      }
      for (let x = 0; x < S; x += 4) {
        rect(g, x, 0, 1, S, hex('tan'));
        rect(g, x + 2, (x * 5) % 9, 1, 12, hex('butter'));
        rect(g, x + 2, 17 + ((x * 3) % 7), 1, 9, hex('butter'));
      }
      for (const y of [7, 21]) {
        rect(g, 0, y, S, 4, detail);
        rect(g, 0, y + 4, S, 1, hex('oak'));
        for (let x = 0; x < S; x += 4) rect(g, x, y + 1, 2, 1, hex('clay'));
      }
      return true;
    }
    case 'timber': {
      // half-timber: pale plaster between a head and a sill beam with ONE brace (a dark Z); no side posts, so a wall runs on as one
      // timbered wall and never reads as a crate. The top: plaster with the wall plate along the middle
      const lit = hex('oak');
      if (top) {
        rect(g, 0, 11, S, 9, detail);
        rect(g, 0, 11, S, 2, lit);
        return true;
      }
      paint(g, (x, y) => { const d = (x + y - 31) * Math.SQRT1_2; return Math.abs(d) < 2.9 ? (d < -1.5 ? lit : detail) : null; });
      for (const y of [0, S - 6]) { rect(g, 0, y, S, 6, detail); rect(g, 0, y + 1, S, 1, lit); }
      return true;
    }
    case 'logs': {
      const dark = down(hex(look.base));
      if (top) {
        // the cut end: a bark rim and two broad growth rings round a heart
        paint(g, (x, y) => {
          const r = Math.hypot(x - 15.5, y - 15.5);
          if (r > 14.6) return hex(look.base);
          return r < 2.2 || (r > 5.2 && r < 7) || (r > 10 && r < 11.8) ? down(base) : null;
        });
        return true;
      }
      // standing bark: four broad ridges between wandering 2-texel grooves, one knot
      for (let y = 0; y < S; y++)
        for (const x0 of [0, 8, 16, 24]) {
          const x = x0 + ((y + x0) % 16 < 6 ? 1 : 0);
          rect(g, x, y, 2, 1, dark);
          rect(g, x + 2, y, 1, 1, detail);
        }
      paint(g, (x, y) => { const d = Math.hypot((x - 13) * 1.3, y - 14); return d < 1.6 ? dark : d < 3.4 ? detail : d < 4.6 ? dark : null; });
      return true;
    }
    case 'hedge': {
      // five round leaf tufts, dark between them, a few lit leaves on each crown: a scalloped edge, never a flat green tile
      const gap = down(base);
      rect(g, 0, 0, S, S, gap);
      const leaf = up(base);
      for (const [cx, cy, r] of [[7, 7, 6.6], [24, 7, 6.6], [15.5, 16, 6.4], [7, 25, 6.6], [24, 25, 6.6]] as const) {
        paint(g, (x, y) => {
          const a = Math.atan2(y - cy, x - cx);
          const d = Math.hypot(x - cx, y - cy);
          return d < r - 0.8 + Math.cos(a * 6) * 0.8 ? base : null;
        });
        rect(g, Math.round(cx) - 3, cy - 4, 4, 2, leaf);
        rect(g, Math.round(cx) - 4, cy - 2, 2, 2, leaf);
      }
      return true;
    }
    // ---------- B3: rare, each family its fitting ----------
    case 'glass': {
      const gleam = (a: number, b: number, c: string): void => paint(g, (x, y) => (x + y >= a && x + y < b && x > 3 && y > 3 && x < S - 4 && y < S - 4 ? c : null));
      if (look.mortar === 'ink') {
        // stained glass: ONE diamond pane in a lead frame, one gleam inside it (a cross read as tiles)
        // the frame is slate (old lead is grey, and ink sinks into the dark bag slot), the diamond's lead lines ink
        const lead = hex(look.mortar), frame = hex('slate');
        paint(g, (x, y) => {
          const d = Math.abs(x - 15.5) + Math.abs(y - 15.5);
          if (d < 12.5 && x + y >= 21 && x + y < 27) return detail;
          return d >= 13 && d < 15.4 ? lead : null;
        });
        rect(g, 0, 0, S, 2, frame); rect(g, 0, S - 2, S, 2, frame); rect(g, 0, 0, 2, S, frame); rect(g, S - 2, 0, 2, S, frame);
      } else if (look.mortar) {
        // a pane in a wooden frame
        gleam(20, 27, detail);
        const wood = hex(look.mortar);
        rect(g, 0, 0, S, 4, wood); rect(g, 0, S - 4, S, 4, wood); rect(g, 0, 0, 4, S, wood); rect(g, S - 4, 0, 4, S, wood);
      } else {
        // clear glass: a pale inner rim and one broad gleam
        gleam(20, 28, detail);
        const rim = hex('cyan');
        rect(g, 2, 2, S - 4, 2, rim); rect(g, 2, 2, 2, S - 4, rim); rect(g, 2, S - 4, S - 4, 2, rim); rect(g, S - 4, 2, 2, S - 4, rim);
      }
      return true;
    }
    case 'window': {
      rect(g, 0, 0, S, S, detail);
      if (top) {
        rect(g, 3, 3, S - 6, 2, hex('oak'));
        rect(g, 3, 5, 2, S - 8, hex('oak'));
        return true;
      }
      // a wooden casement: four panes in lead, one gleam over all four, a pale sill that sticks out
      rect(g, 4, 4, 24, 20, base);
      paint(g, (x, y) => (x >= 4 && x < 28 && y >= 4 && y < 24 && x + y >= 19 && x + y < 25 ? hex('white') : null));
      rect(g, 15, 4, 2, 20, hex('steel'));
      rect(g, 4, 13, 24, 2, hex('steel'));
      rect(g, 1, 25, S - 2, 4, hex('tan'));
      rect(g, 1, 25, S - 2, 1, hex('sand'));
      return true;
    }
    case 'lamp': {
      // lantern: a dark cage with ONE big warm window and a flame in it; brass nails; the top is its stepped roof
      const nail = (x: number, y: number): void => { rect(g, x, y, 3, 3, hex('gold')); rect(g, x, y, 2, 1, hex('butter')); };
      if (top) {
        rect(g, 4, 4, 24, 24, hex('oak'));
        rect(g, 6, 6, 22, 22, base);
        rect(g, 9, 9, 14, 14, hex('oak'));
        rect(g, 11, 11, 10, 10, detail);
        rect(g, 14, 14, 4, 4, hex('orange'));
      } else {
        rect(g, 6, 6, 20, 20, hex('outline'));
        rect(g, 7, 7, 18, 18, detail);
        paint(g, (x, y) => {
          const t = (y - 9) / 14; // 0 at the tip, 1 at the foot of the flame
          if (t < 0 || t > 1) return null;
          const w = 5 * Math.sin(Math.PI * Math.pow(t, 1.5) * 0.9 + 0.12);
          const d = Math.abs(x - 15.5);
          return d < w - 2.6 && t > 0.5 ? hex('white') : d < w ? hex('orange') : null;
        });
      }
      for (const [x, y] of [[2, 2], [S - 5, 2], [2, S - 5], [S - 5, S - 5]] as const) nail(x, y);
      return true;
    }
    case 'starlight': {
      // star lantern: night-blue tin with ONE big star cut out, thin brass edge
      paint(g, (x, y) => {
        const dx = x - 15.5, dy = y - 16.5;
        const r = Math.hypot(dx, dy);
        const a = Math.abs(((Math.atan2(dx, -dy) / (Math.PI * 2)) * 5 + 5.5) % 1 - 0.5) * 2; // 0 on an arm, 1 between two arms
        const edge = 13 - 7.6 * Math.pow(a, 0.8);
        return r < edge * 0.42 ? hex('white') : r < edge ? detail : r < edge + 1.5 ? hex('night') : null;
      });
      const brass = hex('gold');
      for (const [x, y] of [[2, 2], [S - 7, 2], [2, S - 4], [S - 7, S - 4]] as const) rect(g, x, y, 5, 2, brass);
      for (const [x, y] of [[2, 2], [S - 4, 2], [2, S - 7], [S - 4, S - 7]] as const) rect(g, x, y, 2, 5, brass);
      return true;
    }
    case 'marble':
      // marble: white, one soft grey cloud, ONE gold vein that ends inside the face
      paint(g, (x, y) => (y > 21 + Math.sin(x / 5) * 2.5 && x > 13 ? hex('silver') : null));
      goldVein(g);
      return true;
    case 'metal': {
      // a smooth plate: a dark rolled edge, one slanting sheen, four big domed nails
      const dark = detail;
      const sheen = same(hex(look.base), 'orange') ? ([hex('gold'), hex('butter')] as const) : ([up(base), up(base)] as const); // other metals: a step lighter
      rect(g, 1, S - 3, S - 2, 2, dark); rect(g, S - 3, 1, 2, S - 2, dark);
      paint(g, (x, y) => {
        const k = top ? x - y + 31 : x + y;
        return x < S - 3 && y < S - 3 && k >= 24 && k < 32 ? k >= 27 && k < 30 ? sheen[1] : sheen[0] : null;
      });
      for (const [x, y] of [[3, 3], [S - 9, 3], [3, S - 9], [S - 9, S - 9]] as const) {
        rect(g, x + 1, y, 4, 6, dark); rect(g, x, y + 1, 6, 4, dark);
        rect(g, x + 1, y + 1, 3, 3, hex('gold'));
        rect(g, x + 1, y + 1, 2, 1, hex('butter'));
      }
      return true;
    }
    case 'icebrick': {
      if (top) {
        // the iced top carries one big flake
        flake(g, 15.5, 15.5, 11, hex('sky'));
        return true;
      }
      // three courses of ice blocks under a hanging cap of rime with icicles
      const joint = hex('navy');
      for (const y of [9, 20]) rect(g, 0, y, S, 2, joint);
      for (const [x, y, h] of [[21, 0, 9], [9, 11, 9], [25, 11, 9], [16, 22, 10]] as const) rect(g, x, y, 2, h, joint);
      for (const [x, y, w] of [[11, 12, 10], [2, 23, 10], [20, 23, 9]] as const) rect(g, x, y, w, 2, hex('cyan'));
      for (let x = 0; x < S; x++) {
        const h = 5 + ([0, 4, 7, 2, 0, 3, 9, 4, 0, 1, 5, 8, 3, 0, 4, 1][x >> 1] ?? 0);
        rect(g, x, 0, 1, h, hex('white'));
        rect(g, x, h, 1, 1, hex('silver'));
      }
      return true;
    }
    case 'rune': {
      // a dull stone with ONE cut sign (our own: a stem with two raised arms and a foot bar) that glows (glowOnly orchid + rose)
      for (const [x, y, w, h] of [[2, 3, 6, 2], [24, 26, 5, 2], [3, 24, 4, 3]] as const) rect(g, x, y, w, h, hex('slate'));
      const d = (x: number, y: number): number => Math.min(seg(x, y, 16, 5, 16, 27), seg(x, y, 16, 17, 8, 8), seg(x, y, 16, 17, 24, 8), seg(x, y, 11, 23, 21, 23));
      paint(g, (x, y) => (d(x, y) < 0.75 ? hex('rose') : d(x, y) < 1.7 ? hex('orchid') : d(x, y) < 2.8 ? hex('night') : null));
      return true;
    }
    case 'flowers': {
      const bloom = (cx: number, cy: number, r: number, petal: string, heart: string): void =>
        paint(g, (x, y) => {
          const dx = x - cx, dy = y - cy;
          const q = Math.hypot(dx, dy);
          if (q < r * 0.34) return heart;
          const e = r * (0.78 + 0.22 * Math.cos(Math.atan2(dy, dx) * 5 + Math.PI / 2));
          return q < e ? petal : q < e + 1.3 ? hex('forest') : null;
        });
      if (top) {
        // three big flowers in leaves
        for (const [x, y] of [[3, 3], [25, 15], [4, 26], [14, 14], [17, 2]] as const) { rect(g, x, y, 5, 3, hex('forest')); rect(g, x + 1, y - 1, 3, 1, hex('lime')); }
        bloom(9, 10, 7.4, detail, hex('butter'));
        bloom(23, 8, 6.4, hex('white'), hex('gold'));
        bloom(19, 23, 7.8, hex('butter'), hex('orange'));
        return true;
      }
      // the planter: three standing boards, a pale rim, leaves hanging over it
      rect(g, 0, 0, S, S, hex('walnut'));
      if (look.detail === 'rose') {
        for (const x of [10, 21]) rect(g, x, 12, 2, S - 12, hex('outline'));
        rect(g, 0, 8, S, 4, hex('oak'));
        rect(g, 0, 8, S, 1, hex('tan'));
        rect(g, 0, 26, S, 2, hex('oak'));
      } else for (const [x, y, w, h] of [[4, 14, 8, 5], [19, 15, 8, 6], [10, 23, 9, 5]] as const) clod(g, x, y, w, h, hex('outline'), hex('oak')); // wildflowers: plain earth
      for (let x = 0; x < S; x++) {
        const h = 6 + ([1, 3, 5, 2, 0, 2, 6, 3, 1, 0][Math.floor(x / 3)] ?? 1);
        rect(g, x, 0, 1, h, base);
        rect(g, x, h, 1, 1, hex('forest'));
      }
      for (const [x, y, c] of [[6, 4, 'rose'], [19, 5, 'butter'], [28, 3, 'rose']] as const) { rect(g, x - 1, y - 2, 3, 5, hex(c)); rect(g, x - 2, y - 1, 5, 3, hex(c)); rect(g, x, y, 1, 1, hex('white')); }
      return true;
    }
    case 'toadstool': {
      const spot = (cx: number, cy: number, r: number): void => paint(g, (x, y) => (Math.hypot(x - cx, y - cy) < r ? detail : null));
      if (top) {
        for (const [x, y, r] of [[9, 9, 4.4], [23, 11, 3.4], [12, 23, 3.6], [24, 24, 3]] as const) spot(x, y, r);
        return true;
      }
      // the red cap with its spots, a shaded rim, gills, and a cream stem
      spot(8, 6, 3.5);
      spot(23, 7, 3.2);
      rect(g, 0, 13, S, 2, hex('crimson'));
      rect(g, 0, 15, S, S - 15, hex('cream'));
      for (let x = 2; x < S; x += 4) rect(g, x, 15, 2, 4, hex('sand'));
      rect(g, 4, 21, 2, 9, hex('sand'));
      rect(g, 22, 19, 2, 8, hex('sand'));
      return true;
    }
    case 'banner': {
      const gold = detail;
      if (top) {
        rect(g, 0, 12, S, 8, hex('oak'));
        rect(g, 0, 12, S, 2, hex('tan'));
        rect(g, 0, 19, S, 1, hex('walnut'));
        for (const x of [2, S - 6]) rect(g, x, 13, 4, 6, gold);
        return true;
      }
      // a hung cloth: gold hem, ONE charge (a foaming tankard, the house sign), a fringe
      rect(g, 0, 0, S, 3, hex('oak'));
      rect(g, 2, 3, 2, 24, gold); rect(g, S - 4, 3, 2, 24, gold); rect(g, 2, 25, S - 4, 2, gold);
      for (let x = 2; x < S - 2; x += 4) rect(g, x, 27, 2, 4, gold);
      sprite(g, 8, 6, [
        '  www www     ',
        ' wwwwwwwwww   ',
        ' wwwwwwwwww   ',
        ' gwggwwggggggg ',
        ' ggggwggggg  gg',
        ' gbggbggbgg  gg',
        ' gbggbggbgg  gg',
        ' gbggbggbgg  gg',
        ' gbggbggbgg  gg',
        ' gbggbggbggggg ',
        ' gbggbggbgggg  ',
        ' gbggbggbgg    ',
        ' gggggggggg    ',
        'gggggggggggg   ',
        'gggggggggggg   ',
      ], { w: hex('white'), g: gold, b: hex('orange') });
      return true;
    }
    case 'gift': {
      // wrapping paper, a broad ribbon cross with a shaded side; on the top two painted loops lie under the real bow (gemShapes 'bow')
      const shadeC = hex('gold');
      rect(g, 13, 0, 6, S, detail); rect(g, 0, 13, S, 6, detail);
      rect(g, 18, 0, 1, S, shadeC); rect(g, 0, 18, S, 1, shadeC);
      if (top) {
        paint(g, (x, y) => {
          for (const [cx, cy] of [[8.5, 8.5], [22.5, 22.5]] as const) {
            const d = Math.hypot(x - cx, y - cy);
            if (d < 5.6) return d < 2.2 ? hex('gold') : detail;
          }
          return null;
        });
      } else for (const [x, y] of [[5, 6], [25, 5], [6, 24], [24, 25]] as const) { rect(g, x - 1, y, 3, 1, hex('rose')); rect(g, x, y - 1, 1, 3, hex('rose')); }
      return true;
    }
    case 'chime': {
      if (top) {
        // three broad keys on two rails
        rect(g, 2, 7, S - 4, 3, hex('walnut')); rect(g, 2, S - 10, S - 4, 3, hex('walnut'));
        (['red', 'gold', 'sky'] as const).forEach((n, i) => {
          const y0 = 3 + i * 2;
          rect(g, 4 + i * 9, y0, 7, S - y0 * 2, hex(n));
          rect(g, 10 + i * 9, y0, 1, S - y0 * 2, hex(n === 'red' ? 'crimson' : n === 'gold' ? 'orange' : 'navy'));
          rect(g, 6 + i * 9, 8, 2, 2, hex('white')); rect(g, 6 + i * 9, S - 9, 2, 2, hex('white'));
        });
        return true;
      }
      // the sound box: a cream grille with three dark slots in a wooden frame
      rect(g, 4, 5, 24, 22, hex('walnut'));
      rect(g, 6, 7, 20, 18, hex('cream'));
      for (const y of [9, 15, 21]) rect(g, 8, y, 16, 3, hex('walnut'));
      return true;
    }
  }
  return false;
}
