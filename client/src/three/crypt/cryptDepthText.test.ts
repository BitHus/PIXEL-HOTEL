import { floorMoodOf, RUNE_WARD_ITEMS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { elderFelledText, elderFloorText, elderLabelText, floorCardText, gatePickText, moodHudWord, runesDoneText, runesIntro, wardKeptText } from './cryptDepthText.ts';

const seedFor = (id: string, floor: number): number => {
  for (let s = 1; s < 5000; s++) if (floorMoodOf(s, floor).id === id) return s;
  throw new Error(id);
};

describe('BIG-CRYPT-1 crypt words', () => {
  it('the floor card names the mood and its rule only with mood rules', () => {
    const seed = seedFor('drowned_ossuary', 2);
    expect(floorCardText({ seed, floor: 2, place: 'crypt', moodRules: true })).toBe('Floor 2: The Drowned Ossuary. Damp: You wade slower, but more finds wash up.');
    expect(floorCardText({ seed, floor: 2, place: 'crypt' })).toBe('Floor 2: The Drowned Ossuary. Water drips through the bones.');
    expect(moodHudWord({ seed, floor: 2, place: 'crypt', moodRules: true })).toBe('Damp');
    expect(moodHudWord({ seed, floor: 2, place: 'crypt' })).toBe('');
  });

  it('rune words: the gate floor says so, a floor without keys says nothing', () => {
    const runes = { floor: 1, items: [], need: 3, got: 0 };
    expect(runesIntro({ seed: 1, floor: 1, place: 'crypt', runes, runeFloor: 1 })).toContain('rune gate floor');
    expect(runesIntro({ seed: 1, floor: 1, place: 'crypt', runes })).toContain('3 rune keys');
    expect(runesIntro({ seed: 1, floor: 1, place: 'crypt', runes: { ...runes, need: 0 }, runeFloor: 2 })).toBeNull();
    expect(runesDoneText({ seed: 1, floor: 1, place: 'crypt', runeFloor: 1 })).toContain('gift');
    expect(gatePickText('mend', 12)).toBe('Mend: +12 hp.');
    expect(gatePickText('ward', 0)).toContain(String(RUNE_WARD_ITEMS));
    expect(wardKeptText(1)).toBe('The rune ward kept 1 find safe for you.');
  });
});

describe('C-C elder words', () => {
  it('a floor with an elder names it; a floor without says nothing; a felled elder gets its toast', () => {
    expect(elderFloorText([{ kind: 'slime' }, { kind: 'skeleton', elder: true }])).toBe('An elder walks here: the Grave Elder, an old skeleton that swings again sooner.');
    expect(elderFloorText([{ kind: 'slime' }])).toBe('');
    expect(elderFelledText('bat')).toBe('You felled the Pale Elder! It always leaves a find.');
    expect(elderFelledText('bone_king')).toBe('');
  });

  it('19 Dec C: a floor of elders counts them (felled ones left out); the label names an elder only', () => {
    expect(elderFloorText([{ kind: 'slime', elder: true }, { kind: 'bat', elder: true }, { kind: 'skeleton', elder: true, hp: 0 }])).toBe('2 Elders walk here: every old one tougher, each worth double xp and a sure find.');
    expect(elderFloorText([{ kind: 'slime', elder: true, hp: 0 }])).toBe('');
    expect(elderLabelText({ kind: 'tomb_ram', elder: true })).toBe('Barrow Elder');
    expect(elderLabelText({ kind: 'tomb_ram' })).toBeNull();
    expect(elderLabelText({ kind: 'bone_king', elder: true })).toBeNull();
  });
});
