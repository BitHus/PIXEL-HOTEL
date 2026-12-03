// LW2 LAND JOBS (docs/PLAN-LIVELY-WORLDS-4DEC.md LW2): the job card names the direction of the nearest place the job can be done, seen from
// the tavern door ("north-east of your door"). The quests themselves are data (quests.json, area 'land') and count from the ledger
// (questBoard.ts). North is -z (the realm's convention: tavernFrontPlan.ts). Pure: the time is passed in; gen 1 lands give null.
import type { GameState } from '../gameState.ts';
import { dailyFindsView } from './dailyFinds.ts';
import { forageView } from './forage.ts';
import { world2 } from './gen2/world.ts';

const WORDS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'] as const;
export type CompassWord = (typeof WORDS)[number];

/** The 8-wind word for a step (dx east, dz south); null when it is (0, 0). */
export function compassWord(dx: number, dz: number): CompassWord | null {
  if (dx === 0 && dz === 0) return null;
  const a = Math.atan2(dz, dx); // 0 = east, +pi/2 = south (+z)
  const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  return WORDS[i]!;
}

/** Within this many columns of the door a target is "by your door". */
export const LAND_JOB_NEAR = 6;

/** The places a land job can be done today (column x, z), or null for a quest that is not a land job. */
export function landJobTargets(state: Pick<GameState, 'realm'>, questId: string, at: number): { x: number; z: number }[] | null {
  if (state.realm.gen !== 2) return null;
  const seed = state.realm.seed;
  switch (questId) {
    case 'd_land_forage':
      return forageView(state, at)
        .filter((v) => v.ready)
        .map((v) => ({ x: v.spot.x, z: v.spot.z }));
    case 'd_land_fell': {
      const w = world2(seed);
      const c = w.claim;
      return w.trees.filter((t) => !(t.x >= c.x0 && t.x < c.x0 + c.w && t.z >= c.z0 && t.z < c.z0 + c.d)).map((t) => ({ x: t.x, z: t.z }));
    }
    case 'd_land_fish': {
      const w = world2(seed);
      const out: { x: number; z: number }[] = [];
      for (let z = 0; z < w.d; z++) for (let x = 0; x < w.w; x++) if (w.surface[z * w.w + x] === 2 || w.surface[z * w.w + x] === 3) out.push({ x, z });
      return out;
    }
    case 'd_land_find':
      return dailyFindsView(state, at).map((v) => ({ x: v.spot.x, z: v.spot.z }));
    default:
      return null;
  }
}

/** The card line of a land job: "north-east of your door", "by your door", or null (not a land job, gen 1, or nothing to do today). */
export function landJobWhere(state: Pick<GameState, 'realm'>, questId: string, at: number): string | null {
  const targets = landJobTargets(state, questId, at);
  if (!targets || targets.length === 0) return null;
  const door = world2(state.realm.seed).door;
  let best = targets[0]!;
  let bestD = Number.POSITIVE_INFINITY;
  for (const t of targets) {
    const d = Math.hypot(t.x - door.x, t.z - door.z);
    if (d < bestD || (d === bestD && (t.z < best.z || (t.z === best.z && t.x < best.x)))) {
      best = t;
      bestD = d;
    }
  }
  if (bestD <= LAND_JOB_NEAR) return 'by your door';
  return `${compassWord(best.x - door.x, best.z - door.z)} of your door`;
}
