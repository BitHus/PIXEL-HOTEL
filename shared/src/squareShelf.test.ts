// CS4 + CS5: the Odd Shelf rotation (a spotlight only, normal prices, the same for everyone), Find it, stallSellsNow.
import { describe, expect, it } from 'vitest';
import { ODD_SHELF_SIZE } from './config.ts';
import { isPaletteName } from './palette.ts';
import { weekIndexOf } from './cravings.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { allOpen } from './staging.ts';
import { everythingForSale, fixedGoods, goodsName, goodsPrice, STALLS, stallOfItem } from './square.ts';
import { squareView } from './squareLife.ts';
import { findAtSquare, oddPool, oddShelf, stallSellsNow } from './squareShelf.ts';

const AT = Date.UTC(2026, 11, 2, 12);
const key = (g: { kind: string; id: string }): string => `${g.kind}:${g.id}`;

describe('CS5 the Odd Shelf', () => {
  it('every stall awning is an Endesga palette name (an open stall paints it)', () => {
    for (const st of STALLS) expect(isPaletteName(st.awning), st.id).toBe(true);
  });

  it('the pool is other stalls\' furniture, hats, styles and blocks, never their fixed basics, seeds, potions or packs', () => {
    const pool = oddPool();
    expect(pool.length).toBeGreaterThan(ODD_SHELF_SIZE);
    for (const g of pool) {
      expect(['furniture', 'hats', 'styles', 'blocks']).toContain(g.kind);
      expect(g.from).not.toBe('odd_shelf');
      expect(stallOfItem(g.kind, g.id)).toBe(g.from);
      expect(fixedGoods(g.from)).not.toContain(g.id);
    }
  });

  it('a week shows ODD_SHELF_SIZE distinct goods, deterministic, and one cycle shows every pool good', () => {
    const pool = oddPool();
    const weeks = Math.ceil(pool.length / ODD_SHELF_SIZE);
    const seen = new Set<string>();
    for (let w = 0; w < weeks; w++) {
      const shelf = oddShelf(w);
      expect(shelf).toHaveLength(ODD_SHELF_SIZE);
      expect(new Set(shelf.map(key)).size).toBe(ODD_SHELF_SIZE);
      expect(oddShelf(w)).toEqual(shelf);
      for (const g of shelf) seen.add(key(g));
    }
    expect(seen.size).toBe(pool.length);
    // The next cycle reshuffles but still holds pool goods only.
    expect(oddShelf(weeks).every((g) => pool.some((p) => key(p) === key(g)))).toBe(true);
  });

  it('the view shows this week\'s shelf at normal prices with the home stall, next week named, and the claw cabinet fixed', () => {
    const s = allOpen(createNewPlayer(undefined, 0));
    const state: GameState = { ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 1_000_000 } } };
    const v = squareView(state, AT);
    const odd = v.stalls.find((x) => x.id === 'odd_shelf')!;
    const week = weekIndexOf(AT);
    expect(odd.open).toBe(true);
    expect(odd.fixed.map((r) => r.id)).toEqual(['claw_cabinet']);
    expect(odd.odd!.map((r) => r.id)).toEqual(oddShelf(week).map((g) => g.id));
    for (const r of odd.odd!) {
      expect(r.price).toBe(goodsPrice(r.kind, r.id));
      expect(r.fromSign).toBe(STALLS.find((x) => x.id === r.from)!.sign);
    }
    expect(odd.nextOdd).toHaveLength(ODD_SHELF_SIZE);
    // Only the Odd Shelf carries a shelf.
    expect(v.stalls.filter((x) => x.id !== 'odd_shelf').every((x) => x.odd === undefined)).toBe(true);
  });
});

describe('the Odd Shelf of a new player (staged, no claw yet)', () => {
  it('has goods to show every week, each with its real home stall', () => {
    const fresh = createNewPlayer(undefined, 0);
    const state = { ...fresh, player: { ...fresh.player, staged: true } };
    for (let w = 0; w < 30; w++) {
      const odd = squareView(state, w * 7 * 86_400_000).stalls.find((x) => x.id === 'odd_shelf')!;
      expect(odd.fixed).toEqual([]);
      expect(odd.odd!.length).toBeGreaterThan(0);
      for (const r of odd.odd!) expect(r.from).toBe(stallOfItem(r.kind, r.id));
    }
  });
});

describe('CS4 stallSellsNow + Find it', () => {
  it('a stall sells its own goods every week, and no one else\'s; the Odd Shelf also this week\'s shelf', () => {
    for (const g of everythingForSale()) {
      const home = stallOfItem(g.kind, g.id)!;
      expect(stallSellsNow(home, g.kind, g.id, 5)).toBe(true);
      for (const s of STALLS) if (s.id !== home && s.id !== 'odd_shelf') expect(stallSellsNow(s.id, g.kind, g.id, 5)).toBe(false);
    }
    const shelf = oddShelf(5);
    for (const g of shelf) expect(stallSellsNow('odd_shelf', g.kind, g.id, 5)).toBe(true);
    const notNow = oddPool().find((g) => !shelf.some((x) => key(x) === key(g)))!;
    expect(stallSellsNow('odd_shelf', notNow.kind, notNow.id, 5)).toBe(false);
    expect(stallSellsNow('nowhere' as never, 'furniture', 'chair', 5)).toBe(false);
  });

  it('Find it names the one stall that sells a thing; a blank query finds nothing', () => {
    expect(findAtSquare('   ')).toEqual([]);
    const chair = findAtSquare('chair');
    expect(chair.length).toBeGreaterThan(0);
    for (const f of chair) {
      expect(f.name.toLowerCase()).toContain('chair');
      expect(f.stall).toBe(stallOfItem(f.kind, f.id));
      expect(f.sign).toBe(STALLS.find((s) => s.id === f.stall)!.sign);
    }
    // Names that start with the query come first.
    const starts = chair.findIndex((f) => !f.name.toLowerCase().startsWith('chair'));
    if (starts >= 0) expect(chair.slice(starts).every((f) => !f.name.toLowerCase().startsWith('chair'))).toBe(true);
    expect(findAtSquare('turnip')[0]?.stall).toBe('seed_barrow');
    expect(findAtSquare('e', 5)).toHaveLength(5);
  });

  it('every thing for sale can be found by its own name', () => {
    for (const g of everythingForSale()) {
      const hit = findAtSquare(goodsName(g.kind, g.id).name, 1000).some((f) => f.kind === g.kind && f.id === g.id);
      expect(hit, key(g)).toBe(true);
    }
  });
});
