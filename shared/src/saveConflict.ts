// Cloud save sync plan (docs/PLAN-ONLINE.md ON-5). Pure: compares this device's save time and the cloud save time with the time of
// the last successful sync on this device. Only one side changed since then = take that side; BOTH changed = ask the player.

export type SyncPlan = 'upload' | 'download' | 'none' | 'ask';

/**
 * localAt / remoteAt: savedAt of the save on this device / in the cloud (null = none).
 * lastSyncAt: the savedAt both sides had after the last sync (null = never synced on this device).
 */
export function planSync(localAt: number | null, remoteAt: number | null, lastSyncAt: number | null): SyncPlan {
  if (localAt === null && remoteAt === null) return 'none';
  if (remoteAt === null) return 'upload';
  if (localAt === null) return 'download';
  if (localAt === remoteAt) return 'none';
  if (lastSyncAt === null) return 'ask'; // two different saves and no shared past: never overwrite one silently
  // A local save BELOW the last sync was written after it by a device whose clock runs behind (every sync leaves both sides at lastSyncAt):
  // played here, never 'older'. The API stamps above the last sync since 27 Dec; this heals a device that was already stuck.
  const localChanged = localAt > lastSyncAt || (localAt < lastSyncAt && remoteAt >= lastSyncAt);
  const remoteChanged = remoteAt > lastSyncAt;
  if (localChanged && remoteChanged) return 'ask';
  if (localChanged) return 'upload';
  if (remoteChanged) return 'download';
  return localAt > remoteAt ? 'upload' : 'download'; // neither is past the last sync: the newest wins
}

/**
 * O1 PULL ON START / ON RETURN: what to offer when the game opens (or comes back on screen) with a session. `localAt` is the savedAt this
 * device had BEFORE this session wrote anything (the save it was opened from, or the one written when it was hidden): the clock writes
 * that the game makes by itself on opening are not 'playing here'. 'offer_load' = only the cloud moved on (one card: load it?);
 * 'conflict' = both moved on (the two-sided choice); 'none' = nothing to ask (the automatic push takes care of an 'upload').
 * NEVER loads by itself: every outcome but 'none' waits for the player's yes.
 */
export type PullAction = 'offer_load' | 'conflict' | 'none';
export function pullAction(localAt: number | null, remoteAt: number | null, lastSyncAt: number | null): PullAction {
  const plan = planSync(localAt, remoteAt, lastSyncAt);
  return plan === 'download' ? 'offer_load' : plan === 'ask' ? 'conflict' : 'none';
}

/** The side that is newest (the default choice in the dialog). */
export function newestSide(localAt: number, remoteAt: number): 'local' | 'cloud' {
  return localAt > remoteAt ? 'local' : 'cloud';
}

/** The local save text with savedAt raised above the cloud one, so the server accepts it when the player keeps this device. */
export function restampSave(localText: string, remoteAt: number, now: number): string | null {
  try {
    const f = JSON.parse(localText) as { savedAt?: unknown };
    if (typeof f !== 'object' || f === null) return null;
    f.savedAt = Math.max(now, remoteAt + 1, typeof f.savedAt === 'number' ? f.savedAt : 0);
    return JSON.stringify(f);
  } catch {
    return null;
  }
}
