// THE STALLS' SIGNS AND MAP PINS. A stall's own sign is a PLAIN painted board (owner 24 Dec, hard rule: no logo, emblem or symbol on any thing in
// the world): its colour is the stall's awning colour and its shape (round, arched, pointed, square) tells two stalls of one colour apart; the
// words for it are in townWay.ts SIGN_WORDS. The trade EMBLEMS (a seed sack, a chair, a barrel ...) are only the interface's: the pins on the town
// map (townMap3d.ts). Light from the top-left. Pure pixel data (palette names, no THREE, no canvas): stalls3d.ts paints the boards into its ONE
// sign atlas. Original shapes. The stall's NAME stays in the stall panel, the town map label and the seller's nameplate.
import type { PaletteName, StallId } from '@pixel-hotel/shared';

/** The emblem box is EMBLEM x EMBLEM. */
const EMBLEM = 28;

type Fill = PaletteName | null; // null = see-through (or, in an op, an erased hole)
type Op =
  | { k: 'rect'; x0: number; y0: number; x1: number; y1: number; c: Fill }
  | { k: 'ell'; cx: number; cy: number; rx: number; ry: number; a?: number; p?: number; c: Fill }
  | { k: 'poly'; pts: readonly (readonly [number, number])[]; c: Fill }
  | { k: 'line'; pts: readonly (readonly [number, number])[]; w: number; c: Fill };

const rect = (x0: number, y0: number, x1: number, y1: number, c: Fill): Op => ({ k: 'rect', x0, y0, x1, y1, c });
/** An ellipse; `a` = turn in degrees (screen: y down), `p` = 2 round, 3-4 = a fatter, barrel-like squircle. */
const ell = (cx: number, cy: number, rx: number, ry: number, c: Fill, a = 0, p = 2): Op => ({ k: 'ell', cx, cy, rx, ry, a, p, c });
const poly = (pts: [number, number][], c: Fill): Op => ({ k: 'poly', pts, c });
const line = (pts: [number, number][], w: number, c: Fill): Op => ({ k: 'line', pts, w, c });
const px = (x: number, y: number, c: Fill): Op => rect(x, y, x + 1, y + 1, c);

export type BoardShape = 'arched' | 'round' | 'pointed' | 'square';

export interface StallEmblem {
  /** What the picture shows (the sheet caption, an aria hint). */
  what: string;
  /** The map pin's field: the stall's AWNING colour where that is dark enough, else the dark shade of the same hue: a light emblem on it
   * passes the grayscale test. */
  field: PaletteName;
  /** The shape of the stall's plain sign board. */
  shape: BoardShape;
  /** Coordinates in the 28 x 28 emblem box, half-open rects, pixel centres at +0.5; later ops paint over earlier ones. */
  ops: readonly Op[];
  /** Hand-placed pixels painted AFTER the automatic light / shade pass (glints, eyes, seams). */
  marks?: readonly Op[];
}

/** The emblem of every stall (stalls.json ids). */
export const STALL_EMBLEMS: Record<StallId, StallEmblem> = {
  seed_barrow: {
    what: 'a seed sack with a sprout',
    field: 'forest',
    shape: 'arched',
    ops: [
      // The sprout first (the sack's mouth covers its foot).
      line([[14, 11], [14, 5]], 2, 'green'),
      ell(9.6, 4.6, 4.6, 2.2, 'lime', 38),
      ell(18.4, 4.6, 4.6, 2.2, 'lime', -38),
      // The sack: a fat body, a pinched neck, a frilled open mouth.
      ell(14, 19.6, 11, 7.6, 'sand', 0, 3),
      poly([[9, 10], [19, 10], [17.5, 14], [10.5, 14]], 'sand'),
      ell(14, 10.4, 6.2, 2, 'cream'),
      ell(14, 10.4, 4, 1, 'oak'),
      rect(10, 13, 18, 15, 'rust'), // the tie
      line([[12, 15], [10.5, 18]], 1.4, 'rust'),
      line([[15.5, 15], [17, 18]], 1.4, 'rust'),
    ],
    marks: [px(8, 3, 'butter'), px(19, 3, 'butter')],
  },
  plank_peg: {
    what: 'a ladder-back chair',
    field: 'crimson',
    shape: 'round',
    ops: [
      // Back legs and the stretcher (behind), then the back posts, slats, seat, cushion and front legs.
      rect(9, 18, 11, 24, 'oak'), rect(17, 18, 19, 24, 'oak'), rect(7, 22, 21, 23.5, 'oak'),
      rect(6, 3, 9, 17, 'sand'), rect(19, 3, 22, 17, 'sand'),
      ell(7.5, 2.6, 2, 1.8, 'sand'), ell(20.5, 2.6, 2, 1.8, 'sand'),
      rect(9, 5, 19, 7.5, 'sand'), rect(9, 9.5, 19, 12, 'sand'),
      rect(3, 15, 25, 18.5, 'sand'),
      ell(14, 14.6, 9.5, 2.4, 'cream'),
      rect(4, 18.5, 7.5, 27, 'tan'), rect(20.5, 18.5, 24, 27, 'tan'),
    ],
    marks: [px(11, 16, 'sand'), px(16, 16, 'sand')],
  },
  hoop_stave: {
    what: 'a hooped barrel',
    field: 'walnut',
    shape: 'round',
    ops: [
      // A bulging body with flat ends, bowed stave seams, two iron hoops and a bung.
      ell(14, 14.5, 10.4, 14, 'sand'),
      rect(0, 0, 28, 2, null), rect(0, 27, 28, 28, null),
      line([[9.5, 2], [7.6, 14.5], [9.5, 27]], 1, 'tan'),
      rect(13.5, 2, 14.5, 27, 'tan'),
      line([[18.5, 2], [20.4, 14.5], [18.5, 27]], 1, 'tan'),
      ell(14, 2.6, 7.2, 1.3, 'oak'), // the head seen over the rim
      rect(5, 6.5, 23, 9, 'steel'), rect(5, 20, 23, 22.5, 'steel'),
      ell(14, 14.5, 1.6, 1.6, 'walnut'),
    ],
    marks: [px(6, 12, 'cream'), px(6, 13, 'cream'), px(6, 14, 'cream')],
  },
  chip_chisel: {
    what: 'stacked stone blocks and a chisel',
    field: 'dusk',
    shape: 'square',
    ops: [
      // Two blocks below, one on top; each a front face with a lighter top face (the town's blocks are seen from above).
      rect(1.5, 16, 13, 26.5, 'silver'), rect(1.5, 13.5, 13, 16, 'white'),
      rect(15, 16, 26.5, 26.5, 'silver'), rect(15, 13.5, 26.5, 16, 'white'),
      rect(6.5, 5.5, 19, 13.5, 'silver'), rect(6.5, 3, 19, 5.5, 'white'),
      // A chisel leaning on the top block: wooden handle, steel blade.
      line([[26, 0.8], [21.8, 6.6]], 3, 'oak'),
      line([[21.8, 6.6], [19.2, 10.2]], 2.2, 'steel'),
    ],
    marks: [px(4, 19, 'steel'), px(5, 20, 'steel'), px(22, 22, 'steel'), px(21, 23, 'steel'), px(10, 8, 'steel'), px(11, 9, 'steel'), px(13, 14, 'outline'), px(14, 14, 'outline'), px(13, 15, 'outline'), px(14, 15, 'outline')],
  },
  loose_thread: {
    what: 'a spool of thread and a needle',
    field: 'plum',
    shape: 'square',
    ops: [
      // The spool: wooden rims, rose thread wound round it.
      rect(4.5, 3.5, 21.5, 7, 'oak'), rect(4.5, 21, 21.5, 24.5, 'oak'),
      rect(8, 7, 18, 21, 'rose'),
      rect(8, 9, 18, 10, 'red'), rect(8, 12, 18, 13, 'red'), rect(8, 15, 18, 16, 'red'), rect(8, 18, 18, 19, 'red'),
      // The loose thread running out to the needle's eye.
      line([[18, 17], [21.5, 19.5], [22.5, 23]], 1.2, 'rose'),
      // The needle, crossing in front.
      line([[3.5, 26.8], [24, 3]], 2.3, 'silver'),
      ell(23.4, 3.8, 2.4, 2.4, 'silver'),
      ell(23.4, 3.8, 0.9, 0.9, null),
    ],
    marks: [px(7, 4, 'tan'), px(7, 21, 'tan'), px(9, 8, 'skin'), px(9, 11, 'skin')],
  },
  square_anvil: {
    what: 'an anvil and a hammer',
    field: 'navy',
    shape: 'pointed',
    ops: [
      // The hammer, raised over the anvil: an oak handle and a steel head.
      line([[18.5, 3.5], [25.5, 10.5]], 1.8, 'oak'),
      line([[14.5, 5.5], [19.5, 0.8]], 3.6, 'steel'),
      // The anvil: horn, face, waist, foot.
      poly([[1, 13], [7, 12.5], [7, 17], [4.5, 15.5]], 'steel'),
      rect(6, 12, 24, 17, 'steel'), rect(6, 12, 24, 13.5, 'silver'),
      rect(10, 17, 19, 21, 'slate'),
      poly([[6, 26], [9.5, 21], [19.5, 21], [23, 26]], 'steel'),
      rect(5, 25, 24, 27, 'steel'),
    ],
    marks: [px(15, 2, 'white'), px(7, 12, 'white'), px(8, 12, 'white'), px(22, 3, 'orange'), px(23, 1, 'gold'), px(3, 9, 'gold')],
  },
  odd_shelf: {
    what: 'a claw holding a prize',
    field: 'pine',
    shape: 'arched',
    ops: [
      rect(13, 0, 15, 6, 'silver'), // the cable
      rect(9, 5, 19, 9.5, 'gold'), // the claw's body
      line([[10.5, 9], [5.5, 14.5], [8.5, 21]], 2.4, 'silver'),
      line([[17.5, 9], [22.5, 14.5], [19.5, 21]], 2.4, 'silver'),
      ell(14, 18.4, 5.6, 5.6, 'red'), // the prize ball
      poly([[14, 14.6], [15.2, 17.2], [18, 17.4], [15.9, 19.2], [16.5, 22], [14, 20.6], [11.5, 22], [12.1, 19.2], [10, 17.4], [12.8, 17.2]], 'butter'),
    ],
    marks: [px(11, 15, 'rose'), px(10, 6, 'butter'), px(11, 6, 'butter')],
  },
  parcel_counter: {
    what: 'a tied parcel with a bow',
    field: 'walnut',
    shape: 'pointed',
    ops: [
      // A box seen from above-front: a cream top, a sand front-left face, a tan right face.
      poly([[2, 12], [13, 8], [26, 11.5], [15, 15.5]], 'cream'),
      poly([[2, 12], [15, 15.5], [15, 27], [2, 23]], 'sand'),
      poly([[15, 15.5], [26, 11.5], [26, 22.5], [15, 27]], 'tan'),
      // The red string round it.
      line([[8.5, 13.6], [8.5, 25]], 1.6, 'red'),
      line([[20.5, 13.5], [20.5, 24.8]], 1.6, 'red'),
      line([[7.6, 10], [20.5, 13.5]], 1.4, 'red'),
      line([[19.4, 9.6], [8.5, 13.6]], 1.4, 'red'),
      // The bow on top.
      ell(10.2, 8.4, 3.4, 2.2, 'red', -15), ell(17.8, 8.4, 3.4, 2.2, 'red', 15), ell(14, 9.6, 1.6, 1.6, 'crimson'),
    ],
    marks: [px(9, 7, 'rose'), px(16, 7, 'rose')],
  },
  hook_kettle: {
    what: 'a kettle and a mug',
    field: 'navy',
    shape: 'round',
    ops: [
      // The kettle's bail handle first (the body covers its ends), then the spout, the body, the lid and its knob.
      line([[4.5, 12], [5.5, 5.5], [11, 3], [16.5, 5.5], [17.5, 12]], 1.6, 'sand'),
      poly([[17, 15], [22.5, 8], [24.5, 9.5], [19.5, 19]], 'silver'),
      ell(11, 17, 8.6, 7.2, 'silver', 0, 3),
      rect(6, 23.5, 16, 25, 'steel'),
      ell(11, 10.4, 5.4, 1.8, 'steel'),
      ell(11, 8.2, 1.6, 1.5, 'gold'),
      // The mug in front of it: a handle, the tankard with two bands, a head of foam.
      line([[25, 18.5], [27, 19.5], [27, 23], [25, 24]], 1.4, 'sand'),
      rect(18, 16.5, 25.5, 26, 'butter'),
      rect(18, 19, 25.5, 20, 'oak'),
      rect(18, 23.5, 25.5, 24.5, 'oak'),
      ell(21.7, 16, 4.4, 2.1, 'white'),
    ],
    marks: [px(7, 13, 'white'), px(8, 12, 'white'), px(7, 14, 'white'), px(19, 15, 'white'), px(24, 15, 'white')],
  },
  tinker_rack: {
    what: 'a hanging lantern',
    field: 'rust',
    shape: 'arched',
    ops: [
      ell(14, 2.6, 2.6, 2.4, 'steel'), ell(14, 2.6, 1.1, 1, null), // the ring
      poly([[7, 9], [14, 4], [21, 9]], 'steel'), // the hood
      rect(6, 8.5, 22, 10.5, 'steel'),
      rect(8, 10.5, 20, 21.5, 'gold'), // warm glass
      ell(14, 16.4, 3.2, 4.4, 'butter'), ell(14, 17.4, 1.5, 2.2, 'white'), // the flame
      rect(6, 10.5, 8, 21.5, 'steel'), rect(20, 10.5, 22, 21.5, 'steel'), rect(13.5, 10.5, 14.5, 12.5, 'steel'), // the cage
      rect(6, 21.5, 22, 23.5, 'steel'), rect(9, 23.5, 19, 25.5, 'steel'),
    ],
    marks: [px(9, 12, 'butter'), px(9, 13, 'butter'), px(14, 14, 'cream')],
  },
  bolt_bobbin: {
    what: 'a rolled rug hanging open',
    field: 'outline',
    shape: 'square',
    ops: [
      // The unrolled length hanging straight down from the roll: a red rug with a gold and a cream band, a cream fringe.
      rect(5, 11, 19, 24.5, 'red'),
      rect(5, 18, 19, 20.5, 'cream'), rect(5, 14, 19, 15, 'gold'),
      rect(5, 24.5, 19, 26.5, 'cream'),
      // The roll: a fat cylinder across the top, its big spiral end on the right.
      rect(3, 3, 20, 12, 'rose'),
      rect(3, 6.5, 20, 8, 'cream'),
      ell(21, 7.5, 4.6, 5.2, 'rose'),
      ell(21, 7.5, 3, 3.5, 'red'),
      ell(21, 7.5, 1.5, 1.8, 'rose'),
    ],
    marks: [px(7, 26, null), px(10, 26, null), px(13, 26, null), px(16, 26, null), px(5, 4, 'rose'), px(6, 4, 'rose')],
  },
};

/** Each fill's lighter partner (the upper-left edge) and darker partner (the lower-right edge): a top-left light. */
const LIGHT: Partial<Record<PaletteName, PaletteName>> = {
  sand: 'cream', tan: 'sand', oak: 'tan', walnut: 'oak', steel: 'silver', slate: 'steel', silver: 'white', red: 'rose', crimson: 'red',
  gold: 'butter', orange: 'gold', green: 'lime', lime: 'butter', sky: 'cyan', navy: 'sky', rose: 'skin', rust: 'clay',
};
const SHADE: Partial<Record<PaletteName, PaletteName>> = {
  cream: 'sand', sand: 'tan', tan: 'oak', oak: 'walnut', lime: 'green', green: 'forest', silver: 'steel', steel: 'slate', slate: 'dusk',
  red: 'crimson', gold: 'orange', orange: 'rust', butter: 'gold', white: 'silver', sky: 'navy', cyan: 'sky', rose: 'red', rust: 'walnut',
};

function inside(o: Op, x: number, y: number): boolean {
  switch (o.k) {
    case 'rect':
      return x >= o.x0 && x < o.x1 && y >= o.y0 && y < o.y1;
    case 'ell': {
      const t = ((o.a ?? 0) * Math.PI) / 180;
      const dx = x - o.cx;
      const dy = y - o.cy;
      const u = (dx * Math.cos(t) + dy * Math.sin(t)) / o.rx;
      const v = (-dx * Math.sin(t) + dy * Math.cos(t)) / o.ry;
      const p = o.p ?? 2;
      return Math.abs(u) ** 2 + Math.abs(v) ** p <= 1;
    }
    case 'poly': {
      let hit = false;
      const ps = o.pts;
      for (let i = 0, j = ps.length - 1; i < ps.length; j = i++) {
        const [xi, yi] = ps[i]!;
        const [xj, yj] = ps[j]!;
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    }
    case 'line': {
      for (let i = 1; i < o.pts.length; i++) {
        const [ax, ay] = o.pts[i - 1]!;
        const [bx, by] = o.pts[i]!;
        const l2 = (bx - ax) ** 2 + (by - ay) ** 2;
        const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l2));
        if ((x - ax - s * (bx - ax)) ** 2 + (y - ay - s * (by - ay)) ** 2 <= (o.w / 2) ** 2) return true;
      }
      return false;
    }
  }
}

const grid = (w: number, h: number): Fill[][] => Array.from({ length: h }, () => Array<Fill>(w).fill(null));

/** Paints ops into a w x h grid. */
function paint(g: Fill[][], ops: readonly Op[]): void {
  const h = g.length;
  const w = g[0]!.length;
  for (const o of ops) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(o, x + 0.5, y + 0.5)) g[y]![x] = o.c;
}

/** The top-left light: a pixel on the upper or left edge of its colour takes the lighter partner, one on the lower or right edge the darker. */
function light(g: Fill[][]): Fill[][] {
  const at = (x: number, y: number): Fill => g[y]?.[x] ?? null;
  return g.map((row, y) =>
    row.map((c, x) => {
      if (!c) return c;
      if (at(x + 1, y) !== c || at(x, y + 1) !== c) return SHADE[c] ?? c;
      if (at(x - 1, y) !== c || at(x, y - 1) !== c) return LIGHT[c] ?? c;
      return c;
    }),
  );
}

/** Adds a 1 px outline round every filled shape (4-neighbours that are empty). */
function outline(g: Fill[][]): Fill[][] {
  const out = g.map((r) => r.slice());
  for (let y = 0; y < g.length; y++)
    for (let x = 0; x < g[0]!.length; x++) {
      if (g[y]![x]) continue;
      if ([g[y - 1]?.[x], g[y + 1]?.[x], g[y]?.[x - 1], g[y]?.[x + 1]].some((v) => v)) out[y]![x] = 'outline';
    }
  return out;
}

/** The emblem alone: EMBLEM x EMBLEM, lit and outlined (null = see-through). */
export function emblemGrid(id: StallId): Fill[][] {
  const e = STALL_EMBLEMS[id];
  const g = grid(EMBLEM, EMBLEM);
  paint(g, e.ops);
  const lit = outline(light(g));
  if (e.marks) paint(lit, e.marks);
  return lit;
}

/** The small two-sided sign of a stall and the same board on its roof: BADGE_W x BADGE_H art pixels. */
export const BADGE_W = 36;
export const BADGE_H = 40;

/** Is pixel (x, y) inside the board's shape? */
function inBadge(shape: BoardShape, x: number, y: number): boolean {
  const half = BADGE_W / 2;
  const cx = Math.abs(x + 0.5 - half);
  const cy = y + 0.5;
  switch (shape) {
    case 'round':
      return (cx / half) ** 2 + ((cy - BADGE_H / 2) / (BADGE_H / 2)) ** 2 <= 1;
    case 'arched':
      return cy >= half || cx ** 2 + (half - cy) ** 2 <= half ** 2;
    case 'pointed': {
      const from = BADGE_H - half;
      return cy <= from || cx <= half - (cy - from);
    }
    case 'square': {
      const cut = 5; // sawn corners
      return half - cx + Math.min(cy, BADGE_H - cy) >= cut;
    }
  }
}

/**
 * A stall's sign: BADGE_H rows x BADGE_W palette names (null = see-through): a 1 px outline, a wood rim and plain boards painted in the
 * stall's awning colour, with the seams between them. Nothing is drawn on it. `closed` = a covered stall: grey boards. The iron arm is a real
 * piece of the booth (stallBooths3d.ts).
 */
export function stallBadge(id: StallId, awning: PaletteName, closed = false): Fill[][] {
  const { shape } = STALL_EMBLEMS[id];
  const field: PaletteName = closed ? 'steel' : awning;
  const seam: PaletteName = SHADE[field] ?? 'night';
  const g = grid(BADGE_W, BADGE_H);
  const depth: number[][] = g.map((row, y) => row.map((_, x) => (inBadge(shape, x, y) ? 99 : 0)));
  for (let pass = 1; pass < 5; pass++)
    for (let y = 0; y < BADGE_H; y++)
      for (let x = 0; x < BADGE_W; x++) {
        if (depth[y]![x]! < pass) continue;
        let edge = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((depth[y + dy]?.[x + dx] ?? 0) < pass) edge = true;
        if (edge) depth[y]![x] = pass;
      }
  for (let y = 0; y < BADGE_H; y++)
    for (let x = 0; x < BADGE_W; x++) {
      const d = depth[y]![x]!;
      if (d === 0) continue;
      const lit = x + y < (BADGE_W + BADGE_H) / 2;
      g[y]![x] = d === 1 ? 'outline' : d <= 3 ? (lit ? 'sand' : 'oak') : d === 4 && lit ? seam : y % 13 === 0 ? seam : field;
    }
  return g;
}
