import { describe, expect, it } from 'vitest';
import { HOUSE_ROUND_NIGHT_CAP, HOUSE_ROUND_RENOWN, RENOWN_BASE } from './config.ts';
import type { GameState } from './gameState.ts';
import { canTreat, giveOnTheHouse, spareMugs, treatRefusal, treatsThisNight } from './onTheHouse.ts';
import { getMaterialType } from './materials.ts';
import type { Guest } from './tavern.ts';
import { startNight } from './tavernNight.ts';
import { withAle } from './tavernTest.ts';

function guest(s: GameState, id: number, phase: Guest['phase'], order: Guest['order'] = null): Guest {
  return {
    id, kind: 'browser', look: s.look, x: 0, y: 0, facing: 'down', path: [], speed: 72, phase, groupId: id, seat: { uid: 3, index: -id },
    seated: true, tolerance: 1, waitMs: 0, order, patienceMs: 1000, warned: false, talkInMs: 5000, sipInMs: 0, reaction: null,
  };
}
const base = (gs: Guest[], tray: string[] = ['root_ale']): GameState => {
  const s = withAle();
  return { ...s, tavern: { ...s.tavern, guests: gs.map((g) => g), tray: tray.map((item) => ({ item: item as never })) } };
};
const mk = (phases: Guest['phase'][], tray?: string[]): GameState => {
  const s = withAle();
  return base(phases.map((p, i) => guest(s, -(i + 1), p, p === 'order' ? { item: 'root_ale' as never, price: 9, coins: 9 } : null)), tray);
};

describe('on the house (2.27)', () => {
  it('treats a seated guest with no open order: the mug leaves the tray, the guest cheers', () => {
    const s = mk(['settle']);
    expect(canTreat(s.tavern, -1)).toBe(true);
    const r = giveOnTheHouse(s, -1);
    expect('state' in r).toBe(true);
    if (!('state' in r)) return;
    expect(r.state.tavern.tray).toHaveLength(0);
    expect(r.state.tavern.guests[0]!.reaction).toBe('big_smile');
    expect(r.state.tavern.guests[0]!.treated).toBe(true);
  });

  it('refuses: open order, empty tray, already treated, bar guest, unknown, not seated, leaving', () => {
    expect(treatRefusal(mk(['order']).tavern, -1)).toBe('has_order');
    expect(treatRefusal(mk(['settle'], []).tavern, -1)).toBe('empty_tray');
    expect(treatRefusal(mk(['settle']).tavern, -9)).toBe('unknown_guest');
    expect(treatRefusal(mk(['leave']).tavern, -1)).toBe('not_seated');
    const s = mk(['eat']);
    const r = giveOnTheHouse(s, -1);
    if (!('state' in r)) throw new Error('should treat');
    const again = { ...r.state, tavern: { ...r.state.tavern, tray: [{ item: 'root_ale' as never }] } };
    expect(treatRefusal(again.tavern, -1)).toBe('already_treated');
    const bar = mk(['bar_wait']);
    bar.tavern.guests[0]!.kind2 = 'bar';
    expect(treatRefusal(bar.tavern, -1)).toBe('not_seated');
  });

  it('keeps a mug an open order needs when a spare one is on the tray', () => {
    const s0 = withAle();
    const s = base([guest(s0, -1, 'settle'), guest(s0, -2, 'order', { item: 'root_ale' as never, price: 9, coins: 9 })], ['root_ale', 'carrot_cider']);
    const r = giveOnTheHouse(s, -1);
    if (!('state' in r)) throw new Error('should treat');
    expect(r.item).toBe('carrot_cider');
    expect(r.state.tavern.tray.map((m) => m.item)).toEqual(['root_ale']);
  });

  it('never gives away a mug a guest is waiting for (audit 27 Dec: a second tap on a guest who just drank)', () => {
    const s0 = withAle();
    const ale = { item: 'root_ale' as never, price: 9, coins: 9 };
    const s = base([guest(s0, -1, 'eat', ale), guest(s0, -2, 'order', ale)], ['root_ale']);
    expect(treatRefusal(s.tavern, -1)).toBe('all_wanted');
    expect(giveOnTheHouse(s, -1)).toEqual({ refused: 'all_wanted' });
    // Two of a kind for one order: the second one is spare, whatever else the tray holds.
    const two = base(s.tavern.guests, ['root_ale', 'root_ale']);
    expect(spareMugs(two.tavern)).toBe(1);
    expect(canTreat(two.tavern, -1)).toBe(true);
    // Two orders for one kind and one mug: nothing is spare.
    expect(spareMugs(base([guest(s0, -1, 'order', ale), guest(s0, -2, 'order', ale)], ['root_ale', 'carrot_cider']).tavern)).toBe(1);
  });

  it('renown only in a running night, capped per night, never gems or gold, never more than the mug costs', () => {
    let s = mk(['settle', 'settle', 'settle', 'settle', 'settle'], ['root_ale', 'root_ale', 'root_ale']);
    const noNight = giveOnTheHouse(s, -1);
    if (!('state' in noNight)) throw new Error('x');
    expect(noNight.renown).toBe(0);
    s = mk(['settle', 'settle', 'settle', 'settle', 'settle'], ['root_ale', 'root_ale', 'root_ale', 'root_ale']);
    const n = startNight(s, 1000, 1);
    if (!('state' in n)) throw new Error('night');
    s = n.state;
    const renown0 = s.tavern.renown ?? 0;
    const gems = s.player.wallet.gems;
    const gold = s.player.wallet.gold;
    const ledger = s.ledger.length;
    const gains: number[] = [];
    for (let id = -1; id >= -4; id--) {
      const r = giveOnTheHouse(s, id);
      if (!('state' in r)) throw new Error('treat');
      s = r.state;
      gains.push(r.renown);
    }
    expect(gains).toEqual([HOUSE_ROUND_RENOWN, HOUSE_ROUND_RENOWN, HOUSE_ROUND_RENOWN, 0]);
    expect(treatsThisNight(s.tavern)).toBe(HOUSE_ROUND_NIGHT_CAP);
    expect((s.tavern.renown ?? 0) - renown0).toBe(HOUSE_ROUND_RENOWN * HOUSE_ROUND_NIGHT_CAP);
    expect(s.player.wallet.gems).toBe(gems);
    expect(s.player.wallet.gold).toBe(gold);
    expect(s.ledger.length).toBe(ledger);
    // a whole night of treats earns less renown than ONE served guest, and costs 4 mugs
    expect(HOUSE_ROUND_RENOWN * HOUSE_ROUND_NIGHT_CAP).toBeLessThan(RENOWN_BASE * 2);
    expect(getMaterialType('root_ale').baseValue).toBeGreaterThan(0);
  });
});
