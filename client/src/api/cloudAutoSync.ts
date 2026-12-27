// Automatic cloud save (docs/PLAN-ONLINE.md P1: "the client saves to the server after changes (5 s) and on tab hide").
// Only ever PUSHES (CloudSave.pushIfAhead): when the cloud changed too, it sends nothing and tells the caller once (onBehind), the player
// chooses with Sync now in the Account panel. Timers are passed in (tests drive them). No rule, no UI.

import type { CloudSave } from './cloudSave.ts';

/** Debounce after a change before the save goes up (the server accepts 1 upload per 2 s per account). */
export const CLOUD_AUTOSYNC_MS = 5000;
/** Wait before trying again when the server is older than this client (too_new: a deploy is under way). */
export const CLOUD_AUTOSYNC_TOO_NEW_RETRY_MS = 10 * 60_000;
/** Wait after a rate limit or a network failure before trying again. */
export const CLOUD_AUTOSYNC_RETRY_MS = 30_000;
/** AU-4: wait after a refusal that needs the player (wrong device clock, damaged or too big save, logged out) before trying again. */
export const CLOUD_AUTOSYNC_STOPPED_RETRY_MS = 5 * 60_000;
/** AU-4: this many network / server failures in a row (about 2 minutes) = tell the player the cloud is not saving. */
export const CLOUD_AUTOSYNC_FAILS_BEFORE_NOTICE = 4;

export interface AutoSyncDeps {
  cloud: Pick<CloudSave, 'username' | 'pushIfAhead'>;
  /** The stored save file text of this device, or null. */
  localText(): string | null;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  /** The cloud has a save this device has not seen: say so once (until an upload works again). */
  onBehind?(): void;
  /** The server is older than this client (too_new): say so once (until an upload works again); local progress is untouched. */
  onTooNew?(): void;
  /**
   * AU-4: the automatic cloud save is NOT saving (bad_time = a device clock ahead of the server, bad_state, too_large, invalid,
   * unauthorized ..., or the server unreachable for a while): say so once with the error code, until an upload works again.
   */
  onNotSaving?(error: string): void;
  /** The server ended the session (not a log out): nothing is saved online any more, so it is told like any other stop. */
  ended?(): boolean;
  /** `trouble` changed (the mark on the Account tile). */
  onTrouble?(trouble: string | null): void;
}

export interface CloudAutoSync {
  /** The local save changed: push it at most CLOUD_AUTOSYNC_MS later (a throttle: at most one push per CLOUD_AUTOSYNC_MS while playing). */
  changed(): void;
  /** Push now (tab hidden, page closing). */
  flush(): Promise<void>;
  /** Why nothing is saved online now: 'behind' (the cloud has a save to choose), an error code, or null = fine. The toasts say it once; this stays. */
  readonly trouble: string | null;
}

export function createCloudAutoSync(deps: AutoSyncDeps): CloudAutoSync {
  let timer: unknown = null;
  let busy = false;
  let again = false;
  let warned = false;
  let warnedTooNew = false;
  let warnedStopped = false;
  let fails = 0;
  let trouble: string | null = null;
  const mark = (t: string | null): void => {
    if (t === trouble) return;
    trouble = t;
    deps.onTrouble?.(t);
  };
  /** Signed out: nothing to push; an ended session is told. */
  const signedOut = (): boolean => {
    if (deps.cloud.username() !== null) return false;
    if (deps.ended?.()) stopped('unauthorized');
    else mark(null);
    return true;
  };
  const stopped = (error: string): void => {
    mark(error);
    if (!warnedStopped) deps.onNotSaving?.(error);
    warnedStopped = true;
  };

  const schedule = (ms: number): void => {
    if (timer !== null) deps.clearTimer(timer);
    timer = deps.setTimer(() => {
      timer = null;
      void flush();
    }, ms);
  };

  async function flush(): Promise<void> {
    if (signedOut()) return;
    if (busy) {
      again = true;
      return;
    }
    if (timer !== null) {
      deps.clearTimer(timer);
      timer = null;
    }
    busy = true;
    try {
      const r = await deps.cloud.pushIfAhead(deps.localText());
      if (!r.ok) {
        if (r.error === 'too_new') {
          if (!warnedTooNew) deps.onTooNew?.();
          warnedTooNew = true;
          schedule(CLOUD_AUTOSYNC_TOO_NEW_RETRY_MS);
          return;
        }
        if (r.error === 'network' || r.error === 'rate_limited' || r.error === 'server_error' || /^http_5\d\d$/.test(r.error)) {
          fails++;
          if (fails >= CLOUD_AUTOSYNC_FAILS_BEFORE_NOTICE) stopped(r.error);
          schedule(CLOUD_AUTOSYNC_RETRY_MS);
          return;
        }
        // AU-4: bad_time (a fast device clock), bad_state, too_large, invalid, unauthorized ...: tell once and try again now and
        // then, so a fixed clock or a new login starts saving again without a reload.
        stopped(r.error);
        schedule(CLOUD_AUTOSYNC_STOPPED_RETRY_MS);
        return;
      }
      fails = 0;
      if (r.action === 'behind') {
        if (!warned) deps.onBehind?.();
        warned = true;
        mark('behind');
        return;
      }
      mark(null);
      if (r.action === 'uploaded') {
        warned = false;
        warnedTooNew = false;
        warnedStopped = false;
      }
    } finally {
      busy = false;
      if (again) {
        again = false;
        if (timer === null) schedule(CLOUD_AUTOSYNC_MS); // a longer wait after a failure stays
      }
    }
  }

  return {
    changed() {
      // A pending push is kept (not pushed back): the game saves often while playing, so a plain debounce would never fire.
      if (signedOut() || timer !== null) return;
      if (busy) {
        again = true;
        return;
      }
      schedule(CLOUD_AUTOSYNC_MS);
    },
    flush,
    get trouble() {
      return trouble;
    },
  };
}
