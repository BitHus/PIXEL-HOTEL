import { describe, expect, it } from 'vitest';
import { sourceOf } from '../book.ts';
import {
  MIDWINTER_END_MS,
  MIDWINTER_STALL_END_MS,
  MIDWINTER_START_MS,
  MIDWINTER_STREAK_BONUS,
  MIDWINTER_STREAK_EVERY,
  MIDWINTER_STREAK_GAP_MS,
  MIDWINTER_TICKETS_PER_SERVE,
  MIDWINTER_TICKETS_WARM_BONUS,
} from '../config.ts';
import { getClothing } from '../clothing.ts';
import { getFurnitureType } from '../furniture.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { getMaterialType } from '../materials.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { readSave, toSaveText } from '../save.ts';
import { lineBlocked } from '../trade.ts';
import { MIDWINTER } from './midwinter.ts';
import {
  buyMidwinterStall,
  canSpendMidwinterTickets,
  earnMidwinterTickets,
  MIDWINTER_TICKET,
  midwinterShopOf,
  midwinterStallOpen,
  midwinterStallTotal,
  midwinterStallView,
  ticketsForServe,
} from './midwinterTickets.ts';

const FIRST = MIDWINTER.shop.rows[0]!;
const fresh = (): GameState => createNewPlayer(undefined, 0);
const T0 = MIDWINTER_START_MS + 3_600_000;
const tickets = (s: GameState): number => s.player.materials[MIDWINTER_TICKET] ?? 0;
const withTickets = (s: GameState, n: number): GameState => applyChange(s, { reason: 'debug', materials: { [MIDWINTER_TICKET]: n } }, 0)!;

describe('EV3 Midwinter tickets: earned by serving', () => {
  it('a plain order pays the base, a warm one the warm bonus on top', () => {
    expect(ticketsForServe('root_ale', 1)).toBe(MIDWINTER_TICKETS_PER_SERVE);
    expect(ticketsForServe('roasted_turnip', 1)).toBe(MIDWINTER_TICKETS_PER_SERVE + MIDWINTER_TICKETS_WARM_BONUS);
    expect(ticketsForServe('root_ale', MIDWINTER_STREAK_EVERY)).toBe(MIDWINTER_TICKETS_PER_SERVE + MIDWINTER_STREAK_BONUS);
  });

  it('nothing outside the window (unless forced), tickets go to the bag through the ledger', () => {
    const s = fresh();
    expect(earnMidwinterTickets(s, 'root_ale', MIDWINTER_START_MS - 1).tickets).toBe(0);
    expect(earnMidwinterTickets(s, 'root_ale', MIDWINTER_END_MS).tickets).toBe(0);
    expect(earnMidwinterTickets(s, 'root_ale', 0, true).tickets).toBe(1);
    const r = earnMidwinterTickets(s, 'roasted_turnip', T0);
    expect(tickets(r.state)).toBe(2);
    expect(r.state.ledger.at(-1)?.reason).toBe('event');
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(midwinterShopOf(r.state, T0).earned).toBe(2);
  });

  it('a streak of quick serves pays a bonus every N; a long pause starts a new streak', () => {
    let s = fresh();
    let at = T0;
    let got = 0;
    for (let k = 0; k < MIDWINTER_STREAK_EVERY; k++) {
      const r = earnMidwinterTickets(s, 'root_ale', at);
      s = r.state;
      got += r.tickets;
      at += MIDWINTER_STREAK_GAP_MS;
    }
    expect(got).toBe(MIDWINTER_STREAK_EVERY * MIDWINTER_TICKETS_PER_SERVE + MIDWINTER_STREAK_BONUS);
    const late = earnMidwinterTickets(s, 'root_ale', at + MIDWINTER_STREAK_GAP_MS + 1);
    expect(late.streak).toBe(1);
  });
});

describe('EV3 Midwinter stall: limited decor for tickets only', () => {
  it('every row is real limited furniture: not in the catalog, tradeable (no noDrop), Book source Midwinter Lights 2026', () => {
    expect(MIDWINTER.shop.rows.length).toBeGreaterThanOrEqual(4);
    expect(MIDWINTER.shop.rows.length).toBeLessThanOrEqual(6);
    for (const r of MIDWINTER.shop.rows) {
      const c = getClothing(r.id);
      if (c) {
        // EI-A3: the fur mantle is a limited WARDROBE piece: never free, never in a pack, Book source the event, a tradeable clothing line
        expect([c.free, c.pack, c.rank], r.id).toEqual([false, false, 'ultra_rare']);
        expect(lineBlocked({ kind: 'clothing', id: r.id, qty: 1 } as never), r.id).toBeNull();
        expect(sourceOf(r.id)).toContain('Midwinter Lights 2026');
        continue;
      }
      const t = getFurnitureType(r.id);
      expect(t.inCatalog, r.id).toBe(false);
      expect(t.noDrop, r.id).toBeFalsy();
      expect(lineBlocked({ kind: 'furniture', uid: 1, typeId: r.id }), r.id).toBeNull();
      expect(t.modelOf && getFurnitureType(t.modelOf).id, r.id).toBe(t.modelOf);
      expect(sourceOf(r.id)).toContain('Midwinter Lights 2026');
      expect(r.price).toBeGreaterThan(0);
      expect(r.stock).toBeGreaterThan(0);
    }
  });

  it('the ticket is a bound bag item (never dropped or traded) with the event as its Book source', () => {
    expect(getMaterialType(MIDWINTER_TICKET).noDrop).toBe(true);
    expect(lineBlocked({ kind: 'material', id: MIDWINTER_TICKET, qty: 1 } as never)).toBe('untradeable');
    expect(sourceOf(MIDWINTER_TICKET)).toContain('Midwinter Lights 2026');
  });

  it('buys take tickets and give the piece in one ledger entry; stock, price and the window refuse', () => {
    const row = FIRST;
    let s = withTickets(fresh(), row.price * (row.stock + 1));
    expect(buyMidwinterStall(s, row.id, MIDWINTER_START_MS - 1)).toEqual({ ok: false, problem: 'closed' });
    expect(buyMidwinterStall(s, 'nope', T0)).toEqual({ ok: false, problem: 'unknown' });
    const items0 = s.items.length;
    const gems0 = s.player.wallet.gems;
    for (let k = 0; k < row.stock; k++) {
      const r = buyMidwinterStall(s, row.id, T0);
      if (!r.ok) throw new Error(r.problem);
      s = r.state;
    }
    expect(s.items.length).toBe(items0 + row.stock);
    expect(s.items.at(-1)?.typeId).toBe(row.id);
    expect(tickets(s)).toBe(row.price);
    expect(s.player.wallet.gems).toBe(gems0);
    expect(buyMidwinterStall(s, row.id, T0)).toEqual({ ok: false, problem: 'sold_out' });
    const poor = fresh();
    expect(buyMidwinterStall(poor, row.id, T0)).toEqual({ ok: false, problem: 'tickets' });
  });

  it('EI-A3: the fur mantle row goes to the wardrobe (one copy), not the bag; stock 1', () => {
    const s0 = withTickets(fresh(), 500);
    const r = buyMidwinterStall(s0, 'fur_mantle', T0);
    if (!r.ok) throw new Error(r.problem);
    expect(r.state.player.wardrobe.fur_mantle).toBe(1);
    expect(r.state.items.length).toBe(s0.items.length);
    expect(tickets(r.state)).toBe(500 - MIDWINTER.shop.rows.find((x) => x.id === 'fur_mantle')!.price);
    expect(midwinterStallView(r.state, T0).rows.find((x) => x.id === 'fur_mantle')).toMatchObject({ kind: 'clothing', left: 0, rank: 'ultra_rare' });
    expect(buyMidwinterStall(r.state, 'fur_mantle', T0)).toEqual({ ok: false, problem: 'sold_out' });
  });

  it('the view shows rows, stock left and what can be bought', () => {
    const s = withTickets(fresh(), FIRST.price);
    const v = midwinterStallView(s, T0);
    expect(v.open).toBe(true);
    expect(v.tickets).toBe(FIRST.price);
    expect(v.rows[0]?.canBuy).toBe(true);
    expect(v.rows.at(-1)?.canBuy).toBe(false);
    expect(midwinterStallView(s, MIDWINTER_STALL_END_MS).rows.every((r) => !r.canBuy)).toBe(true);
    expect(midwinterStallTotal().pieces).toBe(MIDWINTER.shop.rows.reduce((a, r) => a + r.stock, 0));
  });

  it('only reminds players who can still make a trade', () => {
    const last = MIDWINTER_STALL_END_MS - 1;
    const quiet = { open: true, leftover: true, endsSoon: false };
    expect(midwinterStallView(withTickets(fresh(), 1), last)).toMatchObject(quiet);
    let s = withTickets(fresh(), 1000);
    for (const row of MIDWINTER.shop.rows) {
      for (let i = 0; i < row.stock; i++) {
        const buy = buyMidwinterStall(s, row.id, last);
        if (!buy.ok) throw new Error(buy.problem);
        s = buy.state;
      }
    }
    expect(midwinterStallView(s, last)).toMatchObject(quiet);
    expect(canSpendMidwinterTickets(midwinterStallView(s, last))).toBe(false);
  });

  it('LEFT-OVER WEEK: 7 more days to spend tickets, none earned, shut to the millisecond', () => {
    expect(MIDWINTER_STALL_END_MS).toBe(Date.UTC(2027, 0, 13));
    const s = withTickets(fresh(), FIRST.price);
    const last = MIDWINTER_STALL_END_MS - 1;
    for (const at of [MIDWINTER_END_MS, last]) {
      expect(midwinterStallOpen(at)).toBe(true);
      expect(buyMidwinterStall(s, FIRST.id, at).ok).toBe(true);
      expect(earnMidwinterTickets(s, 'roasted_turnip', at)).toEqual({ state: s, tickets: 0, streak: 0 });
    }
    expect(buyMidwinterStall(s, FIRST.id, MIDWINTER_STALL_END_MS)).toEqual({ ok: false, problem: 'closed' });
    expect(midwinterStallOpen(MIDWINTER_START_MS - 1)).toBe(false);
    expect(midwinterStallView(s, MIDWINTER_END_MS - 1)).toMatchObject({ open: true, earning: true, leftover: false, endsSoon: false });
    expect(midwinterStallView(s, MIDWINTER_END_MS)).toMatchObject({ open: true, earning: false, leftover: true, endsSoon: false });
    expect(midwinterStallView(s, last)).toMatchObject({ open: true, leftover: true, endsSoon: true });
    expect(midwinterStallView(fresh(), MIDWINTER_END_MS).leftover).toBe(false);
    expect(midwinterStallView(s, MIDWINTER_STALL_END_MS)).toMatchObject({ open: false, leftover: false, endsSoon: false });
  });

  it('progress survives a save round trip (optional field, no SAVE bump)', () => {
    const r = earnMidwinterTickets(fresh(), 'root_ale', T0);
    const back = readSave(toSaveText(r.state, 0));
    expect(back.ok ? midwinterShopOf(back.state, T0).earned : -1).toBe(1);
  });
});
