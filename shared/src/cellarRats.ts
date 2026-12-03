// F4 CELLAR RATS = FPW7 NIGHT INTRUDER (docs/ROADMAP 2.16c, PLAN-FUN-MINIGAMES 3). Pure: time and the seed are passed in, no Math.random.
//
// On a tavern night, once per night at most, a few soft field mice with tiny hats run for the kegs in the cellar. One skill round: tap each rat
// before it reaches the kegs. If any rat gets through, ONE mug is nibbled out of ONE cask (never more than one mug per round, however many got through);
// a clean round gives nothing but a cheer (no gems, no gold, no items, no Book, no xp). Rolled from a seed: the same seed gives the same round.
// No SAVE bump: the only stored thing is the optional TavernNight.rats flag. The loss is a ledger entry (reason 'rats', a note only: casks hold
// mugs outside the bag) plus one cask mug less (the cask goes when it was the last mug).

import { CELLAR_RATS_ENABLED, CELLAR_UNLOCK_LEVEL, NIGHT_LAST_ROUND_MS, NIGHT_MS, RATS_AFTER_NIGHT_MS, RATS_COUNT, RATS_LANES, RATS_RUN_MS, RATS_SPAWN_SPREAD_MS } from './config.ts';
import type { Cask } from './casks.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { rngInt, seededRng } from './rng.ts';
import { nightActive } from './tavernNight.ts';

export interface Rat {
  id: number;
  lane: number;
  /** ms after the round start that the rat appears. */
  spawnMs: number;
  /** ms it takes from appearing to the kegs. */
  runMs: number;
  /** Set when tapped in time: the ms (since the round start) it was caught. */
  caughtMs?: number;
}

export interface RatsRound {
  seed: number;
  rats: Rat[];
}

export type RatsStatus = 'running' | 'won' | 'lost';

/** The seed of a night's rats (the bell's time and the player id; same night, same round). */
export function ratsSeed(state: Pick<GameState, 'player' | 'tavern'>): number {
  const h = Math.imul((state.tavern.night?.startedAt ?? 0) | 0, 31) + Math.imul(state.player.id | 0, 2654435761);
  return h | 0;
}

/** Why rats cannot come now (null = they may). */
export type RatsRefusal = 'off' | 'no_night' | 'no_cellar' | 'level' | 'early' | 'last_round' | 'done';

/** May the rats come now? Once per night, only in a running night after RATS_AFTER_NIGHT_MS and before the last round, only with a built cellar. */
export function ratsRefusal(state: GameState): RatsRefusal | null {
  if (!CELLAR_RATS_ENABLED) return 'off';
  const t = state.tavern;
  if (!nightActive(t)) return 'no_night';
  if (t.night!.rats !== undefined) return 'done';
  const cellar = state.player.cellarRoomId;
  if (cellar === undefined || !state.rooms.some((r) => r.id === cellar)) return 'no_cellar';
  if (state.player.level < CELLAR_UNLOCK_LEVEL) return 'level';
  const left = t.night!.leftMs;
  if (left <= NIGHT_LAST_ROUND_MS) return 'last_round';
  if (NIGHT_MS - left < RATS_AFTER_NIGHT_MS) return 'early';
  return null;
}

/** The round for a seed: RATS_COUNT rats on random lanes, each with its own start and run time. */
export function rollRats(seed: number): RatsRound {
  const rng = seededRng(seed);
  const n = rngInt(rng, RATS_COUNT[0], RATS_COUNT[1]);
  const rats: Rat[] = [];
  for (let id = 0; id < n; id++) {
    rats.push({ id, lane: rngInt(rng, 0, RATS_LANES - 1), spawnMs: Math.round(rng() * RATS_SPAWN_SPREAD_MS), runMs: rngInt(rng, RATS_RUN_MS[0], RATS_RUN_MS[1]) });
  }
  return { seed, rats };
}

/** How far a rat has run, 0 (just appeared) to 1 (at the kegs); null before it appears or once caught. */
export function ratProgress(rat: Rat, elapsedMs: number): number | null {
  if (rat.caughtMs !== undefined || elapsedMs < rat.spawnMs) return null;
  return Math.min(1, (elapsedMs - rat.spawnMs) / rat.runMs);
}

/** Taps rat `id` at `elapsedMs`. Only a rat that is out and has not reached the kegs can be caught; else the round is returned unchanged. */
export function tapRat(round: RatsRound, id: number, elapsedMs: number): RatsRound {
  const rat = round.rats.find((r) => r.id === id);
  if (!rat || rat.caughtMs !== undefined || elapsedMs < rat.spawnMs || elapsedMs >= rat.spawnMs + rat.runMs) return round;
  return { ...round, rats: round.rats.map((r) => (r.id === id ? { ...r, caughtMs: elapsedMs } : r)) };
}

/** Rats that reached the kegs by `elapsedMs` (not caught). */
export function ratsThrough(round: RatsRound, elapsedMs: number): number {
  return round.rats.filter((r) => r.caughtMs === undefined && elapsedMs >= r.spawnMs + r.runMs).length;
}

/** 'won' once every rat is caught; 'running' while a rat can still be caught or reach the kegs; else 'lost' (a rat got through). */
export function ratsStatus(round: RatsRound, elapsedMs: number): RatsStatus {
  if (round.rats.every((r) => r.caughtMs !== undefined)) return 'won';
  return round.rats.some((r) => r.caughtMs === undefined && elapsedMs < r.spawnMs + r.runMs) ? 'running' : 'lost';
}

/** When the round is over at the latest (the client stops its clock here). */
export function ratsRoundMs(round: RatsRound): number {
  return round.rats.reduce((m, r) => Math.max(m, r.spawnMs + r.runMs), 0);
}

export interface RatsResult {
  state: GameState;
  outcome: 'won' | 'lost';
  /** The mug the rats took (null when the round was won, or no cask held a mug). */
  lost: { drink: string; rackUid: number; slot: number } | null;
}

/** The cask that loses the mug: the fullest one (first on a tie, the casks' own order). */
function victim(casks: readonly Cask[]): Cask | undefined {
  let best: Cask | undefined;
  for (const c of casks) if (c.mugs > 0 && (!best || c.mugs > best.mugs)) best = c;
  return best;
}

/**
 * Ends the round: marks the night's rats 'done' (they never come twice), and on a loss takes ONE mug from ONE cask (ledger 'rats').
 * A win changes nothing but the flag. Null when rats may not come (ratsRefusal) or the round is still running.
 */
export function finishRats(state: GameState, round: RatsRound, elapsedMs: number, at: number): RatsResult | null {
  if (ratsRefusal(state) !== null) return null;
  const status = ratsStatus(round, elapsedMs);
  if (status === 'running') return null;
  const t = state.tavern;
  const marked: GameState = { ...state, tavern: { ...t, night: { ...t.night!, rats: 'done' } } };
  if (status === 'won') return { state: marked, outcome: 'won', lost: null };
  const cask = victim(t.casks);
  if (!cask) return { state: marked, outcome: 'lost', lost: null };
  const logged = applyChange(marked, { reason: 'rats', note: `rats nibbled 1 x ${cask.drink}` }, at);
  if (!logged) return { state: marked, outcome: 'lost', lost: null };
  const casks = logged.tavern.casks.flatMap((c) => (c !== cask ? [c] : cask.mugs > 1 ? [{ ...c, mugs: c.mugs - 1 }] : []));
  return { state: { ...logged, tavern: { ...logged.tavern, casks } }, outcome: 'lost', lost: { drink: cask.drink, rackUid: cask.rackUid, slot: cask.slot } };
}

/** The toast line for a result (pure). */
export function ratsLine(r: Pick<RatsResult, 'outcome' | 'lost'>, drinkName: string): string {
  if (r.outcome === 'won') return 'The cellar is safe. The mice scatter!';
  return r.lost ? `A mouse got into the cellar and nibbled one mug of ${drinkName}.` : 'A mouse slipped in, but found nothing to nibble.';
}
