import { describe, expect, it } from 'vitest';
import { CARNIVAL_TICKET_PER_QUEST, ERRAND_TICKET_HANDINS_MAX } from './config.ts';
import { FARM_BOX_POOL } from './farmOrders.ts';
import { ERRAND_SOURCES, ERRANDS, errandAskable, errandDone, errandOffer, errandRegulars, errandView, handInErrand } from './errands.ts';
import { STAGE_IDS, unlocked } from './staging.ts';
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
  // Enough of everything any errand asks: the rotation by day picks the asker, and the list may grow (FV13 crop errands).
  const all: Record<string, number> = {};
  for (const e of ERRANDS) for (const m of Object.keys(e.ask)) all[m] = 10;
  return applyChange(s, { reason: 'debug', materials: all }, T0)!;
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

describe('L14b carnival tickets from errands (carnival.ts carnivalTicketsForErrand)', () => {
  const tickets = (s: GameState): number => (s.player.materials as Record<string, number>).carnival_ticket ?? 0;

  it('off (the kill switch, an explicit false): no ticket', () => {
    const s = stocked();
    const e = errandOffer(s.player.seen, T0)!;
    for (const r of [handInErrand(s, e.id, T0, false)!]) {
      expect(r.tickets).toBe(0);
      expect(tickets(r.state)).toBe(0);
    }
  });

  it('on: the ticket rides in the SAME ledger entry as the gift, once per errand, never gems or gold', () => {
    const s = stocked();
    const e = errandOffer(s.player.seen, T0)!;
    const r = handInErrand(s, e.id, T0, true)!;
    expect(r.tickets).toBe(CARNIVAL_TICKET_PER_QUEST);
    expect(tickets(r.state)).toBe(CARNIVAL_TICKET_PER_QUEST);
    expect(r.state.ledger).toHaveLength(s.ledger.length + 1);
    const entry = r.state.ledger.at(-1)!;
    expect(entry.reason).toBe('renown');
    expect((entry.materials as Record<string, number>).carnival_ticket).toBe(CARNIVAL_TICKET_PER_QUEST);
    expect(entry.furnitureUids).toHaveLength(1);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(handInErrand(r.state, e.id, T0 + 1, true)).toBeNull();
  });
});

describe('TK2 twenty askers, only what the save can get', () => {
  const OPEN: readonly string[] = ['start', ...STAGE_IDS];

  it('about twenty askers, each ask is a thing its place gives, gifts stay small decor', () => {
    expect(ERRANDS.length).toBeGreaterThanOrEqual(18);
    for (const k of Object.keys(ERRAND_SOURCES)) expect(OPEN, k).toContain(k);
    for (const e of ERRANDS) {
      const from = ERRAND_SOURCES[e.needs ?? 'start'];
      expect(from, `${e.id} needs ${e.needs}`).toBeDefined();
      for (const m of Object.keys(e.ask)) expect(from, `${e.id} asks ${m}`).toContain(m);
      // The gift stays the size of the first three errands' gifts (plant 4, lamp 6, sign 25): small catalog decor, never a coin.
      const g = getFurnitureType(e.gift);
      expect(g.baseValue, e.id).toBeLessThanOrEqual(25);
      expect(g.inCatalog === false, e.id).toBe(false);
    }
    // Variety: asks come from at least five places, no material asked by more than four askers.
    expect(new Set(ERRANDS.map((e) => e.needs ?? 'start')).size).toBeGreaterThanOrEqual(5);
    const count: Record<string, number> = {};
    for (const e of ERRANDS) for (const m of Object.keys(e.ask)) count[m] = (count[m] ?? 0) + 1;
    expect(Math.max(...Object.values(count))).toBeLessThanOrEqual(4);
    expect(new Set(ERRANDS.map((e) => e.regular.lookSeed)).size).toBe(ERRANDS.length);
    expect(new Set(ERRANDS.map((e) => e.name)).size).toBe(ERRANDS.length);
  });

  it('FV13 second half: every crop the Seed Barrow sells is asked by some errand; land crops wait for the land', () => {
    const asked = new Set(ERRANDS.flatMap((e) => Object.keys(e.ask)));
    for (const c of FARM_BOX_POOL) expect(asked.has(c.id), c.id).toBe(true);
    for (const id of ['errand_wat', 'errand_hester', 'errand_abel']) {
      const e = ERRANDS.find((x) => x.id === id)!;
      expect(e.needs, id).toBe('land');
    }
  });

  it('a new staged save is only asked for start things; every place opens its askers', () => {
    const s = createNewPlayer(undefined, T0 - 1);
    const open = unlocked(s);
    for (let d = 0; d < ERRANDS.length * 2; d++) {
      const e = errandOffer(s.player.seen, T0 + d * DAY, open);
      expect([undefined, 'cellar'], e?.id).toContain(e?.needs); // SAVE 92: the cellar, with a cask in it, is a start thing too
      expect(errandView(s, T0 + d * DAY, open)?.id).toBe(e?.id);
    }
    // All open: over enough days every asker shows up once.
    const seen = new Set<string>();
    for (let d = 0; d < ERRANDS.length; d++) seen.add(errandOffer(s.player.seen, T0 + d * DAY)!.id);
    expect(seen.size).toBe(ERRANDS.length);
    for (const e of ERRANDS) expect(errandAskable(e, e.needs ? [e.needs] : [])).toBe(true);
  });

  it('when every start errand is done a fresh save has no asker until a place opens', () => {
    let s = applyChange(createNewPlayer(undefined, T0 - 1), { reason: 'debug', materials: { wood: 20, cloth: 5, turnip: 20, potato: 20, carrot: 20, pumpkin: 5, root_ale: 5, root_ale_aged: 1, roasted_turnip: 5, potato_stew: 5, carrot_soup: 5 } }, T0)!;
    for (const e of ERRANDS.filter((x) => !x.needs || x.needs === 'cellar')) s = handInErrand(s, e.id, T0)!.state;
    expect(errandOffer(s.player.seen, T0 + DAY, unlocked(s))).toBeNull();
    expect(errandOffer(s.player.seen, T0 + DAY, ['lake'])?.needs).toBe('lake');
  });

  it('tickets: only the first ERRAND_TICKET_HANDINS_MAX errands of a save add one (carnival on)', () => {
    let s = applyChange(createNewPlayer(undefined, T0 - 1), { reason: 'debug', materials: { wood: 20, cloth: 5, turnip: 20, potato: 20, carrot: 20, pumpkin: 5, root_ale: 5, roasted_turnip: 5, potato_stew: 5, carrot_soup: 5 } }, T0)!;
    let total = 0;
    for (const e of ERRANDS.filter((x) => !x.needs)) {
      const r = handInErrand(s, e.id, T0, true)!;
      total += r.tickets;
      s = r.state;
      expect(r.state.player.wallet).toEqual(createNewPlayer(undefined, T0 - 1).player.wallet);
    }
    expect(total).toBe(ERRAND_TICKET_HANDINS_MAX * CARNIVAL_TICKET_PER_QUEST);
  });
});
