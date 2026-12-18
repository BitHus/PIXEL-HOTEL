import { describe, expect, it } from 'vitest';
import {
  commissionBoard,
  commissionDayCap,
  commissionPay,
  commissionPool,
  handIn,
  handInAll,
  refreshBoard,
  rollCommission,
  wantedIds,
  type Commission,
} from './commissions.ts';
import { CARNIVAL_ENABLED, CARNIVAL_TICKET_PER_QUEST, COMMISSION_HANDINS_PER_DAY, COMMISSION_PAY_MULT, COMMISSION_RENOWN_PER_ITEM, COMMISSION_SLOTS, SAVE_VERSION } from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { CROP_TYPES, DRINK_TYPES, FIXED_FOOD_TYPES } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { MIGRATIONS, readSave, toSaveText } from './save.ts';

const withRenown = (s: GameState, renown: number): GameState => ({ ...s, tavern: { ...s.tavern, renown } });
const atLevel = (s: GameState, level: number): GameState => ({ ...s, player: { ...s.player, level } });
const board = (s: GameState, cs: Commission[]): GameState => ({ ...s, tavern: { ...s.tavern, commissions: cs } });
const give = (s: GameState, mats: Record<string, number>): GameState => applyChange(s, { reason: 'debug', materials: mats }, 0)!;
const valueOf = (id: string): number => (DRINK_TYPES.find((d) => d.id === id) ?? FIXED_FOOD_TYPES.find((f) => f.id === id))!.baseValue;
const req = (slot: number, item: string, qty: number): Commission => ({ slot, item, qty, gems: commissionPay(valueOf(item), qty), renown: COMMISSION_RENOWN_PER_ITEM * qty });

describe('commissions: the rolls', () => {
  it('day caps by player level: 12 (1-2), 25 (3-7), 30 (8+) (set by the wallet gate)', () => {
    expect([1, 2, 3, 7, 8, 30].map(commissionDayCap)).toEqual([12, 12, 25, 25, 30, 30]);
  });

  it('only things made from plain crops (no splice-only crop, no fish, no aged tier); rare crops from level 5', () => {
    const plain = new Set(CROP_TYPES.filter((c) => !c.spliceOnly).map((c) => c.id as string));
    for (const level of [1, 5, 10]) {
      for (const p of commissionPool(level)) {
        const t = DRINK_TYPES.find((d) => d.id === p.id) ?? FIXED_FOOD_TYPES.find((f) => f.id === p.id)!;
        for (const id of Object.keys(t.inputs)) expect(plain.has(id)).toBe(true);
        expect('tier' in t && t.tier !== undefined).toBe(false);
      }
    }
    expect(commissionPool(1).map((p) => p.id)).not.toContain('pumpkin_pie');
    expect(commissionPool(5).map((p) => p.id)).toContain('pumpkin_pie');
    expect(commissionPool(1).map((p) => p.id)).toContain('root_ale');
  });

  it('never underpays and always fits the day cap', () => {
    const rng = seededRng(3);
    for (const level of [1, 2, 3, 6, 8, 20]) {
      for (let i = 0; i < 200; i++) {
        const c = rollCommission(0, level, rng)!;
        expect(c).not.toBeNull();
        expect(c.gems).toBeGreaterThanOrEqual(valueOf(c.item) * c.qty * COMMISSION_PAY_MULT - 1e-9);
        expect(c.gems).toBeLessThanOrEqual(commissionDayCap(level));
        expect(c.qty).toBeGreaterThanOrEqual(1);
        expect(c.renown).toBe(COMMISSION_RENOWN_PER_ITEM * c.qty);
      }
    }
    expect(commissionPay(9, 1)).toBe(11); // 10.8 rounded up
    expect(commissionPay(10, 1)).toBe(12); // exactly 12, no float drift up to 13
  });
});

describe('commissions: the board', () => {
  it('stays empty before renown rank 1; fills 3 different slots from rank 1', () => {
    const s = createNewPlayer(undefined, 0);
    expect(refreshBoard(s, '2026-12-01', seededRng(1))).toBe(s);
    expect(commissionBoard(s, '2026-12-01')).toMatchObject({ open: false, cards: [] });
    const r = refreshBoard(withRenown(atLevel(s, 3), 150), '2026-12-01', seededRng(1));
    expect(r.tavern.commissions).toHaveLength(COMMISSION_SLOTS);
    expect(new Set(r.tavern.commissions.map((c) => c.item)).size).toBe(COMMISSION_SLOTS);
    expect(refreshBoard(r, '2026-12-01', seededRng(2))).toBe(r); // nothing to refill
  });

  it('hand in: things out of the bag, gems in through the ledger, renown up; the slot is refilled the NEXT day only', () => {
    let s = withRenown(atLevel(createNewPlayer(undefined, 0), 3), 150);
    s = give(board(s, [req(0, 'root_ale', 2), req(1, 'roasted_turnip', 1), req(2, 'carrot_cider', 1)]), { root_ale: 3 });
    const gems = s.player.wallet.gems;
    const r = handIn(s, 0, '2026-12-01', 5);
    if (!('state' in r)) throw new Error(r.refused);
    expect(r.gems).toBe(22);
    expect(r.state.player.wallet.gems).toBe(gems + 22);
    expect(r.state.player.materials.root_ale).toBe(1);
    expect(r.state.tavern.renown).toBe(150 + 2 * COMMISSION_RENOWN_PER_ITEM);
    expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'commission', gemsDelta: 22 });
    expect(handIn(r.state, 0, '2026-12-01', 6)).toEqual({ refused: 'filled' });
    expect(refreshBoard(r.state, '2026-12-01', seededRng(1))).toBe(r.state); // same day: no new request
    const next = refreshBoard(r.state, '2026-12-02', seededRng(1));
    expect(next.tavern.commissions.find((c) => c.slot === 0)!.filledDay).toBeUndefined();
    expect(next.tavern.commissions.find((c) => c.slot === 1)).toEqual(r.state.tavern.commissions.find((c) => c.slot === 1));
  });

  it('a clock moved back never refills early and never resets the day', () => {
    let s = withRenown(atLevel(createNewPlayer(undefined, 0), 3), 150);
    s = give(board(s, [req(0, 'root_ale', 1), req(1, 'root_ale', 1), req(2, 'root_ale', 1)]), { root_ale: 5 });
    const r = handIn(s, 0, '2026-12-05', 5);
    if (!('state' in r)) throw new Error(r.refused);
    expect(refreshBoard(r.state, '2026-12-04', seededRng(1))).toBe(r.state);
    const two = handIn(r.state, 1, '2026-12-04', 6); // counts on the day already seen
    if (!('state' in two)) throw new Error(two.refused);
    expect(two.state.tavern.commissionDay).toMatchObject({ key: '2026-12-05', n: 2 });
  });

  it('the day cap: a hand-in over what is left of the cap waits (never underpays); a new day resets it', () => {
    let s = withRenown(atLevel(createNewPlayer(undefined, 0), 3), 150); // level 3: cap 25
    s = give(board(s, [req(0, 'roasted_turnip', 1), req(1, 'root_ale', 1), req(2, 'root_ale', 1)]), { roasted_turnip: 1, root_ale: 2 });
    const a = handIn(s, 0, '2026-12-01', 1); // 17
    if (!('state' in a)) throw new Error(a.refused);
    expect(handIn(a.state, 1, '2026-12-01', 2)).toEqual({ refused: 'day_cap' }); // 17 + 11 > 25
    const b = handIn(a.state, 1, '2026-12-02', 3);
    expect('state' in b && b.gems).toBe(11);
  });

  it(`at most ${COMMISSION_HANDINS_PER_DAY} hand-ins a day`, () => {
    let s = withRenown(atLevel(createNewPlayer(undefined, 0), 8), 150);
    const cheap = (slot: number): Commission => ({ ...req(slot, 'root_ale', 1), gems: 5 }); // under the cap: only the count stops it
    s = give(board(s, [cheap(0), cheap(1), cheap(2), cheap(3)]), { root_ale: 9 });
    const all = handInAll(s, '2026-12-01', 1);
    expect(all.slots).toEqual([0, 1, 2]);
    expect(all.state.tavern.commissionDay.n).toBe(3);
    expect(handIn(all.state, 3, '2026-12-01', 2)).toEqual({ refused: 'day_limit' });
  });

  it('hand in all with short stock: fills what it can, skips the rest, takes nothing from taps', () => {
    let s = withRenown(atLevel(createNewPlayer(undefined, 0), 3), 150);
    s = give(board(s, [req(0, 'root_ale', 2), req(1, 'roasted_turnip', 1), req(2, 'carrot_cider', 1)]), { root_ale: 1, roasted_turnip: 1 });
    const taps = s.tavern.taps;
    const all = handInAll(s, '2026-12-01', 1);
    expect(all.slots).toEqual([1]);
    expect(all.gems).toBe(commissionPay(valueOf('roasted_turnip'), 1));
    expect(all.state.tavern.taps).toEqual(taps);
    const view = commissionBoard(all.state, '2026-12-01');
    expect(view.cards.map((c) => c.refusal)).toEqual(['day_cap', 'filled', 'day_cap']); // 17 paid of 25: the rest waits for tomorrow
    expect(view.paidToday).toBe(all.gems);
    expect(view.handInsLeft).toBe(2);
    expect(wantedIds(all.state).sort()).toEqual(['carrot_cider', 'root_ale']);
  });
});

describe('SAVE 50 migration (49 -> 50, commissions)', () => {
  it('an old save gets an empty board and no day yet; a new save round-trips it', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(50);
    expect(typeof MIGRATIONS[49]).toBe('function');
    const s = createNewPlayer(undefined, 0);
    const { commissions: _c, commissionDay: _d, ...old } = s.tavern;
    const r = readSave(JSON.stringify({ version: 49, savedAt: 1, state: { ...s, tavern: old } }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.tavern.commissions).toEqual([]);
      expect(r.state.tavern.commissionDay).toEqual({ key: '', gems: 0, n: 0 });
      expect(r.migrated).toBe(true);
    }
    const full = refreshBoard(withRenown(s, 150), '2026-12-01', seededRng(4));
    const back = readSave(toSaveText(full, 1));
    expect(back.ok && back.state.tavern.commissions).toEqual(full.tavern.commissions);
  });
});

describe('L14b carnival tickets from commission hand-ins (carnival.ts carnivalTicketsForCommission)', () => {
  const ready = (): GameState => {
    const s = withRenown(atLevel(createNewPlayer(undefined, 0), 8), 150);
    return give(board(s, [req(0, 'root_ale', 1), req(1, 'roasted_turnip', 1), req(2, 'carrot_cider', 1)]), { root_ale: 9, roasted_turnip: 9, carrot_cider: 9 });
  };
  const tickets = (s: GameState): number => (s.player.materials as Record<string, number>).carnival_ticket ?? 0;

  it('off (the kill switch, an explicit false): no ticket, the ledger entry is as before', () => {
    expect(CARNIVAL_ENABLED).toBe(true); // shipped on since 18 Dec (the small version); off is the kill switch
    for (const r of [handIn(ready(), 0, '2026-12-01', 5, false)]) {
      if (!('state' in r)) throw new Error(r.refused);
      expect(r.tickets).toBe(0);
      expect(tickets(r.state)).toBe(0);
      expect(r.state.ledger.at(-1)!.materials).toEqual({ root_ale: -1 });
    }
    expect(handInAll(ready(), '2026-12-01', 5, false).tickets).toBe(0);
  });

  it('on: the ticket comes in the SAME ledger entry as the gems (one entry, reason commission)', () => {
    const s = ready();
    const r = handIn(s, 0, '2026-12-01', 5, true);
    if (!('state' in r)) throw new Error(r.refused);
    expect(r.tickets).toBe(CARNIVAL_TICKET_PER_QUEST);
    expect(tickets(r.state)).toBe(CARNIVAL_TICKET_PER_QUEST);
    expect(r.state.ledger).toHaveLength(s.ledger.length + 1);
    expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'commission', gemsDelta: r.gems, materials: { root_ale: -1, carnival_ticket: CARNIVAL_TICKET_PER_QUEST } });
    // A refused hand-in gives nothing.
    expect(handIn(r.state, 0, '2026-12-01', 6, true)).toEqual({ refused: 'filled' });
  });

  it('on: a day never gives more tickets than the day limit of hand-ins, however often the board is tried', () => {
    let s = ready();
    const all = handInAll(s, '2026-12-01', 5, true);
    expect(all.tickets).toBe(all.slots.length * CARNIVAL_TICKET_PER_QUEST);
    expect(all.slots.length).toBeLessThanOrEqual(COMMISSION_HANDINS_PER_DAY);
    s = all.state;
    for (let i = 0; i < 5; i++) s = handInAll(refreshBoard(s, '2026-12-01', seededRng(i)), '2026-12-01', 6 + i, true).state;
    expect(tickets(s)).toBeLessThanOrEqual(COMMISSION_HANDINS_PER_DAY * CARNIVAL_TICKET_PER_QUEST);
    expect(tickets(s)).toBe(all.tickets);
  });
});
