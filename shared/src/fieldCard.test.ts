import { describe, expect, it } from 'vitest';
import { fieldCard, fieldErrandLine, fieldUseLine, growLeftWords, notePouchSeed, plantName, pouchSeeds, seedRipeLine } from './fieldCard.ts';
import { splice } from './splice.ts';
import { seedRank } from './seeds.ts';
import { pairKey } from './spliceData.ts';
import type { Plant } from './room.ts';
import type { SeedId } from './types.ts';

const T0 = 1_000_000;
const turnip = (o: Partial<Plant> = {}): Plant => ({ seed: 'turnip_seed' as SeedId, plantedAt: T0, readyAt: T0 + 120_000, ...o });

describe('FV6 field card', () => {
  it('names the crop, not the seed', () => {
    expect(plantName('turnip_seed' as SeedId)).toBe('Turnip');
  });

  it('time left in words at reading pace', () => {
    expect(growLeftWords(0)).toBe('Ripe now');
    expect(growLeftWords(30_000)).toBe('Ready in under a minute');
    expect(growLeftWords(61_000)).toBe('Ready in about 2 min');
    expect(growLeftWords(3 * 3_600_000)).toBe('Ready in about 3 h');
    expect(growLeftWords(72 * 3_600_000)).toBe('Ready in about 3 days');
  });

  it('SEED CARD: where a seed goes and when it is ripe, with the part of the day for a long one', () => {
    const line = (s: string, hour = 12): string => seedRipeLine(s as SeedId, hour);
    expect(line('turnip_seed')).toBe('Plant it in soil. Ripe in about 2 min.');
    expect(line('dirt_seed')).toBe('Plant it on top of a block. Ripe in under a minute.');
    expect(line('pumpkin_seed')).toContain('about 20 min.');
    expect(line('sunmelon_seed', 9)).toBe('Plant it in soil. Ripe in about 3 h: plant it now and pick it this afternoon.');
    expect(line('sunmelon_seed', 16)).toContain('this evening.');
    expect(line('sunmelon_seed', 23)).toContain('tonight.');
    expect(line('sunmelon_seed', 1)).toContain('tonight.');
    expect(line('hearthstar_seed', 20)).toContain('about 12 h: plant it now and pick it tomorrow morning.');
  });

  it('a young plant: stage, time, the splice invite and its companion line', () => {
    const c = fieldCard({ plant: turnip(), now: T0 + 10_000, found: [], watering: false });
    expect(c.title).toBe('Turnip');
    expect(c.stage).toBe('sprout');
    expect(c.stageText).toBe('Sprout');
    expect(c.ripe).toBe(false);
    expect(c.timeText).toBe('Ready in about 2 min');
    expect(c.lines[0]).toBe('Tap it with another seed to splice.');
    expect(c.lines.some((l) => l.includes('faster beside') && l.includes('Potato'))).toBe(true);
  });

  it('watering lines only while watering is on', () => {
    const off = fieldCard({ plant: turnip(), now: T0 + 10_000, found: [], watering: false });
    expect(off.lines.join(' ')).not.toMatch(/water/i);
    const on = fieldCard({ plant: turnip(), now: T0 + 10_000, found: [], watering: true });
    expect(on.lines.join(' ')).toMatch(/Thirsty/);
    const wet = fieldCard({ plant: turnip({ watered: 'sprout' }), now: T0 + 10_000, found: [], watering: true });
    expect(wet.lines.join(' ')).toMatch(/Watered\./);
  });

  it('a boosted companion says so', () => {
    const c = fieldCard({ plant: turnip({ companion: true }), now: T0 + 10_000, found: [], watering: false });
    expect(c.lines).toContain('A good neighbour made it grow faster.');
  });

  it('ripe: how to harvest and the yield, no splice invite', () => {
    const c = fieldCard({ plant: turnip(), now: T0 + 200_000, found: [], watering: true });
    expect(c.ripe).toBe(true);
    expect(c.stageText).toBe('Ripe');
    expect(c.timeText).toBe('Ripe now');
    expect(c.lines[0]).toMatch(/^Punch it to harvest \((x\d+|\d+ to \d+)\)/);
    expect(c.lines.join(' ')).not.toMatch(/splice|Thirsty/);
  });

  it('a spliced plant: partner in the title; a new mix never names its result, a found one does', () => {
    const a = 'turnip_seed' as SeedId;
    const b = 'potato_seed' as SeedId;
    const result = splice(a, b);
    const plant = turnip({ with: b });
    const fresh = fieldCard({ plant, now: T0 + 10_000, found: [], watering: false });
    expect(fresh.title).toBe('Turnip + Potato');
    expect(fresh.lines.length).toBeGreaterThan(0);
    if (result) {
      expect(fresh.lines.join(' ')).not.toContain(plantName(result));
      const known = fieldCard({ plant, now: T0 + 10_000, found: [pairKey(a, b)], watering: false });
      expect(known.lines[0]).toBe(`It grows into ${plantName(result)}.`);
    }
  });

  it('uses the hybrid rank in either planting order, even before discovery', () => {
    const a = 'pumpkin_seed' as SeedId;
    const b = 'potato_seed' as SeedId;
    const rank = seedRank(splice(a, b)!);
    for (const found of [[], [pairKey(a, b)]]) {
      const card = (seed: SeedId, partner: SeedId) =>
        fieldCard({ plant: turnip({ seed, with: partner }), now: T0 + 10_000, found, watering: false });
      expect([card(a, b).rank, card(b, a).rank]).toEqual([rank, rank]);
    }
  });

  it('never more than three lines', () => {
    const c = fieldCard({ plant: turnip(), now: T0 + 10_000, found: [], watering: true });
    expect(c.lines.length).toBeLessThanOrEqual(3);
  });
});

describe('FV5 seed pouch', () => {
  const counts = { turnip_seed: 3, potato_seed: 9, carrot_seed: 1, dirt_seed: 5, wood: 40 };

  it('recent seeds you still own first, then the rest by count', () => {
    const p = pouchSeeds(['carrot_seed', 'pumpkin_seed', 'turnip_seed'], counts, 4);
    expect(p.map((s) => s.id)).toEqual(['carrot_seed', 'turnip_seed', 'potato_seed', 'dirt_seed']);
    expect(p[0]!.count).toBe(1);
  });

  it('never lists non-seeds or empty stacks, and caps at the size', () => {
    const p = pouchSeeds([], { ...counts, turnip_seed: 0 }, 2);
    expect(p.map((s) => s.id)).toEqual(['potato_seed', 'dirt_seed']);
    expect(pouchSeeds([], { wood: 3 })).toEqual([]);
  });

  it('keeps only the seeds the field takes', () => {
    const p = pouchSeeds(['dirt_seed'], counts, 4, (id) => id !== 'dirt_seed');
    expect(p.map((s) => s.id)).toEqual(['potato_seed', 'turnip_seed', 'carrot_seed']);
  });

  it('noting a seed moves it to the front, no duplicates, capped', () => {
    expect(notePouchSeed(['a_seed', 'turnip_seed'], 'turnip_seed')).toEqual(['turnip_seed', 'a_seed']);
    expect(notePouchSeed(['turnip_seed'], 'wood')).toEqual(['turnip_seed']);
    expect(notePouchSeed(['x1', 'x2', 'x3'], 'potato_seed', 2)).toEqual(['potato_seed', 'x1']);
  });
});

describe('FARM 19 DEC C: what the crop is for + the errand ask', () => {
  const barley = { seed: 'barley_seed' as SeedId, plantedAt: T0, readyAt: T0 + 120_000 };
  const wat = { name: 'Wat Malten', ask: [{ id: 'barley', name: 'Barley', qty: 4, have: 1 }] };

  it('names the simplest drink and dish the crop goes into', () => {
    expect(fieldUseLine('turnip_seed' as SeedId)).toBe('For the tavern: Root ale, Roasted turnip.');
    expect(fieldUseLine('cabbage_seed' as SeedId)).toMatch(/^For the tavern: [A-Z][^,]+\.$/); // no drink uses cabbage: the dish alone
  });

  it("this week's craving that uses the crop wins", () => {
    expect(fieldUseLine('potato_seed' as SeedId, ['potato_stew', 'carrot_cider'])).toBe('Guests crave Potato stew this week.');
    expect(fieldUseLine('turnip_seed' as SeedId, ['carrot_cider'])).toBe('For the tavern: Root ale, Roasted turnip.');
  });

  it('says nothing for a seed that grows no crop', () => {
    expect(fieldUseLine('dirt_seed' as SeedId)).toBeNull();
    expect(fieldErrandLine('dirt_seed' as SeedId, wat)).toBeNull();
  });

  it('the errand line only while the bag holds too few', () => {
    expect(fieldErrandLine('barley_seed' as SeedId, wat)).toBe('Wat Malten at the square asks for 4 barley.');
    expect(fieldErrandLine('barley_seed' as SeedId, { ...wat, ask: [{ ...wat.ask[0]!, have: 4 }] })).toBeNull();
    expect(fieldErrandLine('turnip_seed' as SeedId, wat)).toBeNull();
    expect(fieldErrandLine('barley_seed' as SeedId, null)).toBeNull();
  });

  it('on the card: the ask right after the first line, the use last, never over three lines', () => {
    const young = fieldCard({ plant: barley, now: T0 + 10_000, found: [], watering: false, errand: wat });
    expect(young.lines[0]).toBe('Tap it with another seed to splice.');
    expect(young.lines[1]).toBe('Wat Malten at the square asks for 4 barley.');
    expect(young.lines.length).toBeLessThanOrEqual(3);
    const ripe = fieldCard({ plant: turnip(), now: T0 + 200_000, found: [], watering: false });
    expect(ripe.lines[0]).toMatch(/^Punch it to harvest/);
    expect(ripe.lines).toContain('For the tavern: Root ale, Roasted turnip.');
    const spliced = fieldCard({ plant: turnip({ with: 'potato_seed' as SeedId }), now: T0 + 10_000, found: [], watering: false, craved: ['potato_stew'] });
    expect(spliced.lines.join(' ')).not.toMatch(/tavern|crave/);
  });
});
