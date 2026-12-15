// D26 TAVERN MOMENTS (ROADMAP D26, IDEAS-14DEC A12 + A8): the pure parts of the closing / opening moment and the tip jar. LOOK ONLY: no rule,
// no save, no money. CLOSING (the OPEN sign turns Closed): the light dims and, once the last guest is gone, the chairs go up on the tables.
// OPENING: the chairs come down and the candles light one by one. THE TIP JAR on the bar fills a step with every guest who left a tip this
// session (Mess.tip / gems on the 'coins' event: the same money the guests already pay) and rings empty when you close. Drawn by moments3d.ts.

/** The veil over the room while closed (0 = none; the HUD stays bright above it). */
export const CLOSED_VEIL = 0.24;
/** The big fires (hearth, oven) keep this share of their light while closed; candles go out. */
export const CLOSED_FIRE = 0.55;
/** A flame with a size up to this is a candle (kit fire sizes: candles 0.03..0.1, hearths 0.14..0.32). */
export const CANDLE_SIZE_MAX = 0.12;
/** Opening: the first candle lights after this (s), the next ones this far apart (s). Closing: they go out this far apart. */
export const LIGHT_DELAY_S = 0.35;
export const LIGHT_GAP_S = 0.22;
export const SNUFF_GAP_S = 0.08;
/** The veil fades in or out over this (s). */
export const VEIL_FADE_S = 1.2;
/** The jar is full after this many tips. */
export const JAR_FULL_TIPS = 12;
/** A chair goes up on a table whose edge is within this (px) of the chair's middle. */
export const CHAIR_TABLE_REACH_PX = 40;
/** At most this many chairs go up on one table. */
export const CHAIRS_PER_TABLE = 4;

/** A guest who finished left a tip (the perfect-pour / speed tip inside the coins, or a gem). */
export function isTip(mess: { tip?: number; gems: number }): boolean {
  return (mess.tip ?? 0) > 0 || mess.gems > 0;
}

/** How full the tip jar is (0..1, a whole step per tip). */
export function jarLevel(tips: number): number {
  if (!(tips > 0)) return 0;
  return Math.min(JAR_FULL_TIPS, Math.floor(tips)) / JAR_FULL_TIPS;
}

/** Chairs up: the sign says Closed, nobody is left in the tavern, you are not sitting and not building. */
export function chairsUp(s: { open: boolean; guests: number; seated: boolean; building: boolean }): boolean {
  return !s.open && s.guests === 0 && !s.seated && !s.building;
}

/**
 * How many candles burn `elapsedS` after the sign turned (candles light in their order and go out in reverse). Opening: none until
 * LIGHT_DELAY_S, then one more every LIGHT_GAP_S. Closing: one fewer every SNUFF_GAP_S. Reduced motion: all at once.
 */
export function candlesLit(n: number, open: boolean, elapsedS: number, reduced: boolean): number {
  if (n <= 0) return 0;
  if (reduced) return open ? n : 0;
  const e = Math.max(0, elapsedS);
  if (open) return e < LIGHT_DELAY_S ? 0 : Math.min(n, Math.floor((e - LIGHT_DELAY_S) / LIGHT_GAP_S) + 1);
  return Math.max(0, n - (Math.floor(e / SNUFF_GAP_S) + 1));
}

/** The order the candles light in: nearest to `from` (the bar) first; ties by x then y (stable). Returns indexes into `spots`. */
export function candleOrder(spots: readonly { x: number; y: number }[], from: { x: number; y: number }): number[] {
  return spots
    .map((p, i) => ({ i, d: Math.hypot(p.x - from.x, p.y - from.y), x: p.x, y: p.y }))
    .sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y)
    .map((o) => o.i);
}

/** The veil's opacity eased toward its goal (closed = CLOSED_VEIL, open = 0). Reduced motion: at once. */
export function veilStep(now: number, open: boolean, dtS: number, reduced: boolean): number {
  const goal = open ? 0 : CLOSED_VEIL;
  if (reduced) return goal;
  const step = (CLOSED_VEIL / VEIL_FADE_S) * Math.max(0, dtS);
  return now < goal ? Math.min(goal, now + step) : Math.max(goal, now - step);
}

export interface ChairSpot {
  chairUid: number;
  tableUid: number;
  /** Where the upturned chair stands on the table (world px). */
  x: number;
  y: number;
  /** The yaw its backrest points along (outward, away from the table's middle; models face +z at 0). */
  yaw: number;
}

/**
 * Which chairs go up on which tables: each chair to the nearest table whose edge is within CHAIR_TABLE_REACH_PX of its middle, at most
 * CHAIRS_PER_TABLE a table, set on the table's top between its middle and the chair's side (half way out), never two on the same spot
 * (a later one slides along the edge). Tables and chairs are rectangles in world px (x, y = middle; w, d = size).
 */
export function chairSpots(
  chairs: readonly { uid: number; x: number; y: number }[],
  tables: readonly { uid: number; x: number; y: number; w: number; d: number }[],
): ChairSpot[] {
  const out: ChairSpot[] = [];
  const per = new Map<number, number>();
  for (const c of [...chairs].sort((a, b) => a.uid - b.uid)) {
    let best: (typeof tables)[number] | null = null;
    let bestD = Infinity;
    for (const t of tables) {
      if ((per.get(t.uid) ?? 0) >= CHAIRS_PER_TABLE) continue;
      const dx = Math.max(0, Math.abs(c.x - t.x) - t.w / 2);
      const dy = Math.max(0, Math.abs(c.y - t.y) - t.d / 2);
      const d = Math.hypot(dx, dy);
      if (d <= CHAIR_TABLE_REACH_PX && d < bestD) {
        bestD = d;
        best = t;
      }
    }
    if (!best) continue;
    per.set(best.uid, (per.get(best.uid) ?? 0) + 1);
    let ox = c.x - best.x;
    let oy = c.y - best.y;
    const len = Math.hypot(ox, oy) || 1;
    ox /= len;
    oy /= len;
    const reach = Math.min(best.w, best.d) / 4;
    let x = best.x + ox * reach;
    let y = best.y + oy * reach;
    // Two chairs on one side: slide along the edge (perpendicular to the way out), inside the table.
    for (let k = 1; k <= 3 && out.some((s) => s.tableUid === best!.uid && Math.hypot(s.x - x, s.y - y) < 10); k++) {
      const side = k % 2 === 1 ? 1 : -1;
      x = best.x + ox * reach - oy * side * Math.min(best.w, best.d) * 0.25 * Math.ceil(k / 2);
      y = best.y + oy * reach + ox * side * Math.min(best.w, best.d) * 0.25 * Math.ceil(k / 2);
    }
    x = Math.max(best.x - best.w / 2 + 6, Math.min(best.x + best.w / 2 - 6, x));
    y = Math.max(best.y - best.d / 2 + 6, Math.min(best.y + best.d / 2 - 6, y));
    out.push({ chairUid: c.uid, tableUid: best.uid, x, y, yaw: Math.atan2(ox, oy) });
  }
  return out;
}
