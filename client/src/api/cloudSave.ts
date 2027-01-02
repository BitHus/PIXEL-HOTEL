// Cloud save client (docs/PLAN-ONLINE.md ON-1, stage A). A small module on its own: the game rules and LocalGameAPI know nothing about it.
// Behind a build flag that defaults to OFF: VITE_CLOUD_SAVE=1 plus VITE_SERVER_URL (the live game does not change without them).
// The local save stays the offline copy. A shared base allows automatic uploads; competing changes need a choice.

import { API_PATHS, DEVICE_SECRET_BYTES, GUEST_PATHS, HOUSE_RULES_KEY, SAVE_BACKUP_KEY, SAVE_VERSION, deviceSecretFromBytes, forgetHouseRules, isDeviceSecret, planSync, readSave, restampSave, saveKey, type PullAction, type SyncPlan } from '@pixel-hotel/shared';
import { clearHotelPicture } from './hotelPicture.ts';
import { SAVE_TAB_KEY, type SaveStorage } from './saveStorage.ts';

export const CLOUD_SESSION_KEY = 'pixel-hotel-cloud-session';
/** The savedAt both sides had after the last successful sync on this device (a device setting, not part of the game save). */
export const CLOUD_LASTSYNC_KEY = 'pixel-hotel-cloud-lastsync';
/** The account (lower case) that CLOUD_LASTSYNC_KEY belongs to: a login as another account forgets the sync time, so A's game is never pushed into B's cloud save silently. */
export const CLOUD_LASTSYNC_USER_KEY = 'pixel-hotel-cloud-lastsync-user';

/** Whose game is on this device: the account it was last synced with. Stays after a log out, so another account is told before it takes the game over. */
export const CLOUD_OWNER_KEY = 'pixel-hotel-cloud-owner';
/** The immutable account ID and random revision of the last shared save. */
export const CLOUD_PROOF_KEY = 'pixel-hotel-cloud-proof';
/** Pending upload. Guests keep the numeric timestamp readable by older clients. */
export const CLOUD_SENT_KEY = 'pixel-hotel-cloud-sent';

async function fingerprint(text: string): Promise<string | null> {
  try {
    // GET returns parsed and re-encoded JSON. Ignore differences in whitespace.
    const bytes = new TextEncoder().encode(JSON.stringify(JSON.parse(text)));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null; // No Web Crypto: a lost answer cannot prove a shared base.
  }
}

function pendingUpload(raw: string | null): { savedAt: number; fingerprint: string | null } | null {
  if (!raw) return null;
  try {
    const sent = JSON.parse(raw);
    if (typeof sent === 'number') return { savedAt: sent, fingerprint: null }; // older client
    if (typeof sent?.savedAt === 'number') return sent;
  } catch { /* damaged device preference */ }
  return null;
}
/**
 * The version of the older save this device opened, until its next real sync. Builds up to SAVE 79 noted 'in sync' before the import, so a
 * newer cloud save they refused still counts as loaded: a cloud save of a HIGHER version than this was never on this device (readMeta).
 */
export const CLOUD_OPENED_VERSION_KEY = 'pixel-hotel-cloud-opened-version';
/** The account whose session the server ended (expired, a password reset, too many devices): the player is told until the next sign in. */
export const CLOUD_ENDED_KEY = 'pixel-hotel-cloud-ended';
/** Every request gives up after this long (ms); the save itself (up to 1 MB on a slow phone) gets longer. */
export const CLOUD_TIMEOUT_MS = 10_000;
export const CLOUD_SAVE_TIMEOUT_MS = 30_000;

/** A signal that ends a request after `ms`. */
export function timeLimit(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  const c = new AbortController(); // older Safari
  setTimeout(() => c.abort(), ms);
  return c.signal;
}

/** The server answered 401 to `token`: that session is over. A newer sign in is left alone. */
export function endCloudSession(storage: SaveStorage, token: string): void {
  if (sessionToken(storage) !== token) return;
  const o = JSON.parse(storage.get(CLOUD_SESSION_KEY)!) as { username?: unknown };
  clearHotelPicture(storage);
  storage.remove(CLOUD_SESSION_KEY);
  if (typeof o.username === 'string' && o.username !== '') storage.set(CLOUD_ENDED_KEY, o.username); // a guest comes back by itself
}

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
  | { action: 'uploaded' | 'unchanged' }
  | { action: 'download'; text: string; savedAt: number }
  /** `owner` = the game on this device belongs to THAT account (remoteAt null = the signed-in one has no cloud save yet). */
  | { action: 'conflict'; localAt: number; remoteAt: number | null; proof?: string; owner?: string }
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
  /** A downloaded save is really on this device now: only then both sides match. Until this call a download changes nothing here. */
  markLoaded(text: string): void;
  /** The other account whose game is on this device, or null (it is this account's, or nobody's yet). */
  otherOwner(): string | null;
  /** The name whose session the server ended, or null (never set by a log out). */
  sessionEnded(): string | null;
  /** After a 'conflict': the player's choice. 'cloud' fetches the cloud save (action 'download'); 'local' re-stamps this device's save above the cloud one and uploads it (action 'kept': the caller imports `text` so both sides match). `seenAt` = the cloud save time shown (null = none), paired with seenProof for that exact revision: another one there now = refused with 'cloud_changed', for both choices: ask again. */
  resolve(choice: 'cloud' | 'local', localText: string | null, now: number, seenAt?: number | null, seenProof?: string): Promise<CloudResult<{ action: 'download' | 'kept'; text: string; savedAt: number }>>;
  /** Puts this device's save in the cloud (first login: import the local save). A newer cloud save refuses it. */
  uploadLocal(localText: string): Promise<CloudResult>;
  /** The automatic save: uploads only when this device is the only side that changed (planSync 'upload'); never downloads, never asks, changes nothing else. */
  pushIfAhead(localText: string | null): Promise<PushResult>;
  /**
   * O1: what to offer for this device's save time `localAt`. May fetch the save to verify a tie or lost reply.
   * Never uploads or imports. Only a verified match can advance the sync time.
   */
  checkCloud(localAt: number | null): Promise<CloudResult<{ action: PullAction; remoteAt: number | null; proof?: string; owner?: string }>>;
  /** O2: the cloud save text, only to SHOW it (the summary in the choice); changes nothing, not even the sync time. */
  peekCloud(): Promise<CloudResult<{ text: string; savedAt: number }>>;
}

interface Session {
  token: string;
  /** '' for a guest. */
  username: string;
  guest?: true;
}

/**
 * This device no longer holds what it last synced (another account, or 27 Dec: its save was damaged or gone and an older one opened): the next
 * sync asks which game to keep, and until then nothing goes up. The owner of the game stays known (also of a device from before CLOUD_OWNER_KEY).
 */
export function forgetCloudSync(storage: SaveStorage): void {
  const u = storage.get(CLOUD_LASTSYNC_USER_KEY);
  if (storage.get(CLOUD_OWNER_KEY) === null && u !== null && u !== GUEST_SYNC_USER) storage.set(CLOUD_OWNER_KEY, u);
  for (const k of [CLOUD_LASTSYNC_USER_KEY, CLOUD_SENT_KEY, CLOUD_OPENED_VERSION_KEY]) storage.remove(k);
  for (const k of [CLOUD_LASTSYNC_KEY, CLOUD_PROOF_KEY]) {
    if (storage.get(k) !== NEEDS_CHOICE) storage.remove(k);
  }
}

// Matching a backup is not consent after a failed start. Keep the pending choice
// across reloads and sign-in until writeLast records a successful sync.
const NEEDS_CHOICE = 'choice';
// If the device is full, keep the same guard for this open game.
const unsavedChoices = new WeakSet<SaveStorage>();
export function requireCloudChoice(storage: SaveStorage): void {
  forgetCloudSync(storage);
  // Neither slot contains a valid sync after recovery. readLast ignores non-numeric values.
  if (!storage.set(CLOUD_PROOF_KEY, NEEDS_CHOICE) && !storage.set(CLOUD_LASTSYNC_KEY, NEEDS_CHOICE)) unsavedChoices.add(storage);
}

/** This version reads the save, but leaves things out: the game here is then less than that save. */
function readsInPart(text: string): boolean {
  const r = readSave(text);
  return r.ok && r.dropped > 0;
}

/** The game opened from this save text of an older version (before anything is written). The lowest one counts until the next sync. */
export function noteOpenedVersion(storage: SaveStorage, text: string): void {
  if (storage.get(CLOUD_LASTSYNC_KEY) === null) return;
  const { version } = JSON.parse(text) as { version: number };
  const known = storage.get(CLOUD_OPENED_VERSION_KEY);
  if (known === null || version < Number(known)) storage.set(CLOUD_OPENED_VERSION_KEY, String(version));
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
    clearHotelPicture(storage);
    if (s) storage.set(CLOUD_SESSION_KEY, JSON.stringify(s));
    else storage.remove(CLOUD_SESSION_KEY);
  };

  type Answer = { status: number; body: Record<string, unknown>; token?: string };
  /** `auth` = with the session: the stored one (true), or the one a longer job started with (an account switch halfway must not move it to the other account). */
  async function call(path: string, init: RequestInit & { auth?: boolean | Session | null } = {}): Promise<Answer | null> {
    const { auth, ...rest } = init;
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    const s = auth === true ? readSession() : auth || null;
    if (auth !== undefined && auth !== false) {
      if (!s) return { status: 401, body: { error: 'unauthorized' } };
      headers.authorization = `Bearer ${s.token}`;
    }
    const token = s ? { token: s.token } : {};
    try {
      const res = await fetchFn(cfg.baseUrl + path, { ...rest, headers, signal: timeLimit(path.startsWith('/api/save') && !path.startsWith('/api/save/meta') ? CLOUD_SAVE_TIMEOUT_MS : CLOUD_TIMEOUT_MS) });
      let body: Record<string, unknown> = {};
      try {
        body = (await res.json()) as Record<string, unknown>;
      } catch {
        // An empty or non-JSON body: the status alone tells.
      }
      return { status: res.status, body, ...token };
    } catch {
      return null;
    }
  }

  /** `sessionCall` false = a call without the session (login, register, recover): its 401 is a wrong password, not an ended session (a guest typing a wrong password stays a guest). */
  const errorOf = (r: Answer | null, sessionCall = true): CloudError => {
    if (!r) return 'network';
    if (sessionCall && r.status === 401 && r.token !== undefined) endCloudSession(storage, r.token); // the session ended: sign in again
    return typeof r.body.error === 'string' ? r.body.error : `http_${r.status}`;
  };

  const readLast = (): number | null => {
    const raw = storage.get(CLOUD_LASTSYNC_KEY);
    const v = raw === null ? NaN : Number(raw);
    return Number.isFinite(v) && v >= 0 ? v : null;
  };
  // The live server returns a numeric revision but no opaque proof. Keep using
  // its timestamp comparison during rollback, without persisting a fake proof.
  const proofOf = (body: Answer['body']): string | null => {
    if (body.proof === undefined && Number.isInteger(body.revision)) return '';
    return typeof body.proof === 'string' && body.proof.includes('.') ? body.proof : null;
  };
  const readProof = (): string | null => {
    try {
      const record = JSON.parse(storage.get(CLOUD_PROOF_KEY) ?? 'null');
      return record?.savedAt === readLast() && typeof record.proof === 'string' ? record.proof : null;
    } catch { return null; }
  };
  const needsChoice = () => unsavedChoices.has(storage) || storage.get(CLOUD_PROOF_KEY) === NEEDS_CHOICE || storage.get(CLOUD_LASTSYNC_KEY) === NEEDS_CHOICE;
  /** A comparison is never consent. Only an actual import or confirmed upload can settle a pending choice. */
  const writeLast = (at: number, by: Session | null, proof: string, transferred = false): void => {
    const s = readSession();
    if (!s || s.token !== by?.token || (!transferred && needsChoice())) return;
    unsavedChoices.delete(storage);
    storage.remove(CLOUD_PROOF_KEY);
    if (storage.set(CLOUD_LASTSYNC_KEY, String(at)) && proof) storage.set(CLOUD_PROOF_KEY, JSON.stringify({ savedAt: at, proof }));
    storage.remove(CLOUD_SENT_KEY);
    storage.remove(CLOUD_OPENED_VERSION_KEY);
    if (s.guest) storage.set(CLOUD_LASTSYNC_USER_KEY, GUEST_SYNC_USER);
    else if (s.username) {
      storage.set(CLOUD_LASTSYNC_USER_KEY, s.username.toLowerCase());
      storage.set(CLOUD_OWNER_KEY, s.username);
    }
  };
  const forgetSync = (): void => forgetCloudSync(storage);
  const otherOwner = (s: Session | null = readSession()): string | null => {
    const o = storage.get(CLOUD_OWNER_KEY);
    return !s || s.guest || o === null || o.toLowerCase() === s.username.toLowerCase() ? null : o;
  };

  /** The cloud's save time (null = the server SAYS there is none), after the session `s`. Any answer that does not say so clearly is an error: 'no save' would be uploaded over. */
  async function readMeta(s: Session | null): Promise<{ ok: true; remoteAt: number | null; tooNew: boolean; proof: string; conflict?: boolean } | { ok: false; error: CloudError }> {
    const same = sameGame();
    const r = await call(API_PATHS.saveMeta, { auth: s });
    if (!same()) return { ok: false, error: 'cloud_changed' };
    if (r?.status === 404 && r.body.error === 'no_save') return { ok: true, remoteAt: null, tooNew: false, proof: 'empty', conflict: !s?.guest && readLast() !== null };
    const at = r?.body.savedAt;
    // A page of something in between (a wifi login page, a proxy during a deploy) is no answer of our server.
    if (r?.status === 404 || (r?.status === 200 && typeof at !== 'number')) return { ok: false, error: 'network' };
    if (r?.status !== 200 || typeof at !== 'number') return { ok: false, error: errorOf(r) };
    const proof = proofOf(r.body);
    if (proof === null || (!proof && r.body.base !== true)) return { ok: false, error: 'network' };
    const tooNew = typeof r.body.version === 'number' && r.body.version > SAVE_VERSION;
    if (needsChoice()) {
      return { ok: true, remoteAt: at, proof, tooNew, conflict: true };
    }
    const prior = readProof();
    const previousAt = readLast();
    const restored = previousAt !== null && at < previousAt;
    const differentAccount = !!proof && prior !== null && prior.split('.')[0] !== proof.split('.')[0];
    const raw = storage.get(CLOUD_SENT_KEY);
    const sent = pendingUpload(raw);
    let conflict = false;
    // THE FIRST LOOK AFTER THE UPDATE of a named account: the client before it noted times only, also of an upload the server had refused, and two
    // devices with slow clocks can stamp the same time (731, 746). So a time alone is no shared past: the save must be on this device (the
    // running one, or the one the game opened with), or no other device can have written it (`alone`, from the server). Else the player chooses.
    if (proof && !restored && s && !s.guest && storage.get(CLOUD_PROOF_KEY) === null && (raw === String(at) || previousAt === at) && !(sent?.savedAt === at && sent.fingerprint) && readSession()?.token === s.token) {
      let mine = r.body.alone === true;
      if (!mine) {
        const cloud = await fetchCloud(s);
        if (!cloud.ok) return cloud;
        if (!same() || cloud.proof !== proof) return { ok: false, error: 'cloud_changed' };
        mine = [storage.get(saveKey()), storage.get(SAVE_BACKUP_KEY)].some((t) => sameText(t, cloud.text));
      }
      if (mine) writeLast(at, s, proof);
      else conflict = true;
    } else if (!restored && !differentAccount && sent?.savedAt === at && readSession()?.token === s?.token) {
      conflict = true;
      if (s?.guest && raw === String(at)) {
        // Guest saves belong to this device alone.
        writeLast(at, s, proof);
        conflict = false;
      } else if (sent.fingerprint) {
        const cloud = await fetchCloud(s);
        if (!cloud.ok) return cloud;
        if (cloud.proof !== proof || cloud.savedAt !== at || savedAtOf(cloud.text) !== at) return { ok: false, error: 'cloud_changed' };
        const digest = await fingerprint(cloud.text);
        if (!same()) return { ok: false, error: 'cloud_changed' };
        if (digest === sent.fingerprint && storage.get(CLOUD_SENT_KEY) === raw && readSession()?.token === s?.token) {
          writeLast(at, s, proof);
          conflict = false;
        }
      }
    }
    // 'In sync' with a save this device could not open is not true: without a shared past the player gets the two-sided question.
    const opened = storage.get(CLOUD_OPENED_VERSION_KEY);
    const last = readLast();
    if (opened !== null && last !== null && at <= last && typeof r.body.version === 'number' && r.body.version > Number(opened) && readSession()?.token === s?.token) forgetSync();
    const base = readProof();
    conflict ||= restored || differentAccount || (!!proof && at === readLast() && base !== null && base !== proof);
    return { ok: true, remoteAt: at, proof, tooNew, conflict };
  }
  type Meta = Extract<Awaited<ReturnType<typeof readMeta>>, { ok: true }>;
  function planFor(s: Session | null, localAt: number | null, meta: Meta): SyncPlan {
    const { remoteAt, proof } = meta;
    if (localAt !== null && (meta.conflict || otherOwner(s) !== null)) return 'ask';
    const base = readProof();
    // A sync from before the update has no proof. For a guest (one device) its time still counts; for a named account readMeta looked inside
    // the save, and what it could not match is a question.
    const legacy = !proof || (base === null && !!s?.guest && storage.get(CLOUD_LASTSYNC_USER_KEY) === GUEST_SYNC_USER);
    const plan = planSync(localAt, remoteAt, legacy || base ? readLast() : null);
    if (plan === 'upload' && remoteAt !== null && !legacy && base !== proof) return 'ask';
    return plan;
  }

  async function put(s: Session | null, text: string, { proof, remoteAt }: Pick<Meta, 'proof' | 'remoteAt'>): Promise<CloudResult> {
    const at = savedAtOf(text);
    const same = sameGame();
    const marker = s?.guest ? String(at) : JSON.stringify({ savedAt: at, fingerprint: await fingerprint(text) });
    if (readSession()?.token !== s?.token) return { ok: false, error: 'unauthorized' };
    if (!same()) return { ok: false, error: 'cloud_changed' }; // the fingerprint took a moment: from here to the request there is no wait
    const sentBefore = storage.get(CLOUD_SENT_KEY);
    if (at !== null && s && !storage.set(CLOUD_SENT_KEY, marker)) return { ok: false, error: 'no_storage' };
    const path = `${API_PATHS.save}?base=${remoteAt ?? 0}` + (proof ? `&proof=${encodeURIComponent(proof)}` : '');
    const r = await call(path, { method: 'PUT', auth: s, headers: { 'content-type': 'application/json' }, body: text });
    if (!r || r.status !== 200) {
      // Refused (also for being too fast, 731) = not in the cloud: another device may have stamped the same time. An earlier upload without an
      // answer may still be ours.
      if (r && r.status >= 400 && r.status < 500 && typeof r.body.error === 'string' && readSession()?.token === s?.token && storage.get(CLOUD_SENT_KEY) === marker) {
        if (sentBefore === null) storage.remove(CLOUD_SENT_KEY);
        else storage.set(CLOUD_SENT_KEY, sentBefore);
      }
      return { ok: false, error: errorOf(r) };
    }
    const stored = proofOf(r.body);
    if (r.body.savedAt !== at || stored === null) return { ok: false, error: 'network' };
    // A restore in this tab clears the pending marker even before the game reloads.
    if (!same() || storage.get(CLOUD_SENT_KEY) !== marker) return { ok: false, error: 'cloud_changed' };
    if (at !== null) writeLast(at, s, stored, true);
    return { ok: true };
  }
  const savedAtOf = (text: string | null): number | null => {
    if (text === null) return null;
    try {
      const f = JSON.parse(text) as { savedAt?: unknown };
      return typeof f.savedAt === 'number' ? f.savedAt : null;
    } catch {
      return null;
    }
  };
  /** The same save as the cloud's (fetchCloud) text, whatever its spacing. Never one that was read only in part: the game went on with less. */
  const sameText = (text: string | null, cloudText: string): boolean => {
    try {
      return text !== null && JSON.stringify(JSON.parse(text)) === cloudText && !readsInPart(cloudText);
    } catch {
      return false;
    }
  };
  /** Counts the cloud saves loaded here. */
  let loads = 0;
  /** Asked before a wait, called after it: false = a cloud save was loaded here meanwhile, or another tab took the game over. */
  const sameGame = (): (() => boolean) => {
    const before = loads;
    const tab = storage.get(SAVE_TAB_KEY);
    const choice = needsChoice();
    return () => before === loads && tab === storage.get(SAVE_TAB_KEY) && choice === needsChoice();
  };
  let fetched: { text: string; proof: string; session: Session | null } | undefined;
  async function fetchCloud(s: Session | null = readSession()): Promise<{ ok: true; text: string; savedAt: number; proof: string } | { ok: false; error: CloudError }> {
    const got = await call('/api/save', { auth: s });
    if (!got || got.status !== 200 || typeof got.body.save !== 'object' || got.body.save === null) return { ok: false, error: errorOf(got) };
    const save = got.body.save as { savedAt?: unknown };
    const at = typeof got.body.savedAt === 'number' ? got.body.savedAt : typeof save.savedAt === 'number' ? save.savedAt : 0;
    const proof = proofOf(got.body);
    if (proof === null) return { ok: false, error: 'network' };
    if (save.savedAt !== at || readSession()?.token !== s?.token) return { ok: false, error: 'cloud_changed' };
    const text = JSON.stringify(got.body.save);
    fetched = { text, proof, session: s };
    return { ok: true, text, savedAt: at, proof };
  }

  const json = (body: object): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const readDevice = (): string | null => {
    const d = storage.get(CLOUD_DEVICE_KEY);
    return isDeviceSecret(d) ? d : null;
  };
  async function enter(path: string, username: string, body: object, okStatus: number): Promise<CloudResult<{ body: Record<string, unknown> }>> {
    const r = await call(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r || r.status !== okStatus || typeof r.body.token !== 'string') return { ok: false, error: errorOf(r, false) };
    const name = typeof r.body.username === 'string' ? r.body.username : username;
    // The guest cloud may hold progress absent here. Keep its key for recovery.
    storage.set(CLOUD_GUEST_OFF_KEY, '1');
    // Another (or an unknown) account than the last sync on this device: forget that sync time, so the first sync asks instead of overwriting.
    if (storage.get(CLOUD_LASTSYNC_USER_KEY) !== name.toLowerCase()) forgetSync();
    storage.remove(CLOUD_ENDED_KEY);
    writeSession({ token: r.body.token, username: name });
    return { ok: true, body: r.body };
  }
  const plain = (r: CloudResult<{ body: Record<string, unknown> }>): CloudResult => (r.ok ? { ok: true } : r);

  async function guestEnter(path: string, body: object): Promise<{ ok: true; status: number } | { ok: false; error: CloudError }> {
    const r = await call(path, json(body));
    if (!r || (r.status !== 200 && r.status !== 201) || typeof r.body.token !== 'string' || r.body.guest !== true) return { ok: false, error: errorOf(r, false) };
    // The sync time of another owner (a named account that was here before) is not this guest's.
    if (storage.get(CLOUD_LASTSYNC_USER_KEY) !== GUEST_SYNC_USER) forgetSync();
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
      storage.set(CLOUD_OWNER_KEY, name);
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
    markLoaded(text) {
      const at = savedAtOf(text);
      if (at === null || fetched?.text !== text) return;
      loads++;
      if (readsInPart(text)) requireCloudChoice(storage);
      else writeLast(at, fetched.session, fetched.proof, true);
    },
    otherOwner: () => otherOwner(),
    sessionEnded: () => (readSession() ? null : storage.get(CLOUD_ENDED_KEY)),
    async logout() {
      await call('/api/logout', { method: 'POST', auth: true });
      writeSession(null);
      // Logged out means out: this device does not quietly become a guest (and upload the game again) afterwards.
      storage.set(CLOUD_GUEST_OFF_KEY, '1');
      storage.remove(CLOUD_ENDED_KEY);
      forgetSync();
    },
    async deleteAccount(password) {
      const was = readSession();
      const guest = was?.guest === true;
      const r = await call(API_PATHS.accountDelete, { ...json(guest ? { device: readDevice() ?? '' } : { password }), auth: true });
      if (!r || r.status !== 200) return { ok: false, error: errorOf(r) };
      if (guest) storage.remove(CLOUD_DEVICE_KEY);
      storage.set(CLOUD_GUEST_OFF_KEY, '1');
      writeSession(null);
      forgetSync();
      const rules = was ? forgetHouseRules(storage.get(HOUSE_RULES_KEY), was.username) : null;
      if (rules !== null) storage.set(HOUSE_RULES_KEY, rules); // the next owner of this login name reads the house rules too
      if (!guest) storage.remove(CLOUD_OWNER_KEY); // that account is gone: the game here is simply this device's
      return { ok: true };
    },
    async resolve(choice, localText, now, seenAt, seenProof) {
      const s = readSession();
      if (choice === 'cloud') {
        const c = await fetchCloud(s);
        if (!c.ok) return c;
        if (seenAt !== undefined && (c.savedAt !== seenAt || c.proof !== seenProof)) return { ok: false, error: 'cloud_changed' };
        return { ok: true, action: 'download', text: c.text, savedAt: c.savedAt };
      }
      const same = sameGame();
      const meta = await readMeta(s);
      if (!meta.ok) return meta;
      if (!same()) return { ok: false, error: 'cloud_changed' };
      if (meta.tooNew) return { ok: false, error: 'cloud_too_new' };
      if (seenAt !== undefined && (meta.remoteAt !== seenAt || (seenProof ?? 'empty') !== meta.proof)) return { ok: false, error: 'cloud_changed' };
      const remoteAt = meta.remoteAt ?? 0;
      const text = localText === null ? null : restampSave(localText, remoteAt, now);
      if (text === null) return { ok: false, error: 'not_a_save' };
      const up = await put(s, text, meta);
      if (!up.ok && up.error === 'newer_on_server' && seenAt !== undefined) return { ok: false, error: 'cloud_changed' };
      return up.ok ? { ok: true, action: 'kept', text, savedAt: savedAtOf(text) ?? remoteAt } : up;
    },
    uploadLocal: (localText) => put(readSession(), localText, { proof: 'empty', remoteAt: null }),
    async pushIfAhead(localText) {
      const s = readSession();
      const localAt = savedAtOf(localText);
      if (localText === null || localAt === null) return { ok: true, action: 'unchanged' };
      const same = sameGame();
      const meta = await readMeta(s);
      if (!meta.ok) return meta;
      if (!same()) return { ok: true, action: 'behind' };
      if (readSession()?.token !== s?.token) return { ok: false, error: 'unauthorized' };
      const plan = planFor(s, localAt, meta);
      if (plan === 'none') {
        const c = await fetchCloud(s);
        if (!c.ok) return c;
        if (!same() || c.proof !== meta.proof || !sameText(localText, c.text)) return { ok: true, action: 'behind' };
        writeLast(localAt, s, c.proof);
        return { ok: true, action: 'unchanged' };
      }
      if (plan !== 'upload' || meta.tooNew) return { ok: true, action: 'behind' };
      const up = await put(s, localText, meta);
      if (up.ok) return { ok: true, action: 'uploaded' };
      return up.error === 'newer_on_server' || up.error === 'cloud_changed' ? { ok: true, action: 'behind' } : up;
    },
    async checkCloud(localAt) {
      const s = readSession();
      const same = sameGame();
      const meta = await readMeta(s);
      if (!meta.ok) return meta;
      if (!same()) return { ok: false, error: 'cloud_changed' };
      const { remoteAt } = meta;
      // Opened from exactly the cloud's save while no sync was known (its copy in the backup): that is the shared past, nothing to ask.
      // Two games can carry the same time, so the text is compared; another game with that time is a question.
      let twins = !!meta.conflict && localAt !== null;
      if (!twins && localAt !== null && localAt === remoteAt && (readLast() !== localAt || readProof() !== meta.proof) && otherOwner(s) === null) {
        const c = await fetchCloud(s);
        if (!c.ok) return c;
        if (!same()) return { ok: false, error: 'cloud_changed' };
        const current = storage.get(saveKey());
        const opened = savedAtOf(current) === localAt ? current : storage.get(SAVE_BACKUP_KEY);
        twins = c.proof !== meta.proof || !sameText(opened, c.text);
        if (!twins) writeLast(localAt, s, c.proof);
      }
      const plan = twins ? 'ask' : planFor(s, localAt, meta);
      const owner = plan === 'ask' ? otherOwner(s) : null;
      // The cloud holds what this device put there last: nobody else played, however old `localAt` (a tab that played on in the background).
      const ours = !twins && owner === null && remoteAt !== null && remoteAt === readLast() && meta.proof === readProof();
      const action: PullAction = ours ? 'none' : plan === 'download' ? 'offer_load' : plan === 'ask' ? 'conflict' : 'none';
      if (meta.tooNew && action !== 'none') return { ok: false, error: 'cloud_too_new' };
      return { ok: true, action, remoteAt, ...(action !== 'none' && remoteAt !== null ? { proof: meta.proof } : {}), ...(owner === null ? {} : { owner }) };
    },
    peekCloud: () => fetchCloud(),
    async syncNow(localText) {
      const s = readSession();
      const localAt = savedAtOf(localText);
      const same = sameGame();
      const meta = await readMeta(s);
      if (!meta.ok) return meta;
      if (!same()) return { ok: false, error: 'cloud_changed' };
      if (meta.tooNew) return { ok: false, error: 'cloud_too_new' };
      const { remoteAt } = meta;
      const action = planFor(s, localAt, meta);
      if (action === 'none') {
        if (localAt !== null && localAt === remoteAt) {
          // The same time without having synced it: two slow clocks can stamp two games alike, so look inside.
          const c = await fetchCloud(s);
          if (!c.ok) return c;
          if (!same() || c.proof !== meta.proof) return { ok: false, error: 'cloud_changed' };
          if (!sameText(localText, c.text)) return { ok: true, action: 'conflict', localAt, remoteAt, proof: meta.proof };
          writeLast(localAt, s, c.proof);
        }
        return { ok: true, action: 'unchanged' };
      }
      if (action === 'ask') {
        const owner = otherOwner(s);
        return { ok: true, action: 'conflict', localAt: localAt as number, remoteAt, ...(remoteAt === null ? {} : { proof: meta.proof }), ...(owner === null ? {} : { owner }) };
      }
      if (action === 'upload') {
        const up = await put(s, localText as string, meta);
        return up.ok ? { ok: true, action: 'uploaded' } : up;
      }
      const c = await fetchCloud(s);
      if (c.ok && (!same() || c.proof !== meta.proof)) return { ok: false, error: 'cloud_changed' };
      return c.ok ? { ok: true, action: 'download', text: c.text, savedAt: c.savedAt } : c;
    },
  };
}
