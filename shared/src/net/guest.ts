// GUEST-FIRST ACCOUNTS (L8, docs/PLAN-GUEST-ACCOUNTS.md): the pure rules both sides use. A guest is an account row without a name:
// the device holds a random DEVICE SECRET, the server only its hash. An upgrade turns the SAME row into a username + password account
// and shows a RECOVERY CODE once. No network, no randomness here: random bytes and indexes are passed in.

/** Kill switch for the client; the build flag VITE_GUEST_ACCOUNTS=1 turns it on (guestFlags). The server has its own: PB_GUEST_ACCOUNTS=1. */
export const GUEST_ACCOUNTS_ENABLED = false;
/** A guest who has not played for this many days is removed with the save (server env PB_GUEST_INACTIVE_DAYS; OWNER OPEN). */
export const GUEST_INACTIVE_DAYS = 60;
/** Random bytes in a device secret (as strong as a session token). */
export const DEVICE_SECRET_BYTES = 32;
/** Its base64url length (32 bytes = 43 characters, no padding). */
export const DEVICE_SECRET_LENGTH = 43;
/** Recovery code: 5 groups of 4 from the visit-code alphabet (no 0 O 1 I L): 31^20, about 99 bits. */
export const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const RECOVERY_GROUPS = 5;
export const RECOVERY_GROUP_SIZE = 4;
export const RECOVERY_LENGTH = RECOVERY_GROUPS * RECOVERY_GROUP_SIZE;

export const GUEST_PATHS = {
  /** POST { device, age13? }: makes the guest of this device secret (201), or signs in to it when it exists (200). */
  guest: '/api/guest',
  /** POST { device }: a new session for an existing guest (401 bad_device otherwise). */
  guestSession: '/api/guest/session',
  /** POST { username, password, age13: true } with a guest session: the same account gets a name + password; answers the recovery code once. */
  guestUpgrade: '/api/guest/upgrade',
  /** POST { username, code, password }: the recovery code sets a new password; answers a session and a NEW code. */
  recover: '/api/recover',
} as const;

export type GuestErrorCode = 'bad_device' | 'not_guest' | 'guest_not_allowed' | 'guests_full' | 'bad_recovery';

/** POST guest / guest session answer: a session without a name. */
export interface GuestAuthResponse {
  token: string;
  guest: true;
}
export interface UpgradeRequest {
  username: string;
  password: string;
  age13: true;
}
export interface UpgradeResponse {
  username: string;
  /** Shown once; the server keeps only a hash. */
  recoveryCode: string;
}
export interface RecoverRequest {
  username: string;
  code: string;
  password: string;
}
export interface RecoverResponse extends UpgradeResponse {
  token: string;
}

/** Which flags make guests on this build: both the cloud flag (checked by the caller) and VITE_GUEST_ACCOUNTS=1, or the constant. */
export function guestFlags(env: { VITE_GUEST_ACCOUNTS?: string; VITE_GUEST_AGE_AT_START?: string }): { on: boolean; ageAtStart: boolean } {
  return { on: GUEST_ACCOUNTS_ENABLED || env.VITE_GUEST_ACCOUNTS === '1', ageAtStart: env.VITE_GUEST_AGE_AT_START !== '0' };
}

/** A device secret as the client makes it: exactly 43 base64url characters. */
export function isDeviceSecret(v: unknown): v is string {
  return typeof v === 'string' && v.length === DEVICE_SECRET_LENGTH && /^[A-Za-z0-9_-]+$/.test(v);
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** base64url without padding (pure; the client passes crypto.getRandomValues bytes). Null when it is not DEVICE_SECRET_BYTES bytes. */
export function deviceSecretFromBytes(bytes: ArrayLike<number>): string | null {
  if (bytes.length !== DEVICE_SECRET_BYTES) return null;
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]! & 255;
    const b = i + 1 < bytes.length ? bytes[i + 1]! & 255 : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! & 255 : 0;
    out += B64[a >> 2]! + B64[((a & 3) << 4) | (b >> 4)]!;
    if (i + 1 < bytes.length) out += B64[((b & 15) << 2) | (c >> 6)]!;
    if (i + 2 < bytes.length) out += B64[c & 63]!;
  }
  return out;
}

/** What the player typed, as the server compares it: upper case, no spaces or dashes. Null when it is not a whole code. */
export function normalizeRecoveryCode(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 64) return null;
  const s = v.replace(/[\s-]/g, '').toUpperCase();
  if (s.length !== RECOVERY_LENGTH) return null;
  for (const ch of s) if (!RECOVERY_ALPHABET.includes(ch)) return null;
  return s;
}

/** 'K7QX-2MHD-...' for the screen (input: a normalized code). */
export function formatRecoveryCode(code: string): string {
  const parts: string[] = [];
  for (let i = 0; i < code.length; i += RECOVERY_GROUP_SIZE) parts.push(code.slice(i, i + RECOVERY_GROUP_SIZE));
  return parts.join('-');
}

/** A code from RECOVERY_LENGTH uniform indexes 0..30 (the server draws them with crypto.randomInt). Null on a wrong count or range. */
export function recoveryCodeFromIndexes(indexes: readonly number[]): string | null {
  if (indexes.length !== RECOVERY_LENGTH) return null;
  let out = '';
  for (const i of indexes) {
    if (!Number.isInteger(i) || i < 0 || i >= RECOVERY_ALPHABET.length) return null;
    out += RECOVERY_ALPHABET[i]!;
  }
  return out;
}

/** True when a guest row is due for cleanup: no request for `days` whole days (lastSeen null = never seen since it was made). */
export function guestExpired(createdAt: number, lastSeen: number | null, now: number, days: number = GUEST_INACTIVE_DAYS): boolean {
  return now - (lastSeen ?? createdAt) > days * 86_400_000;
}
