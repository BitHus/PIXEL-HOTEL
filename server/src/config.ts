// Server configuration from the environment only (no secret is ever in the repo). Defaults are safe for local development.

import { GUEST_INACTIVE_DAYS, LIVE_SOCKETS_PER_IP, LIVE_UPGRADES_PER_IP_MIN, LIVE_NEWCOMER_MAX, LIVE_NEWCOMER_PER_IP, LIVE_WATCH_MAX, LIVE_WATCH_PER_IP } from '@pixel-hotel/shared';
import { randomBytes } from 'node:crypto';
import { SERVER_FLAGS, type ServerFlag } from './flagNames.ts';

export interface ServerConfig {
  host: string;
  port: number;
  /** SQLite file, or ':memory:' (tests). */
  dbPath: string;
  /** The one origin that may call the API from a browser (CORS), plus dev origins. */
  allowedOrigins: string[];
  bcryptCost: number;
  /** Key for hashing IP addresses (never stored raw). Set PB_IP_KEY in production; a random one per process is used otherwise. */
  ipKey: string;
  /** Trust X-Forwarded-For (only behind nginx on 127.0.0.1). */
  trustProxy: boolean;
  /** Largest accepted save upload in bytes. */
  saveMaxBytes: number;
  sessionDays: number;
  backupsKept: number;
  /** The public Rooms board (listed rooms). OFF until the owner says so (PB_PUBLIC_BOARD=1). */
  publicBoard: boolean;
  /** L8 guest-first accounts (docs/PLAN-GUEST-ACCOUNTS.md). OFF until the owner says so (PB_GUEST_ACCOUNTS=1): the guest endpoints answer 404. */
  guestAccounts: boolean;
  /** A guest is made only with the 13+ tick (the 'one line at first start' mode, default); PB_GUEST_AGE_AT_START=0 = the tick only at the upgrade. */
  guestAgeAtStart: boolean;
  /** Guests without a request for this many days are removed with their save. */
  guestInactiveDays: number;
  /** Replaced cloud saves kept per GUEST (accounts: backupsKept). */
  guestBackupsKept: number;
  /** Most guest rows at once; past it no new guest is made until the cleanup frees room. */
  guestMax: number;
  /** S0 ONLINE TEST: the invite word needed to register (PB_INVITE); empty = no word asked. */
  invite: string;
  /** OWNER 7 Dec: PB_OPEN=1 = no tester gate, every signed-in account (never a guest) is in the online test. */
  openToAll: boolean;
  /** S0: the feature flags as the ENV sets them (PB_WS=1 ...); a row in server_flags wins (flags.ts). */
  flagEnv: Record<ServerFlag, boolean>;
  /** OPEN PUBLIC USE (7 Dec): new accounts per hour on the whole server (on top of 3 an hour per IP). */
  registerPerHour: number;
  /** Named accounts at most; past it register answers 503 server_full (the small VPS and its disk). */
  accountsMax: number;
  /** D4: with less free disk than this (MB) no new account is made (503 server_full); players who have one go on. */
  diskMinFreeMb: number;
  /** The folder of the daily database backups: /api/health says when the last good one is too old. '' = not watched (local development). */
  backupDir: string;
  /** Password hashes (bcrypt) running at once at most; more answers 429 (one CPU must stay free for the game). */
  authBusyMax: number;
  /** Live sockets per client IP at once, and new sockets per IP per minute (defaults LIVE_SOCKETS_PER_IP / LIVE_UPGRADES_PER_IP_MIN). */
  wsPerIp: number;
  wsUpgradesPerIpMin: number;
  /** WATCH (owner L20, flag PB_WATCH): read-only watch sockets on the whole server and per client IP (defaults LIVE_WATCH_MAX / LIVE_WATCH_PER_IP). */
  watchMax: number;
  watchPerIp: number;
  /** NEWCOMERS VISIBLE (owner 17 Dec, flag PB_NEWCOMERS): newcomer members on the server and per client IP (defaults LIVE_NEWCOMER_MAX / LIVE_NEWCOMER_PER_IP). */
  newcomerMax: number;
  newcomerPerIp: number;
  /** U2: the git commit this server runs (the BUILD_ID file deploy.sh writes into the release, else PB_BUILD; index.ts). /api/health shows it
   *  so the auto-deploy can see what changed since the LIVE server. '' = unknown (anything but 7 to 40 hex characters). */
  build: string;
}

/**
 * Reasons the server must NOT start with this environment. Production (behind nginx, PB_TRUST_PROXY=1) needs a real PB_IP_KEY
 * (at least 32 characters, not the example placeholder) and https-only origins; any setup refuses a public bind without PB_ALLOW_PUBLIC=1.
 */
export function configProblems(env: Record<string, string | undefined>, config: ServerConfig = loadConfig(env)): string[] {
  const out: string[] = [];
  const production = config.trustProxy;
  const key = env.PB_IP_KEY;
  if (production && (!key || key === 'CHANGE_ME' || key.length < 32)) out.push('PB_IP_KEY must be set to a random value of at least 32 characters (openssl rand -hex 32)');
  if (production && config.allowedOrigins.some((o) => !o.startsWith('https://'))) out.push('PB_ORIGINS must list only https:// origins in production');
  if (!['127.0.0.1', '::1', 'localhost'].includes(config.host) && env.PB_ALLOW_PUBLIC !== '1') out.push('PB_HOST is not a loopback address: keep 127.0.0.1 behind nginx (or set PB_ALLOW_PUBLIC=1 on purpose)');
  if (!Number.isInteger(config.port) || config.port < 0 || config.port > 65535) out.push('PB_PORT must be a port number');
  if (config.saveMaxBytes < 10_000 || config.saveMaxBytes > 10_000_000) out.push('PB_SAVE_MAX_BYTES must be between 10000 and 10000000');
  if (config.sessionDays < 1 || config.sessionDays > 365) out.push('PB_SESSION_DAYS must be between 1 and 365');
  if (config.backupsKept < 1 || config.backupsKept > 100) out.push('PB_BACKUPS_KEPT must be between 1 and 100');
  if (config.guestInactiveDays < 1 || config.guestInactiveDays > 3650) out.push('PB_GUEST_INACTIVE_DAYS must be between 1 and 3650');
  if (config.guestBackupsKept < 1 || config.guestBackupsKept > 100) out.push('PB_GUEST_BACKUPS_KEPT must be between 1 and 100');
  if (config.invite.length > 0 && config.invite.length < 6) out.push('PB_INVITE must be at least 6 characters (or empty for no invite word)');
  if (config.guestMax < 0 || config.guestMax > 10_000_000) out.push('PB_GUEST_MAX must be between 0 and 10000000');
  if (config.registerPerHour < 1 || config.registerPerHour > 100_000) out.push('PB_REGISTER_PER_HOUR must be between 1 and 100000');
  if (config.accountsMax < 1 || config.accountsMax > 10_000_000) out.push('PB_ACCOUNTS_MAX must be between 1 and 10000000');
  if (config.diskMinFreeMb < 0 || config.diskMinFreeMb > 1_000_000) out.push('PB_DISK_MIN_FREE_MB must be between 0 and 1000000');
  if (config.wsPerIp < 1 || config.wsPerIp > 1000) out.push('PB_WS_PER_IP must be between 1 and 1000');
  if (config.wsUpgradesPerIpMin < 1 || config.wsUpgradesPerIpMin > 10_000) out.push('PB_WS_UPGRADES_PER_MIN must be between 1 and 10000');
  if (config.watchMax < 0 || config.watchMax > 1000) out.push('PB_WATCH_MAX must be between 0 and 1000');
  if (config.watchPerIp < 1 || config.watchPerIp > 100) out.push('PB_WATCH_PER_IP must be between 1 and 100');
  if (config.newcomerMax < 0 || config.newcomerMax > 1000) out.push('PB_NEWCOMER_MAX must be between 0 and 1000');
  if (config.newcomerPerIp < 1 || config.newcomerPerIp > 100) out.push('PB_NEWCOMER_PER_IP must be between 1 and 100');
  if (!Number.isInteger(config.authBusyMax) || config.authBusyMax < 1 || config.authBusyMax > 64) out.push('PB_AUTH_BUSY_MAX must be a whole number between 1 and 64');
  return out;
}

/** The commit this server runs: the BUILD_ID file of the release wins, a PB_BUILD left in the env (old, or empty) cannot hide it. */
export const buildId = (file: string, env: string | undefined): string => file.trim() || (env ?? '');

export function loadConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const num = (v: string | undefined, d: number): number => {
    const n = v === undefined || v === '' ? d : Number(v);
    return Number.isFinite(n) ? n : d;
  };
  return {
    host: env.PB_HOST ?? '127.0.0.1',
    port: num(env.PB_PORT, 8080),
    dbPath: env.PB_DB ?? 'data/pb.sqlite',
    allowedOrigins: (env.PB_ORIGINS ?? 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
    bcryptCost: Math.min(14, Math.max(4, num(env.PB_BCRYPT_COST, 10))),
    ipKey: env.PB_IP_KEY ?? randomBytes(16).toString('hex'),
    trustProxy: env.PB_TRUST_PROXY === '1',
    saveMaxBytes: num(env.PB_SAVE_MAX_BYTES, 1_000_000),
    sessionDays: num(env.PB_SESSION_DAYS, 30),
    backupsKept: num(env.PB_BACKUPS_KEPT, 10),
    publicBoard: env.PB_PUBLIC_BOARD === '1',
    guestAccounts: env.PB_GUEST_ACCOUNTS === '1',
    guestAgeAtStart: env.PB_GUEST_AGE_AT_START !== '0',
    guestInactiveDays: num(env.PB_GUEST_INACTIVE_DAYS, GUEST_INACTIVE_DAYS),
    guestBackupsKept: num(env.PB_GUEST_BACKUPS_KEPT, 2),
    guestMax: num(env.PB_GUEST_MAX, 20_000),
    invite: (env.PB_INVITE ?? '').trim(),
    openToAll: env.PB_OPEN === '1',
    flagEnv: Object.fromEntries(SERVER_FLAGS.map((f) => [f, env[f] === '1'])) as Record<ServerFlag, boolean>,
    registerPerHour: num(env.PB_REGISTER_PER_HOUR, 120),
    accountsMax: num(env.PB_ACCOUNTS_MAX, 20_000),
    diskMinFreeMb: num(env.PB_DISK_MIN_FREE_MB, 500),
    backupDir: (env.PB_BACKUP_DIR ?? '').trim(),
    authBusyMax: num(env.PB_AUTH_BUSY_MAX, 4),
    wsPerIp: num(env.PB_WS_PER_IP, LIVE_SOCKETS_PER_IP),
    wsUpgradesPerIpMin: num(env.PB_WS_UPGRADES_PER_MIN, LIVE_UPGRADES_PER_IP_MIN),
    watchMax: num(env.PB_WATCH_MAX, LIVE_WATCH_MAX),
    watchPerIp: num(env.PB_WATCH_PER_IP, LIVE_WATCH_PER_IP),
    newcomerMax: num(env.PB_NEWCOMER_MAX, LIVE_NEWCOMER_MAX),
    newcomerPerIp: num(env.PB_NEWCOMER_PER_IP, LIVE_NEWCOMER_PER_IP),
    build: /^[0-9a-f]{7,40}$/.test((env.PB_BUILD ?? '').trim()) ? (env.PB_BUILD ?? '').trim() : '',
  };
}
