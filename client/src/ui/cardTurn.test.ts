import { describe, expect, it } from 'vitest';
import { cardUp, CARDS, type CardId } from './cardTurn.ts';

/** A UI layer with these cards visible. */
const ui = (...up: CardId[]) => ({
  classList: { contains: (c: string) => c === 'level-news' && up.includes('level') } as unknown as DOMTokenList,
  querySelector: ((s: string) => (s === '.toast:not([hidden])' ? up.includes('level') : up.some((id) => id !== 'level' && CARDS[id] === s)) ? {} : null) as HTMLElement['querySelector'],
});

describe('one card at a time', () => {
  it('nothing up: everyone may come', () => {
    for (const me of ['new', 'chest', 'level'] as const) expect(cardUp(ui(), me)).toBeNull();
  });
  it('the New card, the chest card and the level news wait for each other, never for themselves', () => {
    for (const up of ['new', 'chest', 'level'] as const)
      for (const me of ['new', 'chest', 'level'] as const) expect(cardUp(ui(up), me)).toBe(me === up ? null : up);
  });
  it('a message with a button counts, a plain line does not', () => {
    const only = (sel: string) => ({ ...ui(), querySelector: ((s: string) => (s === sel ? {} : null)) as HTMLElement['querySelector'] });
    expect(cardUp(only('.toast.toast-chip:not([hidden])'), 'chest')).toBe('level');
    expect(cardUp(only('.toast:not([hidden])'), 'chest')).toBeNull();
  });
  it('a catch on show comes first', () => {
    for (const me of ['new', 'chest', 'level'] as const) expect(cardUp(ui('catch'), me)).toBe('catch');
  });
});
