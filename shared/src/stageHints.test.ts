import { expect, it } from 'vitest';
import { cellarSavingHint, timelyCards } from './stageHints.ts';
import { FELLED_KEY, addSeen } from './seen.ts';

const p = { seen: {}, level: 3 };
it('prioritises the first skill, lets Sela teach clothes and keeps other cards in order', () => {
  expect(timelyCards(['land', 'dog', 'tailor', 'skills', 'mill'], [], p, 260, false)).toEqual(['skills', 'land', 'dog', 'mill']);
  expect(timelyCards(['skills'], ['skills'], p, 260, false)).toEqual([]);
});

it('introduces the park after harvest and the crypt after venturing outdoors', () => {
  expect(timelyCards(['lake', 'crypt'], ['land'], p, 30, false)).toEqual([]);
  expect(timelyCards(['lake', 'crypt'], ['land'], p, 30, true)).toEqual(['lake']);
  expect(timelyCards(['crypt'], ['lake'], p, 30, true)).toEqual(['crypt']);
  expect(timelyCards(['crypt'], [], { ...p, seen: addSeen({}, FELLED_KEY, 1, 0) }, 30, false)).toEqual(['crypt']);
});

it('holds the mine card to level 3 and 90 renown', () => {
  expect(timelyCards(['mine'], [], p, 89, true)).toEqual([]);
  expect(timelyCards(['mine'], [], { ...p, level: 2 }, 90, true)).toEqual([]);
  expect(timelyCards(['mine'], [], p, 90, true)).toEqual(['mine']);
});

it('gives a saving target only while the last hundred gems are missing', () => {
  expect(cellarSavingHint(199)).toBeNull();
  expect(cellarSavingHint(200)).toBe('Save 100 more gems for the cellar (300 gems, level 2, 530 renown).');
  expect(cellarSavingHint(270)).toContain('30 more gems');
  expect(cellarSavingHint(299)).toContain('1 more gem for');
  expect(cellarSavingHint(300)).toBeNull();
});
