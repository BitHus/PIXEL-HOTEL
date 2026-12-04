// 3D CLOUD SAVE (O2, docs/PLAN-ONLINE-3D.md 2A). The same cloud client as the 2D page (api/cloudSave.ts + cloudAutoSync.ts), but on the
// 3D page's PREFIXED storage: the session and last-sync keys live under 'ph3d:' too, so the 3D page and the 2D page never share a
// session or a sync time and never push different saves into one account (the 2D page keeps cloud OFF, game/cloudFlag2d.ts).
// Behind the build flag (VITE_CLOUD_SAVE=1 + VITE_SERVER_URL, default OFF): without it nothing here runs and no tile shows.
import { cloudConfig, createCloudSave, type CloudSave } from '../../api/cloudSave.ts';
import { createCloudAutoSync, type CloudAutoSync } from '../../api/cloudAutoSync.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { saveKey } from '@pixel-hotel/shared';
import { createAccountPanel } from '../../ui/accountPanel.ts';
import { DELETE_TEXT, PRIVACY_URL } from '../../ui/deleteAccountFlow.ts';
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

export interface Cloud3d {
  cloud: CloudSave;
  auto: CloudAutoSync;
}

/** The cloud + autosync on `storage` (the prefixed 3D one): every successful write of the save key calls auto.changed(). Null when the flag is off. */
export function wireCloud3d(env: { VITE_CLOUD_SAVE?: string; VITE_SERVER_URL?: string }, d: Cloud3dDeps): Cloud3d | null {
  const cfg = cloudConfig(env);
  if (!cfg) return null;
  const cloud = createCloudSave(cfg, d.storage, d.fetchFn);
  const auto = createCloudAutoSync({
    cloud,
    localText: () => d.storage.get(saveKey()),
    setTimer: d.setTimer ?? ((fn, ms) => window.setTimeout(fn, ms)),
    clearTimer: d.clearTimer ?? ((h) => window.clearTimeout(h as number)),
    onBehind: () => d.toast('The cloud has a newer save: open Menu > Account and choose Sync now.'),
    onTooNew: () => d.toast('Server is updating. Your game is saved on this device; it will try again later.'),
  });
  const rawSet = d.storage.set.bind(d.storage);
  d.storage.set = (key, value) => {
    const ok = rawSet(key, value);
    if (ok && key === saveKey()) auto.changed();
    return ok;
  };
  return { cloud, auto };
}

export interface Cloud3dUi {
  ui: HTMLElement;
  panels: Panels;
  addToMenu(icon: HudIcon, label: string, tip: string, on: () => void): unknown;
  importSave(text: string): { ok: boolean };
  /** The one Menu: Settings > Account gets 'Delete account' (only while signed in). */
  menu: Pick<GameMenu, 'addSetting' | 'close'>;
}

/** Wires the cloud, the Account panel and the menu tile; returns null (and adds nothing) when the flag is off. */
export function setupCloud3d(env: { VITE_CLOUD_SAVE?: string; VITE_SERVER_URL?: string }, d: Cloud3dDeps, h: Cloud3dUi): Cloud3d | null {
  const c = wireCloud3d(env, d);
  if (!c) return null;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void c.auto.flush();
  });
  window.addEventListener('pagehide', () => void c.auto.flush());
  // DELETE ACCOUNT (Play rule): one sheet, opened from Settings > Account and from the Account panel. cloud.deleteAccount signs this
  // device out on success; the save on this device is never touched, so the game simply goes on offline.
  const askDelete = async (): Promise<{ deleted: boolean; message: string }> => {
    const username = c.cloud.username();
    if (username === null) return { deleted: false, message: '' };
    const r = await askDeleteAccount(h.ui, { username, deleteAccount: (password) => c.cloud.deleteAccount(password) });
    if (r.deleted) d.toast('Account deleted. Your game stays on this device.');
    return r;
  };
  const account = createAccountPanel(h.ui, {
    deleteAccount: askDelete,
    privacyUrl: PRIVACY_URL,
    cloud: c.cloud,
    localSaveText: () => d.storage.get(saveKey()),
    importCloudSave: (text) => {
      if (h.importSave(text).ok) window.location.reload();
    },
    now: () => Date.now(),
  });
  h.panels.add('account', account.el, () => account.refresh());
  h.addToMenu('account', 'Account', 'Account: keep your game in the cloud', () => h.panels.toggle('account'));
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
  return c;
}
