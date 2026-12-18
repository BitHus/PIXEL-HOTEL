// MI-12b SHORE SUPPER (18 Dec, docs/PLAN-MORE-ITEMS-10DEC.md MI-12 'new fish get dishes in a later round'): one stove dish per MI-12
// land-water fish. Content only: each dish sits inside its rank's price, effect and cook-time band (the dearest dish per rank stays
// 30 / 58 / 70, so the best menu earns what it earned), cooks through the real stove rule and pays nothing by itself.
import { describe, expect, it } from 'vitest';
import { collectCook, startCook } from './cooking.ts';
import type { GameState } from './gameState.ts';
import { FOOD_TYPES, getMaterialType } from './materials.ts';
import { MI12_DISHES, MI12_FISH } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { MaterialId, Rank } from './types.ts';

const SLOT = /^(root_pot|root_roast|fruit_glaze|fish_pie)_/;

describe('MI-12b Shore Supper', () => {
  const OLD = FOOD_TYPES.filter((f) => !MI12_DISHES.includes(f.id) && !SLOT.test(f.id));
  const dishes = MI12_DISHES.map((id) => FOOD_TYPES.find((f) => f.id === id)!);

  it('8 dishes, one per MI-12 fish, each inside the price, effect and cook-time band of its rank', () => {
    expect(dishes.every(Boolean)).toBe(true);
    const fishOf = dishes.map((d) => Object.keys(d.inputs).find((k) => MI12_FISH.includes(k)) ?? '');
    expect([...fishOf].sort()).toEqual([...MI12_FISH].sort());
    for (const d of dishes) {
      expect(d.baseValue, d.id).toBeLessThanOrEqual(Math.max(...OLD.filter((f) => f.rank === d.rank).map((f) => f.baseValue)));
      const sameKind = OLD.filter((f) => f.rank === d.rank && f.effect.kind === d.effect.kind);
      expect(sameKind.length, d.id).toBeGreaterThan(0);
      expect(d.effect.amount, d.id).toBeLessThanOrEqual(Math.max(...sameKind.map((f) => f.effect.amount)));
      const times = OLD.filter((f) => f.rank === d.rank).map((f) => f.cookMs ?? 0);
      expect(d.cookMs, d.id).toBeGreaterThanOrEqual(Math.min(...times));
      expect(d.cookMs, d.id).toBeLessThanOrEqual(Math.max(...times));
      for (const k of Object.keys(d.inputs)) expect(getMaterialType(k as MaterialId), `${d.id} ${k}`).toBeTruthy();
    }
    // the dish rank follows its fish (the legendary Northlight char cooks into an ultra rare dish: there are no legendary dishes)
    for (const d of dishes) {
      const f = Object.keys(d.inputs).find((k) => MI12_FISH.includes(k))!;
      const r = getMaterialType(f as MaterialId).rank;
      expect(d.rank, d.id).toBe(r === 'legendary' ? 'ultra_rare' : r);
    }
    const top = (r: Rank): number => Math.max(...FOOD_TYPES.filter((f) => f.rank === r && !SLOT.test(f.id)).map((f) => f.baseValue));
    expect([top('common'), top('rare'), top('ultra_rare')]).toEqual([30, 58, 70]);
  });

  it('every dish cooks through the real stove rule (fish and crops in, dishes out, wallet untouched)', () => {
    const s0: GameState = createNewPlayer(undefined, 1000);
    const stove = s0.items.find((i) => i.typeId === 'stove')!.uid;
    const mats: Record<string, number> = { ...s0.player.materials };
    for (const d of dishes) for (const [k, n] of Object.entries(d.inputs)) mats[k] = (mats[k] ?? 0) + (n as number) * 2;
    const stock: GameState = { ...s0, player: { ...s0.player, materials: mats as GameState['player']['materials'] } };
    let t = 20 * 60_000;
    for (const d of dishes) {
      const on = startCook(stock, stove, d.id, 2, t);
      expect(on, d.id).not.toBeNull();
      const got = collectCook(on!, stove, t + 2 * (d.cookMs ?? 0) + 1)!;
      expect(got, d.id).not.toBeNull();
      expect(got.qty, d.id).toBeGreaterThanOrEqual(2);
      expect(got.state.player.wallet, d.id).toEqual(stock.player.wallet);
      t += 1000;
    }
  });
});
