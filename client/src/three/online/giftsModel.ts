// L20 GIFTS, the pure client part: what a server answer to a send means for the thing taken out of the bag, and the texts of the box.
import { giftFacts, type GiftItem, type GiftView } from '@pixel-hotel/shared';
import type { CloudApiError } from '../../api/cloudApi.ts';

/** Sends of pending gifts are tried again at most this often (ms). */
export const GIFT_RETRY_MS = 30_000;
/** The box is asked at most this often while signed in (ms). */
export const GIFT_POLL_MS = 60_000;

/**
 * A send that failed: 'retry' = the answer may never have come (network, busy, a server error, signed out): send again with the SAME key
 * later (the server answers the same gift if it was made); 'refund' = the server said no for good: the thing goes back into the bag.
 */
export function sendOutcome(error: CloudApiError): 'retry' | 'refund' {
  if (error === 'network' || error === 'rate_limited' || error === 'server_error' || error === 'bad_answer' || error === 'unauthorized') return 'retry';
  if (error.startsWith('http_5') || error === 'http_429') return 'retry';
  return 'refund';
}

/** The name of a gift item ('Turnip', 'Chair'), or 'a gift' for an unknown id. */
export function giftName(item: GiftItem): string {
  return giftFacts(item)?.name ?? 'a gift';
}

/** The line of one gift in the box. */
export function giftLine(g: GiftView): string {
  return g.returned ? `Your gift came back: ${giftName(g.item)}` : `From ${g.from}: ${giftName(g.item)}`;
}

/** The Menu tile label: 'Gifts' or 'Gifts (n)'. */
export function giftTileLabel(waiting: number): string {
  return waiting > 0 ? `Gifts (${waiting})` : 'Gifts';
}

/** JOB 6: the welcome-back card's gift line, or null when nothing waits. */
export function giftAwayLine(waiting: number): string | null {
  if (!Number.isInteger(waiting) || waiting <= 0) return null;
  return waiting === 1 ? 'A gift is waiting in your gift box.' : `${waiting} gifts are waiting in your gift box.`;
}

/** New gifts since the last look (ids not seen before), for one toast. */
export function newGiftIds(seen: ReadonlySet<number>, box: readonly GiftView[]): number[] {
  return box.filter((g) => !seen.has(g.id)).map((g) => g.id);
}
