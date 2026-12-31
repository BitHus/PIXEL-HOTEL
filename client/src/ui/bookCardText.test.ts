import { bookEntries } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { bookCardFacts, bookCardStatus } from './bookCardText.ts';

const wood = bookEntries('materials').find((e) => e.id === 'wood')!;
const slime = bookEntries('enemies').find((e) => e.id === 'slime')!;
const DEC3 = Date.UTC(2026, 11, 3, 12);

describe('bookCardStatus (owner 4 Dec: ONE short line per card)', () => {
  it('is the headline count only', () => {
    expect(bookCardStatus({ wood: { count: 4, firstSeenAt: DEC3 } }, wood)).toBe('Found 4');
    expect(bookCardStatus({ [slime.key]: { count: 12, firstSeenAt: DEC3 } }, slime)).toBe('Killed 12');
  });
  it('stays short: no date, stamp or source on the card', () => {
    const s = bookCardStatus({ wood: { count: 4, firstSeenAt: DEC3 } }, wood);
    expect(s.length).toBeLessThanOrEqual(12);
    expect(s).not.toMatch(/Dec|stamp|Dungeon|Woodcutting/);
  });
});

describe('bookCardFacts (the detail sheet)', () => {
  it('holds the rank, count, first found, next stamp and where, in that order', () => {
    const facts = bookCardFacts({ seen: { wood: { count: 4, firstSeenAt: DEC3 } } }, wood);
    expect(facts.map((f) => f.label)).toEqual(['Rank', 'Found', 'First found', 'Next stamp', 'Where']);
    expect(facts.find((f) => f.label === 'First found')!.value).toBe('3 Dec 2026');
    expect(facts.find((f) => f.label === 'Next stamp')!.value).toBe('at 10');
    expect(facts.find((f) => f.label === 'Where')!.value).toContain('Woodcutting');
  });
  it('names the stamp and drops found for an enemy', () => {
    const facts = bookCardFacts({ seen: { [slime.key]: { count: 12, firstSeenAt: DEC3 } } }, slime);
    expect(facts.find((f) => f.label === 'First met')).toBeDefined();
    expect(facts.find((f) => f.label === 'Stamp')!.value).toBe('Bronze');
    expect(facts.find((f) => f.label === 'Drops found')!.value).toMatch(/^0 of \d+$/);
  });
  it('is empty for an entry never seen, and skips a zero first-seen date', () => {
    expect(bookCardFacts({ seen: {} }, wood)).toEqual([]);
    expect(bookCardFacts({ seen: { wood: { count: 1, firstSeenAt: 0 } } }, wood).some((f) => f.label === 'First found')).toBe(false);
  });
});

describe('a fish from an old save', () => {
  it('shows the longest catch with its own weight, not the weight of a smaller later one', () => {
    const player = { seen: { stripe_pike: { count: 2, firstSeenAt: 0 } }, biggest: { stripe_pike: 85 }, fishRecords: { stripe_pike: { cm: 50, g: 813, at: 1 } } };
    const e = bookEntries('fish').find((x) => x.id === 'stripe_pike')!;
    expect(bookCardFacts(player as unknown as Parameters<typeof bookCardFacts>[0], e).find((f) => f.label === 'Best')?.value).toBe('85 cm, 4 kg');
  });
});
