// The HTTP API (node:http, no framework): /api/health, /api/register, /api/login, /api/logout, /api/save (GET, PUT), /api/save/meta,
// the guest-first accounts of L8 behind PB_GUEST_ACCOUNTS (/api/guest, /api/guest/session, /api/guest/upgrade, /api/recover; docs/PLAN-GUEST-ACCOUNTS.md),
// and the visits of PLAN-ONLINE P2: /api/rooms/mine, /api/rooms/share, /api/rooms/public, /api/rooms/block, /api/rooms/blocks, /api/visit/<code>, /api/visit/name/<name>, /api/visit/report, /api/account/public-name (O4), /api/account/delete (the player deletes the own account; the password again).
// Every input is validated, bodies are size-limited, rate limits follow docs/PLAN-ONLINE.md section 4, CORS allows only the configured origins.

import { API_PATHS, GUEST_PATHS, LIVE_REPORTS_PER_DAY, SAVE_VERSION, type ApiErrorCode, type GiftError } from '@pixel-hotel/shared';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { deleteOwnAccount } from './accountDelete.ts';
import { authenticate, checkLogin, createSession, endSession, knownAddress, hashIp, onlySession, registerAccount } from './accounts.ts';
import type { ServerConfig } from './config.ts';
import type { Db } from './db.ts';
import { DB_FAILURE_WATCH_MS, noteDbFailure, recentDbFailures } from './dbFailures.ts';
import { BACKUP_MAX_AGE_MS, DISK_WARN_USED, lastBackupAt, readDisk, type Disk } from './disk.ts';
import { flagsOn, isOn } from './flags.ts';
import { ackGift, claimGift, giftBox, pruneGifts, refuseGift, sendGift, setGiftsOff } from './gifts.ts';
import { bigCatchState, claimBigCatch, pruneBigCatch, reelBigCatchPulls, reportBigCatchFish, type BigCatchError } from './bigCatch.ts';
import { isTester } from './testers.ts';
import { cleanupGuests, createGuest, deleteGuestOwn, guestByDevice, recoverAccount, upgradeGuest } from './guests.ts';
import { RateLimiter } from './rateLimit.ts';
import { safely } from './safely.ts';
import { clientIp as realClientIp } from './clientIp.ts';
import { attachLiveHub, type LiveHub } from './ws/hub.ts';
import { listedHostsFor, roomOpenFor, roomSpaceFor } from './ws/roomSpace.ts';
import { RecentVisits } from './recentVisits.ts';
import { addReport, claimPublicName, getPublicName, listBlocks, listMyRooms, listPublic, normalizeCode, PUBLIC_PAGE_MAX, refreshShares, roomOfCode, setBlockByPublicName, setShare, unblockById, visitByCode, visitByName } from './rooms.ts';
import { getSave, getSaveMeta, putSave, saveStateError } from './saves.ts';

const SMALL_BODY_MAX = 4096;

export interface AppDeps {
  config: ServerConfig;
  db: Db;
  /** Wall clock in ms (passed in so tests can drive it). */
  now: () => number;
  /** AD6: a cloud save of this account was stored (the live hub re-checks the look that account is seen in). */
  saveStored?: (accountId: number) => void;
  /** D4: the disk of the database (tests pass their own). */
  disk?: () => Disk | null;
  /** SEND OUT and a changed door: who may be in a room changed (the live hub ejects at once, not at the next sweep). */
  roomsChanged?: () => void;
}

/** Slow or stuck clients are cut off (slowloris): whole request 30 s (a 1 MB save on a slow phone fits), headers 10 s, idle keep-alive 5 s. */
export const HTTP_TIMEOUTS = { requestMs: 30_000, headersMs: 10_000, keepAliveMs: 5_000 } as const;
/** Open sockets at most (PLAN-ONLINE caps; nginx sits in front as well). */
export const HTTP_MAX_CONNECTIONS = 500;

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    /** rate_limited: how long until it may be tried again (ms). */
    readonly waitMs = 0,
  ) {
    super(code);
  }
}

function readBody(req: IncomingMessage, max: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] ?? 0);
    if (declared > max) return reject(new HttpError(413, 'too_large'));
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > max) {
        reject(new HttpError(413, 'too_large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => reject(new HttpError(400, 'bad_request')));
  });
}

/** The invite word, compared as sha256 digests in constant time (no early exit on the first wrong character). */
function inviteMatches(given: unknown, invite: string): boolean {
  if (typeof given !== 'string' || given.length > 200) return false;
  const a = createHash('sha256').update(given.trim()).digest();
  const b = createHash('sha256').update(invite).digest();
  return timingSafeEqual(a, b);
}

function parseJson(text: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(text);
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('shape');
    return v as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'bad_json');
  }
}

export function createApp(deps: AppDeps): { handle: (req: IncomingMessage, res: ServerResponse) => void; sweep: () => void } {
  const { config, db, now } = deps;
  const registerPerIp = new RateLimiter(3, 3_600_000);
  const loginPerIp = new RateLimiter(5, 60_000);
  // S7 (audit 27 Dec): 10 an hour per name AND address, so nobody can use up the owner's tries; 100 WRONG ones an hour per name over all
  // addresses, except from an address where this account logged in before.
  const loginPerNameIp = new RateLimiter(10, 3_600_000);
  const loginMissPerName = new RateLimiter(100, 3_600_000);
  const savePerAccount = new RateLimiter(1, 2_000);
  /** D1: uploads that were slow to read (saves.ts SAVE_READ_HEAVY_MS), 20 an hour per account; a real save never is. */
  const heavySavePerAccount = new RateLimiter(20, 3_600_000);
  const generalPerIp = new RateLimiter(50, 10_000);
  // Visits (PLAN-ONLINE section 4): 10 wrong codes per minute (per account and per IP), 30 room views per minute, 5 reports per minute.
  const visitMissPerAccount = new RateLimiter(10, 60_000);
  const visitMissPerIp = new RateLimiter(10, 60_000);
  const visitPerAccount = new RateLimiter(30, 60_000);
  const reportPerAccount = new RateLimiter(5, 60_000);
  /** D8: stored room reports, as many a day as chat reports. */
  const reportPerAccountDay = new RateLimiter(LIVE_REPORTS_PER_DAY, 86_400_000);
  /** Rooms visited lately: reportable after the door closed. */
  const recentVisits = new RecentVisits();
  const sharePerAccount = new RateLimiter(10, 60_000);
  /** L20 GIFTS: every gift request per account (box, send, open, ack, refuse, switch). */
  const giftPerAccount = new RateLimiter(30, 60_000);
  /** L2e S3 BIG CATCH: every big catch request per account (a poll every 2 s + a reel batch a second while the Old One is up fits). */
  const bigCatchPerAccount = new RateLimiter(150, 60_000);
  const nameClaimPerAccount = new RateLimiter(5, 3_600_000);
  const nameClaimPerIp = new RateLimiter(20, 3_600_000);
  // Delete my account asks the password again: throttled like login (5 per minute per IP, 10 per hour per account), right or wrong.
  const deletePerIp = new RateLimiter(5, 60_000);
  const deletePerAccount = new RateLimiter(10, 3_600_000);
  // Guests (L8), quiet limits: making one 5 an hour + 20 a day per IP; a guest session 10 a minute per IP + 30 an hour per device;
  // upgrade 5 an hour per account + 10 an hour per IP; recover 5 a minute per IP + 5 an hour per name.
  const guestCreatePerIp = new RateLimiter(5, 3_600_000);
  const guestCreatePerIpDay = new RateLimiter(20, 86_400_000);
  const guestSessionPerIp = new RateLimiter(10, 60_000);
  const guestSessionPerDevice = new RateLimiter(30, 3_600_000);
  const upgradePerAccount = new RateLimiter(5, 3_600_000);
  const upgradePerIp = new RateLimiter(10, 3_600_000);
  const recoverPerIp = new RateLimiter(5, 60_000);
  const recoverPerName = new RateLimiter(5, 3_600_000);
  let lastGuestCleanup = 0;
  /** What a guest session may call; everything else (public name, sharing, visits, reports, later chat and trade) is 403 until the upgrade. */
  const GUEST_ALLOWED: readonly string[] = ['/api/logout', '/api/save', '/api/save/meta', '/api/account/delete', GUEST_PATHS.guestUpgrade];

  const clientIp = (req: IncomingMessage): string => realClientIp(req, config.trustProxy);
  // OPEN PUBLIC USE (7 Dec): new accounts per hour on the whole server, and password hashes running at once.
  const registerAll = new RateLimiter(config.registerPerHour, 3_600_000);
  let authBusy = 0;
  const disk = deps.disk ?? (() => readDisk(config.dbPath));
  let diskSaid = -Infinity;
  /** D4: too little room on the disk for more accounts (every account may keep a save and its backups). */
  const diskLow = (): boolean => (disk()?.freeBytes ?? Infinity) < config.diskMinFreeMb * 1_000_000;
  /** For /api/health, which anyone may read: words only, no sizes, paths, counts or error texts. The numbers are in the log. */
  const storageState = (): { disk: 'ok' | 'low' | 'unknown'; writes: 'ok' | 'failing' | 'failed'; backup: 'ok' | 'old' | 'unknown' } => ({
    disk: disk() === null ? 'unknown' : diskLow() ? 'low' : 'ok',
    writes: recentDbFailures().length > 0 ? 'failing' : recentDbFailures(Date.now(), DB_FAILURE_WATCH_MS).length > 0 ? 'failed' : 'ok',
    backup: config.backupDir === '' ? 'unknown' : Date.now() - lastBackupAt(config.backupDir) > BACKUP_MAX_AGE_MS ? 'old' : 'ok',
  });
  /** Runs one bcrypt-heavy step, or answers 429 when authBusyMax of them already run (a login flood cannot eat the one CPU). */
  const withAuthSlot = async <T,>(fn: () => Promise<T>): Promise<T> => {
    if (authBusy >= config.authBusyMax) throw new HttpError(429, 'rate_limited');
    authBusy++;
    try {
      return await fn();
    } finally {
      authBusy--;
    }
  };

  const send = (res: ServerResponse, status: number, body: unknown, origin: string | null, extra: Record<string, string> = {}): void => {
    const text = JSON.stringify(body);
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'content-length': Buffer.byteLength(text),
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...(origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}),
      ...extra,
    });
    res.end(text);
  };

  const bearer = (req: IncomingMessage): string | null => {
    const h = req.headers.authorization;
    return typeof h === 'string' && h.startsWith('Bearer ') ? h.slice(7).trim() : null;
  };

  async function route(req: IncomingMessage, res: ServerResponse, origin: string | null): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://x');
    const path = url.pathname;
    const method = req.method ?? 'GET';
    const t = now();
    const ip = clientIp(req);
    if (!generalPerIp.take(ip, t)) throw new HttpError(429, 'rate_limited');

    if (path === '/api/health' && method === 'GET') {
      db.prepare('SELECT 1').get();
      const storage = storageState();
      // ?strict=1 is for the watcher (OPS 7): 503 when something is wrong. The plain answer stays 200: a full disk must not make a deploy
      // roll back or the game think the server is gone.
      const bad = storage.disk === 'low' || storage.writes !== 'ok' || storage.backup === 'old';
      const status = bad && url.searchParams.get('strict') === '1' ? 503 : 200;
      return send(res, status, { ok: true, time: t, saveVersion: SAVE_VERSION, flags: flagsOn(db, config.flagEnv), invite: config.invite !== '', build: config.build, storage }, origin);
    }

    if (path === '/api/register' && method === 'POST') {
      if (!registerPerIp.take(hashIp(ip, config.ipKey), t)) throw new HttpError(429, 'rate_limited');
      const body = parseJson(await readBody(req, SMALL_BODY_MAX));
      // S0 ONLINE TEST: while PB_INVITE is set, registering needs the invite word (compared in constant time).
      if (config.invite !== '' && !inviteMatches(body.invite, config.invite)) throw new HttpError(403, 'bad_invite');
      const count = (db.prepare('SELECT COUNT(*) AS n FROM accounts WHERE is_guest = 0').get() as { n: number }).n;
      if (count >= config.accountsMax || diskLow()) throw new HttpError(503, 'server_full');
      // S11: only accounts really made count (wrong input from many addresses closed sign-up for everyone). The place is kept before the
      // slow hash, so sign-ups at the same moment cannot pass the limit together, and given back when no account came of it.
      if (!registerAll.take('all', t)) throw new HttpError(429, 'rate_limited');
      let made = false;
      let r: Awaited<ReturnType<typeof registerAccount>>;
      try {
        r = await withAuthSlot(() => registerAccount(db, { username: body.username, password: body.password, age13: body.age13 }, config.bcryptCost, t));
        made = r.ok;
      } finally {
        if (!made) registerAll.giveBack('all', t);
      }
      if (!r.ok) throw new HttpError(r.error === 'username_taken' ? 409 : 400, r.error);
      const token = createSession(db, r.accountId, hashIp(ip, config.ipKey), config.sessionDays, t);
      return send(res, 201, { token, username: body.username }, origin);
    }

    if (path === '/api/login' && method === 'POST') {
      const ipKey = hashIp(ip, config.ipKey);
      const body = parseJson(await readBody(req, SMALL_BODY_MAX));
      const nameKey = typeof body.username === 'string' ? body.username.toLowerCase().slice(0, 64) : '';
      // Failed or not, every attempt counts per address (a throttle on guessing).
      if (!loginPerIp.take(ipKey, t) || !loginPerNameIp.take(`${nameKey}|${ipKey}`, t)) throw new HttpError(429, 'rate_limited');
      if (loginMissPerName.blocked(nameKey, t) && !knownAddress(db, nameKey, ipKey)) throw new HttpError(429, 'rate_limited');
      const r = await withAuthSlot(() => checkLogin(db, body.username, body.password, config.bcryptCost, t));
      if (!r.ok && !r.banned) loginMissPerName.take(nameKey, t);
      if (!r.ok) throw r.banned ? new HttpError(403, 'banned') : new HttpError(401, 'bad_login');
      const token = createSession(db, r.accountId, ipKey, config.sessionDays, t);
      return send(res, 200, { token, username: r.username }, origin);
    }

    if (config.guestAccounts && path === GUEST_PATHS.guest && method === 'POST') {
      const ipKey = hashIp(ip, config.ipKey);
      const body = parseJson(await readBody(req, SMALL_BODY_MAX));
      // An existing guest signing in again counts as a session try, a new one as a creation.
      const known = guestByDevice(db, body.device, t);
      if (known !== null) {
        if (!guestSessionPerIp.take(ipKey, t)) throw new HttpError(429, 'rate_limited');
        return send(res, 200, { token: createSession(db, known, ipKey, config.sessionDays, t), guest: true }, origin);
      }
      if (guestCreatePerIp.blocked(ipKey, t) || guestCreatePerIpDay.blocked(ipKey, t)) throw new HttpError(429, 'rate_limited');
      if (diskLow()) throw new HttpError(503, 'server_full');
      const r = createGuest(db, { device: body.device, age13: body.age13 }, { needAge: config.guestAgeAtStart, max: config.guestMax }, t);
      if (!r.ok) throw new HttpError(r.error === 'guests_full' ? 503 : 400, r.error);
      guestCreatePerIp.take(ipKey, t);
      guestCreatePerIpDay.take(ipKey, t);
      return send(res, r.created ? 201 : 200, { token: createSession(db, r.accountId, ipKey, config.sessionDays, t), guest: true }, origin);
    }

    if (config.guestAccounts && path === GUEST_PATHS.guestSession && method === 'POST') {
      const ipKey = hashIp(ip, config.ipKey);
      const body = parseJson(await readBody(req, SMALL_BODY_MAX));
      const deviceKey = typeof body.device === 'string' ? hashIp(body.device.slice(0, 64), config.ipKey) : '';
      if (!guestSessionPerIp.take(ipKey, t) || !guestSessionPerDevice.take(deviceKey, t)) throw new HttpError(429, 'rate_limited');
      const id = guestByDevice(db, body.device, t);
      if (id === null) throw new HttpError(401, 'bad_device');
      return send(res, 200, { token: createSession(db, id, ipKey, config.sessionDays, t), guest: true }, origin);
    }

    if (config.guestAccounts && path === GUEST_PATHS.recover && method === 'POST') {
      const ipKey = hashIp(ip, config.ipKey);
      const body = parseJson(await readBody(req, SMALL_BODY_MAX));
      const nameKey = typeof body.username === 'string' ? body.username.toLowerCase().slice(0, 64) : '';
      // Right or wrong, every try counts (a throttle on guessing codes).
      if (!recoverPerIp.take(ipKey, t) || !recoverPerName.take(nameKey, t)) throw new HttpError(429, 'rate_limited');
      const r = await withAuthSlot(() => recoverAccount(db, { username: body.username, code: body.code, password: body.password }, config.bcryptCost, t));
      if (!r.ok) throw r.error === 'bad_recovery' ? new HttpError(401, 'bad_recovery') : r.error === 'banned' ? new HttpError(403, 'banned') : new HttpError(400, r.error);
      const token = createSession(db, r.accountId, ipKey, config.sessionDays, t);
      return send(res, 200, { token, username: r.username, recoveryCode: r.recoveryCode }, origin);
    }

    // Everything below needs a session.
    const token = bearer(req);
    const who = authenticate(db, token, config.sessionDays, t);
    if (!who || !token) throw new HttpError(401, 'unauthorized');

    // GUEST LIMITS: a guest session reaches only its own save, the upgrade, logout and delete. (With the flag off no guest session can exist.)
    if (who.guest && !GUEST_ALLOWED.includes(path)) throw new HttpError(403, 'guest_not_allowed');

    if (config.guestAccounts && path === GUEST_PATHS.guestUpgrade && method === 'POST') {
      if (!who.guest) throw new HttpError(409, 'not_guest');
      if (!upgradePerAccount.take(String(who.accountId), t) || !upgradePerIp.take(hashIp(ip, config.ipKey), t)) throw new HttpError(429, 'rate_limited');
      const body = parseJson(await readBody(req, SMALL_BODY_MAX));
      const r = await withAuthSlot(() => upgradeGuest(db, who.accountId, { username: body.username, password: body.password, age13: body.age13 }, config.bcryptCost, t));
      if (!r.ok) throw new HttpError(r.error === 'username_taken' || r.error === 'not_guest' ? 409 : 400, r.error);
      return send(res, 200, { username: r.username, recoveryCode: r.recoveryCode }, origin);
    }

    if (path === '/api/logout' && method === 'POST') {
      endSession(db, token);
      return send(res, 200, { ok: true }, origin);
    }

    if (path === '/api/save/meta' && method === 'GET') {
      const meta = getSaveMeta(db, who.accountId);
      if (!meta) throw new HttpError(404, 'no_save');
      return send(res, 200, { ...meta, base: true, ...(onlySession(db, who.accountId) ? { alone: true } : {}) }, origin); // base: this server compares ?base= below
    }

    if (path === '/api/save' && method === 'GET') {
      const s = getSave(db, who.accountId);
      if (!s) throw new HttpError(404, 'no_save');
      return send(res, 200, { ...s.meta, save: JSON.parse(s.text) as unknown }, origin);
    }

    if (path === '/api/save' && method === 'PUT') {
      if (heavySavePerAccount.blocked(String(who.accountId), t) || !savePerAccount.take(String(who.accountId), t)) throw new HttpError(429, 'rate_limited');
      const baseText = url.searchParams.get('base');
      if (baseText !== null && !/^\d{1,16}$/.test(baseText)) throw new HttpError(400, 'bad_request');
      const text = await readBody(req, config.saveMaxBytes);
      // Without a proof, preserve the live optional timestamp check (0 = none).
      // New clients also send base for rollback. Here putSave checks their proof atomically.
      const proof = url.searchParams.get('proof');
      const there = baseText === null || proof !== null ? null : getSaveMeta(db, who.accountId);
      if (proof === null && baseText !== null && (there?.savedAt ?? 0) !== Number(baseText)) return send(res, 409, { error: 'newer_on_server', ...(there ? { current: there } : {}) }, origin);
      const r = putSave(db, who.accountId, text, t, who.guest ? config.guestBackupsKept : config.backupsKept, !who.guest, proof);
      if (r.ok ? r.heavy : r.slow) heavySavePerAccount.take(String(who.accountId), t);
      if (!r.ok && r.slow) throw new HttpError(429, 'rate_limited'); // the client tries again later without a word (it may have been the server)
      if (r.ok) {
        if (r.retry) return send(res, 200, r.meta, origin);
        refreshShares(db, who.accountId, t);
        deps.saveStored?.(who.accountId);
        return send(res, 200, r.meta, origin);
      }
      if (r.error === 'newer_on_server') return send(res, 409, { error: r.error, current: r.current }, origin);
      if (r.error === 'too_new') return send(res, 409, { error: r.error, saveVersion: SAVE_VERSION }, origin);
      throw new HttpError(422, r.error === 'bad_state' ? saveStateError(text) : r.error);
    }

    const me = String(who.accountId);

    if (path === '/api/account/public-name' && method === 'GET') return send(res, 200, { name: getPublicName(db, who.accountId) }, origin);

    if (path === '/api/account/public-name' && method === 'POST') {
      const from = hashIp(ip, config.ipKey);
      if (!nameClaimPerAccount.take(me, t) || !nameClaimPerIp.take(from, t)) throw new HttpError(429, 'rate_limited', Math.max(nameClaimPerAccount.waitMs(me, t), nameClaimPerIp.waitMs(from, t)));
      const r = claimPublicName(db, who.accountId, parseJson(await readBody(req, SMALL_BODY_MAX)).name);
      if (!r.ok) throw new HttpError(r.error === 'bad_public_name' ? 400 : 409, r.error);
      return send(res, 200, { name: r.name }, origin);
    }

    if (path === '/api/account/delete' && method === 'POST') {
      // Every attempt counts (a throttle on guessing the password with a stolen session).
      if (!deletePerIp.take(hashIp(ip, config.ipKey), t) || !deletePerAccount.take(me, t)) throw new HttpError(429, 'rate_limited');
      const body = parseJson(await readBody(req, SMALL_BODY_MAX));
      if (who.guest) {
        // A guest has no password: the device secret is asked again instead.
        const g = deleteGuestOwn(db, who.accountId, body.device);
        if (!g.ok) throw g.error === 'bad_device' ? new HttpError(403, 'bad_device') : new HttpError(401, 'unauthorized');
        return send(res, 200, { ok: true }, origin);
      }
      const r = await withAuthSlot(() => deleteOwnAccount(db, who.accountId, body.password));
      // 403, not 401: the session is still good, the client must not sign out on a typo.
      if (!r.ok) throw r.error === 'bad_password' ? new HttpError(403, 'bad_password') : new HttpError(401, 'unauthorized');
      return send(res, 200, { ok: true }, origin);
    }

    // S0 ONLINE TEST GATE: every online-test endpoint answers a non-tester 403 not_tester (guests never get here: GUEST_ALLOWED).
    if (path === API_PATHS.onlineStatus && method === 'GET') {
      if (!config.openToAll && !isTester(db, who.accountId)) throw new HttpError(403, 'not_tester');
      return send(res, 200, { tester: true, flags: flagsOn(db, config.flagEnv), publicName: getPublicName(db, who.accountId) }, origin);
    }

    if (path === '/api/rooms/mine' && method === 'GET') return send(res, 200, { rooms: listMyRooms(db, who.accountId) }, origin);

    if (path === '/api/rooms/share' && method === 'PUT') {
      if (!sharePerAccount.take(me, t)) throw new HttpError(429, 'rate_limited');
      const r = setShare(db, who.accountId, parseJson(await readBody(req, SMALL_BODY_MAX)), t);
      if (r.ok) {
        deps.roomsChanged?.(); // a door closed now ejects now, not at the next sweep
        return send(res, 200, r.room, origin);
      }
      throw new HttpError(r.error === 'room_locked' ? 403 : r.error === 'no_save' || r.error === 'no_room' ? 404 : 400, r.error);
    }

    if (path === '/api/rooms/public' && method === 'GET') {
      if (!config.publicBoard) return send(res, 200, { rooms: [], page: 0, more: false }, origin); // the board is off until the owner says so
      const pageText = url.searchParams.get('page') ?? '0';
      const sort = url.searchParams.get('sort') ?? 'new';
      if (!/^\d{1,3}$/.test(pageText) || Number(pageText) > PUBLIC_PAGE_MAX || (sort !== 'new' && sort !== 'stars')) throw new HttpError(400, 'bad_request');
      return send(res, 200, listPublic(db, who.accountId, Number(pageText), sort, t), origin);
    }

    if (path === '/api/rooms/block' && method === 'POST') {
      if (!sharePerAccount.take(me, t)) throw new HttpError(429, 'rate_limited');
      const body = parseJson(await readBody(req, SMALL_BODY_MAX));
      // SEND OUT (27 Dec): by public name, or back in by the list's row id. S8: no longer by login name (no client ever sent it).
      if (body.id !== undefined) {
        const r = body.blocked === false ? unblockById(db, who.accountId, body.id, body.at) : 'bad_request';
        if (r !== 'ok') throw new HttpError(r === 'not_found' ? 404 : 400, r);
      } else {
        const r = setBlockByPublicName(db, who.accountId, body.publicName, body.blocked, t);
        if (r !== 'ok') throw new HttpError(r === 'no_player' ? 404 : 400, r);
      }
      if (body.blocked === true) deps.roomsChanged?.();
      return send(res, 200, { ok: true }, origin);
    }

    if (path === '/api/rooms/blocks' && method === 'GET') return send(res, 200, { players: listBlocks(db, who.accountId) }, origin);

    // L20 GIFTS (flag PB_GIFTS, server/src/gifts.ts). Off: the box answers off; a send replay and an ack still finish what was begun.
    if (path.startsWith('/api/gifts')) {
      if (!giftPerAccount.take(me, t)) throw new HttpError(429, 'rate_limited');
      const giftsOn = isOn(db, config.flagEnv, 'PB_GIFTS');
      const fail = (error: GiftError): never => {
        throw new HttpError(error === 'gone' || error === 'not_found' ? 404 : error === 'off' ? 403 : 409, error);
      };
      // SAVE 89 exists both with and without support for sized gifts.
      const fishSizes = url.searchParams.get('fishSizes') === '1';
      if (path === '/api/gifts' && method === 'GET') return send(res, 200, giftsOn ? { on: true, ...giftBox(db, who.accountId, t, fishSizes) } : { on: false, gifts: [], off: false, sentToday: 0 }, origin);
      const body = method === 'POST' ? parseJson(await readBody(req, SMALL_BODY_MAX)) : {};
      if (path === '/api/gifts/send' && method === 'POST') {
        const r = sendGift(db, who.accountId, body, giftsOn, t);
        return r.ok ? send(res, 200, { id: r.id }, origin) : fail(r.error);
      }
      if (path === '/api/gifts/ack' && method === 'POST') {
        const r = ackGift(db, who.accountId, body.id, t, fishSizes);
        return r.ok ? send(res, 200, { ok: true }, origin) : fail(r.error);
      }
      if (!giftsOn) fail('off');
      if (path === '/api/gifts/claim' && method === 'POST') {
        const r = claimGift(db, who.accountId, body.id, t, fishSizes);
        return r.ok ? send(res, 200, { gift: r.gift }, origin) : fail(r.error);
      }
      if (path === '/api/gifts/refuse' && method === 'POST') {
        const r = refuseGift(db, who.accountId, body.id, t);
        return r.ok ? send(res, 200, { ok: true }, origin) : fail(r.error);
      }
      if (path === '/api/gifts/settings' && method === 'POST') {
        if (!setGiftsOff(db, who.accountId, body.off)) throw new HttpError(400, 'bad_request');
        return send(res, 200, { off: body.off === true }, origin);
      }
    }

    // L2e S3 THE BIG CATCH (flag PB_BIGCATCH, server/src/bigCatch.ts). Off: the state answers { on: false }, the rest 403 'off'.
    if (path.startsWith('/api/bigcatch')) {
      if (!bigCatchPerAccount.take(me, t)) throw new HttpError(429, 'rate_limited');
      const on = isOn(db, config.flagEnv, 'PB_BIGCATCH');
      const fail = (error: BigCatchError): never => {
        throw new HttpError(error === 'off' ? 403 : error === 'bad_request' ? 400 : 409, error);
      };
      if (path === '/api/bigcatch' && method === 'GET') return send(res, 200, bigCatchState(db, who.accountId, on, t), origin);
      if (!on) fail('off');
      const body = method === 'POST' ? parseJson(await readBody(req, SMALL_BODY_MAX)) : {};
      if (path === '/api/bigcatch/fish' && method === 'POST') {
        const r = reportBigCatchFish(db, who.accountId, body, t);
        return r.ok ? send(res, 200, { counted: r.counted, view: r.view }, origin) : fail(r.error);
      }
      if (path === '/api/bigcatch/reel' && method === 'POST') {
        const r = reelBigCatchPulls(db, who.accountId, body, t);
        return r.ok ? send(res, 200, { took: r.took, landed: r.landed, view: r.view }, origin) : fail(r.error);
      }
      if (path === '/api/bigcatch/claim' && method === 'POST') {
        const r = claimBigCatch(db, who.accountId, body, t);
        return r.ok ? send(res, 200, { day: r.day }, origin) : fail(r.error);
      }
    }

    if (path === '/api/visit/report' && method === 'POST') {
      const reportWait = (): number => Math.max(reportPerAccount.waitMs(me, t), reportPerAccountDay.waitMs(me, t));
      if (!reportPerAccount.take(me, t)) throw new HttpError(429, 'rate_limited', reportWait());
      const body = parseJson(await readBody(req, SMALL_BODY_MAX));
      // After the body: from here to the count nothing waits, so reports sent at the same moment cannot pass the day limit together.
      if (reportPerAccountDay.blocked(me, t)) throw new HttpError(429, 'rate_limited', reportWait());
      const r = addReport(db, who.accountId, body, t, (code) => recentVisits.find(who.accountId, code, t));
      if (!r.ok) throw new HttpError(r.error === 'no_room' ? 404 : 400, r.error);
      reportPerAccountDay.take(me, t);
      return send(res, 200, { ok: true }, origin);
    }

    if (path.startsWith('/api/visit/') && method === 'GET') {
      const ipKey = hashIp(ip, config.ipKey);
      // Guessing codes and names is throttled: a wrong or unknown one counts, a good one does not.
      if (visitMissPerAccount.blocked(me, t) || visitMissPerIp.blocked(ipKey, t) || !visitPerAccount.take(me, t)) throw new HttpError(429, 'rate_limited');
      let v: ReturnType<typeof visitByCode> = null;
      if (path.startsWith('/api/visit/name/')) {
        let name = '';
        try {
          name = decodeURIComponent(path.slice('/api/visit/name/'.length));
        } catch {
          // a broken escape is just a miss
        }
        v = visitByName(db, who.accountId, name, t);
      } else {
        const code = normalizeCode(path.slice('/api/visit/'.length));
        v = code ? visitByCode(db, who.accountId, code, t) : null;
      }
      if (!v) {
        visitMissPerAccount.take(me, t);
        visitMissPerIp.take(ipKey, t);
        // One answer for a malformed code or name, an unknown code or name, a closed room, a deleted host and a blocked visitor.
        throw new HttpError(404, 'no_room');
      }
      const room = roomOfCode(db, v.code);
      if (room && room.targetId !== who.accountId) recentVisits.note(who.accountId, room, t);
      return send(res, 200, v, origin);
    }

    throw new HttpError(404, 'not_found');
  }

  const handle = (req: IncomingMessage, res: ServerResponse): void => {
    const originHeader = req.headers.origin;
    const origin = typeof originHeader === 'string' && config.allowedOrigins.includes(originHeader) ? originHeader : null;
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        ...(origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}),
        'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-max-age': '600',
      });
      res.end();
      return;
    }
    route(req, res, origin).catch((e: unknown) => {
      if (res.headersSent) return;
      if (e instanceof HttpError) return send(res, e.status, { error: e.code, ...(e.waitMs > 0 ? { waitMs: e.waitMs } : {}) }, origin);
      noteDbFailure(e);
      // Never leak internals or log secrets.
      console.error('server error', e instanceof Error ? e.message : 'unknown');
      send(res, 500, { error: 'server_error' }, origin);
    });
  };

  const sweep = (): void => {
    const t = now();
    // A small real write every sweep: a broken disk shows in /api/health also while nobody plays.
    safely('write check', () => void db.prepare('UPDATE schema_version SET v = v').run());
    for (const l of [registerAll, registerPerIp, loginPerIp, loginPerNameIp, loginMissPerName, savePerAccount, heavySavePerAccount, generalPerIp, visitMissPerAccount, visitMissPerIp, visitPerAccount, reportPerAccount, reportPerAccountDay, sharePerAccount, nameClaimPerAccount, nameClaimPerIp, deletePerIp, deletePerAccount, guestCreatePerIp, guestCreatePerIpDay, guestSessionPerIp, guestSessionPerDevice, upgradePerAccount, upgradePerIp, recoverPerIp, recoverPerName]) l.sweep(t);
    safely('prune sessions', () => void db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(t));
    recentVisits.sweep(t);
    bigCatchPerAccount.sweep(t);
    safely('prune big catch', () => void pruneBigCatch(db, t)); // L2e S3: big catch rows older than a week
    giftPerAccount.sweep(t); // AU-11
    safely('prune gifts', () => void pruneGifts(db, t)); // AU-5: handled gift rows older than 30 days
    const d = disk();
    if (d && d.freeBytes < d.totalBytes * (1 - DISK_WARN_USED) && t - diskSaid >= 3_600_000) {
      diskSaid = t;
      console.warn(`disk: ${Math.round((1 - d.freeBytes / d.totalBytes) * 100)}% used, ${Math.round(d.freeBytes / 1_000_000)} MB free`);
    }
    // THE GUEST CLEANUP, once a day while guests are on (also by hand: adminCli.ts cleanup-guests).
    if (config.guestAccounts && t - lastGuestCleanup >= 86_400_000) {
      lastGuestCleanup = t;
      safely('guest cleanup', () => {
        const n = cleanupGuests(db, t, config.guestInactiveDays);
        if (n > 0) console.log(`guest cleanup: ${n} inactive guests removed`);
      });
    }
  };

  return { handle, sweep };
}

/** The live hub of a server made by createApiServer (S1; it refuses every upgrade while PB_WS is off). */
const hubs = new WeakMap<Server, LiveHub>();
export const liveHubOf = (server: Server): LiveHub | undefined => hubs.get(server);

export function createApiServer(deps: AppDeps): Server {
  // AD6: the hub is made after the app; a stored save reaches it late-bound.
  let hubRef: LiveHub | null = null;
  const app = createApp({ ...deps, saveStored: (id) => hubRef?.saveStored(id), roomsChanged: () => hubRef?.checkRooms() });
  const server = createServer({ requestTimeout: HTTP_TIMEOUTS.requestMs, headersTimeout: HTTP_TIMEOUTS.headersMs, keepAliveTimeout: HTTP_TIMEOUTS.keepAliveMs }, app.handle);
  server.maxConnections = HTTP_MAX_CONNECTIONS;
  // S2: a visited suite is a live space room:<public name key> (ws/roomSpace.ts); a test may pass its own hooks.
  const hub = attachLiveHub(server, { roomSpace: roomSpaceFor(deps.db, deps.now), roomOpen: roomOpenFor(deps.db, deps.now), listedHosts: listedHostsFor(deps.db), ...deps });
  hubs.set(server, hub);
  hubRef = hub;
  // Upgraded sockets are not the http server's any more: end them first, or close() would wait for them.
  const close = server.close.bind(server);
  server.close = ((cb?: (err?: Error) => void) => {
    hub.closeAll();
    return close(cb);
  }) as typeof server.close;
  const timer = setInterval(app.sweep, 60_000);
  timer.unref();
  server.on('close', () => clearInterval(timer));
  return server;
}
