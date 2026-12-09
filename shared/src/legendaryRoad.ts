// LR1 THE LEGENDARY ROAD (owner 9 Dec, docs/PLAN-LEGENDARY-SPLICE.md): the Book's goal page. Two legendary BLOCKS (Hearthstar, Moonwell) sit
// five splice steps above the basic seeds, always TWO seeds a step (data shared/data/legendaryRoad.json; the steps are guarded against the
// real splice rule in legendaryRoad.test.ts). Pure derive from the save's seen list and found recipes: no new save field.
//   goal   = a legendary seed not made yet: a gold silhouette, "???" (always shown, so the player knows there is a top).
//   hidden = "?": neither parent seen yet.
//   hinted = one parent seen: the silhouette and the one-line clue (steps without a clue show the silhouette only).
//   found  = the recipe was made (splicesFound) or its seed / block was seen: the name and the pair.

import roadData from '../data/legendaryRoad.json';
import { getMaterialType } from './materials.ts';
import { pairKey } from './spliceData.ts';
import type { Rank } from './types.ts';

export interface RoadStep {
  seed: string;
  a: string;
  b: string;
  /** 1 = made from two basic seeds, 5 = a legendary. */
  depth: number;
  clue?: string;
}

export const LEGENDARY_ROAD = roadData as { goals: string[]; steps: RoadStep[] };

export type RoadState = 'goal' | 'hidden' | 'hinted' | 'found';

export interface RoadNode {
  seed: string;
  /** The block the seed grows (`<block>_seed`). */
  block: string;
  depth: number;
  rank: Rank;
  goal: boolean;
  state: RoadState;
  /** Null until found. */
  name: string | null;
  /** The clue line once hinted (or a goal with one parent seen), else null. */
  clue: string | null;
  /** The two seeds once found, else null. */
  pair: [string, string] | null;
}

export interface RoadFacts {
  seen: Readonly<Record<string, unknown>>;
  splicesFound: readonly string[];
}

const BY_SEED = new Map(LEGENDARY_ROAD.steps.map((s) => [s.seed, s]));

/** The road as the Book shows it, deepest first (the goals on top), then by depth down to 1. */
export function legendaryRoad(f: RoadFacts): RoadNode[] {
  const isSeen = (id: string): boolean => f.seen[id] !== undefined;
  return [...LEGENDARY_ROAD.steps]
    .sort((p, q) => q.depth - p.depth)
    .map((s): RoadNode => {
      const block = s.seed.replace(/_seed$/, '');
      const goal = LEGENDARY_ROAD.goals.includes(s.seed);
      const found = f.splicesFound.includes(pairKey(s.a, s.b)) || isSeen(s.seed) || isSeen(block);
      const near = isSeen(s.a) || isSeen(s.b);
      const state: RoadState = found ? 'found' : near ? 'hinted' : goal ? 'goal' : 'hidden';
      return {
        seed: s.seed,
        block,
        depth: s.depth,
        rank: getMaterialType(s.seed as never).rank,
        goal,
        state,
        name: found ? getMaterialType(block as never).name : null,
        clue: state === 'hinted' || (goal && near) ? (s.clue ?? null) : null,
        pair: found ? [s.a, s.b] : null,
      };
    });
}

/** Every step under a goal (the goal included), each once: what one legendary takes. */
export function roadStepsFor(goal: string): RoadStep[] {
  const out = new Map<string, RoadStep>();
  const walk = (seed: string): void => {
    const s = BY_SEED.get(seed);
    if (!s || out.has(seed)) return;
    out.set(seed, s);
    walk(s.a);
    walk(s.b);
  };
  walk(goal);
  return [...out.values()];
}
