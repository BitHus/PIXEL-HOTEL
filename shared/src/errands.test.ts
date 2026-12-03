import { describe, expect, it } from 'vitest';
import { ERRANDS, errandDone, errandOffer, errandRegulars, handInErrand } from './errands.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { REGULARS, pickRegular, regularOf } from './regulars.ts';

const DAY = 86_400_000;
const T0 = 100 * DAY + 3_600_000;

function stocked(): GameState {
  const s = createNewPlayer(undefined, T0 - 1);
  return applyChange(s, { reason: 'debug', materials: { wood: 10, cloth: 5, turnip: 5, potato: 5, carrot: 5 } }, T0)!;
}

describe('errand data', () => {
  it('plain asks, real gifts, regular-lites with unique ids', () => {
    expect(new Set(ERRANDS.map((e) => e.id)).size).toBe(ERRANDS.length);
    for (const e of ERRANDS) {
      expect(Object.keys(e.ask).length).toBeGreaterThanOrEqual(1);
      expect(Object.keys(e.ask).length).toBeLessThanOrEqual(2);
      for (const m of Object.keys(e.ask)) expect(isMaterialId(m), m).toBe(true);
      expect(() => getFurnitureType(e.gift)).not.toThrow();
      for (const id of [e.regular.favourite, ...e.regular.tastes]) expect(getMaterialType(id as never).group).toMatch(/drink|food/);
      expect(REGULARS.some((r) => r.id === e.regular.id || r.name === e.regular.name)).toBe(false);
      expect(e.thanks.length).toBeGreaterThan(0);
    }
  });
});

describe('errand rules', () => {
  it('the asker rotates by day and skips done ones', () => {
    const s = stocked();
    expect(errandOffer(s.player.seen, T0)?.id).not.toBe(errandOffer(s.player.seen, T0 + DAY)?.id);
    const first = errandOffer(s.player.seen, T0)!;
    const done = handInErrand(s, first.id, T0)!;
    expect(errandOffer(done.state.player.seen, T0)?.id).not.toBe(first.id);
  });

  it('hand-in takes the items, gives the gift once, pays no gems or gold', () => {
    const s = stocked();
    const e = errandOffer(s.player.seen, T0)!;
    const r = handInErrand(s, e.id, T0)!;
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.items.filter((i) => i.typeId === e.gift).length).toBe(s.items.filter((i) => i.typeId === e.gift).length + 1);
    for (const [m, n] of Object.entries(e.ask)) {
      expect((r.state.player.materials as Record<string, number>)[m] ?? 0).toBe(((s.player.materials as Record<string, number>)[m] ?? 0) - (n ?? 0));
    }
    expect(errandDone(r.state.player.seen, e.id)).toBe(true);
    expect(handInErrand(r.state, e.id, T0 + 1)).toBeNull();
  });

  it('refuses when the bag is short', () => {
    const s = createNewPlayer(undefined, T0 - 1);
    const poor = applyChange(s, { reason: 'debug', materials: { wood: -(s.player.materials.wood ?? 0), cloth: -(s.player.materials.cloth ?? 0) } }, T0)!;
    expect(handInErrand(poor, 'errand_pell', T0)).toBeNull();
  });

  it('the regular-lite comes the next day, not the same day', () => {
    const r = handInErrand(stocked(), 'errand_pell', T0)!;
    expect(errandRegulars(r.state.player.seen, T0 + 1000)).toHaveLength(0);
    const next = errandRegulars(r.state.player.seen, T0 + DAY);
    expect(next.map((x) => x.id)).toEqual(['pell_dunmore']);
    expect(regularOf('pell_dunmore')?.name).toBe('Pell Dunmore');
    let got = null;
    for (let id = 4; id < 400 && !got; id += 4) got = pickRegular(id, ['root_ale'], [], next);
    expect(got?.id).toBeTruthy();
  });
});
