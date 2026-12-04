import { describe, expect, it } from 'vitest';
import {
  DEVICE_SECRET_LENGTH, GUEST_ACCOUNTS_ENABLED, GUEST_INACTIVE_DAYS, RECOVERY_ALPHABET, RECOVERY_LENGTH, deviceSecretFromBytes, formatRecoveryCode, guestExpired, guestFlags,
  isDeviceSecret, normalizeRecoveryCode, recoveryCodeFromIndexes,
} from './guest.ts';
import { usernameProblem } from './protocol.ts';

const DAY = 86_400_000;

describe('guest flags', () => {
  it('guests are OFF unless the build flag says so; the 13+ line at first start is the default', () => {
    expect(GUEST_ACCOUNTS_ENABLED).toBe(false);
    expect(guestFlags({})).toEqual({ on: false, ageAtStart: true });
    expect(guestFlags({ VITE_GUEST_ACCOUNTS: '1' })).toEqual({ on: true, ageAtStart: true });
    expect(guestFlags({ VITE_GUEST_ACCOUNTS: 'true' }).on).toBe(false);
    expect(guestFlags({ VITE_GUEST_ACCOUNTS: '1', VITE_GUEST_AGE_AT_START: '0' })).toEqual({ on: true, ageAtStart: false });
  });
});

describe('device secret', () => {
  it('32 bytes become 43 base64url characters, the same as a standard encoder', () => {
    const bytes = Array.from({ length: 32 }, (_, i) => (i * 37 + 11) & 255);
    const s = deviceSecretFromBytes(bytes);
    expect(s).toBe('CzBVep_E6Q4zWH2ix-wRNluApcrvFDleg6jN8hc8YYY'); // = Buffer.from(bytes).toString('base64url') (checked against node in server/src/guests.test.ts)
    expect(s).toHaveLength(DEVICE_SECRET_LENGTH);
    expect(isDeviceSecret(s)).toBe(true);
    expect(deviceSecretFromBytes(new Uint8Array(32).fill(255))).toBe('__________________________________________8');
  });
  it('a wrong byte count gives nothing', () => {
    expect(deviceSecretFromBytes([])).toBeNull();
    expect(deviceSecretFromBytes(new Uint8Array(31))).toBeNull();
  });
  it('only the exact shape is a secret', () => {
    for (const bad of [undefined, null, 42, '', 'a'.repeat(42), 'a'.repeat(44), `${'a'.repeat(42)}+`, `${'a'.repeat(42)} `, { length: 43 }]) expect(isDeviceSecret(bad)).toBe(false);
  });
});

describe('recovery code', () => {
  it('the alphabet has no look-alikes and a guest id can never be a username', () => {
    expect(RECOVERY_ALPHABET).toHaveLength(31);
    for (const ch of '0O1IL') expect(RECOVERY_ALPHABET.includes(ch)).toBe(false);
    expect(usernameProblem('guest:0123456789abcdef')).not.toBeNull();
  });
  it('is built from 20 indexes and shown in 5 groups', () => {
    const code = recoveryCodeFromIndexes(Array.from({ length: RECOVERY_LENGTH }, (_, i) => i));
    expect(code).toBe('ABCDEFGHJKMNPQRSTUVW');
    expect(formatRecoveryCode(code as string)).toBe('ABCD-EFGH-JKMN-PQRS-TUVW');
    expect(recoveryCodeFromIndexes([1, 2])).toBeNull();
    expect(recoveryCodeFromIndexes(Array.from({ length: RECOVERY_LENGTH }, () => 31))).toBeNull();
    expect(recoveryCodeFromIndexes(Array.from({ length: RECOVERY_LENGTH }, () => 0.5))).toBeNull();
  });
  it('typing it with spaces, dashes or lower case still matches; anything else is not a code', () => {
    expect(normalizeRecoveryCode(' abcd-efgh jkmn-pqrs-tuvw ')).toBe('ABCDEFGHJKMNPQRSTUVW');
    for (const bad of [undefined, 7, '', 'ABCD', 'ABCD-EFGH-JKMN-PQRS-TUV0', 'ABCD-EFGH-JKMN-PQRS-TUVWX', 'x'.repeat(65)]) expect(normalizeRecoveryCode(bad)).toBeNull();
  });
});

describe('guest cleanup rule', () => {
  it('60 days without a request, counted from the last one (or from creation)', () => {
    expect(GUEST_INACTIVE_DAYS).toBe(60);
    expect(guestExpired(0, null, 60 * DAY)).toBe(false);
    expect(guestExpired(0, null, 60 * DAY + 1)).toBe(true);
    expect(guestExpired(0, 30 * DAY, 61 * DAY)).toBe(false);
    expect(guestExpired(0, 30 * DAY, 90 * DAY + 1)).toBe(true);
    expect(guestExpired(0, null, 8 * DAY, 7)).toBe(true);
  });
});
