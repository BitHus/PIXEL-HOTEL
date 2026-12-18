import { describe, expect, it } from 'vitest';
import { bookFacts, gearFacts, tryNext, type TryNextFacts } from './tryNext.ts';
import { supplyGoal } from './supplyHint.ts';

const base: TryNextFacts = { now: 1000, commissions: null, brews: [], cooks: [], farm: null, quests: [], book: [], gear: [] };

describe('tryNext', () => {
  it('is empty when nothing is open', () => {
    expect(tryNext(base)).toEqual([]);
  });

  it('takes one goal per loop and at most 3', () => {
    const f: TryNextFacts = {
      ...base,
      commissions: { open: true, cards: [{ item: 'turnip', qty: 2, have: 2, filled: false, refusal: null }, { item: 'potato', qty: 1, have: 1, filled: false, refusal: null }] },
      brews: [{ readyAt: 500 }, { readyAt: 900 }],
      cooks: [{ readyAt: 100 }],
      farm: { ripe: 4, growing: 0 },
    };
    const g = tryNext(f);
    expect(g).toHaveLength(3);
    expect(new Set(g.map((x) => x.loop)).size).toBe(3);
  });

  it('puts bar goals first and a far-off cook last', () => {
    const f: TryNextFacts = { ...base, brews: [{ readyAt: 0 }], farm: { ripe: 1, growing: 0 }, quests: [{ text: 'x', progress: 1, target: 1, claimed: false, ready: true }], cooks: [{ readyAt: 99_999_999 }] };
    const g = tryNext(f);
    expect(g[0]!.loop).toBe('brew');
    expect(g.map((x) => x.loop)).not.toContain('cook');
  });

  it('uses the time passed in for brews', () => {
    const f = { ...base, brews: [{ readyAt: 5000 }] };
    expect(tryNext({ ...f, now: 4000 })[0]!.score).toBeGreaterThan(0);
    expect(tryNext({ ...f, now: 5000 })[0]!.score).toBe(0);
  });

  it('ignores a closed board and claimed quests', () => {
    const f: TryNextFacts = { ...base, commissions: { open: false, cards: [{ item: 'turnip', qty: 1, have: 1, filled: false, refusal: null }] }, quests: [{ text: 'x', progress: 1, target: 1, claimed: true, ready: false }] };
    expect(tryNext(f)).toEqual([]);
  });

  it('says how far a commission is when not fillable', () => {
    const g = tryNext({ ...base, commissions: { open: true, cards: [{ item: 'turnip', qty: 2, have: 1, filled: false, refusal: 'short' }] } });
    expect(g[0]!.title).toBe('Fill a request');
    expect(g[0]!.go).toBe('commissions');
  });

  it('is deterministic', () => {
    const f: TryNextFacts = { ...base, farm: { ripe: 2, growing: 1 }, book: [{ tab: 'fish', name: 'Fish', found: 1, total: 10, nextPercent: 25 }] };
    expect(tryNext(f)).toEqual(tryNext(f));
  });

  it('builds book and tool facts', () => {
    const b = bookFacts({ seen: {}, bookRewards: [] });
    expect(b.length).toBeGreaterThan(0);
    expect(b[0]!.nextPercent).not.toBeNull();
    for (const g of gearFacts([], {})) expect(g.missing).toBe(g.total);
  });
  it('T13B-7: a tool goal goes to the FORGE, and only once a bar for it is in the bag (a newcomer with no bars is not sent to far things)', () => {
    expect(tryNext({ ...base, gear: [{ name: 'Copper pickaxe', missing: 3, total: 3 }] })).toEqual([]);
    const g = tryNext({ ...base, gear: [{ name: 'Copper pickaxe', missing: 1, total: 3 }] });
    expect(g[0]!.go).toBe('forge');
    expect(g[0]!.title).toBe('Next tool: copper pickaxe');
    expect(tryNext({ ...base, gear: [{ name: 'Copper pickaxe', missing: 0, total: 3 }] })[0]!.go).toBe('forge');
  });
  it('T13C-3: a staged save is never offered the Book, the Workshop or the board while the Menu still hides them', () => {
    const f: TryNextFacts = {
      ...base,
      book: [{ tab: 'fish', name: 'Fish', found: 1, total: 10, nextPercent: 25 }],
      gear: [{ name: 'Bucket', missing: 1, total: 2 }],
      commissions: { open: true, cards: [{ item: 'turnip', qty: 1, have: 1, filled: false, refusal: null }] },
      brews: [{ readyAt: 0 }],
    };
    expect(tryNext({ ...f, open: [] }).map((g) => g.loop)).toEqual(['brew']);
    expect(tryNext({ ...f, open: ['book'] }).map((g) => g.loop).sort()).toEqual(['book', 'brew']);
    expect(tryNext({ ...f, open: ['book', 'workshop', 'commissions'] })).toHaveLength(3);
    // Not staged (no list): as before.
    expect(tryNext(f)).toHaveLength(3);
  });
  it('T14-2: at the end of the first hour (a board request it cannot fill, a quest) the missing crop and the Seed Barrow are offered', () => {
    const supply = supplyGoal({ turnip: 1, turnip_seed: 3 }, true);
    const f: TryNextFacts = {
      ...base,
      supply,
      commissions: { open: true, cards: [{ item: 'root_ale', qty: 2, have: 0, filled: false, refusal: 'short' }] },
      quests: [{ text: 'Serve 5 guests', progress: 5, target: 5, claimed: false, ready: true }],
    };
    const g = tryNext(f);
    expect(g.map((x) => x.loop)).toContain('supply');
    const s = g.find((x) => x.loop === 'supply')!;
    expect(s.go).toBe('square');
    expect(s.title).toBe('Get turnips and potatoes for root ale');
    expect(tryNext({ ...base, supply: null })).toEqual([]);
  });

  it('FH-C1: ripe plants on your land are the plant goal (Go = land), the farm room only when the land has none', () => {
    const both = tryNext({ ...base, farm: { ripe: 3, growing: 0 }, land: { ripe: 2, growing: 1 } });
    expect(both.filter((g) => g.loop === 'plant')).toHaveLength(1);
    expect(both[0]).toMatchObject({ loop: 'plant', go: 'land', title: 'Harvest your land' });
    expect(both[0]!.why).toContain('2 plants ripe on your land');
    expect(tryNext({ ...base, farm: { ripe: 3, growing: 0 }, land: { ripe: 0, growing: 4 } })[0]).toMatchObject({ go: 'travel' });
    expect(tryNext({ ...base, land: { ripe: 0, growing: 4 } })).toEqual([]);
    expect(tryNext({ ...base, land: null })).toEqual([]);
  });
});
