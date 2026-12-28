// COOK FOR THE COUNTER (28 Dec, plan 625 point 3): how many dishes of a recipe the food counters can still take, and how many to put on the stove for
// exactly that. Pure, no DOM.
import { cookYield, recalled, type Cook, type MaterialId, type StashCard } from '@pixel-hotel/shared';

/** Room for this dish on the counters, less what the bag holds and what is cooking. A slot that ran dry keeps its own dish. A dish the
 * counter never held lacks nothing: with it every recipe card would ask for a batch. */
export function counterShort(
  dish: MaterialId, cards: readonly StashCard[], lastLoaded: Readonly<Record<string, MaterialId>> | undefined, inBag: number, cooks: readonly Cook[],
): number {
  const own = cards.filter((c) => c.dish === dish || (c.dish === null && recalled(lastLoaded, 'stash', c.pieceUid, c.slot) === dish));
  const room = own.reduce((n, c) => n + c.cap - c.plates, 0);
  const coming = cooks.reduce((n, c) => n + (c.food === dish ? cookYield(c) : 0), 0);
  return Math.max(0, room - inBag - coming);
}

/** The batch that fills it: the free dishes of the prep table count, and the stove and the crops set the limit (`can`). 0 = nothing to cook for. */
export function counterBatch(short: number, bonus: number, can: number): number {
  return short < 1 || can < 1 ? 0 : Math.min(can, Math.max(1, short - bonus));
}
