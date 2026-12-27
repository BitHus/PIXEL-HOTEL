// THE CHOPPING GAME and the skip: what is cut, when a cut is neat, what a neat hand saves; never more than time, a miss costs nothing.
import { describe, expect, it } from 'vitest';
import { canSkipGames, chopGrade, chopItem, chopNeat, chopOffset, chopSavedMs, chopTable } from './chopping.ts';
import { CHOP_CUTS, CHOP_NEED, CHOP_SAVES, CHOP_SWEEP_MS, SKIP_GAMES_LEVEL, STIR_SAVES } from './config.ts';
import { collectCook, cookOf, startCook } from './cooking.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { GameState } from './gameState.ts';

const NEAT = CHOP_SWEEP_MS / 2;
const fresh = (table = true): GameState => {
  const s = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { potato: 8, turnip: 8, berry: 8 } }, 0)!;
  const items = s.items.filter((i) => i.typeId !== 'prep_table');
  const stove = items.find((i) => i.typeId === 'stove')!;
  return { ...s, items: table ? [...items, { ...stove, uid: 900, typeId: 'prep_table', x: stove.x + 64 }, { ...stove, uid: 901, typeId: 'prep_table', x: stove.x + 200 }] : items };
};
const stoveOf = (s: GameState): number => s.items.find((i) => i.typeId === 'stove')!.uid;
const neat = Array<number>(CHOP_CUTS).fill(NEAT);

describe('the chopping game', () => {
  it('cuts vegetables, mushrooms and fish; berries, grain, salt and the oven are left alone', () => {
    expect(['roasted_turnip', 'grilled_perch', 'cap_skewers', 'kelp_barley_broth', 'plum_dumplings', 'berry_pudding', 'honey_cakes', 'smoked_trout', 'bread', 'nope'].map(chopItem))
      .toEqual(['turnip', 'pebble_perch', 'brown_cap', null, null, null, null, 'copper_trout', null, null]);
    expect(chopItem('hearth_porridge')).toBe('carrot'); // the barley goes in whole
  });
  it('the cleaver sweeps from one side to the other and back; neat round the middle', () => {
    expect([0, 0.25, 0.5, 1, 1.5, 2].map((k) => chopOffset(k * CHOP_SWEEP_MS))).toEqual([1, 0.5, 0, -1, 0, 1]);
    expect([0, NEAT, NEAT + CHOP_SWEEP_MS, CHOP_SWEEP_MS].map(chopNeat)).toEqual([false, true, true, false]);
    expect([Number.NaN, -5, Infinity].map(chopNeat)).toEqual([false, false, false]);
  });
  it('one miss is forgiven, two are not; the count of taps must be right', () => {
    const miss = (n: number): number[] => neat.map((c, i) => (i < n ? 0 : c));
    expect(chopGrade(neat)).toBe('neat');
    expect(chopGrade(miss(CHOP_CUTS - CHOP_NEED))).toBe('neat');
    expect(chopGrade(miss(CHOP_CUTS - CHOP_NEED + 1))).toBe('rough');
    expect([chopGrade([]), chopGrade([...neat, NEAT])]).toEqual(['rough', 'rough']);
  });
  it('a neat hand makes the batch ready 10% sooner; a rough one, or none, changes nothing', () => {
    const s = fresh();
    const uid = stoveOf(s);
    const cook = (cuts?: number[]) => startCook(s, uid, 'potato_stew', 2, 1_000, undefined, cuts)!;
    expect(cookOf(cook().tavern.cooks, uid)!.readyAt).toBe(61_000);
    expect(cookOf(cook([0, 0, 0, 0]).tavern.cooks, uid)!.readyAt).toBe(61_000);
    expect(cookOf(cook(neat).tavern.cooks, uid)!).toEqual({ ...cookOf(cook().tavern.cooks, uid)!, readyAt: 61_000 - 60_000 * CHOP_SAVES });
    expect(cook(neat).player.materials).toEqual(cook().player.materials);
    expect(collectCook(cook(neat), uid, 61_000)!.qty).toBe(collectCook(cook(), uid, 61_000)!.qty);
    expect(CHOP_SAVES + STIR_SAVES).toBeCloseTo(0.3, 9); // both games together
  });
  it('needs a free prep table in that room (the nearest one), and something to cut', () => {
    const s = fresh();
    const uid = stoveOf(s);
    expect(chopTable(s, uid)!.uid).toBe(900);
    const busy = { ...s, tavern: { ...s.tavern, works: [{ uid: 900, recipe: 'raw_kroket', qty: 1, readyAt: 5 }] } } as GameState;
    expect(chopTable(busy, uid)!.uid).toBe(901);
    expect(chopTable(fresh(false), uid)).toBeNull();
    expect(chopTable(s, 12345)).toBeNull();
    expect(chopSavedMs(fresh(false), uid, 'potato_stew', neat)).toBe(0);
    expect(chopSavedMs(s, uid, 'berry_pudding', neat)).toBe(0);
  });
  it('skip: from level 40, not before', () => {
    expect([SKIP_GAMES_LEVEL, canSkipGames({ level: 39 }), canSkipGames({ level: 40 })]).toEqual([40, false, true]);
  });
});
