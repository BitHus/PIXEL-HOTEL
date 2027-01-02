// 3D CLOUD SAVE (O2, docs/PLAN-ONLINE-3D.md 2A). The same cloud client as the 2D page (api/cloudSave.ts + cloudAutoSync.ts), but on the
// 3D page's PREFIXED storage: the session and last-sync keys live under 'ph3d:' too, so the 3D page and the 2D page never share a
// session or a sync time and never push different saves into one account (the 2D page keeps cloud OFF, game/cloudFlag2d.ts).
// Behind the build flag (VITE_CLOUD_SAVE=1 + VITE_SERVER_URL, default OFF): without it nothing here runs and no tile shows.
import { cloudConfig, createCloudSave, type CloudSave } from '../../api/cloudSave.ts';
import { createCloudAutoSync, type CloudAutoSync } from '../../api/cloudAutoSync.ts';
import { createCloudPull } from '../../api/cloudPull.ts';
import { backBeforeCloud, hasBeforeCloud, replaceKeeping } from '../../api/beforeCloud.ts';
import { askLoadCloud, askReload, askSaveConflict } from '../../ui/saveConflictDialog.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { SAVE_PROMPT_LINES, SAVE_PROMPT_RECORD_KEY, guestFlags, parseSavePromptRecord, saveKey, savePromptDue, savePromptFacts, savePromptShown, type SavePromptReason } from '@pixel-hotel/shared';
import { guestCardOpen, showAgeLine, showSavePrompt } from '../../ui/accountGuestPrompt.ts';
import { createAccountPanel } from '../../ui/accountPanel.ts';
import { NOT_STORED_TEXT, accountMessage, cloudNotSavingText } from '../../ui/accountText.ts';
import { askUpgrade } from '../../ui/accountUpgradeSheet.ts';
import { DELETE_TEXT, GUEST_DELETE_TEXT, PRIVACY_URL } from '../../ui/deleteAccountFlow.ts';
import { askDeleteAccount } from '../../ui/deleteAccountSheet.ts';
import type { GameMenu } from './gameMenu3d.ts';
import type { Panels } from '../../ui/panels.ts';
import type { HudIcon } from './hudIcons.ts';

export interface Cloud3dDeps {
  storage: SaveStorage;
  toast(text: string): void;
  fetchFn?: typeof fetch;
  setTimer?(fn: () => void, ms: number): unknown;
  clearTimer?(h: unknown): void;
}

/** The build flags this file reads. L8 guests need BOTH the cloud flag and VITE_GUEST_ACCOUNTS=1 (default off). */
export interface CloudEnv {
  VITE_CLOUD_SAVE?: string;
  VITE_SERVER_URL?: string;
  VITE_GUEST_ACCOUNTS?: string;
  VITE_GUEST_AGE_AT_START?: string;
}

export interface Cloud3d {
  cloud: CloudSave;
  auto: CloudAutoSync;
  /** L8: guests on for this build, and whether the 13+ line comes before the guest is made. */
  guest: { on: boolean; ageAtStart: boolean };
  /** L8: called after every successful write of the game save (the save prompt and the quiet guest sign-in hang here). */
  onSaved: ((text: string) => void) | null;
  /** The automatic save got stuck or runs again (the mark on the Account tile). */
  onTrouble: (() => void) | null;
  /** O1: true while the pull on start / return is checking or its card is open. */
  pullBusy: () => boolean;
}

/** How often the save prompt rule looks at the save (it parses the save text, so not on every write). */
export const SAVE_PROMPT_CHECK_MS = 60_000;
/** A quiet new try to get the guest session back after it ended (expired, server away). */
export const GUEST_RETRY_MS = 5 * 60_000;
/** The prompt waits this long after its moment, so it never lands on top of the night card or a pack opening. */
export const SAVE_PROMPT_DELAY_MS = 6_000;

/**
 * L8 SAVE PROMPT for this device: the reason to show it now, or null. Reads the device record first (cheap) and parses the save text
 * only when the pace rule would allow a prompt at all. Does NOT write the record: the caller does when the card is really shown.
 */
export function savePromptNow(isGuest: boolean, storage: SaveStorage, saveText: string | null, now: number): SavePromptReason | null {
  const rec = parseSavePromptRecord(storage.get(SAVE_PROMPT_RECORD_KEY));
  if (saveText === null || savePromptDue(isGuest, { nightDone: true, packsOpened: 1, level: 99, busy: false }, rec, now) === null) return null;
  let state: unknown;
  try {
    state = (JSON.parse(saveText) as { state?: unknown }).state;
  } catch {
    return null;
  }
  return savePromptDue(isGuest, savePromptFacts(state), rec, now);
}

/** The cloud + autosync on `storage` (the prefixed 3D one): every successful write of the save key calls auto.changed(). Null when the flag is off. */
export function wireCloud3d(env: CloudEnv, d: Cloud3dDeps): Cloud3d | null {
  const cfg = cloudConfig(env);
  if (!cfg) return null;
  const cloud = createCloudSave(cfg, d.storage, d.fetchFn);
  const auto = createCloudAutoSync({
    // The automatic save pushes for ANY session: a guest has no name, so 'signed in' stands in for it here.
    cloud: { username: () => (cloud.signedIn() ? (cloud.username() ?? 'guest') : null), pushIfAhead: (text) => cloud.pushIfAhead(text) },
    localText: () => d.storage.get(saveKey()),
    setTimer: d.setTimer ?? ((fn, ms) => window.setTimeout(fn, ms)),
    clearTimer: d.clearTimer ?? ((h) => window.clearTimeout(h as number)),
    // O1: quiet while the pull card asks the same question.
    onBehind: () => {
      const other = cloud.otherOwner();
      if (!c.pullBusy()) d.toast(other ? `This device holds ${other}'s game: Menu, Account, Sync now.` : 'Newer cloud save: Menu, Account, Sync now.');
    },
    ended: () => cloud.sessionEnded() !== null,
    onTrouble: () => c.onTrouble?.(),
    onTooNew: () => d.toast('Server updating. Saved on this device.'),
    onNotSaving: (error) => d.toast(cloudNotSavingText(error)), // AU-4
  });
  const rawSet = d.storage.set.bind(d.storage);
  d.storage.set = (key, value) => {
    const ok = rawSet(key, value);
    if (ok && key === saveKey()) {
      auto.changed();
      c.onSaved?.(value);
    }
    return ok;
  };
  const c: Cloud3d = { cloud, auto, guest: guestFlags(env), onSaved: null, onTrouble: null, pullBusy: () => false };
  return c;
}

/**
 * L8: this device quietly becomes (or stays) a guest, when guests are on, nobody is signed in, the device did not switch it off, and
 * the 13+ line is done (or not asked at start). Never an error to the player; a new guest's first save goes up at once.
 * Returns what happened, for tests: 'no' = not tried.
 */
export async function quietGuest(c: Cloud3d): Promise<'no' | 'ok' | 'failed'> {
  if (!c.guest.on || c.cloud.signedIn() || c.cloud.guestOff() || (c.guest.ageAtStart && !c.cloud.ageOk())) return 'no';
  const r = await c.cloud.ensureGuest();
  if (!r.ok) return 'failed';
  c.auto.changed();
  return 'ok';
}

export interface Cloud3dUi {
  ui: HTMLElement;
  panels: Panels;
  addToMenu(icon: HudIcon, label: string, tip: string, on: () => void): HTMLElement;
  importSave(text: string): { ok: boolean; message?: string };
  /** Writes the running game to the device now (LocalGameAPI.save). */
  saveNow(): boolean | void;
  /** Writes the changes that still wait; false = they are not on the device. */
  storeNow?(): boolean;
  /** The one Menu: Settings > Account gets 'Delete account' (only while signed in). */
  menu: Pick<GameMenu, 'addSetting' | 'close'>;
  /** O1: the savedAt of the save the game was opened from (LocalGameAPI.openedSavedAt); null = a new game. */
  bootLocalAt?: number | null;
}

function offerReload(ui: HTMLElement): void {
  void askReload(ui).then((yes) => yes && window.location.reload());
}

/** O1: the start check waits this long after the HUD is up, so the first frame and the opening cards come first (ms). */
export const PULL_START_DELAY_MS = 1_500;

/** A log out waits at most this long for the last changes to go up (ms). */
export const LAST_SYNC_MS = 8_000;
/** The server takes one upload per 2 s: a last push refused for that is tried once more after this (ms). */
const LAST_SYNC_AGAIN_MS = 2_200;

/**
 * Loads a cloud save after a yes: this device's game is kept first (api/beforeCloud.ts), and only a save that is really stored here counts as
 * synced. Refused (storage full) = nothing changed, and the next push still sees the cloud as newer.
 */
export function loadCloudText(text: string, h: Pick<Cloud3dUi, 'importSave' | 'saveNow'>, d: Pick<Cloud3dDeps, 'storage' | 'toast'>, cloud: Pick<CloudSave, 'markLoaded'>, reload: () => void = () => window.location.reload()): void {
  // Not on the device = the kept game would miss the last changes: nothing is replaced.
  if (h.saveNow() === false) return d.toast(NOT_STORED_TEXT);
  const r = replaceKeeping(d.storage, text, h.importSave);
  if (!r.ok) return d.toast(r.message);
  cloud.markLoaded(text);
  h.saveNow(); // stamped after the sync time, so it is this device's newer play (refused = the loaded save itself opens, which is in sync)
  reload();
}

/** Swaps back to the game from before the cloud load. The game now is kept for the way back, so it must be on the device first. */
export function swapBackCloud(h: Pick<Cloud3dUi, 'importSave' | 'saveNow'>, d: Pick<Cloud3dDeps, 'storage' | 'toast'>, reload: () => void = () => window.location.reload()): void {
  if (h.saveNow() === false) return d.toast(NOT_STORED_TEXT);
  const r = backBeforeCloud(d.storage, h.importSave);
  if (r.ok) reload();
  else d.toast(r.message);
}

/** The last changes go up before a log out. False = they could not (too slow, no network, a choice still open). */
export async function lastSync(cloud: Pick<CloudSave, 'pushIfAhead'>, saveNow: () => boolean | void, text: () => string | null, wait: (ms: number) => Promise<void>): Promise<boolean> {
  const stored = saveNow() !== false; // not on the device = the push below lacks the last changes
  const send = async (): Promise<boolean> => {
    let r = await cloud.pushIfAhead(text());
    if (!r.ok && r.error === 'rate_limited') {
      await wait(LAST_SYNC_AGAIN_MS);
      r = await cloud.pushIfAhead(text());
    }
    return stored && r.ok && r.action !== 'behind';
  };
  return Promise.race([send(), wait(LAST_SYNC_MS).then(() => false)]);
}

/** O1 + O2: the pull on start and on return (api/cloudPull.ts) with its two cards; nothing loads without the player's yes. */
function wirePull(c: Cloud3d, d: Cloud3dDeps, h: Cloud3dUi): void {
  const pull = createCloudPull({
    cloud: c.cloud,
    localText: () => d.storage.get(saveKey()),
    bootLocalAt: h.bootLocalAt ?? null,
    now: () => Date.now(),
    offerLoad: (s) => askLoadCloud(h.ui, s.localAt, s.remoteAt ?? 0, { local: s.local, cloud: s.cloud, now: Date.now() }),
    chooseSide: (s) => askSaveConflict(h.ui, s.localAt ?? 0, s.remoteAt, { local: s.local, cloud: s.cloud, now: Date.now(), ...(s.owner === undefined ? {} : { owner: s.owner }) }),
    importSave: (text) => loadCloudText(text, h, d, c.cloud),
    keepLocal: () => h.saveNow(),
    tooNew: () => offerReload(h.ui),
    say: d.toast,
  });
  c.pullBusy = () => pull.busy;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') pull.hidden();
    else void pull.visible();
  });
  (d.setTimer ?? ((fn: () => void, ms: number) => window.setTimeout(fn, ms)))(() => void pull.start(), PULL_START_DELAY_MS);
}

/** Wires the cloud, the Account panel and the menu tile; returns null (and adds nothing) when the flag is off. */
export function setupCloud3d(env: CloudEnv, d: Cloud3dDeps, h: Cloud3dUi): Cloud3d | null {
  const wired = wireCloud3d(env, d);
  if (!wired) return null;
  const c: Cloud3d = wired;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void c.auto.flush();
  });
  window.addEventListener('pagehide', () => void c.auto.flush());
  wirePull(c, d, h);
  // DELETE ACCOUNT (Play rule): one sheet, opened from Settings > Account and from the Account panel. cloud.deleteAccount signs this
  // device out on success; the save on this device is never touched, so the game simply goes on offline.
  const askDelete = async (): Promise<{ deleted: boolean; message: string }> => {
    const username = c.cloud.username();
    const guest = c.cloud.isGuest();
    if (username === null && !guest) return { deleted: false, message: '' };
    const r = await askDeleteAccount(h.ui, { username: username ?? '', guest, deleteAccount: (password) => c.cloud.deleteAccount(password) });
    if (r.deleted) d.toast(guest ? 'Online saving stopped. Your game stays on this device.' : 'Account deleted. Your game stays on this device.');
    return r;
  };
  // L8 GUESTS (all of it only with VITE_GUEST_ACCOUNTS=1): the upgrade and recover sheets, the quiet guest, the 13+ line, the save prompt.
  const guestsOn = c.guest.on;
  const upgrade = async (): Promise<boolean> => {
    if (!c.cloud.isGuest()) return false;
    const r = await askUpgrade(h.ui, { mode: 'upgrade', send: (f) => c.cloud.upgrade(f.username, f.password, f.age13) });
    if (r.done) d.toast('Game saved under your name.');
    account.refresh();
    return r.done;
  };
  const recover = async (): Promise<boolean> => (await askUpgrade(h.ui, { mode: 'recover', send: (f) => c.cloud.recover(f.username, f.code, f.password) })).done;
  const account = createAccountPanel(h.ui, {
    deleteAccount: askDelete,
    privacyUrl: PRIVACY_URL,
    guest: guestsOn
      ? {
          upgrade,
          recover,
          stop: askDelete,
          start: async () => {
            c.cloud.setGuestOff(false);
            if (c.guest.ageAtStart && !c.cloud.ageOk()) {
              h.panels.toggle('account'); // the one line needs the screen; the panel comes back from the Menu
              askAge();
              return '';
            }
            const r = await c.cloud.ensureGuest();
            if (r.ok) c.auto.changed();
            return r.ok ? 'Saving online on this device.' : accountMessage(r.error);
          },
        }
      : undefined,
    cloud: c.cloud,
    localSaveText: () => d.storage.get(saveKey()),
    ...(h.storeNow ? { storeNow: h.storeNow } : {}),
    importCloudSave: (text) => loadCloudText(text, h, d, c.cloud),
    keepLocal: () => h.saveNow(),
    cloudTooNew: () => offerReload(h.ui),
    lastSync: () => lastSync(c.cloud, h.saveNow, () => d.storage.get(saveKey()), (ms) => new Promise((r) => window.setTimeout(r, ms))),
    trouble: () => c.auto.trouble,
    now: () => Date.now(),
  });
  h.panels.add('account', account.el, () => account.refresh());
  const tile = h.addToMenu('account', 'Account', 'Account: keep your game in the cloud', () => h.panels.toggle('account'));
  // The red dot stays while nothing is saved online (a session that ended, a choice waiting): the toast says it only once.
  c.onTrouble = () => {
    const dot = tile.querySelector<HTMLElement>('.new-dot');
    if (dot) dot.hidden = c.auto.trouble === null;
  };
  h.menu.addSetting(
    () => 'Back to the game from before the cloud save',
    () => {
      if (!window.confirm('Swap this game with the one this device had before the cloud save was loaded? You can swap back. The cloud save stays as it is until you choose.')) return;
      swapBackCloud(h, d);
    },
    'Loading a cloud save put your game of this device aside. This brings it back',
    'Account',
    () => hasBeforeCloud(d.storage),
  );
  h.menu.addSetting(
    () => DELETE_TEXT.row,
    () => {
      h.menu.close(); // one thing at a time: the sheet replaces the menu
      void askDelete().then((r) => {
        account.refresh();
        if (!r.deleted && r.message) d.toast(r.message);
      });
    },
    DELETE_TEXT.rowHint,
    'Account',
    () => c.cloud.username() !== null,
  );
  if (!guestsOn) return c;

  h.menu.addSetting(
    () => GUEST_DELETE_TEXT.title,
    () => {
      h.menu.close();
      void askDelete().then((r) => {
        account.refresh();
        if (!r.deleted && r.message) d.toast(r.message);
      });
    },
    'Removes your guest save from our server. The game on this device stays',
    'Account',
    () => c.cloud.isGuest(),
  );
  const setTimer = d.setTimer ?? ((fn: () => void, ms: number) => window.setTimeout(fn, ms));
  function askAge(): void {
    showAgeLine(h.ui, {
      yes: () => {
        c.cloud.setAgeOk();
        void quietGuest(c).then(() => account.refresh());
      },
      // 'Not now' = never by itself again on this device; Menu > Account > 'Save online on this device' asks again.
      no: () => c.cloud.setGuestOff(true),
    });
  }
  // FIRST START: the 13+ line (default mode) a little after the game is on screen, or the silent guest at once.
  if (!c.cloud.signedIn() && !c.cloud.guestOff()) {
    if (c.guest.ageAtStart && !c.cloud.ageOk()) setTimer(askAge, SAVE_PROMPT_DELAY_MS);
    else void quietGuest(c);
  }
  let lastCheck = 0;
  let lastGuestTry = Date.now();
  let waiting = false;
  c.onSaved = () => {
    const now = Date.now();
    // The guest session ended meanwhile (30 days, a server restart of the table): get it back quietly, at most every few minutes.
    if (!c.cloud.signedIn() && now - lastGuestTry >= GUEST_RETRY_MS) {
      lastGuestTry = now;
      void quietGuest(c);
    }
    if (waiting || now - lastCheck < SAVE_PROMPT_CHECK_MS || !c.cloud.isGuest()) return;
    lastCheck = now;
    if (savePromptNow(true, d.storage, d.storage.get(saveKey()), now) === null) return;
    // Wait a breath, then look again: the moment must still hold (not in a run by then) and nothing of ours may be on screen.
    waiting = true;
    setTimer(() => {
      waiting = false;
      const at = Date.now();
      const reason = savePromptNow(c.cloud.isGuest(), d.storage, d.storage.get(saveKey()), at);
      if (reason === null || guestCardOpen() || document.querySelector('.account-shade') !== null) return;
      d.storage.set(SAVE_PROMPT_RECORD_KEY, JSON.stringify(savePromptShown(parseSavePromptRecord(d.storage.get(SAVE_PROMPT_RECORD_KEY)), at)));
      showSavePrompt(h.ui, SAVE_PROMPT_LINES[reason], { save: () => void upgrade() });
    }, SAVE_PROMPT_DELAY_MS);
  };
  return c;
}
