// Cloud save client (docs/PLAN-ONLINE.md ON-1, stage A). A small module on its own: the game rules and LocalGameAPI know nothing about it.
// Behind a build flag that defaults to OFF: VITE_CLOUD_SAVE=1 plus VITE_SERVER_URL (the live game does not change without them).
// The local save stays the offline copy; the newest savedAt wins (the server decides on upload, decideSync decides here).

import { API_PATHS, DEVICE_SECRET_BYTES, GUEST_PATHS, deviceSecretFromBytes, isDeviceSecret, planSync, pullAction, restampSave, type PullAction } from '@pixel-hotel/shared';
import type { SaveStorage } from './saveStorage.ts';

export const CLOUD_SESSION_KEY = 'pixel-hotel-cloud-session';
/** The savedAt both sides had after the last successful sync on this device (a device setting, not part of the game save). */
export const CLOUD_LASTSYNC_KEY = 'pixel-hotel-cloud-lastsync';
/** The account (lower case) that CLOUD_LASTSYNC_KEY belongs to: a login as another account forgets the sync time, so A's game is never pushed into B's cloud save silently. */
export const CLOUD_LASTSYNC_USER_KEY = 'pixel-hotel-cloud-lastsync-user';

/** L8 GUEST (docs/PLAN-GUEST-ACCOUNTS.md): this device's random secret, the key to its guest save on the server. Never shown, never in the game save. */
export const CLOUD_DEVICE_KEY = 'pixel-hotel-cloud-device';
/** '1' = this device makes no guest by itself (after 'Stop saving online', a log out, or 'Not now'); Menu > Account turns it back on. */
export const CLOUD_GUEST_OFF_KEY = 'pixel-hotel-cloud-guest-off';
/** '1' = the 13+ box was ticked on this device (sent when the guest is made). */
export const CLOUD_AGE_OK_KEY = 'pixel-hotel-cloud-age13';
/** The last-sync owner mark of a guest (a real name can never contain brackets). */
const GUEST_SYNC_USER = '(guest)';

export interface CloudConfig {
  baseUrl: string;
}

/** The cloud config from the Vite env, or null (feature off). */
export function cloudConfig(env: { VITE_CLOUD_SAVE?: string; VITE_SERVER_URL?: string }): CloudConfig | null {
  if (env.VITE_CLOUD_SAVE !== '1' || !env.VITE_SERVER_URL) return null;
  return { baseUrl: env.VITE_SERVER_URL.replace(/\/+$/, '') };
}

/** ONLINE S1: the session token stored on this device (named account or guest), or null; the live socket signs in with it. */
export function sessionToken(storage: SaveStorage): string | null {
  try {
    const raw = storage.get(CLOUD_SESSION_KEY);
    const o = raw === null ? null : (JSON.parse(raw) as { token?: unknown });
    return o && typeof o.token === 'string' && o.token !== '' ? o.token : null;
  } catch {
    return null;
  }
}

export type SyncAction = 'upload' | 'download' | 'none';

/** What an automatic push did: 'behind' = the cloud changed too (or is newer), nothing was sent; the player chooses with Sync now. */
export type PushResult = CloudResult<{ action: 'uploaded' | 'unchanged' | 'behind' }>;

/** Newest savedAt wins. No cloud save yet = upload the local one; no local save = download; a tie changes nothing. */
export function decideSync(localSavedAt: number | null, remoteSavedAt: number | null): SyncAction {
  if (localSavedAt === null && remoteSavedAt === null) return 'none';
  if (remoteSavedAt === null) return 'upload';
  if (localSavedAt === null) return 'download';
  if (localSavedAt > remoteSavedAt) return 'upload';
  if (localSavedAt < remoteSavedAt) return 'download';
  return 'none';
}

export type CloudError = 'network' | 'unauthorized' | 'rate_limited' | 'too_large' | 'newer_on_server' | 'too_new' | string;

export type CloudResult<T = object> = ({ ok: true } & T) | { ok: false; error: CloudError };

/** What a sync did. 'download' carries the save text: the caller imports it (which reloads the page). */
export type SyncResult = CloudResult<
  { action: 'uploaded' | 'unchanged' } | { action: 'download'; text: string; savedAt: number } | { action: 'conflict'; localAt: number; remoteAt: number }
>;

export interface CloudSave {
  /** The signed-in name, or null (a GUEST has no name: null). */
  username(): string | null;
  /** True with any session: a named account or a guest. */
  signedIn(): boolean;
  /** True while this device plays as a guest (a session without a name). */
  isGuest(): boolean;
  /** True when this device must not make a guest by itself (CLOUD_GUEST_OFF_KEY). */
  guestOff(): boolean;
  setGuestOff(off: boolean): void;
  /** The 13+ tick of this device (kept so the one line is asked once). */
  ageOk(): boolean;
  setAgeOk(): void;
  /**
   * L8: makes sure this device has a session. With one already: nothing. Else signs in to this device's guest, or makes it (a new
   * device secret when there is none). 'guest_off' = switched off on this device. Quiet by design: the caller shows no error.
   */
  ensureGuest(): Promise<CloudResult<{ created: boolean }>>;
  /** L8: the guest becomes a named account (same save, same session). Answers the recovery code, shown ONCE. */
  upgrade(username: string, password: string, age13: boolean): Promise<CloudResult<{ recoveryCode: string }>>;
  /** L8: the recovery code + a new password signs this device in; answers the NEW recovery code. */
  recover(username: string, code: string, password: string): Promise<CloudResult<{ recoveryCode: string }>>;
  /** `invite` = the invite word of a test server (sent only when given; the server answers bad_invite without the right one). */
  register(username: string, password: string, age13: boolean, invite?: string): Promise<CloudResult>;
  /** S0: does the server ask an invite word to register? (GET /api/health `invite`; false when unknown or unreachable). */
  inviteNeeded(): Promise<boolean>;
  login(username: string, password: string): Promise<CloudResult>;
  logout(): Promise<void>;
  /**
   * Deletes the signed-in account on the server for good (cloud save, backups, shared rooms, public name); the password is asked again.
   * On success this device is signed out; the save on this device is NOT touched. 'bad_password' = nothing was deleted, still signed in.
   * A GUEST is deleted with the device secret (the password is ignored); the device then makes no new guest by itself.
   */
  deleteAccount(password: string): Promise<CloudResult>;
  /** Compares this device's save with the cloud one and uploads or fetches the newer. `localText` is the stored save file text (or null). */
  syncNow(localText: string | null): Promise<SyncResult>;
  /** The savedAt of the last successful sync on this device, or null. */
  lastSyncedAt(): number | null;
  /** After a 'conflict': the player's choice. 'cloud' fetches the cloud save (action 'download'); 'local' re-stamps this device's save above the cloud one and uploads it (action 'kept': the caller imports `text` so both sides match). */
  resolve(choice: 'cloud' | 'local', localText: string | null, now: number): Promise<CloudResult<{ action: 'download' | 'kept'; text: string; savedAt: number }>>;
  /** Puts this device's save in the cloud (first login: import the local save). A newer cloud save refuses it. */
  uploadLocal(localText: string): Promise<CloudResult>;
  /** The automatic save: uploads only when this device is the only side that changed (planSync 'upload'); never downloads, never asks, changes nothing else. */
  pushIfAhead(localText: string | null): Promise<PushResult>;
  /**
   * O1: what to offer for this device's save time `localAt` (pullAction): reads only /api/save/meta and the last sync time.
   * Writes NOTHING (no upload, no download, no sync time): the caller asks the player first.
   */
  checkCloud(localAt: number | null): Promise<CloudResult<{ action: PullAction; remoteAt: number | null }>>;
  /** O2: the cloud save text, only to SHOW it (the summary in the choice); changes nothing, not even the sync time. */
  peekCloud(): Promise<CloudResult<{ text: string; savedAt: number }>>;
}

interface Session {
  token: string;
  /** '' for a guest. */
  username: string;
  guest?: true;
}

const cryptoBytes = (n: number): Uint8Array => globalThis.crypto.getRandomValues(new Uint8Array(n));

export function createCloudSave(cfg: CloudConfig, storage: SaveStorage, fetchFn: typeof fetch = (...a) => fetch(...a), randomBytes: (n: number) => ArrayLike<number> = cryptoBytes): CloudSave {
  const readSession = (): Session | null => {
    try {
      const raw = storage.get(CLOUD_SESSION_KEY);
      const o = raw === null ? null : (JSON.parse(raw) as Partial<Session>);
      if (!o || typeof o.token !== 'string' || typeof o.username !== 'string') return null;
      return o.guest === true ? { token: o.token, username: '', guest: true } : { token: o.token, username: o.username };
    } catch {
      return null;
    }
  };
  const writeSession = (s: Session | null): void => {
    if (s) storage.set(CLOUD_SESSION_KEY, JSON.stringify(s));
    else storage.remove(CLOUD_SESSION_KEY);
  };

  async function call(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<{ status: number; body: Record<string, unknown> } | null> {
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    if (init.auth) {
      const s = readSession();
      if (!s) return { status: 401, body: { error: 'unauthorized' } };
      headers.authorization = `Bearer ${s.token}`;
    }
    try {
      const res = await fetchFn(cfg.baseUrl + path, { ...init, headers });
      let body: Record<string, unknown> = {};
      try {
        body = (await res.json()) as Record<string, unknown>;
      } catch {
        // An empty or non-JSON body: the status alone tells.
      }
      return { status: res.status, body };
    } catch {
      return null;
    }
  }

  /** `sessionCall` false = a call without the session (login, register, recover): its 401 is a wrong password, not an ended session (a guest typing a wrong password stays a guest). */
  const errorOf = (r: { status: number; body: Record<string, unknown> } | null, sessionCall = true): CloudError => {
    if (!r) return 'network';
    if (sessionCall && r.status === 401 && readSession()) writeSession(null); // the session ended: sign in again
    return typeof r.body.error === 'string' ? r.body.error : `http_${r.status}`;
  };

  const readLast = (): number | null => {
    const raw = storage.get(CLOUD_LASTSYNC_KEY);
    const v = raw === null ? NaN : Number(raw);
    return Number.isFinite(v) && v > 0 ? v : null;
  };
  const writeLast = (at: number): void => {
    storage.set(CLOUD_LASTSYNC_KEY, String(at));
    const s = readSession();
    if (s?.guest) storage.set(CLOUD_LASTSYNC_USER_KEY, GUEST_SYNC_USER);
    else if (s?.username) storage.set(CLOUD_LASTSYNC_USER_KEY, s.username.toLowerCase());
  };
  const savedAtOf = (text: string | null): number | null => {
    if (text === null) return null;
    try {
      const f = JSON.parse(text) as { savedAt?: unknown };
      return typeof f.savedAt === 'number' ? f.savedAt : null;
    } catch {
      return null;
    }
  };
  async function fetchCloud(): Promise<{ ok: true; text: string; savedAt: number } | { ok: false; error: CloudError }> {
    const got = await call('/api/save', { auth: true });
    if (!got || got.status !== 200 || typeof got.body.save !== 'object' || got.body.save === null) return { ok: false, error: errorOf(got) };
    const save = got.body.save as { savedAt?: unknown };
    const at = typeof got.body.savedAt === 'number' ? got.body.savedAt : typeof save.savedAt === 'number' ? save.savedAt : 0;
    return { ok: true, text: JSON.stringify(got.body.save), savedAt: at };
  }

  const json = (body: object): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const readDevice = (): string | null => {
    const d = storage.get(CLOUD_DEVICE_KEY);
    return isDeviceSecret(d) ? d : null;
  };
  /** A named account takes over this device: its unused guest is removed from the server (best effort) and no guest is made here again by itself. */
  async function dropGuest(): Promise<void> {
    const s = readSession();
    const device = readDevice();
    if (s?.guest && device) await call(API_PATHS.accountDelete, { ...json({ device }), auth: true });
    storage.remove(CLOUD_DEVICE_KEY);
    storage.set(CLOUD_GUEST_OFF_KEY, '1');
  }

  async function enter(path: string, username: string, body: object, okStatus: number): Promise<CloudResult<{ body: Record<string, unknown> }>> {
    const r = await call(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r || r.status !== okStatus || typeof r.body.token !== 'string') return { ok: false, error: errorOf(r, false) };
    const name = typeof r.body.username === 'string' ? r.body.username : username;
    await dropGuest();
    // Another (or an unknown) account than the last sync on this device: forget that sync time, so the first sync asks instead of overwriting.
    if (storage.get(CLOUD_LASTSYNC_USER_KEY) !== name.toLowerCase()) {
      storage.remove(CLOUD_LASTSYNC_KEY);
      storage.remove(CLOUD_LASTSYNC_USER_KEY);
    }
    writeSession({ token: r.body.token, username: name });
    return { ok: true, body: r.body };
  }
  const plain = (r: CloudResult<{ body: Record<string, unknown> }>): CloudResult => (r.ok ? { ok: true } : r);

  async function guestEnter(path: string, body: object): Promise<{ ok: true; status: number } | { ok: false; error: CloudError }> {
    const r = await call(path, json(body));
    if (!r || (r.status !== 200 && r.status !== 201) || typeof r.body.token !== 'string' || r.body.guest !== true) return { ok: false, error: errorOf(r, false) };
    // The sync time of another owner (a named account that was here before) is not this guest's.
    if (storage.get(CLOUD_LASTSYNC_USER_KEY) !== GUEST_SYNC_USER) {
      storage.remove(CLOUD_LASTSYNC_KEY);
      storage.remove(CLOUD_LASTSYNC_USER_KEY);
    }
    writeSession({ token: r.body.token, username: '', guest: true });
    return { ok: true, status: r.status };
  }

  return {
    username: () => {
      const s = readSession();
      return s && !s.guest ? s.username : null;
    },
    signedIn: () => readSession() !== null,
    isGuest: () => readSession()?.guest === true,
    guestOff: () => storage.get(CLOUD_GUEST_OFF_KEY) === '1',
    setGuestOff: (off) => (off ? void storage.set(CLOUD_GUEST_OFF_KEY, '1') : storage.remove(CLOUD_GUEST_OFF_KEY)),
    ageOk: () => storage.get(CLOUD_AGE_OK_KEY) === '1',
    setAgeOk: () => void storage.set(CLOUD_AGE_OK_KEY, '1'),
    async ensureGuest() {
      if (readSession()) return { ok: true, created: false };
      if (storage.get(CLOUD_GUEST_OFF_KEY) === '1') return { ok: false, error: 'guest_off' };
      const age13 = storage.get(CLOUD_AGE_OK_KEY) === '1' ? { age13: true } : {};
      let device = readDevice();
      if (device) {
        const again = await guestEnter(GUEST_PATHS.guestSession, { device });
        if (again.ok) return { ok: true, created: false };
        // bad_device = the server no longer knows this guest (cleaned up after long inactivity): start a fresh one below. Anything else: try later.
        if (again.error !== 'bad_device') return again;
      } else {
        device = deviceSecretFromBytes(randomBytes(DEVICE_SECRET_BYTES));
        // Without a stored secret a guest could never be opened again: no storage = no guest.
        if (!device || !storage.set(CLOUD_DEVICE_KEY, device)) return { ok: false, error: 'no_storage' };
      }
      const made = await guestEnter(GUEST_PATHS.guest, { device, ...age13 });
      return made.ok ? { ok: true, created: made.status === 201 } : made;
    },
    async upgrade(username, password, age13) {
      const s = readSession();
      if (!s?.guest) return { ok: false, error: 'not_guest' };
      const r = await call(GUEST_PATHS.guestUpgrade, { ...json({ username, password, age13 }), auth: true });
      if (!r || r.status !== 200 || typeof r.body.recoveryCode !== 'string') return { ok: false, error: errorOf(r) };
      const name = typeof r.body.username === 'string' ? r.body.username : username;
      // The same account and the same save: the session and the sync time carry over under the new name; the device secret is dead.
      writeSession({ token: s.token, username: name });
      if (storage.get(CLOUD_LASTSYNC_USER_KEY) === GUEST_SYNC_USER) storage.set(CLOUD_LASTSYNC_USER_KEY, name.toLowerCase());
      storage.remove(CLOUD_DEVICE_KEY);
      if (age13) storage.set(CLOUD_AGE_OK_KEY, '1');
      return { ok: true, recoveryCode: r.body.recoveryCode };
    },
    async recover(username, code, password) {
      const r = await enter(GUEST_PATHS.recover, username, { username, code, password }, 200);
      if (!r.ok) return r;
      return typeof r.body.recoveryCode === 'string' ? { ok: true, recoveryCode: r.body.recoveryCode } : { ok: false, error: 'bad_answer' };
    },
    register: async (username, password, age13, invite) =>
      plain(await enter('/api/register', username, invite ? { username, password, age13, invite } : { username, password, age13 }, 201)),
    async inviteNeeded() {
      const r = await call('/api/health');
      return r !== null && r.status === 200 && r.body.invite === true;
    },
    login: async (username, password) => plain(await enter('/api/login', username, { username, password }, 200)),
    lastSyncedAt: readLast,
    async logout() {
      await call('/api/logout', { method: 'POST', auth: true });
      writeSession(null);
      // Logged out means out: this device does not quietly become a guest (and upload the game again) afterwards.
      storage.set(CLOUD_GUEST_OFF_KEY, '1');
      storage.remove(CLOUD_LASTSYNC_KEY);
      storage.remove(CLOUD_LASTSYNC_USER_KEY);
    },
    async deleteAccount(password) {
      const guest = readSession()?.guest === true;
      const r = await call(API_PATHS.accountDelete, { ...json(guest ? { device: readDevice() ?? '' } : { password }), auth: true });
      if (!r || r.status !== 200) return { ok: false, error: errorOf(r) };
      if (guest) storage.remove(CLOUD_DEVICE_KEY);
      storage.set(CLOUD_GUEST_OFF_KEY, '1');
      writeSession(null);
      storage.remove(CLOUD_LASTSYNC_KEY);
      storage.remove(CLOUD_LASTSYNC_USER_KEY);
      return { ok: true };
    },
    async resolve(choice, localText, now) {
      if (choice === 'cloud') {
        const c = await fetchCloud();
        if (!c.ok) return c;
        writeLast(c.savedAt);
        return { ok: true, action: 'download', text: c.text, savedAt: c.savedAt };
      }
      const meta = await call('/api/save/meta', { auth: true });
      if (!meta || (meta.status !== 200 && meta.status !== 404)) return { ok: false, error: errorOf(meta) };
      const remoteAt = meta.status === 200 && typeof meta.body.savedAt === 'number' ? meta.body.savedAt : 0;
      const text = localText === null ? null : restampSave(localText, remoteAt, now);
      if (text === null) return { ok: false, error: 'not_a_save' };
      const up = await call('/api/save', { method: 'PUT', auth: true, headers: { 'content-type': 'application/json' }, body: text });
      if (!up || up.status !== 200) return { ok: false, error: errorOf(up) };
      const at = savedAtOf(text) ?? remoteAt;
      writeLast(at);
      return { ok: true, action: 'kept', text, savedAt: at };
    },
    async uploadLocal(localText) {
      const r = await call('/api/save', { method: 'PUT', auth: true, headers: { 'content-type': 'application/json' }, body: localText });
      if (r && r.status === 200) {
        const at = savedAtOf(localText);
        if (at !== null) writeLast(at);
        return { ok: true };
      }
      return { ok: false, error: errorOf(r) };
    },
    async pushIfAhead(localText) {
      const localAt = savedAtOf(localText);
      if (localText === null || localAt === null) return { ok: true, action: 'unchanged' };
      const meta = await call('/api/save/meta', { auth: true });
      if (!meta || (meta.status !== 200 && meta.status !== 404)) return { ok: false, error: errorOf(meta) };
      const remoteAt = meta.status === 200 && typeof meta.body.savedAt === 'number' ? meta.body.savedAt : null;
      const plan = planSync(localAt, remoteAt, readLast());
      if (plan === 'none') return { ok: true, action: 'unchanged' };
      if (plan !== 'upload') return { ok: true, action: 'behind' };
      const up = await this.uploadLocal(localText);
      if (up.ok) return { ok: true, action: 'uploaded' };
      return up.error === 'newer_on_server' ? { ok: true, action: 'behind' } : up;
    },
    async checkCloud(localAt) {
      const meta = await call('/api/save/meta', { auth: true });
      if (!meta || (meta.status !== 200 && meta.status !== 404)) return { ok: false, error: errorOf(meta) };
      const remoteAt = meta.status === 200 && typeof meta.body.savedAt === 'number' ? meta.body.savedAt : null;
      return { ok: true, action: pullAction(localAt, remoteAt, readLast()), remoteAt };
    },
    peekCloud: () => fetchCloud(),
    async syncNow(localText) {
      const localAt = savedAtOf(localText);
      const meta = await call('/api/save/meta', { auth: true });
      if (!meta || (meta.status !== 200 && meta.status !== 404)) return { ok: false, error: errorOf(meta) };
      const remoteAt = meta.status === 200 && typeof meta.body.savedAt === 'number' ? meta.body.savedAt : null;
      const action = planSync(localAt, remoteAt, readLast());
      if (action === 'none') {
        if (localAt !== null && localAt === remoteAt) writeLast(localAt);
        return { ok: true, action: 'unchanged' };
      }
      if (action === 'ask') return { ok: true, action: 'conflict', localAt: localAt as number, remoteAt: remoteAt as number };
      if (action === 'upload') {
        const up = await this.uploadLocal(localText as string);
        return up.ok ? { ok: true, action: 'uploaded' } : up;
      }
      const c = await fetchCloud();
      if (!c.ok) return c;
      const at = c.savedAt || (remoteAt ?? 0);
      writeLast(at);
      return { ok: true, action: 'download', text: c.text, savedAt: at };
    },
  };
}
