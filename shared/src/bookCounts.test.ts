import { describe, expect, it } from 'vitest';
import { bookEntries } from './book.ts';
import { bestOfLines, bookCounts, bookStamp, dateLabel, fieldNotes, headlineCount, nextStampAt, stampsLine, stampTier, tabStamps } from './bookCounts.ts';
import { BOOK_STAMP_STEPS, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { deliverOrder, stepTavern } from './guests.ts';
import { seededRng } from './rng.ts';
import { addSeen, enemyKey, recordServed, servedKey } from './seen.ts';
import { openOrders, pickUpOrder, requestServe } from './tavern.ts';
import { tavernWorld, withAle } from './tavernTest.ts';
import type { SeenMap } from './types.ts';

const T = Date.parse('2026-12-03T12:00:00Z');
const enemy = bookEntries('enemies').find((e) => e.id === 'slime')!;
const fish = bookEntries('fish').find((e) => e.cm)!;
const ale = bookEntries('food').find((e) => e.id === 'root_ale')!;
const wood = bookEntries('materials').find((e) => e.id === 'wood')!;

describe('book counts: derived from Player.seen', () => {
  it('nothing seen = no counts, no notes, no stamp', () => {
    expect(bookCounts({}, enemy)).toEqual([]);
    expect(fieldNotes({}, enemy)).toEqual([]);
    expect(bookStamp({}, enemy)).toBe(0);
  });

  it('enemies count kills, fish count catches, other things count finds', () => {
    let seen: SeenMap = addSeen({}, enemyKey('slime'), 12, T);
    seen = addSeen(seen, fish.id, 3, T);
    seen = addSeen(seen, 'wood', 40, T);
    expect(bookCounts(seen, enemy)).toEqual([{ verb: 'killed', n: 12, label: 'Killed 12' }]);
    expect(bookCounts(seen, fish)[0]!.label).toBe('Caught 3');
    expect(bookCounts(seen, wood)[0]!.label).toBe('Found 40');
    // An enemy met but not killed still shows Killed 0.
    expect(bookCounts(addSeen({}, enemyKey('bat'), 0, T), bookEntries('enemies').find((e) => e.id === 'bat')!)[0]!.n).toBe(0);
  });

  it('a drink counts found (brewed) and served; served is the headline', () => {
    let seen: SeenMap = addSeen({}, 'root_ale', 14, T);
    expect(bookCounts(seen, ale).map((c) => c.label)).toEqual(['Found 14']);
    for (let i = 0; i < 9; i++) seen = recordServed(seen, 'root_ale', T + i);
    expect(seen[servedKey('root_ale')]).toEqual({ count: 9, firstSeenAt: T });
    expect(bookCounts(seen, ale).map((c) => c.label)).toEqual(['Found 14', 'Served 9']);
    expect(headlineCount(seen, ale)).toBe(9);
  });

  it('served keys never count as Book finds (the tab progress is unchanged)', () => {
    const seen = recordServed({}, 'root_ale', T);
    expect(bookCounts(seen, ale)).toEqual([]);
  });
});

describe('book stamps: cosmetic tiers', () => {
  it('bronze, silver, gold at the steps; the next stamp', () => {
    const [b, s, g] = BOOK_STAMP_STEPS;
    expect([0, b - 1, b, s - 1, s, g, g * 10].map(stampTier)).toEqual([0, 0, 1, 1, 2, 3, 3]);
    expect(nextStampAt(0)).toBe(b);
    expect(nextStampAt(b)).toBe(s);
    expect(nextStampAt(g)).toBeNull();
  });

  it('tab stamps and their line', () => {
    let seen: SeenMap = addSeen({}, enemyKey('slime'), BOOK_STAMP_STEPS[2], T);
    seen = addSeen(seen, enemyKey('bat'), BOOK_STAMP_STEPS[0], T);
    const s = tabStamps(seen, 'enemies');
    expect(s).toEqual({ bronze: 1, silver: 0, gold: 1 });
    expect(stampsLine(s)).toBe('Stamps: 1 gold, 1 bronze');
    expect(stampsLine({ bronze: 0, silver: 0, gold: 0 })).toBeNull();
  });
});

describe('field notes and the best-of line', () => {
  it('counts pre-47 lengths alongside later catches when choosing the heaviest fish', () => {
    const old = { seen: {}, biggest: { stripe_pike: 85 } };
    const line = 'Heaviest: Stripe pike, 85 cm, 4 kg';
    expect(bestOfLines(old, 'fish')).toContain(line);
    const fishRecords = { mudfin: { cm: 15, g: 47, at: T }, stripe_pike: { cm: 50, g: 813, at: T } };
    expect(bestOfLines({ ...old, fishRecords }, 'fish')).toContain(line);
    expect(fishRecords.stripe_pike.cm).toBe(50);
  });

  it('keeps the saved weight when the newer record is as long or longer', () => {
    const fishRecords = { mudfin: { cm: 15, g: 50, at: T } };
    for (const mudfin of [14, 15]) {
      expect(bestOfLines({ seen: {}, biggest: { mudfin }, fishRecords }, 'fish')).toContain('Heaviest: Mudfin, 15 cm, 50 g');
    }
  });

  it('an enemy page: kills, first met, drops found, next stamp', () => {
    let seen: SeenMap = addSeen({}, enemyKey('slime'), 4, T);
    const drop = enemy.drops![0]!;
    seen = addSeen(seen, drop, 1, T);
    expect(fieldNotes(seen, enemy)).toEqual(['Killed 4', `First met ${dateLabel(T)}`, `Drops found: 1 of ${enemy.drops!.length}`, `Next stamp at ${BOOK_STAMP_STEPS[0]}`]);
    expect(dateLabel(T)).toBe('3 Dec 2026');
  });

  it('a first-seen time of 0 (old saves) gives no date line', () => {
    expect(fieldNotes(addSeen({}, 'wood', 2, 0), wood)).toEqual(['Found 2', `Next stamp at ${BOOK_STAMP_STEPS[0]}`]);
  });

  it('names the entry with the highest count, and the heaviest fish', () => {
    let seen: SeenMap = addSeen({}, enemyKey('slime'), 5, T);
    seen = addSeen(seen, enemyKey('skeleton'), 9, T);
    expect(bestOfLines({ seen }, 'enemies')).toEqual(['Most killed: Skeleton (9)']);
    expect(bestOfLines({ seen: {} }, 'enemies')).toEqual([]);
    const fishes = bookEntries('fish').filter((e) => e.cm);
    const [a, b] = [fishes[0]!, fishes[1]!];
    const lines = bestOfLines({ seen: addSeen({}, a.id, 2, T), fishRecords: { [a.id]: { cm: 10, g: 100, at: T }, [b.id]: { cm: 30, g: 2500, at: T } } }, 'fish');
    expect(lines).toEqual([`Most caught: ${a.name} (2)`, `Heaviest: ${b.name}, 30 cm, 2.5 kg`]);
  });
});

describe('served is written by the hand-over (guests.ts deliverOrder)', () => {
  it('one hand-over = Served 1 of that item, no money or items change', () => {
    const rng = seededRng(11);
    let s: GameState = withAle();
    for (let t = 0; t < 5 * 60_000 && openOrders(s.tavern).length === 0; ) {
      t += SHOP_TICK_MS;
      s = stepTavern(s, tavernWorld(s), SHOP_TICK_MS, rng, t).state;
    }
    const guest = openOrders(s.tavern)[0]!;
    s = requestServe(s, guest.id)!;
    const picked = pickUpOrder(s)!.state;
    const served = deliverOrder(picked, rng, guest.id, T)!;
    expect(served.state.player.seen[servedKey(served.item)]).toEqual({ count: 1, firstSeenAt: T });
    expect(served.state.player.wallet).toEqual(picked.player.wallet);
    expect(served.state.player.materials).toEqual(picked.player.materials);
  });
});
