// CS3 THE OTHER STOCK STALLS: fixed rows + one weekly row (RESEARCH-NEXT-BUILDS-3DEC Q4), the soft day cap, the stalls' goods.
import { describe, expect, it } from 'vitest';
import { SQUARE_DAY_CAP, SQUARE_FIXED_MAX } from './config.ts';
import { weekIndexOf } from './cravings.ts';
import { buyBlocks, buyCatalog, buyGear } from './economy.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { allOpen } from './staging.ts';
import { openPack } from './packs.ts';
import { everythingForSale, fixedGoods, STALL_IDS, stallGoods, stallOfItem, stallStock, STALLS, weeklyPick } from './square.ts';
import { squareView } from './squareLife.ts';
import { boughtToday, dayCapped, dayCounts, dayLeft } from './stallCap.ts';

const DAY = 86_400_000;
/** A Wednesday in Dec 2026, noon UTC. */
const AT = Date.UTC(2026, 11, 2, 12);
const rich = (): GameState => {
  const s = allOpen(createNewPlayer(undefined, 0));
  return { ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 1_000_000 } } };
};
const CS3 = ['hoop_stave', 'chip_chisel', 'loose_thread', 'square_anvil', 'parcel_counter'] as const;

describe('CS3 stalls: what each sells', () => {
  it('the cooper sells the working tavern pieces, the mason blocks and styles, the weaver hats, the smith potions, the counter packs', () => {
    expect(stallGoods('hoop_stave').every((g) => g.kind === 'furniture')).toBe(true);
    for (const id of ['bar', 'tap_stand', 'brewing_barrel', 'stove', 'prep_table']) expect(stallOfItem('furniture', id)).toBe('hoop_stave');
    expect(new Set(stallGoods('chip_chisel').map((g) => g.kind))).toEqual(new Set(['blocks', 'styles', 'packs']));
    // EI-R2: the weaver is the tailor too: hats + clothes (tailorStall.ts).
    expect(new Set(stallGoods('loose_thread').map((g) => g.kind))).toEqual(new Set(['hats', 'clothes']));
    expect(stallGoods('square_anvil').map((g) => g.id)).toEqual(['health_potion']);
    expect(stallGoods('parcel_counter').every((g) => g.kind === 'packs')).toBe(true);
    expect(STALLS.find((s) => s.id === 'square_anvil')!.opens).toBe('forge');
    expect(STALLS.find((s) => s.id === 'parcel_counter')!.opens).toBe('packs');
  });

  it('every thing for sale is sold by exactly one stall, and the CS3 stalls together sell every block, style, hat, potion and pack', () => {
    for (const g of everythingForSale()) expect(STALL_IDS.filter((s) => stallGoods(s).some((x) => x.kind === g.kind && x.id === g.id)), `${g.kind}:${g.id}`).toHaveLength(1);
    for (const g of everythingForSale().filter((x) => ['blocks', 'styles', 'hats', 'gear', 'packs'].includes(x.kind))) expect([...CS3, 'seed_barrow']).toContain(stallOfItem(g.kind, g.id)); // R21-PACK-1: seed packs at the seed barrow
  });
});

describe('CS3 fixed rows + one weekly row (Q4)', () => {
  it('each CS3 stall has 1 to 8 fixed rows of its own goods, distinct, in the data order', () => {
    for (const id of CS3) {
      const f = fixedGoods(id);
      expect(f.length, id).toBeGreaterThan(0);
      expect(f.length, id).toBeLessThanOrEqual(SQUARE_FIXED_MAX);
      expect(new Set(f).size).toBe(f.length);
      const own = stallGoods(id).map((g) => g.id);
      for (const x of f) expect(own).toContain(x);
      expect(STALLS.find((s) => s.id === id)!.fixed).toEqual(f);
    }
    expect(fixedGoods('plank_peg')).toEqual([]);
    expect(fixedGoods('seed_barrow')).toEqual([]);
  });

  it('the basics are fixed: bar, tap stand, barrel and stove; the plain blocks; the potion; every pack', () => {
    for (const x of ['bar', 'tap_stand', 'brewing_barrel', 'stove']) expect(fixedGoods('hoop_stave')).toContain(x);
    for (const x of ['planks', 'stone', 'dirt']) expect(fixedGoods('chip_chisel')).toContain(x);
    expect(fixedGoods('square_anvil')).toEqual(['health_potion']);
    expect(fixedGoods('parcel_counter').length).toBe(stallGoods('parcel_counter').length);
  });

  it('the weekly row rotates over the other goods: every one comes once per cycle, the same for everyone, never a fixed row', () => {
    for (const id of CS3) {
      const rest = stallGoods(id).filter((g) => g.kind !== 'packs').map((g) => g.id).filter((x) => !fixedGoods(id).includes(x) && x !== 'grain_mill'); // the hand mill opens later: never the week's spotlight, always in the list
      if (rest.length === 0) {
        expect(weeklyPick(id, 2900)).toBeNull();
        continue;
      }
      const start = 2900 - (2900 % rest.length);
      const seen = new Set<string>();
      for (let w = start; w < start + rest.length; w++) {
        const p = weeklyPick(id, w)!;
        expect(rest).toContain(p);
        expect(weeklyPick(id, w)).toBe(p);
        seen.add(p);
      }
      expect(seen.size).toBe(rest.length);
    }
    expect(weeklyPick('plank_peg', 2900)).toBeNull();
  });

  it('the square view: fixed + weekly + next week for CS3 stalls; Everything is still complete; the CS1 stalls keep the front table', () => {
    const v = squareView(rich(), AT);
    const w = weekIndexOf(AT);
    for (const id of CS3) {
      const s = v.stalls.find((x) => x.id === id)!;
      expect(s.open).toBe(true);
      expect(s.fixed.map((r) => r.id)).toEqual(fixedGoods(id));
      expect(s.weekly?.id ?? null).toBe(weeklyPick(id, w));
      expect(s.nextWeekly?.id ?? null).toBe(weeklyPick(id, w + 1));
      expect(s.front).toEqual([]);
      expect(s.rows.length).toBe(stallGoods(id).length);
    }
    const peg = v.stalls.find((x) => x.id === 'plank_peg')!;
    expect(peg.fixed).toEqual([]);
    expect(peg.weekly).toBeNull();
    expect(peg.front.length).toBeGreaterThan(0);
    const odd = v.stalls.find((x) => x.id === 'odd_shelf')!;
    // CS5 opened it: the claw cabinet is its one fixed row (squareShelf.test.ts covers the weekly shelf).
    expect(odd.open).toBe(true);
    expect(odd.fixed.map((r) => r.id)).toEqual(['claw_cabinet']);
  });
});

describe('CS3 soft day cap (OFF: owner 3 Dec no limits; the rule stays testable with on = true)', () => {
  it('only pieces and packs cap; seeds, blocks, potions, hats and styles never do', () => {
    expect(dayCapped('furniture')).toBe(true);
    expect(dayCapped('packs')).toBe(true);
    for (const k of ['seeds', 'blocks', 'gear', 'hats', 'styles'] as const) expect(dayCapped(k)).toBe(false);
    expect(dayLeft(rich(), 'blocks', 'planks', AT)).toBeNull();
  });

  it('counts the buys of one piece on this UTC day from the ledger; tomorrow it is full again', () => {
    let s = rich();
    expect(dayLeft(s, 'furniture', 'chair', AT, undefined, true)).toBe(SQUARE_DAY_CAP);
    for (let i = 0; i < 3; i++) s = buyCatalog(s, 'chair', AT + i)!;
    s = buyCatalog(s, 'table', AT)!;
    s = buyBlocks(s, 'planks', 10, AT)!;
    s = buyGear(s, 'health_potion', AT)!;
    expect(boughtToday(s, 'furniture', 'chair', AT)).toBe(3);
    expect(boughtToday(s, 'furniture', 'table', AT)).toBe(1);
    expect(dayLeft(s, 'furniture', 'chair', AT, undefined, true)).toBe(SQUARE_DAY_CAP - 3);
    expect(dayLeft(s, 'furniture', 'chair', AT + DAY, undefined, true)).toBe(SQUARE_DAY_CAP);
    // A buy yesterday never counts today.
    expect(dayLeft(s, 'furniture', 'chair', AT - DAY, undefined, true)).toBe(SQUARE_DAY_CAP);
    expect([...dayCounts(s, AT).keys()].sort()).toEqual(['furniture:chair', 'furniture:table']);
  });

  it('owner 3 Dec: no limits: with the cap off a stall never says back tomorrow, also after many buys of one piece', () => {
    let s = rich();
    for (let i = 0; i < SQUARE_DAY_CAP + 2; i++) s = buyCatalog(s, 'stove', AT)!;
    const row = stallStock('hoop_stave', s, AT).find((r) => r.id === 'stove')!;
    expect(row.dayLeft).toBeNull();
    expect(row.canAfford).toBe(true);
    expect(dayLeft(s, 'furniture', 'stove', AT)).toBeNull();
    expect(dayLeft(s, 'furniture', 'stove', AT, undefined, true)).toBe(0);
  });
});
