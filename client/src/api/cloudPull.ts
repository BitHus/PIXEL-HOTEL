// O1 PULL ON START AND ON RETURN (docs/PLAN-ONLINE-UPDATES-14DEC.md): with a session, the game asks the cloud when it opens and when it
// comes back on screen after RETURN_CHECK_MS hidden. Only the cloud moved on = ONE card 'You played on another device. Load that save?';
// both moved on = the two-sided choice (O2, with level, renown, coins per side). NOTHING is loaded, uploaded or overwritten without the
// player's yes: the check itself writes nothing (CloudSave.checkCloud / peekCloud); 'Not now' leaves both saves as they are and is
// remembered per cloud save time (no nagging). The rule is shared/src/saveConflict.ts pullAction; the UI comes in through `ask`.
import { saveSummary, type SaveSummary } from '@pixel-hotel/shared';
import { syncedText } from '../ui/accountText.ts';
import type { CloudSave } from './cloudSave.ts';

/** Hidden at least this long before the return check runs (ms). */
export const RETURN_CHECK_MS = 60_000;

export interface PullSides {
  local: SaveSummary | null;
  cloud: SaveSummary | null;
  localAt: number | null;
  remoteAt: number | null;
  /** The other account whose game this device holds (absent = the player's own); remoteAt null = this account has no cloud save yet. */
  owner?: string;
}

export interface CloudPullDeps {
  cloud: Pick<CloudSave, 'signedIn' | 'checkCloud' | 'peekCloud' | 'resolve'>;
  /** The stored save file text of this device now. */
  localText(): string | null;
  /** The savedAt of the save the game was opened from (before any write of this session); null = a new game. */
  bootLocalAt: number | null;
  now(): number;
  /** The card 'load the other device's save?': true = load it. */
  offerLoad(sides: PullSides): Promise<boolean>;
  /** The two-sided choice: null = decide later. */
  chooseSide(sides: PullSides): Promise<'local' | 'cloud' | null>;
  /** Loads the cloud's text (the game reloads). Only called after a yes. */
  importSave(text: string): void;
  /** The cloud save is from a newer version of the game: only a reload (the new version) can open it. */
  tooNew(): void;
  /** This device's game was kept: write it now (stamped above the new sync time). It is never loaded again: what was played during the upload stays. */
  keepLocal(): boolean | void;
  /** A short line (a failure after a yes, a kept save). */
  say(text: string): void;
}

export interface CloudPull {
  /** The start check (call once the game is on screen). */
  start(): Promise<PullOutcome>;
  /** The page was hidden: remembers this device's save time (what was played here) and when. */
  hidden(): void;
  /** The page is back: checks when it was hidden RETURN_CHECK_MS or longer. */
  visible(): Promise<PullOutcome>;
  /** True while a check or its card is open (the autosync's 'newer in the cloud' toast keeps quiet then). */
  readonly busy: boolean;
}

/** What a check did (tests read it). */
export type PullOutcome = 'skipped' | 'none' | 'declined' | 'loaded' | 'kept' | 'failed';

const savedAtOf = (text: string | null): number | null => saveSummary(text)?.savedAt ?? null;

export function createCloudPull(d: CloudPullDeps): CloudPull {
  let busy = false;
  let hiddenAt: number | null = null;
  let hiddenLocalAt: number | null = null;
  /** The cloud save time the player already said 'not now' to (asked again only when the cloud moves on). */
  let declinedAt: string | number | null | undefined;

  async function check(localAt: number | null): Promise<PullOutcome> {
    if (busy || !d.cloud.signedIn()) return 'skipped';
    busy = true;
    try {
      const r = await d.cloud.checkCloud(localAt);
      if (!r.ok) {
        if (r.error === 'cloud_too_new') d.tooNew();
        return 'failed';
      }
      if (r.action === 'none') return 'none';
      if ((r.proof || r.remoteAt) === declinedAt) return 'declined';
      const peek = await d.cloud.peekCloud();
      const sides: PullSides = {
        local: saveSummary(d.localText()),
        cloud: peek.ok ? saveSummary(peek.text) : null,
        // The time it was really played: opening writes the save again with the time of now, which would make an old backup look like the newest.
        localAt: localAt ?? savedAtOf(d.localText()),
        remoteAt: r.remoteAt,
        ...(r.owner === undefined ? {} : { owner: r.owner }),
      };
      const choice: 'local' | 'cloud' | null = r.action === 'offer_load' ? ((await d.offerLoad(sides)) ? 'cloud' : null) : await d.chooseSide(sides);
      if (choice === null) {
        declinedAt = r.proof || r.remoteAt;
        return 'declined';
      }
      // The yes: resolve fetches the cloud save (or re-stamps and uploads this device's) ); then the game loads it.
      const done = await d.cloud.resolve(choice, d.localText(), d.now(), r.remoteAt, r.proof);
      if (!done.ok && done.error === 'cloud_changed') {
        busy = false;
        return await check(localAt); // another device saved while the card was open: ask again, with that save
      }
      if (!done.ok) {
        d.say('The cloud could not be reached. Nothing was changed; try Menu > Account > Sync now.');
        return 'failed';
      }
      if (choice === 'local') {
        d.say(syncedText('kept', d.keepLocal() !== false));
        return 'kept';
      }
      d.importSave(done.text);
      return 'loaded';
    } finally {
      busy = false;
    }
  }

  return {
    get busy() {
      return busy;
    },
    start: () => check(d.bootLocalAt),
    hidden() {
      hiddenAt = d.now();
      hiddenLocalAt = savedAtOf(d.localText());
    },
    async visible() {
      if (hiddenAt === null || d.now() - hiddenAt < RETURN_CHECK_MS) return 'skipped';
      const at = hiddenLocalAt;
      hiddenAt = null;
      return check(at);
    },
  };
}
