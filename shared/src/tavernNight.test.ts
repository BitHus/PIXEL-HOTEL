import { describe, expect, it } from 'vitest';
import { NIGHT_LAST_ROUND_MS, NIGHT_MS, NIGHT_REST_MS, SAVE_VERSION, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { catchUpTavern, stepTavern, type TavernEvent } from './guests.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { MIGRATIONS, readSave, toSaveText } from './save.ts';
import { menuOffers, setTavernOpen } from './tavern.ts';
import { dismissNightCard, lastRound, nightActive, nightCard, nightInterval, nightRestLeft, startNight, stepNight } from './tavernNight.ts';
import { refillTaps, runTavern, serveAll, tavernWorld, tidy, withAle, withLongTable } from './tavernTest.ts';

const ring = (s: GameState, at: number): GameState => {
  const r = startNight(s, at, menuOffers(s).length);
  if (!('state' in r)) throw new Error(`refused: ${r.refused}`);
  return r.state;
};

describe('tavern night: ringing the bell (K1 slice 3)', () => {
  it('starts a night: full time, the rest counted from the start, the next guests come sooner', () => {
    const s = { ...withAle(), tavern: { ...withAle().tavern, nextGuestInMs: 8000 } };
    const n = ring(s, 1000);
    expect(nightActive(n.tavern)).toBe(true);
    expect(n.tavern.night).toMatchObject({ startedAt: 1000, leftMs: NIGHT_MS, served: 0, gems: 0, tips: 0, extra: 0, perfect: 0, bestSeat: null });
    expect(n.tavern.nightRestUntil).toBe(1000 + NIGHT_REST_MS);
    expect(n.tavern.nextGuestInMs).toBe(4000);
    expect(nightRestLeft(n.tavern, 1000 + NIGHT_REST_MS - 5)).toBe(5);
  });

  it('refuses when closed, with nothing orderable, while the bell rests, and while a night runs', () => {
    const s = withAle();
    expect(startNight(setTavernOpen(s, false), 0, 5)).toEqual({ refused: 'closed' });
    expect(startNight(s, 0, 0)).toEqual({ refused: 'nothing' });
    const n = ring(s, 0);
    expect(startNight(n, 10, 5)).toEqual({ refused: 'running' });
    const over = { ...n, tavern: { ...n.tavern, night: { ...n.tavern.night!, ended: 'done' as const } } };
    expect(startNight(over, NIGHT_REST_MS - 1, 5)).toEqual({ refused: 'rest' });
    expect('state' in startNight(over, NIGHT_REST_MS, 5)).toBe(true);
  });

  it('a new game can ring at once (rest 0) and has no night', () => {
    const s = createNewPlayer(undefined, 0);
    expect(s.tavern.nightRestUntil).toBe(0);
    expect(s.tavern.night).toBeUndefined();
    expect(nightCard(s.tavern)).toBeNull();
  });
});

describe('tavern night: the rush', () => {
  it('guests come NIGHT_ARRIVAL_MULT (2) times as often', () => {
    expect(nightInterval({}, 10_000)).toBe(10_000);
    const base = { ...withAle(), tavern: { ...withAle().tavern, nextGuestInMs: SHOP_TICK_MS } };
    const night = ring(base, 0);
    const after = (s: GameState): number => stepTavern({ ...s, tavern: { ...s.tavern, nextGuestInMs: SHOP_TICK_MS } }, tavernWorld(s), SHOP_TICK_MS, seededRng(1), SHOP_TICK_MS).state.tavern.nextGuestInMs;
    expect(after(night) * 2).toBeCloseTo(after(base), 6);
  });

  it('the clock runs only while the player is here; it enters the last round and ends with the card', () => {
    let s = ring(withAle(), 0);
    const phases: string[] = [];
    s = runTavern(s, 0, NIGHT_MS, seededRng(2), true, (st, ev) => {
      for (const e of ev) if (e.t === 'night') phases.push(e.phase);
      return st;
    });
    expect(phases).toEqual(['last_round', 'end']);
    expect(nightActive(s.tavern)).toBe(false);
    expect(nightCard(s.tavern)).toMatchObject({ ended: 'done', playedMs: NIGHT_MS });
    // The card stays until closed; the rest is still running.
    expect(dismissNightCard(s).tavern.night).toBeUndefined();
    expect(dismissNightCard(s).tavern.nightRestUntil).toBe(NIGHT_REST_MS);
  });

  it('the last round lets no new group in', () => {
    let s = ring(withAle(), 0);
    s = { ...s, tavern: { ...s.tavern, night: { ...s.tavern.night!, leftMs: NIGHT_LAST_ROUND_MS }, nextGuestInMs: 0 } };
    expect(lastRound(s.tavern)).toBe(true);
    const id = s.tavern.nextGuestId;
    s = runTavern(s, 0, 30_000, seededRng(3));
    expect(s.tavern.nextGuestId).toBe(id);
    expect(s.tavern.guests).toHaveLength(0);
  });

  it('in the last round a finishing guest orders once more (never a third time), the taps never go below 0', () => {
    let repeat = 0;
    let third = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      let s = ring(refillTaps(withLongTable(withAle()), 0), 0);
      s = { ...s, tavern: { ...s.tavern, night: { ...s.tavern.night!, leftMs: NIGHT_LAST_ROUND_MS + 45_000 }, nextGuestInMs: 0 } };
      const orders = new Map<number, number>();
      const rng = seededRng(seed);
      s = runTavern(s, 0, NIGHT_LAST_ROUND_MS + 90_000, rng, true, (st, ev) => {
        for (const e of ev) if (e.t === 'order') orders.set(e.guestId, (orders.get(e.guestId) ?? 0) + 1);
        for (const tap of st.tavern.taps) expect(tap.mugs).toBeGreaterThanOrEqual(0);
        return tidy(serveAll(st, rng), 0);
      });
      repeat += [...orders.values()].filter((n) => n === 2).length;
      third += [...orders.values()].filter((n) => n > 2).length;
      expect(s.tavern.guests.filter((g) => g.again === true).length).toBeLessThanOrEqual(orders.size);
    }
    expect(repeat).toBeGreaterThan(0);
    expect(third).toBe(0);
  });

  it('outside a night nobody orders twice', () => {
    let s = refillTaps(withLongTable(withAle()), 0);
    const orders = new Map<number, number>();
    const rng = seededRng(7);
    runTavern(s, 0, 5 * 60_000, rng, true, (st, ev) => {
      for (const e of ev) if (e.t === 'order') orders.set(e.guestId, (orders.get(e.guestId) ?? 0) + 1);
      s = tidy(serveAll(st, rng), 0);
      return s;
    });
    expect(orders.size).toBeGreaterThan(0);
    expect([...orders.values()].every((n) => n === 1)).toBe(true);
  });
});

describe('tavern night: early end, save, card', () => {
  it('going down to the own cellar keeps the night: the clock runs on to its end', () => {
    let s = ring(withAle(), 0);
    const cellar = () => ({ ...tavernWorld(s, false), cellarHere: true });
    const one = stepTavern(s, cellar(), SHOP_TICK_MS, seededRng(1), SHOP_TICK_MS);
    expect(nightActive(one.state.tavern)).toBe(true);
    expect(one.state.tavern.night!.leftMs).toBe(s.tavern.night!.leftMs - SHOP_TICK_MS);
    s = { ...s, tavern: { ...s.tavern, night: { ...s.tavern.night!, leftMs: SHOP_TICK_MS } } };
    const end = stepTavern(s, cellar(), SHOP_TICK_MS, seededRng(1), SHOP_TICK_MS);
    expect(nightCard(end.state.tavern)?.ended).toBe('done');
  });

  it('leaving the tavern, closing the sign or a catch-up ends it early; the card still shows', () => {
    const s = ring(withAle(), 0);
    const left = stepNight(s, SHOP_TICK_MS, false);
    expect(left.phase).toBe('end');
    expect(nightCard(left.state.tavern)).toMatchObject({ ended: 'left', playedMs: 0 });
    const closed = stepTavern(setTavernOpen(s, false), tavernWorld(s), SHOP_TICK_MS, seededRng(1), SHOP_TICK_MS);
    expect(closed.events).toContainEqual({ t: 'night', phase: 'end' });
    expect(nightCard(closed.state.tavern)?.ended).toBe('closed');
    const caught = catchUpTavern(s, tavernWorld(s), 3_600_000, seededRng(1)).state;
    expect(nightCard(caught.tavern)?.ended).toBe('left');
    // A step with no night changes nothing.
    expect(stepNight(withAle(), 100, true).state).toEqual(withAle());
  });

  it('a save made mid-night loads with the night as it was', () => {
    let s = ring(withAle(), 0);
    s = runTavern(s, 0, 30_000, seededRng(4));
    const r = readSave(toSaveText(s, 1));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.tavern.night).toEqual(s.tavern.night);
      expect(nightActive(r.state.tavern)).toBe(true);
      expect(r.state.tavern.night!.leftMs).toBe(NIGHT_MS - 30_000);
    }
  });

  it('the card totals equal the night\'s tavern ledger entries; no extra money', () => {
    let s = ring(refillTaps(withLongTable(withAle()), 0), 0);
    const rng = seededRng(11);
    const ledgerBefore = s.ledger.length;
    s = runTavern(s, 0, NIGHT_MS, rng, true, (st, _ev: TavernEvent[], t) => tidy(serveAll(st, rng), t));
    const card = nightCard(s.tavern)!;
    expect(card.served).toBeGreaterThan(0);
    const during = s.ledger.slice(ledgerBefore).filter((e) => e.reason === 'tavern');
    expect(card.gems).toBe(during.reduce((a, e) => a + (e.gemsDelta ?? 0), 0));
    expect(card.served).toBe(during.length);
    expect(card.tips + card.extra).toBeLessThanOrEqual(card.gems);
    expect(card.bestSeat).not.toBeNull();
    expect(card.bestSeat!.gems).toBe(Math.max(...Object.values(s.tavern.night!.seats)));
    // No reason other than the guests' own payments was written during the night.
    expect(s.ledger.slice(ledgerBefore).every((e) => e.reason === 'tavern' || e.reason === 'tap')).toBe(true);
  });
});

describe('SAVE 48 migration (47 -> 48, the tavern night)', () => {
  it('an old save gets nightRestUntil 0 and no night', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(50);
    expect(typeof MIGRATIONS[47]).toBe('function');
    const s = createNewPlayer(undefined, 0);
    const { nightRestUntil: _r, ...old } = s.tavern;
    const r = readSave(JSON.stringify({ version: 47, savedAt: 1, state: { ...s, tavern: old } }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.tavern.nightRestUntil).toBe(0);
      expect(r.state.tavern.night).toBeUndefined();
      expect(r.migrated).toBe(true);
    }
  });
});
