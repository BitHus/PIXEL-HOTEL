// RT3 TODAY'S SEAM (docs/RESEARCH-RETURN-D2D7-7DEC.md RT3). Pure: the day is passed in (utcDay of the time), no clock, no Math.random.
// - Each UTC day names ONE depth (MINE_SEAM_DEPTHS) and ONE rarer ore (MINE_SEAM_KINDS that may appear there) from the day number only,
//   so every player gets the same seam.
// - A cave visit started that day carries the seam (DungeonRun.seam); on that depth caveGen lays one extra connected vein of the ore
//   (MINE_SEAM_NODES_MIN..MAX nodes) OUT OF the floor's ore budget: the same ore count per floor, the value shifted to the rarer ore.
//   Never gems or gold as a reward; missing a day loses nothing (no streak, nothing saved). Kill switch MINE_SEAM_ENABLED.

import { MINE_SEAM_DEPTHS, MINE_SEAM_ENABLED, MINE_SEAM_KINDS } from '../config/mine.ts';
import { utcDay } from '../realm/dailyFinds.ts';
import { seededRng } from '../rng.ts';
import type { MineBlockId } from './mineBlocks.ts';

export interface MineSeam {
  /** The UTC day it belongs to. */
  day: number;
  /** The depth whose cave floor holds the seam. */
  depth: number;
  /** The seam's ore block kind. */
  kind: MineBlockId;
}

/** The seam of a UTC day (null with the kill switch off). Same day = same seam for everyone. */
export function seamOfDay(day: number, enabled: boolean = MINE_SEAM_ENABLED): MineSeam | null {
  if (!enabled || MINE_SEAM_DEPTHS.length === 0) return null;
  const rng = seededRng((Math.imul(Math.floor(day) + 1, 0x9e3779b1) ^ 0x5ea3) >>> 0);
  rng();
  const depth = MINE_SEAM_DEPTHS[Math.floor(rng() * MINE_SEAM_DEPTHS.length)]!;
  const kinds = MINE_SEAM_KINDS.filter((k) => depth >= k.fromDepth);
  if (kinds.length === 0) return null;
  const kind = kinds[Math.floor(rng() * kinds.length)]!.kind;
  return { day: Math.floor(day), depth, kind };
}

/** The seam of the UTC day of a time (ms). */
export const seamAt = (at: number, enabled: boolean = MINE_SEAM_ENABLED): MineSeam | null => seamOfDay(utcDay(at), enabled);

const SEAM_NAMES: Partial<Record<MineBlockId, string>> = { iron: 'an iron', mithril: 'a mithril', coal: 'a coal', copper: 'a copper' };

/** The one line for the lift panel and the welcome-back card: "Today: a mithril seam at depth 6". */
export function seamLine(seam: MineSeam | null): string | null {
  if (!seam) return null;
  return `Today: ${SEAM_NAMES[seam.kind] ?? `a ${seam.kind}`} seam at depth ${seam.depth}`;
}
