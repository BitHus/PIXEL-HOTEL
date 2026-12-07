// WATCH THE SQUARE, the pure client part (owner L20, 8 Dec): a player WITHOUT an account (or without a public name yet) SEES the others
// in the castle square and the Grand Hotel entrance, read-only (no name, no chat, invisible, sends no position, cannot tap-act). Which
// space to watch now, whether the server's switch is worth asking again, and the ONE in-place name offer. No DOM, no clock: `now` comes in.
import { isWatchSpace, type LiveSpaceId, type LiveWatchSpace } from '@pixel-hotel/shared';
import type { OnlineGate } from './onlineSpace.ts';

/** The server's switches (/api/health flags) are asked again at most this often while watching is wanted (ms). */
export const WATCH_HEALTH_MS = 60_000;
/** After a refused or dropped watch socket, no new one for this long (ms): never a reconnect loop. */
export const WATCH_HOLD_MS = 60_000;
/** The device key of the one-time offer 'Pick a name so others can see you'. */
export const WATCH_OFFER_KEY = 'ph3d:watch-name-offer';

/** Did the server's health flags switch watching on (PB_WS + PB_PRESENCE + PB_WATCH)? */
export function watchOnByHealth(health: unknown): boolean {
  const flags = (health as { flags?: unknown } | null)?.flags;
  return Array.isArray(flags) && ['PB_WS', 'PB_PRESENCE', 'PB_WATCH'].every((f) => flags.includes(f));
}

/** May this device watch (not be) the shared space: no account, a guest, or an account without a public name. */
export function mayWatch(gate: OnlineGate, nameKnown: 'unknown' | 'none' | 'set'): boolean {
  return gate === 'signed_out' || gate === 'guest' || nameKnown === 'none';
}

/** The space to watch now, or null. `serverOn` = the last health answer (null = not asked yet). */
export function watchWanted(s: {
  gate: OnlineGate;
  nameKnown: 'unknown' | 'none' | 'set';
  space: LiveSpaceId | null;
  serverOn: boolean | null;
  heldUntil: number;
  now: number;
}): LiveWatchSpace | null {
  if (!mayWatch(s.gate, s.nameKnown) || !isWatchSpace(s.space)) return null;
  if (s.serverOn !== true || s.now < s.heldUntil) return null;
  return s.space;
}

/** Ask /api/health now? Only while a watch space is shown, no answer is pending, and the last one is older than WATCH_HEALTH_MS. */
export function watchHealthDue(s: { wantsSpace: boolean; asking: boolean; askedAt: number; now: number }): boolean {
  return s.wantsSpace && !s.asking && s.now - s.askedAt >= WATCH_HEALTH_MS;
}

/** The one in-place offer: while watching, once at least one other player is drawn, never again on this device. */
export function watchOfferDue(s: { watching: boolean; others: number; offered: boolean }): boolean {
  return s.watching && s.others > 0 && !s.offered;
}

/** The offer text (one line, in place on the square / lobby). */
export const WATCH_OFFER_TEXT = 'Pick a name so others can see you';
