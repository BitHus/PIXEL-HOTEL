import { containerSheet, oddsSheet, rarityStyle } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { cardLane, cardLines, cardStayMs, containerTitle, contentRows, lootRank, mergeLoot, pct, setLine, sheetTiers, tierRows } from './surpriseCardText.ts';

const nameOf = (id: string): string => id.replace(/_/g, ' ');
const none = { seen: () => false, owned: () => false };

describe('surprise card text', () => {
  it('titles read tier then carrier', () => {
    expect(containerTitle('gold', 'chest')).toBe('Gold chest');
    expect(containerTitle('bronze', 'pouch')).toBe('Bronze pouch');
  });

  it('set pieces rank by their tier, with the rank colour', () => {
    expect(lootRank('bar_towel')).toBe('common');
    expect(lootRank('spigot_key_necklace')).toBe('ultra_rare');
    expect(lootRank('last_orders_bell')).toBe('legendary');
  });

  it('rows: highest rank first, NEW when never seen, Spare when a set piece was owned', () => {
    const loot = [
      { item: 'turnip_seed', qty: 2, kind: 'floor' as const },
      { item: 'cellarmans_cap', qty: 1, kind: 'set' as const },
    ];
    const rows = cardLines(loot, { seen: (id) => id === 'turnip_seed', owned: (id) => id === 'cellarmans_cap' }, nameOf);
    expect(rows[0]!.id).toBe('cellarmans_cap');
    expect(rows[0]!.name).toBe("Cellarman's cap");
    expect(rows[0]!.spare).toBe(true);
    expect(rows[0]!.isNew).toBe(true);
    expect(rows[0]!.color).toBe(rarityStyle('rare').color);
    expect(rows[1]!.isNew).toBe(false);
    expect(rows[1]!.spare).toBe(false);
  });

  it('the set line counts pieces owned after this container', () => {
    expect(setLine('old_mooring', () => false, [])).toBe('Old Mooring 0/5');
    expect(setLine('old_mooring', (id) => id === 'mooring_net', [{ item: 'oilskin_slicker', qty: 1, kind: 'set' }])).toBe('Old Mooring 2/5');
    expect(setLine('nope', () => false, [])).toBeNull();
  });

  it('chances read plainly', () => {
    expect(pct(1)).toBe('Always');
    expect(pct(0.35)).toBe('35%');
    expect(pct(0.025)).toBe('2.5%');
    expect(pct(0.0004)).toBe('<0.1%');
    expect(pct(0)).toBe('0%');
  });

  it('the sheet rows come from the shared sheet (same data as the roll)', () => {
    const sheet = oddsSheet('fish', [60, 28, 10, 2]);
    const tiers = tierRows(sheet, 'bronze');
    expect(tiers.map((t) => t.chance)).toEqual(['60%', '28%', '10%', '2%']);
    expect(sheetTiers(sheet, 'bronze')).toEqual(['bronze', 'silver', 'gold', 'diamond']);
    const rows = contentRows(containerSheet('fish', 'gold'), nameOf);
    const lines = containerSheet('fish', 'gold');
    expect(rows.length).toBe(lines.length);
    expect(rows[0]!.rank).not.toBe('common');
    const mine = oddsSheet('mine', [82, 16, 2, 0]);
    expect(sheetTiers(mine, 'bronze')).toEqual(['bronze', 'silver', 'gold']);
  });

  it('a fixed tier (night crate, splice milestone) shows one row: Always', () => {
    expect(tierRows(null, 'gold')).toEqual([{ tier: 'gold', word: 'Gold', chance: 'Always', color: rarityStyle('ultra_rare').color }]);
    expect(sheetTiers(null, 'gold')).toEqual(['gold']);
  });

  it('never a money word on the card', () => {
    const all = [...contentRows(containerSheet('tavern', 'diamond'), nameOf), ...cardLines([{ item: 'bar_towel', qty: 1, kind: 'set' }], none, nameOf)];
    for (const r of all) expect(r.name.toLowerCase()).not.toMatch(/\b(gems?|gold|coins?|tickets?|tokens?)\b/);
  });
});

describe('several containers and the free lane', () => {
  it('the same item becomes one row; the input stays untouched', () => {
    const a = [{ item: 'coal', qty: 2, kind: 'floor' as const }];
    expect(mergeLoot([a, [{ item: 'coal', qty: 3, kind: 'floor' }, { item: 'wood', qty: 1, kind: 'floor' }]])).toEqual([{ item: 'coal', qty: 5, kind: 'floor' }, { item: 'wood', qty: 1, kind: 'floor' }]);
    expect(a[0]!.qty).toBe(2);
  });

  it('stands above the highest thing in its way and under the top bar; things beside it do not count', () => {
    const card = { left: 12, right: 348 };
    const hotbar = { left: 10, right: 350, top: 720, bottom: 772 };
    const orders = { left: 60, right: 300, top: 640, bottom: 710 };
    const bar = { left: 0, right: 200, top: 4, bottom: 52 };
    expect(cardLane(780, card, [hotbar, orders, bar])).toEqual({ bottom: 148, maxH: 572 });
    expect(cardLane(780, { left: 310, right: 348 }, [hotbar, orders, bar]).bottom).toBe(68);
    expect(cardLane(780, card, [{ left: 0, right: 0, top: 500, bottom: 500 }]).bottom).toBe(8);
  });

  it('more rows stay longer', () => {
    expect(cardStayMs(6)).toBeGreaterThan(cardStayMs(2));
  });
});
