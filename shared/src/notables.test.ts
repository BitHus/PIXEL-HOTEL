import { describe, expect, it } from 'vitest';
import { NOTABLE_FROM_RANK } from './config.ts';
import { weekStartMs, weekIndexOf } from './cravings.ts';
import { isDrinkId, isMaterialId } from './materials.ts';
import {
  NOTABLES,
  itemFitsWish,
  nextNotable,
  notableChalk,
  notableKey,
  notableOpen,
  notableRows,
  notableWishOffers,
  refreshNotable,
  wishMet,
  type Wish,
} from './notables.ts';
import { RENOWN_RANKS } from './renown.ts';
import { SLOT_FAMILIES, SLOT_TEMPLATES } from './slotRecipes.ts';
import type { SeenMap } from './types.ts';
import { withAle } from './tavernTest.ts';

const RANK4 = RENOWN_RANKS.find((k) => k.rank === 4)!.renown;
const RANK5 = RENOWN_RANKS.find((k) => k.rank === 5)!.renown;
const WEEK = 7 * 86_400_000;
const T0 = weekStartMs(3000) + 1000;
const met = (...ids: string[]): SeenMap => Object.fromEntries(ids.map((id) => [notableKey(id), { count: 1, firstSeenAt: 0 }]));

describe('C6 notables data', () => {
  it('12 notables, unique ids, names and looks, ranks 4..6, all 8 wish kinds, real items, short lines', () => {
    expect(NOTABLES).toHaveLength(12);
    expect(new Set(NOTABLES.map((n) => n.id)).size).toBe(12);
    expect(new Set(NOTABLES.map((n) => n.name)).size).toBe(12);
    expect(new Set(NOTABLES.map((n) => n.lookSeed)).size).toBe(12);
    expect(new Set(NOTABLES.map((n) => n.wish.kind))).toEqual(new Set(['family', 'item', 'tier', 'perfect', 'seat', 'pair', 'song', 'craved']));
    const families = new Set([...SLOT_TEMPLATES.map((t) => t.id), ...SLOT_FAMILIES.map((f) => f.id)]);
    for (const n of NOTABLES) {
      expect([4, 5, 6]).toContain(n.fromRank);
      expect(n.wishText.length, n.id).toBeGreaterThan(0);
      if (n.wish.kind === 'family') expect(families.has(n.wish.family), n.id).toBe(true);
      for (const id of n.wish.kind === 'item' || n.wish.kind === 'family' ? (n.wish.ids ?? []) : []) expect(isMaterialId(id), `${n.id}: ${id}`).toBe(true);
      for (const k of ['arrive', 'wish', 'met', 'plain'] as const) {
        expect(n.lines[k].length, `${n.id} ${k}`).toBeGreaterThan(0);
        for (const l of n.lines[k]) expect(l.length, l).toBeLessThanOrEqual(48);
      }
    }
  });
});

describe('C6 this week\'s visitor', () => {
  it('closed under renown rank 4', () => {
    expect(NOTABLE_FROM_RANK).toBe(4);
    expect(notableOpen(RANK4 - 1)).toBe(false);
    expect(notableOpen(RANK4)).toBe(true);
    expect(nextNotable({ renown: RANK4 - 1 }, {}, T0)).toBeUndefined();
  });

  it('the order is fixed, only rows open at the rank, not-met rows first', () => {
    const first = nextNotable({ renown: RANK4 }, {}, T0)!;
    expect(first).toEqual({ id: 'marrow_finch', week: weekIndexOf(T0), met: false });
    // Met, then a new week: the next row; met rows are skipped while unmet ones are left.
    const next = nextNotable({ renown: RANK4, notable: { ...first, met: true } }, met('marrow_finch', 'hesper_vole'), T0 + WEEK)!;
    expect(next.id).toBe('tobias_quill');
    // At rank 4 a rank-5 row never comes.
    const open4 = NOTABLES.filter((n) => n.fromRank <= 4).map((n) => n.id);
    let cur = first;
    let seen: SeenMap = {};
    for (let k = 0; k < 20; k++) {
      seen = { ...seen, ...met(cur.id) };
      cur = nextNotable({ renown: RANK4, notable: { ...cur, met: true } }, seen, T0 + (k + 1) * WEEK)!;
      expect(open4).toContain(cur.id);
    }
    // Once all open rows are met they come round again in the fixed order.
    expect(new Set(Object.keys(seen))).toEqual(new Set(open4.map(notableKey)));
    // A rank-5 tavern meets the rank-5 rows next.
    const r5 = nextNotable({ renown: RANK5, notable: { ...cur, met: true } }, seen, T0 + 40 * WEEK)!;
    expect(NOTABLES.find((n) => n.id === r5.id)!.fromRank).toBe(5);
  });

  it('a visitor stays until served, across weeks; met stays for the week', () => {
    const n = { id: 'tobias_quill', week: weekIndexOf(T0), met: false };
    expect(nextNotable({ renown: RANK4, notable: n }, {}, T0 + 10 * WEEK)).toBe(n);
    const m = { ...n, met: true };
    expect(nextNotable({ renown: RANK4, notable: m }, met('tobias_quill'), T0 + 1000)).toBe(m);
    const t = withAle().tavern;
    expect(refreshNotable({ ...t, renown: RANK4, notable: n }, {}, T0 + WEEK).notable).toBe(n);
  });

  it('the chalk line names the visitor and the wish', () => {
    expect(notableChalk({ renown: RANK4, notable: { id: 'marrow_finch', week: 0, met: false } })).toBe("This week's visitor: Marrow Finch, wants any root pot");
    expect(notableChalk({ renown: RANK4, notable: { id: 'marrow_finch', week: 0, met: true } })).toBe("Marrow Finch signed your Visitors' Book this week");
    expect(notableChalk({ renown: 0, notable: { id: 'marrow_finch', week: 0, met: false } })).toBeNull();
  });

  it('the Visitors page: 12 rows, ??? until met (this week\'s visitor shows name and wish)', () => {
    const rows = notableRows(met('hesper_vole'), { notable: { id: 'marrow_finch', week: 0, met: false } });
    expect(rows).toHaveLength(12);
    expect(rows.find((r) => r.id === 'hesper_vole')).toMatchObject({ name: 'Granny Hesper Vole', met: true, signature: 'Now THAT is a crust.' });
    expect(rows.find((r) => r.id === 'marrow_finch')).toMatchObject({ name: 'Marrow Finch', met: false, thisWeek: true, signature: '' });
    expect(rows.find((r) => r.id === 'quiet_duchess')).toMatchObject({ name: '???', wish: '???' });
  });
});

describe('C6 the 8 wish kinds, met and not met', () => {
  const v = (served: { item: string; perfect?: true; craved?: true }[], seatTier = 0, sang = false) => ({ served, seatTier, sang });
  const cases: { wish: Wish; yes: ReturnType<typeof v>; no: ReturnType<typeof v>; craved?: string[] }[] = [
    { wish: { kind: 'family', family: 'root_pot' }, yes: v([{ item: 'root_pot_turnip' }]), no: v([{ item: 'roasted_turnip' }]) },
    { wish: { kind: 'family', family: 'fish', ids: ['grilled_perch'] }, yes: v([{ item: 'grilled_perch' }]), no: v([{ item: 'potato_stew' }]) },
    { wish: { kind: 'item', ids: ['pumpkin_pie', 'eel_pie'] }, yes: v([{ item: 'eel_pie' }]), no: v([{ item: 'carrot_soup' }]) },
    { wish: { kind: 'tier', tier: 'vintage' }, yes: v([{ item: 'root_ale_reserve' }]), no: v([{ item: 'root_ale_aged' }]) },
    { wish: { kind: 'tier', tier: 'reserve' }, yes: v([{ item: 'root_ale_reserve' }]), no: v([{ item: 'root_ale_vintage' }]) },
    { wish: { kind: 'perfect' }, yes: v([{ item: 'root_ale', perfect: true }]), no: v([{ item: 'root_ale' }]) },
    { wish: { kind: 'seat', tier: 2 }, yes: v([{ item: 'root_ale' }], 2), no: v([{ item: 'root_ale' }], 1) },
    { wish: { kind: 'seat', tier: 1 }, yes: v([], 1), no: v([{ item: 'root_ale' }], 0) },
    { wish: { kind: 'pair' }, yes: v([{ item: 'root_ale' }, { item: 'roasted_turnip' }]), no: v([{ item: 'root_ale' }, { item: 'root_ale' }]) },
    { wish: { kind: 'song' }, yes: v([{ item: 'root_ale' }], 0, true), no: v([{ item: 'root_ale' }]) },
    { wish: { kind: 'craved' }, yes: v([{ item: 'root_ale', craved: true }]), no: v([{ item: 'carrot_soup' }]), craved: ['potato_stew'] },
  ];
  for (const c of cases) {
    it(`${c.wish.kind} ${JSON.stringify(c.wish)}`, () => {
      expect(wishMet(c.wish, c.yes, c.craved)).toBe(true);
      expect(wishMet(c.wish, c.no, c.craved)).toBe(false);
    });
  }

  it('the wish steers the order when the menu has a match, else nothing', () => {
    const menu = [{ id: 'root_ale' }, { id: 'roasted_turnip' }, { id: 'root_pot_carrot' }, { id: 'root_ale_vintage' }];
    expect(notableWishOffers({ kind: 'family', family: 'root_pot' }, menu).map((o) => o.id)).toEqual(['root_pot_carrot']);
    expect(notableWishOffers({ kind: 'tier', tier: 'vintage' }, menu).map((o) => o.id)).toEqual(['root_ale_vintage']);
    expect(notableWishOffers({ kind: 'item', ids: ['eel_pie'] }, menu)).toEqual([]);
    expect(notableWishOffers({ kind: 'perfect' }, menu).every((o) => isDrinkId(o.id))).toBe(true);
    expect(notableWishOffers({ kind: 'craved' }, menu, ['roasted_turnip']).map((o) => o.id)).toEqual(['roasted_turnip']);
    expect(notableWishOffers({ kind: 'seat', tier: 1 }, menu)).toEqual([]);
    // A pair: the first order is free; the second is the other kind.
    expect(notableWishOffers({ kind: 'pair' }, menu)).toEqual([]);
    expect(notableWishOffers({ kind: 'pair' }, menu, [], [{ item: 'root_ale' }]).every((o) => !isDrinkId(o.id))).toBe(true);
    expect(notableWishOffers({ kind: 'pair' }, menu, [], [{ item: 'roasted_turnip' }]).every((o) => isDrinkId(o.id))).toBe(true);
    expect(itemFitsWish({ kind: 'song' }, 'root_ale')).toBe(false);
  });
});
