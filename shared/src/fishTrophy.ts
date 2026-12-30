// THE WALL TROPHY (30 Dec 2026, owner: "a fish of nearly its full length gives a trophy for the wall"): one trophy per species, given ONCE, the first time
// you land one of at least TROPHY_SHARE of the longest it grows. The fish itself stays in the bag. The trophy is a furniture type of its own
// (`bigcatch_<fish id>`), so it hangs, moves and is picked up like any wall piece; it is bound and has no appeal (30 of them must not move the guest rate).
// Its plate reads your record live, so a longer fish makes the trophy grow. Player.seen remembers which were given. What already hung on a wall stays.
import { TROPHY_BIG_CM, TROPHY_SHARE } from './config/fishShow.ts';
import { FISH_TYPES, type CatchType } from './fish.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { fishTrophyId } from './fishTrophyTypes.ts';
import type { Player } from './types.ts';

export { fishTrophyId, isFishTrophy, trophyFishOf } from './fishTrophyTypes.ts';

/** From this length (whole cm) a fish of this kind is a trophy catch. */
export const trophyFromCm = (type: Pick<CatchType, 'maxCm'>): number => Math.ceil((type.maxCm ?? Infinity) * TROPHY_SHARE - 1e-9);
/** A trophy of a kind this long hangs on the big board. */
export const bigTrophy = (type: Pick<CatchType, 'maxCm'>): boolean => (type.maxCm ?? 0) >= TROPHY_BIG_CM;

/** What a catch is on the way to its trophy; null for anything that is no fish. `perfect` = as long as it can get. */
export function trophyCatch(id: string, cm: number | null): { fromCm: number; maxCm: number; trophy: boolean; perfect: boolean } | null {
  const type = FISH_TYPES.find((f) => f.id === id);
  if (!type || cm === null || type.maxCm === undefined) return null;
  const fromCm = trophyFromCm(type);
  return { fromCm, maxCm: type.maxCm, trophy: cm >= fromCm, perfect: cm >= type.maxCm };
}

type Records = Pick<Player, 'seen'> & Partial<Pick<Player, 'fishRecords' | 'biggest'>>;
/** Your best of a species against the longest it grows, for the Book. Null = none caught. */
export function fishTrophyProgress(p: Records, id: string): { cm: number; maxCm: number; fromCm: number; short: number; earned: boolean; perfect: boolean } | null {
  const cm = Math.max(p.fishRecords?.[id]?.cm ?? 0, p.biggest?.[id] ?? 0);
  const c = cm > 0 ? trophyCatch(id, cm) : null;
  return c && { cm, maxCm: c.maxCm, fromCm: c.fromCm, short: Math.max(0, c.fromCm - cm), earned: p.seen[fishTrophyId(id)] !== undefined, perfect: c.perfect };
}

/** Gives the trophy of every species (or of `only`) whose record is long enough and that gave none yet. The same state when there is none. */
export function grantFishTrophies(state: GameState, at: number, only?: string): GameState {
  let next = state;
  for (const { id } of FISH_TYPES) {
    if (only !== undefined && id !== only) continue;
    const p = fishTrophyProgress(next.player, id);
    if (!p || p.short > 0 || p.earned) continue;
    next = applyChange(next, { reason: 'trophy', addFurniture: [fishTrophyId(id)], note: `trophy catch ${id} ${p.cm} cm` }, at) ?? next;
  }
  return next;
}
