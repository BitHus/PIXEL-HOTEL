// ORE NATURES (2 Jan, vault 'Diepte bos mijn crypte' idea 2; owner: every ore digs differently). Three ores answer your swing in their own way:
//   COPPER   keeps up with you: swing on at copper without a pause and every swing comes sooner (a STREAK). Another rock or a rest ends it.
//   SILVER   points the way: a broken silver node shows the nearest vein you have not seen yet (information only, nothing is paid).
//   COBALT   hisses: a broken cobalt node lets gas out, the gas of rockFinds.ts (GAS_TELL_MS to step back, then GAS_DAMAGE in GAS_RADIUS_PX).
// Cave floors only. No new block or item, no saved shape: `player.copper` and `run.plainOre` are loose fields of the run. Pure.

import { COPPER_STREAK_KEEP_MS, COPPER_STREAK_MAX, COPPER_STREAK_STEP, GAS_TELL_MS, ORE_NATURES_ENABLED } from '../config.ts';
import type { MineBlockId } from './mineBlocks.ts';
import { floorVeins } from './mineTally.ts';
import type { DungeonRun } from './run.ts';

/** Ores have their nature on this visit (the kill switch, a cave floor, and not a visit started without them). */
export const naturesOn = (r: Pick<DungeonRun, 'dig' | 'plainOre'>): boolean => ORE_NATURES_ENABLED && r.dig?.cave === true && r.plainOre !== true;

/** The pickaxe's cooldown x this at a streak (1 = no streak). */
export const copperPace = (streak = 0): number => 1 - COPPER_STREAK_STEP * Math.max(0, Math.min(COPPER_STREAK_MAX, streak));

/** One swing on `kind` at `now`: the streak it lands at (0 = a first swing, or not copper). Writes player.copper. */
export function copperSwing(r: DungeonRun, kind: MineBlockId, now: number): number {
  const p = r.player;
  if (kind !== 'copper' || !naturesOn(r)) {
    delete p.copper;
    return 0;
  }
  const streak = p.copper && now <= p.copper.until ? Math.min(COPPER_STREAK_MAX, p.copper.n + 1) : 0;
  p.copper = { n: streak, until: now + COPPER_STREAK_KEEP_MS };
  return streak;
}

/** A node broke: cobalt lets its gas out. */
export function cobaltOnBreak(r: DungeonRun, cell: number, kind: MineBlockId, now: number): void {
  if (kind !== 'cobalt' || !naturesOn(r)) return;
  const { cols } = r.map;
  const d = r.dig!;
  d.hazards = [...d.hazards, { c: cell % cols, r: Math.floor(cell / cols), kind: 'gas', state: 'cracking', crackMs: GAS_TELL_MS }];
  r.events.push({ t: 'gas_hiss', cell, at: now + GAS_TELL_MS, ore: true });
}

export interface SilverSign {
  /** The nodes of the vein it points at. */
  vein: number[];
  /** The cells of the shortest way there (through loose rock too), the silver's own cell and the vein left out. */
  path: number[];
}

/** Where the silver just broken on `from` points: the nearest vein without a seen node, else the nearest other vein; null = none left. The rest of
 *  the silver's own vein never counts, nor ore your pickaxe cannot break. */
export function silverPoints(r: DungeonRun, from: number, seen: ReadonlySet<number>): SilverSign | null {
  const d = r.dig;
  if (!d || !naturesOn(r)) return null;
  const { cols } = r.map;
  const size = d.kinds.length;
  const sides = (cell: number): number[] =>
    [cell % cols > 0 ? cell - 1 : -1, cell % cols < cols - 1 ? cell + 1 : -1, cell - cols, cell + cols].filter((n) => n >= 0 && n < size);
  const veinOf = new Map<number, number[]>();
  for (const v of floorVeins(d.kinds, cols, r.player.minesMithril)) for (const c of v) veinOf.set(c, v);
  const own = new Set(sides(from).flatMap((c) => (d.kinds[c] === 'silver' ? [veinOf.get(c)] : [])));
  const back = new Map<number, number>([[from, from]]);
  const queue = [from];
  let fallback = -1;
  let goal = -1;
  for (let i = 0; i < queue.length && goal < 0; i++) {
    const cell = queue[i]!;
    const vein = veinOf.get(cell);
    if (vein && !own.has(vein)) {
      if (!vein.some((c) => seen.has(c))) goal = cell;
      else if (fallback < 0) fallback = cell;
    }
    for (const n of sides(cell)) {
      if (back.has(n) || d.kinds[n] === 'bedrock') continue;
      back.set(n, cell);
      queue.push(n);
    }
  }
  const end = goal >= 0 ? goal : fallback;
  if (end < 0) return null;
  const vein = veinOf.get(end)!;
  const path: number[] = [];
  for (let c = back.get(end)!; c !== from; c = back.get(c)!) if (!vein.includes(c)) path.unshift(c);
  return { vein, path };
}
