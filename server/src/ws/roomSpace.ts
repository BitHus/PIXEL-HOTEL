// ONLINE S2: A VISITED ROOM IS A LIVE SPACE `room:<public name key>` (docs/PLAN-ONLINE-TEST-2ACC.md S2 = O5). Who may be in it:
// the HOST (the account with that public name) always, a VISITOR only while the host's suite door is open or listed (O4 door states:
// a room_shares row of kind 'hotel') and the host has not blocked them. Unknown name, closed door and blocked all answer null, like
// /api/visit/name (no name guessing). The room itself is the read-only RoomView built from the host's STORED cloud save (the shared
// view row, refreshed after every accepted save; for the host with a closed door the same builder on the stored save). Never the tavern.
import { liveRoomKeyOf, roomViewSpace, type LiveSpaceDef, type LiveSpaceId, type RoomView } from '@pixel-hotel/shared';
import { gunzipSync } from 'node:zlib';
import type { Db } from '../db.ts';
import { hostOpen, isBlocked, isVisitableKind, loadState } from '../rooms.ts';
import { buildRoomView } from '../roomView.ts';
import { getSaveMeta } from '../saves.ts';

type Access = { host: number; role: 'host' | 'visitor' } | null;

const OPEN_SHARE = "SELECT view FROM room_shares WHERE account_id = ? AND kind = 'hotel' AND visibility IN ('open', 'listed') ORDER BY room_id LIMIT 1";

/** Who this account is in that room space (cheap: no view is built). Null = may not be there (a banned host has no visitors either). */
export function roomAccess(db: Db, id: LiveSpaceId, accountId: number, now: number): Access {
  const key = liveRoomKeyOf(id);
  if (!key) return null;
  const acc = db.prepare('SELECT id FROM accounts WHERE public_name_key = ?').get(key) as { id: number } | undefined;
  if (!acc) return null;
  if (acc.id === accountId) return { host: acc.id, role: 'host' };
  if (isBlocked(db, acc.id, accountId) || !hostOpen(db, acc.id, now)) return null;
  return db.prepare(OPEN_SHARE).get(acc.id) ? { host: acc.id, role: 'visitor' } : null;
}

/** The read-only view of the host's suite for this account, or null (see roomAccess; a host without a stored save has no room). */
export function roomSpaceView(db: Db, id: LiveSpaceId, accountId: number, now: number): RoomView | null {
  const a = roomAccess(db, id, accountId, now);
  if (!a) return null;
  const row = db.prepare(OPEN_SHARE).get(a.host) as { view: Buffer } | undefined;
  let view: RoomView | null = null;
  if (row) view = JSON.parse(gunzipSync(row.view).toString('utf8')) as RoomView;
  else if (a.role === 'host') {
    const l = loadState(db, a.host);
    view = l ? (buildRoomView(l.state, l.state.player.hotelRoomId, l.savedAt) as RoomView | null) : null;
  }
  return view && isVisitableKind(view.room?.kind) ? view : null;
}

/** At most this many own rooms stay built (a full cache is emptied). */
const CACHE_MAX = 100;

/**
 * LiveHubDeps.roomSpace: the live space of a visited room for this account, or null. D2: a host's room with the door closed has no stored
 * view, so it is built from the whole save; that is kept per save revision (going in and out read the save every time).
 */
export function roomSpaceFor(db: Db, now: () => number): (id: LiveSpaceId, accountId: number) => LiveSpaceDef | null {
  const built = new Map<number, { id: LiveSpaceId; revision: number; def: LiveSpaceDef | null }>();
  const build = (id: LiveSpaceId, accountId: number): LiveSpaceDef | null => {
    const view = roomSpaceView(db, id, accountId, now());
    return view ? roomViewSpace(id, view) : null;
  };
  return (id, accountId) => {
    const a = roomAccess(db, id, accountId, now());
    if (!a) return null;
    const meta = a.role === 'host' && !db.prepare(OPEN_SHARE).get(a.host) ? getSaveMeta(db, a.host) : null;
    if (!meta) return build(id, accountId);
    const hit = built.get(a.host);
    if (hit && hit.id === id && hit.revision === meta.revision) return hit.def;
    const def = build(id, accountId);
    if (built.size >= CACHE_MAX) built.clear();
    built.set(a.host, { id, revision: meta.revision, def });
    return def;
  };
}

/**
 * LiveHubDeps.listedHosts (OPEN DOORS): of these online accounts, the ones whose suite door is LISTED ('Open, on the list'; a plain
 * 'open' door stays name-only and is never listed). The hub still checks each one with roomOpen for the asker (blocks) and the mutes.
 */
export function listedHostsFor(db: Db): (online: readonly number[]) => Set<number> {
  const q = db.prepare("SELECT 1 FROM room_shares WHERE account_id = ? AND kind = 'hotel' AND visibility = 'listed' LIMIT 1");
  return (online) => new Set(online.filter((id) => q.get(id) !== undefined));
}

/** LiveHubDeps.roomOpen: may this account still be in that room (the sweep ejects when not: door closed, blocked, name gone). */
export function roomOpenFor(db: Db, now: () => number): (id: LiveSpaceId, accountId: number) => boolean {
  return (id, accountId) => roomAccess(db, id, accountId, now()) !== null;
}
