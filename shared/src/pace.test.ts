// PACE (blind playtest 23 Dec): the first brews are short, the second table is the first goal, one quiet job at a time, no empty new tavern.
import { describe, expect, it } from 'vitest';
import { brewLengthMs, brewMs, brewMsNow, brewOf, collectBrew, startBrew } from './brewing.ts';
import { FIRST_BREW_MS, GUEST_EMPTY_WAIT_MS, GUEST_LEARN_INTERVAL_MS, HEARTH_ASK, HEARTH_BURN_MS, HEARTH_EMBER, HEARTH_EMBER_AFTER_MS, HEARTH_EMBER_WAKE_MS, HEARTH_LOW, HEARTH_START, SECOND_TABLE_KEY, SECOND_TABLE_RENOWN, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { rampClock, rampIntervalBase } from './guestRamp.ts';
import { stepTavern } from './guests.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { emberLevel, emberOnReturn, fireLevel, fireStartAgoMs, quietJob } from './quietJobs.ts';
import { seededRng } from './rng.ts';
import { chairsMissing, COMPANY_SEATS, SECOND_TABLE_ASK, SECOND_TABLE_THANKS, seatedTables, secondTableOpen, stepSecondTable } from './secondTable.ts';
import { tavernSeats, type Guest } from './tavern.ts';
import { tavernWorld } from './tavernTest.ts';
import { tryNext, type TryNextFacts } from './tryNext.ts';

const crops = (s: GameState): GameState => applyChange(s, { reason: 'debug', materials: { turnip: 14, potato: 7 } }, 0)!;
const barrel = (s: GameState): number => s.items.find((i) => i.typeId === 'brewing_barrel')!.uid;
const table = (s: GameState): number => s.items.find((i) => i.typeId === 'table')!.uid;
const seen = (n: number): GameState['player']['seen'] => ({ 'served:root_ale': { count: n, firstSeenAt: 0 } });

describe('the first brews are short', () => {
  it('1, 2, 4 and 6 min, then the normal time; the crops and the mugs stay the same', () => {
    let s = crops(createNewPlayer(undefined, 0));
    let at = 1000;
    for (const ms of [...FIRST_BREW_MS, brewMs('root_ale'), brewMs('root_ale')]) {
      expect(brewMsNow(s, 'root_ale')).toBe(ms);
      const turnips = s.player.materials.turnip!;
      s = startBrew(s, barrel(s), 'root_ale', at)!;
      expect(s.player.materials.turnip).toBe(turnips - 2);
      const brew = brewOf(s.tavern.brews, barrel(s))!;
      expect(brew.readyAt).toBe(at + ms);
      expect(brewLengthMs(brew)).toBe(ms);
      expect(collectBrew(s, barrel(s), at + ms - 1)).toBeNull();
      const got = collectBrew(s, barrel(s), at + ms)!;
      expect(got.mugs).toBe(7);
      s = got.state;
      at += ms;
    }
  });
  it('every step is longer than the one before, and at most twice as long; a save that began them keeps them past 150 renown', () => {
    const steps = [...FIRST_BREW_MS, brewMs('root_ale')];
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!).toBeGreaterThan(steps[i - 1]!);
      expect(steps[i]! / steps[i - 1]!).toBeLessThanOrEqual(2);
    }
    const known = (s: GameState): GameState => ({ ...s, tavern: { ...s.tavern, renown: 150 } });
    const s = crops(createNewPlayer(undefined, 0));
    const begun = collectBrew(startBrew(s, barrel(s), 'root_ale', 0)!, barrel(s), FIRST_BREW_MS[0]!)!.state;
    expect(brewMsNow(known(begun), 'root_ale')).toBe(FIRST_BREW_MS[1]);
    const late = startBrew(known(s), barrel(s), 'root_ale', 0)!; // never began: a brew now does not start them either
    expect(brewMsNow(late, 'root_ale')).toBe(brewMs('root_ale'));
  });
  it('never for another drink, an older save, or past renown rank 0', () => {
    const s = crops(createNewPlayer(undefined, 0));
    expect(brewMsNow(s, 'carrot_cider')).toBe(brewMs('carrot_cider'));
    const cider = startBrew(applyChange(s, { reason: 'debug', materials: { carrot: 3 } }, 0)!, barrel(s), 'carrot_cider', 0)!;
    expect(brewMsNow(cider, 'root_ale')).toBe(FIRST_BREW_MS[0]);
    expect(brewMsNow({ ...s, player: { ...s.player, staged: undefined } }, 'root_ale')).toBe(brewMs('root_ale'));
    expect(brewMsNow({ ...s, tavern: { ...s.tavern, renown: 150 } }, 'root_ale')).toBe(brewMs('root_ale'));
  });
});

describe('a new tavern is never empty for long', () => {
  it('the interval is shorter while learning, and an empty tavern at rank 0 waits at most GUEST_EMPTY_WAIT_MS', () => {
    expect(rampIntervalBase(0, true, true)).toBe(GUEST_LEARN_INTERVAL_MS);
    expect(rampClock(40_000, { renown: 0 }, 0)).toBe(GUEST_EMPTY_WAIT_MS);
    expect(rampClock(3000, { renown: 0 }, 0)).toBe(3000);
    expect(rampClock(40_000, { renown: 0 }, 1)).toBe(40_000);
    expect(rampClock(40_000, { renown: 150 }, 0)).toBe(40_000);
    expect(rampClock(40_000, { renown: 0 }, 0, false)).toBe(40_000);
  });
  it('the second guest walks in while the first drinks (one table with one chair: he waits by the door for the seat)', () => {
    let s = createNewPlayer(undefined, 0);
    const w = { ...tavernWorld(s), guestRamp: true, doorLine: true };
    const rng = seededRng(5);
    let first: Guest | undefined;
    for (let t = SHOP_TICK_MS; t < 120_000 && !first; t += SHOP_TICK_MS) {
      s = stepTavern(s, w, SHOP_TICK_MS, rng, t).state;
      first = s.tavern.guests.find((g) => g.phase === 'order');
    }
    s = { ...s, tavern: { ...s.tavern, guests: s.tavern.guests.map((g) => ({ ...g, phase: 'eat' as const, waitMs: 30_000, sipInMs: 9000 })) }, player: { ...s.player, seen: seen(1) } };
    let both = 0;
    for (let t = 200_000; t < 230_000; t += SHOP_TICK_MS) {
      s = stepTavern(s, w, SHOP_TICK_MS, rng, t).state;
      both = Math.max(both, s.tavern.guests.filter((g) => g.id === first!.id || g.phase !== 'leave').length);
    }
    expect(both).toBe(2);
  });
});

describe('the first goal: company at the table (or a second table)', () => {
  const drinking = (s: GameState, n: number): GameState => ({ ...s, player: { ...s.player, seen: { ...s.player.seen, ...seen(n) } }, tavern: { ...s.tavern, guests: [{ id: -9, phase: 'eat' } as Guest] } });
  const withSecond = (s: GameState): GameState => {
    const t = s.items.find((i) => i.uid === table(s))!;
    const c = s.items.find((i) => i.typeId === 'chair' && i.roomId === t.roomId)!;
    return { ...s, items: [...s.items, { ...t, uid: 9001, x: t.x + 160 }, { ...c, uid: 9002, x: c.x + 160 }] };
  };
  const step = (s: GameState) => stepSecondTable(s, s.items, tavernSeats(s.items, s.tavern.roomId), 5);
  it('a guest with a drink asks after three served guests, once; the new table pays renown once and nothing else', () => {
    const s = drinking(createNewPlayer(undefined, 0), 2);
    expect(step(s)).toBeNull();
    const asked = step(drinking(s, 3))!;
    expect(asked.text).toBe(SECOND_TABLE_ASK);
    expect(secondTableOpen(asked.state.player.seen)).toBe(true);
    expect(step(asked.state)).toBeNull();
    const built = withSecond(asked.state);
    expect(seatedTables(built.items, tavernSeats(built.items, built.tavern.roomId))).toBe(2);
    const done = step(built)!;
    expect(done.text).toBe(SECOND_TABLE_THANKS);
    expect((done.state.tavern.renown ?? 0) - (built.tavern.renown ?? 0)).toBe(SECOND_TABLE_RENOWN);
    expect(done.state.player.wallet).toEqual(built.player.wallet);
    expect(done.state.player.materials).toEqual(built.player.materials);
    expect(secondTableOpen(done.state.player.seen)).toBe(false);
    expect(done.state.player.seen[SECOND_TABLE_KEY]!.count).toBe(1);
    expect(step(done.state)).toBeNull();
  });
  it('two more chairs at the first table reach it too; one more does not', () => {
    const asked = step(drinking(createNewPlayer(undefined, 0), 3))!.state;
    const t = asked.items.find((i) => i.uid === table(asked))!;
    const c = asked.items.find((i) => i.typeId === 'chair' && i.roomId === t.roomId)!;
    const at = (uid: number, dx: number, dy: number, facing: 'left' | 'up') => ({ ...c, uid, x: t.x + dx, y: t.y + dy, facing });
    const one = { ...asked, items: [...asked.items, at(9001, 48, 0, 'left')] };
    expect(step(one)).toBeNull();
    const two = { ...one, items: [...one.items, at(9002, -16, 32, 'up')] };
    // 28 DEC: Try next asks only for the chairs you still miss; one in the bag needs no second buy.
    const need = (s: GameState) => chairsMissing(s.player.seen, s.items, tavernSeats(s.items, s.tavern.roomId));
    expect(need(asked)).toEqual({ missing: 2, buy: 2 });
    const bagSeat = (typeId: string) => need({ ...asked, items: [...asked.items, { ...c, uid: 9004, typeId, roomId: null }] });
    expect(bagSeat('bench')).toEqual({ missing: 2, buy: 0 });
    expect(bagSeat('waiting_bench')).toEqual({ missing: 2, buy: 2 });
    expect(need(one)).toEqual({ missing: 1, buy: 1 });
    expect(need({ ...one, items: [...one.items, { ...at(9003, 0, 0, 'up'), roomId: null }] })).toEqual({ missing: 1, buy: 0 });
    expect(need(two), 'enough chairs: the goal goes at once, not when a guest says thanks').toBeNull();
    expect(need(withSecond(asked)), 'a second table counts too').toBeNull();
    expect(need(createNewPlayer(undefined, 0))).toBeNull();
    expect(seatedTables(two.items, tavernSeats(two.items, two.tavern.roomId), COMPANY_SEATS)).toBe(1);
    expect(step(two)!.text).toBe(SECOND_TABLE_THANKS);
  });
  it('never for an older save, a known tavern, or with nobody there to say it', () => {
    const s = drinking(createNewPlayer(undefined, 0), 5);
    expect(step({ ...s, player: { ...s.player, staged: undefined } })).toBeNull();
    expect(step({ ...s, tavern: { ...s.tavern, renown: 150 } })).toBeNull();
    expect(step({ ...s, tavern: { ...s.tavern, guests: [] } })).toBeNull();
  });
  it('Try next shows what is still missing', () => {
    const f: TryNextFacts = { now: 0, commissions: null, brews: [], cooks: [], farm: null, quests: [], book: [], gear: [], table: { gems: 20, cost: 45, chairs: 3 } };
    expect(tryNext(f)[0]).toMatchObject({ loop: 'table', title: 'Company at the table', why: expect.stringContaining('20 of 45 gems') });
    expect(tryNext({ ...f, table: { gems: 60, cost: 45, chairs: 3 } })[0]!.why).toContain('Plank & Peg');
    expect(tryNext({ ...f, table: { gems: 15, cost: 15, chairs: 1 } })[0]!.why).toContain('15 gems for one more chair:');
    expect(tryNext({ ...f, table: { gems: 0, cost: 0, chairs: 0 } })[0]).toMatchObject({ go: 'tavern', why: expect.stringContaining('in your bag') });
    expect(tryNext({ ...f, table: null })).toEqual([]);
  });
});

describe('quiet jobs: at most one, never while an order waits', () => {
  it('the oldest used table first, then the low fire', () => {
    const crumbs = [{ key: 'b', at: 5 }, { key: 'a', at: 2 }];
    expect(quietJob({ crumbs, fire: 0.4, busy: false })).toEqual({ kind: 'wipe', key: 'a' });
    expect(quietJob({ crumbs: [], fire: 0.4, busy: false })).toEqual({ kind: 'log' });
    expect(quietJob({ crumbs: [], fire: 1, busy: false })).toBeNull();
    expect(quietJob({ crumbs: [], fire: null, busy: false })).toBeNull();
    expect(quietJob({ crumbs, fire: 0.4, busy: true })).toBeNull();
  });
  it('the fire burns down slowly and never goes out', () => {
    expect(fireLevel(0)).toBe(1);
    expect(fireLevel(fireStartAgoMs())).toBeCloseTo(HEARTH_START, 9);
    expect(fireLevel(HEARTH_BURN_MS)).toBeCloseTo(HEARTH_LOW, 9);
    expect(fireLevel(1e9)).toBeCloseTo(HEARTH_LOW, 9);
    expect(HEARTH_LOW).toBeLessThan(HEARTH_ASK);
  });
  it('home after a while the fire is embers: lighting it goes before the tables, and left alone it wakes to the low fire', () => {
    expect(emberOnReturn(null, 1e9)).toBe(false);
    expect(emberOnReturn(1000, 1000 + HEARTH_EMBER_AFTER_MS - 1)).toBe(false);
    expect(emberOnReturn(1000, 1000 + HEARTH_EMBER_AFTER_MS)).toBe(true);
    expect(emberLevel(0)).toBeCloseTo(HEARTH_EMBER, 9);
    expect(emberLevel(HEARTH_EMBER_WAKE_MS)).toBeCloseTo(HEARTH_LOW, 9);
    const crumbs = [{ key: 'a', at: 2 }];
    expect(quietJob({ crumbs, fire: 0.12, embers: true, busy: false })).toEqual({ kind: 'log' });
    expect(quietJob({ crumbs, fire: 0.12, embers: true, busy: true })).toBeNull();
  });
});
