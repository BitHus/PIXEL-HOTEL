// THE STALLS' SIGNS AND MAP PINS. A stall's sign is a PLAIN painted board (owner 24 Dec, hard rule: no logo, emblem or symbol on anything): its
// colour is the stall's awning colour and its shape (round, arched, pointed, square) tells two stalls of one colour apart; the words for it are in
// townWay.ts SIGN_WORDS. The pin on the town map (townMap3d.ts) is the same board, so the words of the way fit both. Pure pixel data (palette
// names, no THREE, no canvas): stalls3d.ts paints the boards into its ONE sign atlas. The stall's NAME stays in the stall panel, the town map label
// and the seller's nameplate.
import type { PaletteName, StallId } from '@pixel-hotel/shared';

type Fill = PaletteName | null; // null = see-through

export type BoardShape = 'arched' | 'round' | 'pointed' | 'square';

/** The shape of every stall's board (stalls.json ids). */
export const STALL_SIGNS: Record<StallId, BoardShape> = {
  seed_barrow: 'arched',
  plank_peg: 'round',
  hoop_stave: 'round',
  chip_chisel: 'square',
  loose_thread: 'square',
  square_anvil: 'pointed',
  odd_shelf: 'arched',
  parcel_counter: 'pointed',
  hook_kettle: 'round',
  tinker_rack: 'arched',
  bolt_bobbin: 'square',
};

/** Each paint's darker partner: the shadow the rim casts on it. */
const SHADE: Partial<Record<PaletteName, PaletteName>> = {
  cream: 'sand', sand: 'tan', tan: 'oak', oak: 'walnut', lime: 'green', green: 'forest', silver: 'steel', steel: 'slate', slate: 'dusk',
  red: 'crimson', gold: 'orange', orange: 'rust', butter: 'gold', white: 'silver', sky: 'navy', cyan: 'sky', rose: 'red', rust: 'walnut',
};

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
 * A stall's sign: BADGE_H rows x BADGE_W palette names (null = see-through): a 1 px outline, a wood rim (its shadow falls on the paint) and one plain field in the
 * stall's awning colour. Nothing is drawn on it, no stripes either. `closed` = a covered stall: grey. The iron arm is a real
 * piece of the booth (stallBooths3d.ts).
 */
export function stallBadge(id: StallId, awning: PaletteName, closed = false): Fill[][] {
  const shape = STALL_SIGNS[id];
  const field: PaletteName = closed ? 'steel' : awning;
  const shade: PaletteName = SHADE[field] ?? 'night';
  const g: Fill[][] = Array.from({ length: BADGE_H }, () => Array<Fill>(BADGE_W).fill(null));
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
      g[y]![x] = d === 1 ? 'outline' : d <= 3 ? (lit ? 'sand' : 'oak') : d === 4 && lit ? shade : field;
    }
  return g;
}
