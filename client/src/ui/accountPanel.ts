// The Account panel (ON-5, docs/PLAN-ONLINE.md): open from More; only built when the cloud build flag is on (VITE_CLOUD_SAVE=1 + VITE_SERVER_URL).
// Create account / log in (name + password, 13+ box, no email), log out, cloud save status, Sync now and the save-conflict dialog.
// Holds no rule: sync decisions are shared/src/saveConflict.ts + api/cloudSave.ts.

import { saveSummary } from '@pixel-hotel/shared';
import type { CloudResult, CloudSave, SyncResult } from '../api/cloudSave.ts';
import './accountSheets.css';
import { accountMessage, saveTime, syncedText, NOT_STORED_TEXT } from './accountText.ts';
import { DELETE_TEXT } from './deleteAccountFlow.ts';
import { newTabLink } from './deleteAccountSheet.ts';
import { el, textButton } from './dom.ts';
import { panelShell } from './panelShell.ts';
import { askSaveConflict } from './saveConflictDialog.ts';

export interface AccountHooks {
  cloud: CloudSave;
  /** The stored save file text of this device (with its real savedAt), or null. */
  localSaveText(): string | null;
  /** Writes the changes that still wait. False = the running game is not on this device (storage full or blocked). */
  storeNow?(): boolean;
  /** Loads a cloud save (the game reloads). */
  importCloudSave(text: string): void;
  /** The cloud save needs a newer version of the game: offers the reload. */
  cloudTooNew?(): void;
  /** Sends the last changes before a log out; false = they could not be saved online. */
  lastSync?(): Promise<boolean>;
  /** Why the automatic save stands still (CloudAutoSync.trouble), or null. */
  trouble?(): string | null;
  /** This device's game was kept: write it now (cloudPull.ts keepLocal). */
  keepLocal(): void;
  /** The clock (passed in). */
  now(): number;
  /** Opens the Delete account sheet (3D page); the button shows only when signed in. Omitted = no button. */
  deleteAccount?(): Promise<{ deleted: boolean; message: string }>;
  /** The privacy page (a relative URL); omitted = no link. */
  privacyUrl?: string;
  /** L8 guests (omitted = the panel knows no guests). */
  guest?: {
    /** Opens the 'Save your game' sheet (guest -> name + password); true = upgraded. */
    upgrade(): Promise<boolean>;
    /** Opens the 'Use your recovery code' sheet; true = signed in with a new password. */
    recover(): Promise<boolean>;
    /** 'Save online' while switched off on this device: makes (or finds) the guest again. Answers a line to show. */
    start(): Promise<string>;
    /** 'Stop saving online': the guest delete (asks first). */
    stop(): Promise<{ deleted: boolean; message: string }>;
  };
}

export interface AccountPanel {
  readonly el: HTMLElement;
  /** Redraw from the stored session (call when the panel opens). */
  refresh(): void;
}

export function createAccountPanel(parent: HTMLElement, hooks: AccountHooks): AccountPanel {
  const shell = panelShell(parent, 'workshop-panel account-panel', 'Account');
  const { cloud } = hooks;
  const note = el('p', 'panel-note account-status');
  const message = el('p', 'panel-note account-message');
  message.setAttribute('role', 'status');
  const name = el('input', 'name-input');
  name.type = 'text';
  name.maxLength = 16;
  name.placeholder = 'Name';
  name.autocomplete = 'username';
  name.setAttribute('aria-label', 'Account name');
  const pass = el('input', 'name-input');
  pass.type = 'password';
  pass.maxLength = 72;
  pass.placeholder = 'Password (8 or more)';
  pass.autocomplete = 'current-password';
  pass.setAttribute('aria-label', 'Password');
  // S0 ONLINE TEST: the invite word, shown only when the server's health says registering needs one (a test server).
  const invite = el('input', 'name-input account-invite');
  invite.type = 'text';
  invite.maxLength = 64;
  invite.placeholder = 'Invite word';
  invite.autocomplete = 'off';
  invite.setAttribute('aria-label', 'Invite word');
  let inviteNeeded = false;
  let inviteAsked = false;
  const ageRow = el('label', 'volume-row account-age');
  const age = el('input');
  age.type = 'checkbox';
  ageRow.append(age, el('span', '', 'I am 13 or older'));
  const privacy = el('p', 'panel-note', 'Only a name and a password. No email. Offline play always works without an account.');

  const registerBtn = textButton('Create account', () => {});
  const loginBtn = textButton('Log in', () => {});
  const logoutBtn = textButton('Log out', () => {});
  const syncBtn = textButton('Sync now', () => {});
  registerBtn.classList.add('primary');
  loginBtn.classList.add('primary');
  const deleteBtn = textButton('Delete account', () => {}, 'quiet account-delete');
  deleteBtn.title = DELETE_TEXT.rowHint;
  // L8 guest rows (hidden unless hooks.guest): upgrade, stop, start again, recover by code.
  const upgradeBtn = textButton('Save your game', () => {}, 'primary');
  const stopBtn = textButton('Stop saving online', () => {}, 'quiet account-delete');
  const startBtn = textButton('Save online on this device', () => {});
  const recoverBtn = textButton('Forgot password? Use your recovery code', () => {}, 'quiet');
  const haveOne = el('p', 'panel-note', 'Already have an account? Log in:');
  const busyBtns = [registerBtn, loginBtn, logoutBtn, syncBtn, deleteBtn, upgradeBtn, stopBtn, startBtn, recoverBtn];

  const say = (text: string): void => {
    message.textContent = text;
  };
  const show = (): void => {
    const user = cloud.username();
    const guest = hooks.guest !== undefined && cloud.isGuest();
    const ended = cloud.sessionEnded();
    const trouble = user === null && !guest ? null : (hooks.trouble?.() ?? null);
    const other = cloud.otherOwner();
    const why = trouble === null ? '' : trouble !== 'behind' ? ` Not saving online now: ${accountMessage(trouble)}` : other ? ` This device holds ${other}'s game. Tap Sync now to choose.` : ` ${accountMessage('newer_on_server')}`;
    note.textContent = user
      ? `Signed in as ${user}. Last synced: ${saveTime(cloud.lastSyncedAt())}.${why}`
      : ended
        ? `You were signed out, ${ended}. Log in again to keep saving online. Your game is safe on this device.`
      : guest
        ? `Playing as a guest on this device. Last synced: ${saveTime(cloud.lastSyncedAt())}.${why || ' Save it with a name to keep it for good.'}`
        : 'Not signed in. Your game is only on this device.';
    for (const x of [name, pass, loginBtn]) x.hidden = user !== null;
    for (const x of [ageRow, privacy, registerBtn]) x.hidden = user !== null || guest; // a guest upgrades instead of registering a second account
    invite.hidden = !inviteNeeded || user !== null || guest;
    if (!inviteAsked && user === null) {
      inviteAsked = true;
      void cloud.inviteNeeded().then((on) => {
        inviteNeeded = on;
        if (on) show();
      });
    }
    logoutBtn.hidden = user === null;
    syncBtn.hidden = user === null && !guest;
    deleteBtn.hidden = user === null || !hooks.deleteAccount;
    for (const x of [upgradeBtn, stopBtn, haveOne]) x.hidden = !guest;
    startBtn.hidden = !hooks.guest || guest || user !== null || !cloud.guestOff();
    recoverBtn.hidden = !hooks.guest || user !== null;
  };
  const guard = (run: () => Promise<void>): (() => void) => () => {
    if (busyBtns.some((b) => b.disabled)) return;
    for (const b of busyBtns) b.disabled = true;
    void run().finally(() => {
      for (const b of busyBtns) b.disabled = false;
      show();
    });
  };

  /** The save on the device goes up (or is replaced), so what still waits is written first; when that fails nothing is synced. */
  const stored = (): boolean => hooks.storeNow?.() ?? true;
  async function syncNow(): Promise<void> {
    if (!stored()) return say(NOT_STORED_TEXT);
    return handleSync(await cloud.syncNow(hooks.localSaveText()));
  }

  /** Applies a finished sync: download = import (reload), conflict = ask, else a status line. */
  async function handleSync(r: SyncResult): Promise<void> {
    if (!r.ok) {
      if (r.error === 'cloud_too_new') hooks.cloudTooNew?.();
      return say(accountMessage(r.error));
    }
    if (r.action === 'download') {
      if (!stored()) return say(NOT_STORED_TEXT);
      say('Loading the cloud save...');
      hooks.importCloudSave(r.text);
      return;
    }
    if (r.action === 'conflict') {
      say('Two different saves. Choose one.');
      // O2: both sides' contents (the cloud one read for showing only; a failed read shows the times alone).
      const peek = await cloud.peekCloud();
      const details = { local: saveSummary(hooks.localSaveText()), cloud: peek.ok ? saveSummary(peek.text) : null, now: hooks.now(), ...(r.owner === undefined ? {} : { owner: r.owner }) };
      const choice = await askSaveConflict(parent, r.localAt, r.remoteAt, details);
      if (choice === null) return say('Nothing changed. Tap Sync now to choose later.');
      if (!stored()) return say(NOT_STORED_TEXT);
      const done = await cloud.resolve(choice, hooks.localSaveText(), hooks.now(), r.remoteAt, r.proof);
      if (!done.ok && done.error === 'cloud_changed') return syncNow(); // asks again, with the newer save
      if (!done.ok) return say(accountMessage(done.error));
      if (choice === 'local') {
        hooks.keepLocal();
        return say(syncedText('kept', stored()));
      }
      say('Loading the cloud save...');
      hooks.importCloudSave(done.text);
      return;
    }
    say(syncedText(r.action, stored()));
  }

  const enter = (run: () => Promise<CloudResult>, okText: string) =>
    guard(async () => {
      const r = await run();
      pass.value = '';
      if (!r.ok) return say(accountMessage(r.error));
      say(okText);
      show();
      await syncNow();
    });
  registerBtn.onclick = enter(
    () => cloud.register(name.value.trim(), pass.value, age.checked, inviteNeeded ? invite.value.trim() : undefined),
    'Account created. You are signed in.',
  );
  loginBtn.onclick = enter(() => cloud.login(name.value.trim(), pass.value), 'Signed in.');
  logoutBtn.onclick = guard(async () => {
    say('Saving your last changes...');
    const sent = (await hooks.lastSync?.()) ?? true;
    await cloud.logout();
    say(sent ? 'Signed out. Your game stays on this device.' : 'Signed out. Your last changes could not be saved online: they are on this device only.');
  });
  syncBtn.onclick = guard(async () => syncNow());

  deleteBtn.onclick = guard(async () => {
    const r = await hooks.deleteAccount?.();
    if (r) say(r.deleted ? DELETE_TEXT.done : r.message || 'Nothing was deleted.');
  });

  upgradeBtn.onclick = guard(async () => {
    if (await hooks.guest?.upgrade()) say('Saved. You are signed in.');
  });
  recoverBtn.onclick = guard(async () => {
    if (!(await hooks.guest?.recover())) return;
    say('New password set. You are signed in.');
    show();
    await syncNow();
  });
  startBtn.onclick = guard(async () => say((await hooks.guest?.start()) ?? ''));
  stopBtn.onclick = guard(async () => {
    const r = await hooks.guest?.stop();
    if (r) say(r.deleted ? 'Online saving stopped. Your game stays on this device.' : r.message || 'Nothing was changed.');
  });

  shell.body.append(note, upgradeBtn, startBtn, haveOne, name, pass, invite, ageRow, privacy, registerBtn, loginBtn, recoverBtn, syncBtn, logoutBtn, message);
  if (hooks.privacyUrl) shell.body.append(newTabLink('Privacy', hooks.privacyUrl));
  shell.body.append(deleteBtn, stopBtn);
  show();
  return { el: shell.el, refresh: show };
}
