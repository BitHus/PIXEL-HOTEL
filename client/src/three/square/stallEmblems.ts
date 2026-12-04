// CS STALL EMBLEMS (owner 4 Dec): the castle square stall signs show a TRADE EMBLEM instead of the stall's name, because a picture reads
// from the far camera where words do not. Each emblem is a bold 1-2 colour silhouette on a 32 x 32 plaque (dark outline, a ring in the
// stall's awning colour, a walnut frame, a dark field of the stall's hue). Pure pixel data (palette names, no THREE, no canvas): stalls3d.ts
// paints it into the ONE sign atlas (no new draw call, no new triangles), the contact sheet tool reads the same data. The stall's NAME stays
// in the stall panel title, the town map label and the seller's nameplate. Original shapes.
import type { PaletteName, StallId } from '@pixel-hotel/shared';

/** The plaque is PLAQUE x PLAQUE art pixels; the emblem box (EMBLEM x EMBLEM) sits at EMBLEM_AT inside the field. */
export const PLAQUE = 32;
const EMBLEM = 24;
const EMBLEM_AT = 4;

type Fill = PaletteName | null; // null = erase (a hole)
type Op =
  | { k: 'rect'; x0: number; y0: number; x1: number; y1: number; c: Fill }
  | { k: 'ell'; cx: number; cy: number; rx: number; ry: number; a?: number; p?: number; c: Fill }
  | { k: 'poly'; pts: readonly (readonly [number, number])[]; c: Fill }
  | { k: 'line'; pts: readonly (readonly [number, number])[]; w: number; c: Fill };

const rect = (x0: number, y0: number, x1: number, y1: number, c: Fill): Op => ({ k: 'rect', x0, y0, x1, y1, c });
/** An ellipse; `a` = turn in degrees (screen: y down), `p` = 2 round, 4 = a fat barrel-like squircle. */
const ell = (cx: number, cy: number, rx: number, ry: number, c: Fill, a = 0, p = 2): Op => ({ k: 'ell', cx, cy, rx, ry, a, p, c });
const poly = (pts: [number, number][], c: Fill): Op => ({ k: 'poly', pts, c });
const line = (pts: [number, number][], w: number, c: Fill): Op => ({ k: 'line', pts, w, c });

export interface StallEmblem {
  /** What the picture shows (the sheet caption, an aria hint). */
  what: string;
  /** The plaque's field: a dark shade of the stall's hue (a light emblem on it passes the grayscale test). */
  field: PaletteName;
  ops: readonly Op[];
}

/** The emblem of every stall (stalls.json ids). Coordinates in the 24 x 24 emblem box, half-open rects, pixel centres at +0.5. */
export const STALL_EMBLEMS: Record<StallId, StallEmblem> = {
  seed_barrow: {
    what: 'a seedling',
    field: 'forest',
    ops: [ell(12, 20.5, 9, 3.2, 'tan'), rect(11, 8, 13, 19, 'lime'), ell(6.5, 9.5, 6, 3.2, 'lime', -32), ell(17.5, 6.5, 6.2, 3.3, 'lime', 34)],
  },
  plank_peg: {
    what: 'a chair',
    field: 'crimson',
    ops: [
      // Seen from the front: two back posts and a top rail with one slat, the seat with a cushion, four square legs.
      rect(5, 1, 8, 13, 'sand'), rect(16, 1, 19, 13, 'sand'), rect(4, 1, 20, 4, 'sand'), rect(11, 4, 13, 12, 'sand'),
      rect(3, 12, 21, 16, 'sand'), rect(4, 11, 20, 14, 'cream'),
      rect(3, 16, 6, 23, 'sand'), rect(18, 16, 21, 23, 'sand'), rect(7, 16, 9, 21, 'tan'), rect(15, 16, 17, 21, 'tan'),
    ],
  },
  hoop_stave: {
    what: 'a barrel',
    field: 'rust',
    ops: [
      ell(12, 12, 9, 10.6, 'sand', 0, 4),
      rect(2, 5, 22, 7, 'walnut'), rect(2, 16, 22, 18, 'walnut'), // the hoops
      rect(8, 2, 9, 5, 'tan'), rect(15, 2, 16, 5, 'tan'), rect(8, 7, 9, 16, 'tan'), rect(15, 7, 16, 16, 'tan'), rect(8, 18, 9, 22, 'tan'), rect(15, 18, 16, 22, 'tan'),
    ],
  },
  chip_chisel: {
    what: 'stacked stone blocks',
    field: 'dusk',
    ops: [
      rect(1, 13, 11, 23, 'silver'), rect(1, 13, 11, 16, 'white'),
      rect(12, 13, 22, 23, 'silver'), rect(12, 13, 22, 16, 'white'),
      rect(6.5, 2, 16.5, 12, 'silver'), rect(6.5, 2, 16.5, 5, 'white'),
    ],
  },
  loose_thread: {
    what: 'a feathered hat',
    field: 'plum',
    ops: [
      // A straight-sided crown (a round one with the feather read as a roast leg at 24 px), a flat wide brim, an upright feather.
      line([[16.5, 13], [19.5, 1.5]], 1.6, 'cream'), ell(19.2, 5.5, 2, 4.6, 'cream', 14),
      rect(6, 5, 17, 17, 'sand'), rect(7, 4, 16, 5, 'sand'),
      ell(11.5, 18, 11.3, 2.7, 'sand'),
      rect(6, 12, 17, 15, 'red'),
    ],
  },
  square_anvil: {
    what: 'an anvil',
    field: 'night',
    ops: [
      poly([[0.5, 6], [6, 6], [6, 10], [3.5, 9]], 'steel'), // the horn
      rect(5, 5, 22, 10, 'steel'), rect(5, 5, 22, 7, 'silver'),
      rect(9, 10, 17, 15, 'steel'),
      poly([[5, 21], [8, 15], [18, 15], [21, 21]], 'steel'),
      rect(4, 20, 22, 23, 'steel'),
    ],
  },
  odd_shelf: {
    what: 'a claw grabber with a prize',
    field: 'pine',
    ops: [
      rect(11, 0, 13, 6, 'silver'),
      rect(7, 5, 17, 9, 'gold'),
      line([[9, 9], [4.5, 14], [7.5, 20]], 2.4, 'silver'),
      line([[15, 9], [19.5, 14], [16.5, 20]], 2.4, 'silver'),
      ell(12, 17.5, 3.6, 3.6, 'red'),
    ],
  },
  parcel_counter: {
    what: 'a tied parcel',
    field: 'walnut',
    ops: [
      rect(2, 9, 22, 22, 'sand'), rect(2, 9, 22, 12, 'cream'),
      rect(11, 9, 13, 22, 'red'), rect(2, 14, 22, 16, 'red'),
      ell(8.5, 5.5, 3.2, 2.6, 'red'), ell(15.5, 5.5, 3.2, 2.6, 'red'), rect(10, 5, 14, 9, 'red'),
      rect(8, 5, 10, 6, null), rect(14, 5, 16, 6, null),
    ],
  },
  hook_kettle: {
    what: 'a foaming tankard',
    field: 'navy',
    ops: [
      rect(15, 9, 21, 19, 'sand'), rect(15, 11, 19, 17, null), // the handle (a hole inside)
      rect(3, 8, 16, 22, 'sand'),
      rect(3, 11, 16, 12, 'oak'), rect(3, 18, 16, 19, 'oak'), // the hoops
      ell(9.5, 6.5, 7.4, 3.2, 'cream'), ell(4.5, 7.6, 2.4, 2.4, 'cream'), ell(14, 6, 2.6, 2.8, 'cream'), ell(9, 3.6, 3, 2.2, 'cream'),
    ],
  },
  tinker_rack: {
    what: 'a hanging lantern',
    field: 'outline',
    ops: [
      ell(12, 2.4, 2.4, 2.2, 'steel'), ell(12, 2.4, 1, 0.9, null),
      poly([[6, 8], [12, 3.6], [18, 8]], 'steel'), rect(5, 7, 19, 9, 'steel'),
      rect(7, 9, 17, 19, 'gold'),
      ell(12, 14.5, 2.3, 3.6, 'butter'), ell(12, 15.5, 1, 1.6, 'white'),
      rect(5, 9, 7, 19, 'steel'), rect(17, 9, 19, 19, 'steel'),
      rect(5, 19, 19, 21, 'steel'), rect(8, 21, 16, 23, 'steel'),
    ],
  },
  bolt_bobbin: {
    what: 'a hanging banner',
    field: 'orchid',
    ops: [
      poly([[5, 4], [19, 4], [19, 22.5], [12, 17], [5, 22.5]], 'cream'),
      poly([[12, 7], [15.5, 10.5], [12, 14], [8.5, 10.5]], 'red'),
      rect(1, 2, 23, 4.5, 'sand'),
    ],
  },
};

/** Each fill's darker partner for the lower-right edge (a top-left light). */
const SHADE: Partial<Record<PaletteName, PaletteName>> = {
  cream: 'sand', sand: 'tan', tan: 'oak', lime: 'green', silver: 'steel', steel: 'slate', red: 'crimson', gold: 'orange',
  butter: 'gold', white: 'silver', oak: 'walnut',
};

/** A closed ('Setting up') stall: the same emblem in greys on a dim field (light fills silver, their shades and the rest steel). */
const CLOSED_LIGHT: readonly PaletteName[] = ['white', 'cream', 'butter', 'silver', 'sand', 'lime', 'gold'];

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

/** The emblem alone: EMBLEM x EMBLEM, null = see-through (rows of columns: grid[y][x]). */
function emblemGrid(e: StallEmblem): Fill[][] {
  const g: Fill[][] = Array.from({ length: EMBLEM }, () => Array<Fill>(EMBLEM).fill(null));
  for (const o of e.ops) {
    for (let y = 0; y < EMBLEM; y++) for (let x = 0; x < EMBLEM; x++) if (inside(o, x + 0.5, y + 0.5)) g[y]![x] = o.c;
  }
  // Shade the lower-right edge of every shape (a pixel whose right or lower neighbour is empty or another colour group's outline).
  const out = g.map((r) => r.slice());
  for (let y = 0; y < EMBLEM; y++) {
    for (let x = 0; x < EMBLEM; x++) {
      const c = g[y]![x];
      if (!c) continue;
      const below = y + 1 < EMBLEM ? g[y + 1]![x] : null;
      const right = x + 1 < EMBLEM ? g[y]![x + 1] : null;
      if ((below === null || right === null) && SHADE[c]) out[y]![x] = SHADE[c]!;
    }
  }
  return out;
}

/**
 * The whole plaque of a stall: PLAQUE x PLAQUE palette names (null = cut away: the rounded corners). `ring` = the stall's awning colour.
 * `closed` = a covered stall (greys). The emblem gets a 1 px dark outline all round, so it reads on any field.
 */
export function stallPlaque(id: StallId, ring: PaletteName, closed = false): Fill[][] {
  const e = STALL_EMBLEMS[id];
  const N = PLAQUE;
  const p: Fill[][] = Array.from({ length: N }, () => Array<Fill>(N).fill(null));
  const field: PaletteName = closed ? 'dusk' : e.field;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const d = Math.min(x, y, N - 1 - x, N - 1 - y); // ring depth
      const corner = Math.min(x, N - 1 - x) + Math.min(y, N - 1 - y); // 0 at a corner pixel
      if (corner < 2) continue; // rounded corners: cut
      if (d === 0 || corner === 2) p[y]![x] = 'outline';
      else if (d === 1 || corner === 3) p[y]![x] = closed ? 'steel' : ring;
      else if (d === 2) p[y]![x] = x === 2 || y === 2 ? 'oak' : 'walnut';
      else p[y]![x] = field;
    }
  }
  const g = emblemGrid(e);
  for (let y = 0; y < EMBLEM; y++) {
    for (let x = 0; x < EMBLEM; x++) {
      let c = g[y]![x];
      if (!c) continue;
      if (closed) c = CLOSED_LIGHT.includes(c) ? 'silver' : 'steel';
      p[y + EMBLEM_AT]![x + EMBLEM_AT] = c;
    }
  }
  // The 1 px outline round the emblem (4-neighbours of an emblem pixel that are field).
  for (let y = 0; y < EMBLEM; y++) {
    for (let x = 0; x < EMBLEM; x++) {
      if (g[y]![x]) continue;
      const n = [g[y - 1]?.[x], g[y + 1]?.[x], g[y]?.[x - 1], g[y]?.[x + 1]];
      if (n.some((v) => v)) p[y + EMBLEM_AT]![x + EMBLEM_AT] = 'outline';
    }
  }
  // Emblem pixels on the box edge still need an outline outside the box (the field ring round the 24 box).
  for (let y = -1; y <= EMBLEM; y++) {
    for (let x = -1; x <= EMBLEM; x++) {
      if (x >= 0 && y >= 0 && x < EMBLEM && y < EMBLEM) continue;
      const n = [g[y - 1]?.[x], g[y + 1]?.[x], g[y]?.[x - 1], g[y]?.[x + 1]];
      if (n.some((v) => v)) p[y + EMBLEM_AT]![x + EMBLEM_AT] = 'outline';
    }
  }
  return p;
}
