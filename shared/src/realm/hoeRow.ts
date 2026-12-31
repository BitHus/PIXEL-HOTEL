// GP3-5 WIDE HOE in the REALM: one seed tap plants the host (plantRealmSeed: reach, cap, soil rule) and the hosts BESIDE it across the swing
// (sweep.ts rowLine3), each with its OWN seed (ledger 'plant' per cell). A side host may sit one block higher or lower (the first of y, y+1, y-1 that
// can take the seed). A cell that cannot is skipped; the bag running out ends the row. Saplings and splices are never rows. No faucet. Pure.
import type { GameState } from '../gameState.ts';
import { bonusesOf, cropPlusOf } from '../skillRules.ts';
import { rowLine3 } from '../sweep.ts';
import type { SeedId } from '../types.ts';
import type { RealmCell, RealmGrid } from './grid.ts';
import { realmReachBonus, type RealmProblem } from './place.ts';
import { otherCropsOf, plantRealmSeed, realmPlantProblem } from './plants.ts';
import { feetCell } from './target.ts';
import type { RealmBody } from './walk.ts';

export type RealmRowResult = { ok: true; state: GameState; planted: RealmCell[] } | { ok: false; problem: RealmProblem };

/** The side hosts of a row (nearest first), each moved to the height that can take `seed` (none = it stays at the hit height and will be skipped). */
function sideHosts(state: GameState, g: RealmGrid, host: RealmCell, seed: SeedId, body: RealmBody, length: number): RealmCell[] {
  const bonus = realmReachBonus(state.player);
  const others = otherCropsOf(state);
  const plus = cropPlusOf(bonusesOf(state.player));
  return rowLine3(feetCell(body), host, length).map((c) => [c, { ...c, y: c.y + 1 }, { ...c, y: c.y - 1 }].find((o) => realmPlantProblem(state.realm, g, o, seed, body, bonus, others, plus) === null) ?? c);
}

/** Plants `seed` on `host` and the side hosts (`body` null = just the host). */
export function plantRealmRow(state: GameState, g: RealmGrid, host: RealmCell, seed: string, at: number, body: RealmBody | null, length: number): RealmRowResult {
  const first = plantRealmSeed(state, g, host, seed, at, body);
  if (!first.ok) return first;
  if (length < 2 || !body) return { ok: true, state: first.state, planted: [host] };
  let st = first.state;
  const planted: RealmCell[] = [host];
  for (const cell of sideHosts(st, g, host, seed as SeedId, body, length)) {
    const res = plantRealmSeed(st, g, cell, seed, at, body);
    if (!res.ok) {
      if (res.problem === 'empty') break;
      continue;
    }
    st = res.state;
    planted.push(cell);
  }
  return { ok: true, state: st, planted };
}

/** The extra hosts a hoe tap would plant now (the ghost; the seeds in the bag are counted). */
export function realmRowPreview(state: GameState, g: RealmGrid, host: RealmCell, seed: string, body: RealmBody, length: number): RealmCell[] {
  if (length < 2) return [];
  const res = plantRealmRow(state, g, host, seed, 0, body, length);
  return res.ok ? res.planted.slice(1) : [];
}
