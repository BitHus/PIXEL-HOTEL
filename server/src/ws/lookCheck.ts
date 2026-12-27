// AD6 SERVER-CHECKED LOOK on the hub: the look a member is SEEN in (space views, 'joined', the player card) keeps only the worn pieces
// the account's stored cloud save wardrobe holds (shared net/checkedLook.ts). The wardrobe is read once per save revision (getSaveMeta is
// a cheap row read; the save is unzipped and read only when the revision changed). No usable save (none yet, not created, unreadable,
// newer than this server) = null = the start set only. A save that lags the client (the auto sync pushes about 5 s after a change) is
// healed by recheck(): the save route calls it after every stored upload, and the hub re-sends the member when the shown look changes.
// Logs nothing (no names, no ids, no looks).

import { checkedLook, readSave, type AvatarLook } from '@pixel-hotel/shared';
import type { Db } from '../db.ts';
import { getSave, getSaveMeta, hugeRoom, parseFile } from '../saves.ts';

/** At most this many wardrobes stay in the cache (a full cache is emptied). */
const CACHE_MAX = 500;

export interface LookCheck {
  /** The look as others may see it: pieces this account's stored wardrobe does not hold are taken off. */
  forAccount: (accountId: number, look: AvatarLook) => AvatarLook;
  /** A newcomer (no account, no save): the start set only. */
  forNewcomer: (look: AvatarLook) => AvatarLook;
}

export function createLookCheck(db: Db): LookCheck {
  const cache = new Map<number, { revision: number; wardrobe: Record<string, number> | null }>();

  const wardrobeOf = (accountId: number): Record<string, number> | null => {
    const meta = getSaveMeta(db, accountId);
    if (!meta) return null;
    const hit = cache.get(accountId);
    if (hit && hit.revision === meta.revision) return hit.wardrobe;
    const s = getSave(db, accountId);
    const r = s && !hugeRoom(parseFile(s.text)) ? readSave(s.text) : null;
    const wardrobe = r?.ok && r.state.playerCreated ? { ...r.state.player.wardrobe } : null;
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(accountId, { revision: s?.meta.revision ?? meta.revision, wardrobe });
    return wardrobe;
  };

  return {
    forAccount: (accountId, look) => checkedLook(look, wardrobeOf(accountId)),
    forNewcomer: (look) => checkedLook(look, null),
  };
}
