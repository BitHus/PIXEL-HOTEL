// F8 PLAYER CARD on the hub: { t: 'profile', sid } asks the public profile of a member in MY current space (square, Grand Hotel,
// a visited room). Answered only for a member in the same space (else error 'no_member'); LIVE_PROFILES_PER_MIN per account (else
// error 'busy'). The profile is the shared whitelist (net/profile.ts buildPublicProfile) of the stored cloud save + the look the member
// joined with; the save part is cached PROFILE_CACHE_MS per account (by save revision), the room flag is asked per viewer.

import {
  buildPublicProfile, LIVE_PROFILES_PER_MIN, PROFILE_CACHE_MS, type GameState, type LiveServerMessage, type LiveSpaceId,
} from '@pixel-hotel/shared';
import type { Db } from '../db.ts';
import { RateLimiter } from '../rateLimit.ts';
import { getSave, readSaveSafely } from '../saves.ts';
import type { LiveSpace } from './space.ts';

export interface ProfileConn {
  sid: number;
  accountId: number | null;
  name: string;
  space: LiveSpace | null;
}

/** At most this many saves stay read in the cache (a full cache is emptied). */
const CACHE_MAX = 200;

export function createLiveProfiles(deps: {
  db: Db;
  conns: () => Iterable<ProfileConn>;
  send: (c: ProfileConn, m: LiveServerMessage) => void;
  /** May `viewer` visit the suite of the member with this public name key now? (ws/roomSpace.ts roomOpenFor). */
  roomOpen?: (id: LiveSpaceId, viewerId: number) => boolean;
}): { profile: (c: ProfileConn, sid: number, t: number) => void } {
  const { db, send } = deps;
  const limiter = new RateLimiter(LIVE_PROFILES_PER_MIN, 60_000);
  const cache = new Map<number, { at: number; state: GameState | null }>();

  const stateOf = (accountId: number, t: number): GameState | null => {
    const hit = cache.get(accountId);
    if (hit && t - hit.at < PROFILE_CACHE_MS) return hit.state;
    const s = getSave(db, accountId);
    const r = s ? readSaveSafely(s.text) : null;
    const state = r?.ok && r.state.playerCreated ? r.state : null;
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(accountId, { at: t, state });
    return state;
  };

  return {
    profile(c, sid, t) {
      if (c.accountId === null || !c.space) return send(c, { t: 'error', code: 'not_in_space' });
      if (!limiter.take(String(c.accountId), t)) return send(c, { t: 'error', code: 'busy' });
      let target: ProfileConn | null = null;
      for (const o of deps.conns()) if (o.sid === sid && o.accountId !== null && o.space === c.space) target = o;
      const member = target ? c.space.members.get(target.sid) : undefined;
      if (!target || target.accountId === null || !member) return send(c, { t: 'error', code: 'no_member' });
      const roomId = `room:${target.name.toLowerCase()}` as LiveSpaceId;
      const room = target.accountId !== c.accountId && (deps.roomOpen?.(roomId, c.accountId) ?? false);
      const profile = buildPublicProfile(target.name, stateOf(target.accountId, t), member.look, room);
      if (!profile) return send(c, { t: 'error', code: 'no_member' });
      send(c, { t: 'profile', sid, profile });
    },
  };
}
