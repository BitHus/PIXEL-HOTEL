// WATCH THE SQUARE, the pure client part (owner L20, 8 Dec): a player WITHOUT an account (or without a public name yet) SEES the others
// in the castle square and the Grand Hotel entrance, read-only (no name, no chat, invisible, sends no position, cannot tap-act). Which
// space to watch now, whether the server's switch is worth asking again, and the ONE in-place name offer. No DOM, no clock: `now` comes in.
import { isWatchSpace, type LiveSpaceId, type LiveWatchSpace } from '@pixel-hotel/shared';
import type { OnlineGate } from './onlineSpace.ts';

/** The server's switches (/api/health flags) are asked again at most this often while watching is wanted (ms). */
export const WATCH_HEALTH_MS = 60_000;
/** After a refused or dropped watch socket, no new one for this long (ms): never a reconnect loop. */
export const WATCH_HOLD_MS = 60_000;
/** A space change the server dropped (two within its gap of 2 s) is asked again after this long (ms). */
export const WATCH_AGAIN_MS = 2_500;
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

/** Ask for the watched space again? Only on an open socket that still shows another place WATCH_AGAIN_MS after the last ask. */
export function watchAgainDue(s: { open: boolean; watching: LiveWatchSpace; shown: LiveSpaceId | null; askedAt: number; now: number }): boolean {
  return s.open && s.shown !== s.watching && s.now - s.askedAt >= WATCH_AGAIN_MS;
}

/** Ask /api/health now? Only while a watch space is shown, no answer is pending, and the last one is older than WATCH_HEALTH_MS. */
export function watchHealthDue(s: { wantsSpace: boolean; asking: boolean; askedAt: number; now: number }): boolean {
  return s.wantsSpace && !s.asking && s.now - s.askedAt >= WATCH_HEALTH_MS;
}

/** NEWCOMERS VISIBLE (owner 17 Dec): does the server also show watchers as newcomers (PB_NEWCOMERS on top of the watch flags)?
 * Only then does the client send its look with `watch` (no look goes to a server that would not use it). */
export function newcomersOnByHealth(health: unknown): boolean {
  const flags = (health as { flags?: unknown } | null)?.flags;
  return watchOnByHealth(health) && Array.isArray(flags) && flags.includes('PB_NEWCOMERS');
}

/** NEWCOMERS: may this device send walks and sits now? Only a watch socket the server granted newcomer (hello newcomer: true) whose
 * own sid stands in the space shown (the server may keep it a plain watcher when its caps are full). */
export function newcomerSends(s: { watching: LiveWatchSpace | null; granted: boolean; storeSpace: LiveSpaceId | null; standing: boolean }): boolean {
  return s.watching !== null && s.granted && s.storeSpace === s.watching && s.standing;
}

/** The one in-place offer: while watching, once at least one other player is drawn, never again on this device. 27 DEC: `busy` = the
 * first-steps guide leads (its end and Try next too) or a panel is open: one thing at a time, the offer comes after. */
export function watchOfferDue(s: { watching: boolean; busy?: boolean; others: number; offered: boolean }): boolean {
  return s.watching && !s.busy && s.others > 0 && !s.offered;
}

/** The offer text (one line, in place on the square / lobby). */
export const WATCH_OFFER_TEXT = 'Pick a name so others can see you';
/** The offer while others already see you as a newcomer (no name, no chat). */
export const WATCH_OFFER_TEXT_SEEN = 'Pick a name so others know who you are';
