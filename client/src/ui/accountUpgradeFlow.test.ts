import { describe, expect, it } from 'vitest';
import { UPGRADE_TEXT, upgradeFormProblem, upgradeNext, upgradeSends, upgradeStart, type UpgradeEvent, type UpgradeState } from './accountUpgradeFlow.ts';

const good = { username: ' Mira ', password: 'long-enough-pw', age13: true };
const CODE = 'ABCDEFGHJKMNPQRSTUVW';
const run = (s: UpgradeState, ...events: UpgradeEvent[]): UpgradeState => events.reduce(upgradeNext, s);

describe('upgrade sheet: the form', () => {
  it.each(['upgrade', 'recover'] as const)('blocks a name as password before sending %s', (mode) => {
    const start = upgradeStart(mode);
    const next = upgradeNext(start, { t: 'submit', username: ' RowanTree ', password: 'rowantree', age13: true, code: CODE });
    expect(upgradeSends(start, next)).toBe(false);
    expect(next.message).toMatch(/less common password/);
  });
  it('uses the server rules before anything is sent', () => {
    expect(upgradeFormProblem('upgrade', good)).toBeNull();
    expect(upgradeFormProblem('upgrade', { ...good, username: 'ab' })).toMatch(/3 to 16/);
    expect(upgradeFormProblem('upgrade', { ...good, username: 'guest:abc' })).toMatch(/letters/);
    expect(upgradeFormProblem('upgrade', { ...good, password: 'short' })).toMatch(/8 characters/);
    expect(upgradeFormProblem('upgrade', { ...good, age13: false })).toMatch(/13 or older/);
  });
  it('a bad form stays on the form with a line and sends nothing', () => {
    const s0 = upgradeStart('upgrade');
    const s1 = upgradeNext(s0, { t: 'submit', ...good, age13: false });
    expect(s1.step).toBe('form');
    expect(s1.message).toMatch(/13 or older/);
    expect(upgradeSends(s0, s1)).toBe(false);
  });
  it('a good form sends once, trimmed', () => {
    const s0 = upgradeStart('upgrade');
    const s1 = upgradeNext(s0, { t: 'submit', ...good });
    expect(upgradeSends(s0, s1)).toBe(true);
    expect(s1.form).toEqual({ username: 'Mira', password: 'long-enough-pw', age13: true, code: '' });
    const s2 = upgradeNext(s1, { t: 'submit', ...good }); // a double tap
    expect(s2).toBe(s1);
    expect(upgradeSends(s1, s2)).toBe(false);
  });
  it('Later closes the form without doing anything; never while the server is asked', () => {
    expect(upgradeNext(upgradeStart('upgrade'), { t: 'cancel' })).toMatchObject({ step: 'closed', done: false });
    const busy = upgradeNext(upgradeStart('upgrade'), { t: 'submit', ...good });
    expect(upgradeNext(busy, { t: 'cancel' })).toBe(busy);
  });
  it('a refusal comes back to the form in plain words, the password forgotten', () => {
    const s = run(upgradeStart('upgrade'), { t: 'submit', ...good }, { t: 'result', ok: false, error: 'username_taken' });
    expect(s).toMatchObject({ step: 'form', form: null, done: false, message: 'That name is taken.' });
    expect(run(upgradeStart('upgrade'), { t: 'submit', ...good }, { t: 'result', ok: false, error: 'network' }).message).toMatch(/safe on this device/);
    expect(run(upgradeStart('upgrade'), { t: 'submit', ...good }, { t: 'result', ok: true }).step).toBe('form'); // an answer without a code
  });
});

describe('upgrade sheet: the recovery code screen', () => {
  const atCode = run(upgradeStart('upgrade'), { t: 'submit', ...good }, { t: 'result', ok: true, recoveryCode: CODE });
  it('shows the code in groups and counts as done', () => {
    expect(atCode).toMatchObject({ step: 'code', code: 'ABCD-EFGH-JKMN-PQRS-TUVW', done: true, form: null });
  });
  it('cannot be closed by Escape or a tap outside', () => {
    expect(upgradeNext(atCode, { t: 'cancel' })).toBe(atCode);
  });
  it("closes only with 'I wrote it down', asked twice, and then forgets the code", () => {
    const once = upgradeNext(atCode, { t: 'wrote' });
    expect(once).toMatchObject({ step: 'code', asked: true, message: UPGRADE_TEXT.wroteAsk, code: 'ABCD-EFGH-JKMN-PQRS-TUVW' });
    expect(upgradeNext(once, { t: 'wrote' })).toMatchObject({ step: 'closed', code: '', done: true });
  });
  it("'I wrote it down' means nothing before the code is there", () => {
    const s = upgradeStart('upgrade');
    expect(upgradeNext(s, { t: 'wrote' })).toBe(s);
  });
});

describe('recover sheet', () => {
  const form = { username: 'Mira', password: 'a-brand-new-pw', age13: false, code: 'abcd efgh-jkmn pqrs tuvw' };
  it('needs a name, a whole code and a good new password (no 13+ box)', () => {
    expect(upgradeFormProblem('recover', form)).toBeNull();
    expect(upgradeFormProblem('recover', { ...form, username: ' ' })).toMatch(/name/);
    expect(upgradeFormProblem('recover', { ...form, code: 'ABCD' })).toMatch(/20 letters/);
    expect(upgradeFormProblem('recover', { ...form, code: undefined })).toMatch(/20 letters/);
    expect(upgradeFormProblem('recover', { ...form, password: 'short' })).toMatch(/8 characters/);
  });
  it('sends the normalized code and ends on the NEW code', () => {
    const busy = upgradeNext(upgradeStart('recover'), { t: 'submit', ...form });
    expect(busy.form).toEqual({ username: 'Mira', password: 'a-brand-new-pw', age13: false, code: CODE });
    expect(upgradeNext(busy, { t: 'result', ok: true, recoveryCode: 'WVUTSRQPNMKJHGFEDCBA' })).toMatchObject({ step: 'code', code: 'WVUT-SRQP-NMKJ-HGFE-DCBA' });
    expect(upgradeNext(busy, { t: 'result', ok: false, error: 'bad_recovery' }).message).toMatch(/name or the recovery code/);
  });
});
