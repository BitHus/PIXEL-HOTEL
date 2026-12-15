import { RARE_FINDS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { CARD_MAX_LINES, buildItemLinks, clipLines, itemFacts, itemLinks, itemName } from './itemLinks.ts';

describe('itemLinks', () => {
  it('shows what a dish is made from and where its crop is used', () => {
    expect(itemLinks('roasted_turnip').madeFrom[0]).toMatchObject({ note: 'Stove', text: '1 Turnip' });
    expect(itemLinks('turnip').usedIn.some((l) => l.id === 'roasted_turnip')).toBe(true);
    expect(itemLinks('turnip').madeFrom[0]).toMatchObject({ id: 'turnip_seed' });
  });
  it('forge: ore to bar to sword', () => {
    expect(itemLinks('copper_bar').madeFrom[0]?.note).toBe('Forge');
    expect(itemLinks('copper_bar').usedIn.some((l) => l.id === 'copper_sword')).toBe(true);
  });
  it('splice pairs give the seed and list their partner', () => {
    expect(itemLinks('clay_seed').madeFrom[0]).toMatchObject({ note: 'Splice' });
    expect(itemLinks('dirt_seed').usedIn.some((l) => l.id === 'clay_seed' && l.note?.includes('Turnip seed'))).toBe(true);
  });
  it('found in: crypt tables, mine and lake', () => {
    expect(itemLinks('bone').foundIn.some((l) => l.note === 'Crypt')).toBe(true);
    expect(itemLinks('coal').foundIn.some((l) => l.note === 'dig')).toBe(true);
    expect(itemLinks('mudfin').foundIn[0]?.text).toBe('Fishing at the lake');
  });
  it('RF: each of the 12 rare finds says where it is used: its own piece (Workshop)', () => {
    for (const { find, piece } of RARE_FINDS) {
      const line = itemLinks(find).usedIn.find((l) => l.id === piece);
      expect(line, find).toBeDefined();
      expect(line?.note?.startsWith('Workshop')).toBe(true);
      expect(itemLinks(piece).madeFrom[0]?.note).toBe('Workshop');
    }
  });
  it('is cached and has no duplicate lines', () => {
    expect(itemLinks('wood')).toEqual(itemLinks('wood'));
    for (const list of buildItemLinks().usedIn.values()) {
      const keys = list.map((l) => `${l.id}|${l.text}|${l.note}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it('shows the note on flotsam exactly as written, with a fallback for ordinary finds', () => {
    expect(itemFacts('message_bottle').line).toBe("A note in faded ink: 'Meet me by the fountain when the lanterns are lit.'");
    expect(itemFacts('rusty_key').line).toBe('It opens nothing you know of. Yet.');
    expect(itemFacts('cork_float').line).toBe('Something fished up.');
  });
  it('describes land-only fish without sending players to the lake', () => {
    expect(itemFacts('stormwhisker').line).toBe('Rain: a big whiskered shadow stirs.');
    expect(itemLinks('stormwhisker').foundIn[0]?.text).toBe('Fishing in the land water');
    expect(itemFacts('mudfin').line).toBe('A fish from the lake.');
  });
  it('names and facts of materials, and unknown ids', () => {
    expect(itemName('wood')).toBe('Wood');
    expect(itemFacts('wood').rank).toBe('common');
    expect(itemFacts('wood').value).toBeGreaterThan(0);
    expect(itemName('some_unknown_thing')).toBe('Some unknown thing');
  });
  it('clipLines keeps six and counts the rest', () => {
    const c = clipLines([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(c.shown).toHaveLength(CARD_MAX_LINES);
    expect(c.more).toBe(2);
    expect(clipLines([1]).more).toBe(0);
  });
});
