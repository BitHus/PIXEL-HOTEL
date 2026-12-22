// BIG-TOWN-0 STALL SIGNS (owner 18 Dec: "the small icons above the stalls are really ugly, and the whole board too"): every castle square
// stall wears a HANGING SHOP SIGN: an iron post standing on the awning's front beam, an arm with a scroll curl and a brace, two chains,
// and a shaped wooden board (arch, round, shield or notched corners) with a light-and-dark wood frame, a painted pinstripe in the stall's
// awning colour, a dark field of the stall's hue and a big painted trade EMBLEM (a seed sack, a chair, a barrel, stone blocks, needle and
// thread, an anvil and hammer, a claw prize, a parcel, a kettle and a mug, a lantern, a rolled rug). Light from the top-left: every shape
// gets a light upper-left edge, a dark lower-right edge and a 1 px dark warm outline. Pure pixel data (palette names, no THREE, no canvas):
// stalls3d.ts paints it into the ONE sign atlas as ONE plane per stall (the same count as before: no new triangles or draw calls).
// Original shapes. The stall's NAME stays in the stall panel, the town map label and the seller's nameplate.
import { paletteColor, type PaletteName, type StallId } from '@pixel-hotel/shared';

/** The sign is SIGN_W x SIGN_H art pixels (post, arm, chains and board); the board is BOARD x BOARD; the emblem box EMBLEM x EMBLEM. */
export const SIGN_W = 48;
export const SIGN_H = 56;
export const BOARD = 38;
const EMBLEM = 28;
/** The board's top-left in a sign whose post stands on the LEFT (a 'right' sign is the mirror image, the emblem is never mirrored). */
const BOARD_X = 8;
const BOARD_Y = 14;
/** Frame rings: 0 outline, 1-2 wood, 3-4 the painted band (22 Dec: 2 px, the stall's colour reads from the far camera), then the field.
 * The emblem box sits EMBLEM_IN inside the board. */
const EMBLEM_IN = 5;
const ARM_Y = 6;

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

export type BoardShape = 'arch' | 'round' | 'shield' | 'notch';

export interface StallEmblem {
  /** What the picture shows (the sheet caption, an aria hint). */
  what: string;
  /** The board's field: the stall's AWNING colour where that is dark enough, else the dark shade of the same hue (22 Dec, R21-LOOK-W5:
   * roof, sign and counter cloth say one colour); a light emblem on it passes the grayscale test. */
  field: PaletteName;
  /** The painted band round the field when the field itself IS the awning colour (a band in the same colour would not show). */
  ring?: PaletteName;
  /** The board's outline shape and the side its iron post stands on. */
  shape: BoardShape;
  post: 'left' | 'right';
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
    shape: 'arch',
    post: 'left',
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
    ring: 'red',
    shape: 'round',
    post: 'right',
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
    shape: 'notch',
    post: 'left',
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
    shape: 'round',
    post: 'right',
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
    ring: 'orchid',
    shape: 'notch',
    post: 'left',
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
    ring: 'steel',
    shape: 'shield',
    post: 'right',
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
    shape: 'arch',
    post: 'left',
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
    shape: 'round',
    post: 'right',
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
    shape: 'shield',
    post: 'left',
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
    ring: 'gold',
    shape: 'arch',
    post: 'right',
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
    shape: 'notch',
    post: 'left',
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

/** A closed ('Setting up') stall: the same emblem in greys on a dim field. */
const CLOSED_LIGHT: readonly PaletteName[] = ['white', 'cream', 'butter', 'silver', 'sand', 'lime', 'gold', 'skin', 'rose', 'sky', 'cyan'];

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

/** Paints ops into a w x h grid (flip = sample the ops mirrored left-right). */
function paint(g: Fill[][], ops: readonly Op[], flip = false): void {
  const h = g.length;
  const w = g[0]!.length;
  for (const o of ops) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(o, flip ? w - x - 0.5 : x + 0.5, y + 0.5)) g[y]![x] = o.c;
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

/** Is board pixel (x, y) (0..BOARD-1) inside the board's shape? */
function inBoard(shape: BoardShape, x: number, y: number): boolean {
  const cx = x + 0.5 - BOARD / 2;
  const cy = y + 0.5;
  const half = BOARD / 2;
  const corner = (r: number): boolean => {
    const dx = Math.max(0, Math.abs(cx) - (half - r));
    const dyTop = Math.max(0, r - cy);
    const dyBot = Math.max(0, cy - (BOARD - r));
    const dy = Math.max(dyTop, dyBot);
    return dx * dx + dy * dy <= r * r;
  };
  switch (shape) {
    case 'round':
      return corner(6);
    case 'arch': {
      const top = 9;
      if (cy < top) return (cx / half) ** 2 + ((top - cy) / top) ** 2 <= 1;
      return corner(3);
    }
    case 'shield': {
      const start = BOARD - 12;
      if (cy > start) return (cx / half) ** 2 + ((cy - start) / 12) ** 2.4 <= 1;
      return corner(3);
    }
    case 'notch': {
      const r = 5;
      const dx = half - Math.abs(cx);
      const dy = Math.min(cy, BOARD - cy);
      return !(dx < r && dy < r && dx * dx + dy * dy < r * r);
    }
  }
}

/** The board: BOARD x BOARD, its frame rings (wood light top-left, dark bottom-right), the pinstripe and the field. */
function boardGrid(shape: BoardShape, field: PaletteName, ring: PaletteName): Fill[][] {
  const g = grid(BOARD, BOARD);
  const mask = g.map((row, y) => row.map((_, x) => inBoard(shape, x, y)));
  // Chebyshev depth from the outside (so diagonals keep an even frame).
  const depth: number[][] = mask.map((row) => row.map((m) => (m ? 99 : 0)));
  for (let pass = 1; pass < 7; pass++)
    for (let y = 0; y < BOARD; y++)
      for (let x = 0; x < BOARD; x++) {
        if (depth[y]![x]! < pass) continue;
        let edge = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((depth[y + dy]?.[x + dx] ?? 0) < pass) edge = true;
        if (edge) depth[y]![x] = pass;
      }
  for (let y = 0; y < BOARD; y++)
    for (let x = 0; x < BOARD; x++) {
      const d = depth[y]![x]!;
      if (d === 0) continue;
      const lit = x + y < BOARD - 1; // the upper-left half of the frame catches the light
      if (d === 1) g[y]![x] = 'outline';
      else if (d === 2) g[y]![x] = lit ? 'sand' : 'oak';
      else if (d === 3) g[y]![x] = lit ? 'tan' : 'walnut';
      else if (d === 4 || d === 5) g[y]![x] = ring;
      else g[y]![x] = field;
    }
  // Two nail heads in the top frame where the chains hold.
  for (const x of [6, BOARD - 7]) {
    const y = [...Array(BOARD).keys()].find((yy) => depth[yy]![x]! >= 2) ?? 1;
    g[y]![x] = 'silver';
  }
  return g;
}

/** The ironwork (post, arm with a scroll curl, brace, finial) of a sign whose post stands on the LEFT; flip = the mirror image. */
const IRON: readonly Op[] = [
  rect(2, ARM_Y, 5, SIGN_H - 3, 'steel'), // the post
  rect(0.5, SIGN_H - 3, 7, SIGN_H - 1, 'slate'), // its foot on the awning beam
  rect(2, ARM_Y, 42, ARM_Y + 2.5, 'steel'), // the arm
  ell(43.4, ARM_Y + 1, 3, 3, 'steel'), ell(43.4, ARM_Y + 1, 1.3, 1.3, null), // the scroll curl
  line([[4, 19], [12, ARM_Y + 2]], 2, 'steel'), // the brace
  ell(3.5, 3, 2.2, 2.2, 'gold'), // a brass knob on top
];

/** One chain of 2 px links from the arm down to the board's nail. */
function chain(g: Fill[][], x: number, toY: number): void {
  for (let y = ARM_Y + 3; y < toY; y++) {
    const link = (y - ARM_Y) % 2 === 0;
    g[y]![x] = link ? 'silver' : 'steel';
    if (link) {
      if (g[y]![x - 1] === null) g[y]![x - 1] = 'outline';
      if (g[y]![x + 1] === null) g[y]![x + 1] = 'outline';
    }
  }
}

/** The board's centre x in sign pixels (the plane is shifted so the BOARD hangs over the stall's middle). */
export function signBoardCentre(id: StallId): number {
  const left = STALL_EMBLEMS[id].post === 'left';
  return left ? BOARD_X + BOARD / 2 : SIGN_W - BOARD_X - BOARD / 2;
}

/**
 * The whole hanging sign of a stall: SIGN_H rows x SIGN_W palette names (null = see-through). `ring` = the stall's awning colour (the
 * board's pinstripe). `closed` = a covered stall: a dim field, a grey pinstripe and the emblem in greys.
 */
export function stallSign(id: StallId, ring: PaletteName, closed = false): Fill[][] {
  const e = STALL_EMBLEMS[id];
  const flip = e.post === 'right';
  const s = grid(SIGN_W, SIGN_H);
  // Ironwork, lit and outlined on its own.
  const iron = grid(SIGN_W, SIGN_H);
  paint(iron, IRON, flip);
  outline(light(iron)).forEach((row, y) => row.forEach((c, x) => void (c && (s[y]![x] = c))));
  // The board over it.
  const bx = flip ? SIGN_W - BOARD_X - BOARD : BOARD_X;
  const board = boardGrid(e.shape, closed ? 'dusk' : e.field, closed ? 'steel' : (e.ring ?? ring));
  board.forEach((row, y) => row.forEach((c, x) => void (c && (s[BOARD_Y + y]![bx + x] = c))));
  // The emblem on the field only (a shaped board's edge is never painted over).
  const field = closed ? 'dusk' : e.field;
  emblemGrid(id).forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c) return;
      const by = EMBLEM_IN + y;
      const bxx = EMBLEM_IN + x;
      if (board[by]?.[bxx] !== field) return;
      s[BOARD_Y + by]![bx + bxx] = closed && c !== 'outline' ? (CLOSED_LIGHT.includes(c) ? 'silver' : 'steel') : c;
    }),
  );
  // The chains, over the arm's outline and down to the nails.
  for (const nx of [6, BOARD - 7]) chain(s, bx + nx, BOARD_Y + board.findIndex((row) => row[nx] === 'silver'));
  return s;
}

/** MARKET M1 (22 Dec): the SMALL two-sided stall sign and the awning's apron badge: a wooden shield of BADGE_W x BADGE_H art pixels. */
export const BADGE_W = 36;
export const BADGE_H = 40;
const BADGE_IN = 4;

const lum = (n: PaletteName): number => {
  const h = paletteColor(n);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The emblem alone in the cream family (the small sign and the apron badge: one paint for all eleven; the coloured emblem is the UI's). */
export function emblemCream(id: StallId): Fill[][] {
  return emblemGrid(id).map((row) => row.map((c) => (c === null || c === 'outline' ? c : lum(c) >= 0.5 ? 'cream' : lum(c) >= 0.25 ? 'sand' : 'tan')));
}

/** Is badge pixel (x, y) inside the shield (square shoulders, a round point)? */
function inBadge(x: number, y: number): boolean {
  const cx = x + 0.5 - BADGE_W / 2;
  const cy = y + 0.5;
  const half = BADGE_W / 2;
  const start = BADGE_H - 14;
  if (cy > start) return (Math.abs(cx) / half) ** 2.2 + ((cy - start) / 14) ** 2.2 <= 1;
  const dx = Math.max(0, Math.abs(cx) - (half - 3));
  const dy = Math.max(0, 3 - cy);
  return dx * dx + dy * dy <= 9;
}

/**
 * The small sign of a stall: BADGE_H rows x BADGE_W palette names (null = see-through): a 1 px outline, a wood rim, a band in the stall's
 * awning colour, the field (the awning colour where it is dark enough, else its dark shade) and the emblem in cream. `closed` = a covered
 * stall: a dim field, a grey band, the emblem in greys. No post, no chains: the iron arm is a real piece of the booth (stallBooths3d.ts).
 */
export function stallBadge(id: StallId, ring: PaletteName, closed = false): Fill[][] {
  const e = STALL_EMBLEMS[id];
  const field: PaletteName = closed ? 'dusk' : e.field;
  const band: PaletteName = closed ? 'steel' : (e.ring ?? ring);
  const g = grid(BADGE_W, BADGE_H);
  const depth: number[][] = g.map((row, y) => row.map((_, x) => (inBadge(x, y) ? 99 : 0)));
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
      g[y]![x] = d === 1 ? 'outline' : d === 2 ? (x + y < BADGE_W - 1 ? 'sand' : 'oak') : d <= 4 ? band : field;
    }
  emblemCream(id).forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c || g[BADGE_IN + 1 + y]?.[BADGE_IN + x] !== field) return;
      g[BADGE_IN + 1 + y]![BADGE_IN + x] = closed && c !== 'outline' ? (c === 'cream' ? 'silver' : 'steel') : c;
    }),
  );
  return g;
}
