import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BIG_FIND_GAP_MS, bigFindAllowed, bigFindText, isBigFind, rarityClasses } from './rarityName.ts';

describe('rarityName', () => {
  it('common is plain, other ranks get their class', () => {
    expect(rarityClasses('common')).toEqual(['rk-name']);
    expect(rarityClasses('rare')).toEqual(['rk-name', 'rk-rare']);
    expect(rarityClasses('ultra_rare')).toEqual(['rk-name', 'rk-ultra_rare']);
    expect(rarityClasses('legendary')).toEqual(['rk-name', 'rk-legendary']);
  });
  it('big find only for ultra rare and legendary', () => {
    expect(isBigFind('rare')).toBe(false);
    expect(isBigFind('common')).toBe(false);
    expect(isBigFind('ultra_rare')).toBe(false);
    expect(isBigFind('legendary')).toBe(true);
    expect(bigFindText('legendary')).toBe('LEGENDARY!');
  });
  it('is rate limited', () => {
    expect(bigFindAllowed('legendary', BIG_FIND_GAP_MS, 0)).toBe(true);
    expect(bigFindAllowed('legendary', BIG_FIND_GAP_MS - 1, 0)).toBe(false);
    expect(bigFindAllowed('rare', 99999, 0)).toBe(false);
  });
});

it('tester 22 Dec: a clear-filled rarity name never takes the HUD text-shadow (it printed over the letters in toasts)', () => {
  const css = readFileSync(new URL('./rarity.css', import.meta.url), 'utf8');
  const shared = /\.rk-name\.rk-legendary \{[^}]*color: transparent;[^}]*\}/.exec(css)?.[0] ?? '';
  expect(shared).toContain('text-shadow: none');
});
