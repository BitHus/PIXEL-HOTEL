// THE MINE'S INSECTS (SAVE 86, owner 29 Dec: 'catch them with a net, a catch book like fish, jars in the tavern'): shared/data/mineBugs.json, plain
// data. Every insect is a real bag item (materials.ts, group 'material'); the rules of where they sit and how they are caught: dungeon/mineBugs.ts.
// Player.seen[id] counts the ones caught, as for fish; the Book shows them on their own page, so no old tab's percentage moves.
import bugData from '../data/mineBugs.json';
import type { Icon } from './icons.ts';
import type { Rank } from './types.ts';

export type BugId =
  | 'stone_woodlouse' | 'mushroom_caterpillar' | 'ember_firefly' | 'cave_spider' | 'lantern_worm' | 'moon_moth' | 'glow_beetle' | 'crystal_snail' | 'frost_cricket' | 'golden_scarab';
/** still: sits, creeps a little. shy: bolts when you run at it. fly: circles, lands, circles. burrow: under the floor and up. lead: walks to rich ore. */
export type BugMove = 'still' | 'shy' | 'fly' | 'burrow' | 'lead';

export interface BugType {
  id: BugId;
  name: string;
  rank: Rank;
  baseValue: number;
  color: number;
  icon: Icon;
  /** The depths it lives at, and how often among the insects there (0 = only by its own rule). */
  from: number;
  to: number;
  weight: number;
  move: BugMove;
  xp: number;
  /** The Book's two lines: where to look, and how to get it. */
  home: string;
  tip: string;
}

export const BUG_TYPES = bugData as unknown as readonly BugType[];
const BY_ID = new Map<string, BugType>(BUG_TYPES.map((b) => [b.id, b]));
export const getBug = (id: BugId): BugType => BY_ID.get(id)!;
export const isBugId = (id: string): id is BugId => BY_ID.has(id);

export interface BugPageRow {
  bug: BugType;
  /** Caught so far (0 = not yet: the page shows a dark shape and where to look). */
  count: number;
  firstSeenAt: number | null;
}

/** The Book's insect page: every insect in depth order with how many were caught. */
export function bugPage(seen: Readonly<Record<string, { count: number; firstSeenAt: number } | undefined>>): { rows: BugPageRow[]; found: number; total: number } {
  const rows = BUG_TYPES.map((bug) => ({ bug, count: seen[bug.id]?.count ?? 0, firstSeenAt: seen[bug.id]?.firstSeenAt ?? null }));
  return { rows, found: rows.filter((r) => r.firstSeenAt !== null).length, total: rows.length };
}
