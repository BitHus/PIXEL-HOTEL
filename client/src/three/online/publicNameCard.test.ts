import { describe, expect, it } from 'vitest';
import { checkPublicName, publicNameErrorText } from './publicNameCard3d.ts';

describe('ON-NAME public name card (pure part)', () => {
  it('cleans spaces like the server and keeps 3-16 letters, digits, spaces', () => {
    expect(checkPublicName('  Ada   Barrel ')).toEqual({ ok: true, name: 'Ada Barrel' });
    expect(checkPublicName('Zoe 42')).toEqual({ ok: true, name: 'Zoe 42' });
  });
  it('AU-1 / AU-2: refuses look-alike letters and staff or game names before asking the server', () => {
    expect(checkPublicName('Zoë 42')).toEqual({ ok: false, why: 'chars' });
    expect(checkPublicName('Bоb')).toEqual({ ok: false, why: 'chars' });
    expect(checkPublicName('Ad min')).toEqual({ ok: false, why: 'reserved' });
    expect(publicNameErrorText('reserved')).toContain('staff');
  });
  it('refuses short, long and odd characters before asking the server', () => {
    expect(checkPublicName('ab')).toEqual({ ok: false, why: 'short' });
    expect(checkPublicName('a'.repeat(17))).toEqual({ ok: false, why: 'long' });
    expect(checkPublicName('ada_b')).toEqual({ ok: false, why: 'chars' });
  });
  it('gives a clear text for every server refusal', () => {
    expect(publicNameErrorText('public_name_taken')).toBe('That name is taken. Try another one');
    expect(publicNameErrorText('bad_public_name')).toBe('That name is not allowed. Try another one');
    expect(publicNameErrorText('public_name_set')).toBe('You already have a public name');
    expect(publicNameErrorText('rate_limited')).toContain('Wait');
    expect(publicNameErrorText('rate_limited', 40 * 60_000)).toBe('Too many tries. Wait 40 minutes');
    expect(publicNameErrorText('http_500')).toBe('The name could not be saved. Try again');
  });
});
