import { describe, expect, it } from 'vitest';
import { AWAY_ORDERS_MAX, FIRST_GUESTS_RENOWN, GUEST_APPROACH_PX, GUEST_LEAD_MS, GUEST_OPEN_MAX, GUEST_RAMP_ENABLED, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { catchUpTavern, settleOnEnter, stepTavern } from './guests.ts';
import { dawdleMs, isDawdler, openGuests, rampAwayMax, rampGroupMax, rampGuestLimit, rampIntervalBase, rampOpenMax, type RampState } from './guestRamp.ts';
import { seededRng } from './rng.ts';
import { bellKnown } from './tavernNight.ts';
import { openOrders } from './tavern.ts';
import { tavernWorld, withAle, withLongTable } from './tavernTest.ts';
import { isOutside, waitOutside } from './guestSpacing.ts';

const MIN = 60_000;
const served = (n: number): RampState['seen'] => (n > 0 ? { 'served:root_ale': { count: n, firstSeenAt: 0 } } : {});
const lim = (o: Partial<RampState> & { n?: number }): number => rampGuestLimit({ seen: served(o.n ?? 3), renown: o.renown ?? 30, level: o.level ?? 1, ...(o.bonuses ? { bonuses: o.bonuses } : {}) });
const world = (s: GameState, here = true) => ({ ...tavernWorld(s, here), guestRamp: true });
const withRenown = (s: GameState, renown: number, n = 3): GameState => ({ ...s, tavern: { ...s.tavern, renown }, player: { ...s.player, seen: served(n) } });

describe('guest ramp: the limit curve', () => {
  it('two while fewer than three are served (one open order at a time: the breather), then 3, 4 at rank 1, 5 at rank 2, 6 at level 7', () => {
    expect(lim({ n: 0, renown: 0 })).toBe(2);
    expect(lim({ n: 2, renown: 20 })).toBe(2);
    expect(lim({})).toBe(3);
    expect(lim({ renown: 150 })).toBe(4);
    expect(lim({ renown: 150, level: 4 })).toBe(4);
    expect(lim({ renown: 600, level: 4 })).toBe(5);
    expect(lim({ renown: 600, level: 7 })).toBe(6);
    expect(lim({ renown: 1500, level: 7 })).toBe(7);
    expect(lim({ renown: 3500, level: 7 })).toBe(8);
    expect(lim({ renown: 3500, level: 10 })).toBe(9);
    expect(lim({ renown: 7000, level: 10 })).toBe(10);
  });
  it('the top is 12 with Roomy tavern, and the kill switch gives the old level rule back', () => {
    expect(lim({ renown: 12000, level: 30, bonuses: { seatsPlus: 2 } })).toBe(12);
    expect(rampGuestLimit({ seen: {}, renown: 0, level: 5 }, false)).toBe(6); // level + 1, as before
    expect(GUEST_RAMP_ENABLED).toBe(true);
  });
  it('a high level with little renown stays calm; an old tavern past the learning renown is never in the first phase', () => {
    expect(lim({ renown: 30, level: 6 })).toBe(3);
    expect(lim({ n: 0, renown: FIRST_GUESTS_RENOWN })).toBe(3);
  });
});

describe('guest ramp: interval, groups, breather', () => {
  it('the interval base is 45 / 57 / 46.5 / 49 s by rank (rank 0 brings one guest at a time, rank 1 pairs); groups: alone, pair, three, four', () => {
    expect([0, 150, 600, 5000].map((r) => rampIntervalBase(r))).toEqual([45_000, 57_000, 46_500, 49_000]);
    expect([0, 150, 600, 1500].map((r) => rampGroupMax(r))).toEqual([1, 2, 3, 4]);
    expect(rampGroupMax(600, true)).toBe(1);
    expect(rampGroupMax(0, false, false)).toBe(Infinity);
  });
  it('the breather allows 1 / 2 / 3 open guests by rank (one more at night), none from rank 3', () => {
    const o = (renown: number, n = 3, night = false) => rampOpenMax({ seen: served(n), renown }, night);
    expect([o(30), o(150), o(600), o(1500)]).toEqual([GUEST_OPEN_MAX[0], GUEST_OPEN_MAX[1], GUEST_OPEN_MAX[2], Infinity]);
    expect(o(0, 0)).toBe(1);
    expect(o(30, 3, true)).toBe(2);
    expect(rampAwayMax(AWAY_ORDERS_MAX, { seen: served(3), renown: 30 })).toBe(1);
    expect(rampAwayMax(AWAY_ORDERS_MAX, { seen: served(3), renown: 1500 })).toBe(AWAY_ORDERS_MAX);
  });
  it('only guests who still need the player count as open (eating, leaving and refused ones do not)', () => {
    expect(openGuests([{ phase: 'eat' }, { phase: 'leave' }, { phase: 'no_menu' }, { phase: 'order' }, { phase: 'settle' }, { phase: 'enter' }])).toBe(3);
  });
  it('the bell rings from rank 1 only', () => {
    expect([bellKnown({ renown: 0 }), bellKnown({ renown: 149 }), bellKnown({ renown: 150 })]).toEqual([false, false, true]);
    expect(bellKnown({ renown: 0 }, false)).toBe(true);
  });
});

describe('guest ramp in the tavern', () => {
  it('first phase: never more than one open guest, however long it runs; no group bigger than one', () => {
    let s = withLongTable(withAle());
    s = { ...s, tavern: { ...s.tavern, nextGuestInMs: 0 } };
    const rng = seededRng(3);
    let peak = 0;
    for (let t = SHOP_TICK_MS; t < 6 * MIN; t += SHOP_TICK_MS) {
      s = stepTavern(s, world(s), SHOP_TICK_MS, rng, t).state;
      peak = Math.max(peak, s.tavern.guests.length);
    }
    expect(peak).toBe(1);
  });
  it('the breather: at rank 1 a third guest never comes while two have not started eating; the clock waits at 0 and restarts at the lead time', () => {
    let s = withRenown(withLongTable(withAle()), 150);
    s = { ...s, player: { ...s.player, level: 4 } }; // limit 4: only the breather (2 open) holds
    s = { ...s, tavern: { ...s.tavern, nextGuestInMs: 0 } };
    const rng = seededRng(9);
    let maxOpen = 0;
    let waitedAtZero = false;
    for (let t = SHOP_TICK_MS; t < 3 * MIN; t += SHOP_TICK_MS) {
      s = stepTavern(s, world(s), SHOP_TICK_MS, rng, t).state;
      maxOpen = Math.max(maxOpen, openGuests(s.tavern.guests));
      if (openGuests(s.tavern.guests) >= 2 && s.tavern.nextGuestInMs === 0) waitedAtZero = true;
    }
    expect(maxOpen).toBeLessThanOrEqual(2);
    expect(waitedAtZero).toBe(true);
    // Room frees up: the next guest takes GUEST_LEAD_MS, not zero.
    const free = { ...s, tavern: { ...s.tavern, guests: [], nextGuestInMs: 0 } };
    const next = stepTavern(free, world(free), SHOP_TICK_MS, seededRng(1), 10 * MIN).state;
    expect(next.tavern.guests).toHaveLength(0);
    expect(next.tavern.nextGuestInMs).toBe(GUEST_LEAD_MS);
  });
  it('a new group starts GUEST_APPROACH_PX outside the door and walks in: nobody stands still outside', () => {
    let s = withRenown(withLongTable(withAle()), 600);
    s = { ...s, tavern: { ...s.tavern, nextGuestInMs: 0 } };
    const rng = seededRng(5);
    let seen = false;
    for (let t = SHOP_TICK_MS; t < 3 * MIN; t += SHOP_TICK_MS) {
      const before = new Set(s.tavern.guests.map((g) => g.id));
      s = stepTavern(s, world(s), SHOP_TICK_MS, rng, t).state;
      const w = world(s);
      for (const g of s.tavern.guests) {
        if (isOutside(w.room, g) && g.phase === 'enter') expect(g.path.length).toBeGreaterThan(0);
        if (!before.has(g.id)) {
          seen = true;
          expect(isOutside(w.room, g)).toBe(true);
          expect(g.y - waitOutside(w.room, 0).y).toBeGreaterThanOrEqual(GUEST_APPROACH_PX - 14); // it starts GUEST_APPROACH_PX below the door (one tick of walking at most)
        }
      }
    }
    expect(seen).toBe(true);
  });
  it('settleOnEnter: guests still walking up outside sit down at once, the clock gets the lead time', () => {
    let s = withRenown(withLongTable(withAle()), 600);
    s = { ...s, tavern: { ...s.tavern, nextGuestInMs: 0 } };
    const rng = seededRng(5);
    for (let t = SHOP_TICK_MS; s.tavern.guests.length === 0; t += SHOP_TICK_MS) s = stepTavern(s, world(s, false), SHOP_TICK_MS, rng, t).state;
    const w = world(s);
    expect(s.tavern.guests.some((g) => g.phase === 'enter' && isOutside(w.room, g))).toBe(true);
    const inside = settleOnEnter({ ...s, tavern: { ...s.tavern, nextGuestInMs: 1000 } }, w, seededRng(2));
    expect(inside.tavern.guests.every((g) => !isOutside(w.room, g))).toBe(true);
    expect(inside.tavern.guests.filter((g) => g.phase === 'settle').every((g) => g.seated && g.path.length === 0)).toBe(true);
    expect(inside.tavern.nextGuestInMs).toBe(GUEST_LEAD_MS);
    // Nothing to do when nobody is outside; and nothing with the kill switch off.
    expect(settleOnEnter(inside, w, seededRng(2))).toBe(inside);
    expect(settleOnEnter(s, { ...w, guestRamp: false }, seededRng(2))).toBe(s);
  });
  it('settleOnEnter never drops a walker: one without a seat takes a free seat, one who finds none walks on in', () => {
    let s = withRenown(withLongTable(withAle()), 600);
    s = { ...s, tavern: { ...s.tavern, nextGuestInMs: 0 } };
    const rng = seededRng(5);
    for (let t = SHOP_TICK_MS; s.tavern.guests.length === 0; t += SHOP_TICK_MS) s = stepTavern(s, world(s, false), SHOP_TICK_MS, rng, t).state;
    const w = world(s);
    const walker = s.tavern.guests.find((g) => g.phase === 'enter' && isOutside(w.room, g) && !g.barSpot)!;
    expect(walker).toBeDefined();
    const seatless = { ...s, tavern: { ...s.tavern, guests: s.tavern.guests.map((g) => (g.id === walker.id ? { ...g, seat: null } : g)) } };
    const sat = settleOnEnter(seatless, w, seededRng(2)).tavern.guests.find((g) => g.id === walker.id)!;
    expect(sat.seated).toBe(true);
    expect(sat.seat).not.toBeNull();
    expect(new Set(settleOnEnter(seatless, w, seededRng(2)).tavern.guests.flatMap((g) => (g.seat ? [`${g.seat.uid}:${g.seat.index}`] : []))).size)
      .toBe(settleOnEnter(seatless, w, seededRng(2)).tavern.guests.filter((g) => g.seat).length); // no two guests on one seat
    // No seats at all: the walker is kept and keeps walking in.
    const noSeats = { ...w, items: w.items.filter((i) => !s.tavern.guests.some((g) => g.seat?.uid === i.uid) && !/stool|chair|bench/.test(i.typeId)) };
    const kept = settleOnEnter(seatless, noSeats, seededRng(2)).tavern.guests.find((g) => g.id === walker.id);
    expect(kept).toBeDefined();
    expect(kept!.path.length).toBeGreaterThan(0);
  });
});

describe('guest ramp: the dawdler', () => {
  it('a guest with tolerance under 1.0 is a dawdler (never the very first guest of a new tavern); the wait is 6 to 10 s by id, no rng', () => {
    expect(isDawdler({ id: -5, tolerance: 0.9 }, 100, true)).toBe(true);
    expect(isDawdler({ id: -5, tolerance: 1.1 }, 100, true)).toBe(false);
    expect(isDawdler({ id: -1, tolerance: 0.9 }, 0, true)).toBe(false);
    expect(isDawdler({ id: -5, tolerance: 0.9 }, 100, false)).toBe(false);
    for (let id = -1; id > -200; id--) expect(dawdleMs(id)).toBeGreaterThanOrEqual(6000), expect(dawdleMs(id)).toBeLessThanOrEqual(10_000);
    expect(dawdleMs(-7)).toBe(dawdleMs(-7));
  });
  it('a dawdler sits, says the line, orders later, and ALWAYS orders (no refusal)', () => {
    let s = withRenown(withAle(), 150);
    const base = { ...s.tavern.guests };
    expect(base).toBeDefined();
    s = { ...s, tavern: { ...s.tavern, nextGuestInMs: 0 } };
    const rng = seededRng(11);
    const lines: string[] = [];
    let refused = 0;
    let orders = 0;
    for (let t = SHOP_TICK_MS; t < 30 * MIN; t += SHOP_TICK_MS) {
      const r = stepTavern(s, world(s), SHOP_TICK_MS, rng, t);
      s = r.state;
      for (const e of r.events) {
        if (e.t === 'refuse') refused++;
        if (e.t === 'order') orders++;
        if (e.t === 'say' && e.text.startsWith('Hm,')) lines.push(e.text);
      }
      // keep the tavern going: serve and clear
      s = { ...s, tavern: { ...s.tavern, guests: s.tavern.guests.filter((g) => g.phase !== 'order') } };
    }
    expect(refused).toBe(0);
    expect(orders).toBeGreaterThan(5);
    expect(lines.length).toBeGreaterThan(0);
  });
});

describe('guest ramp: the catch-up after a break', () => {
  it('first phase: one guest waits at most; at rank 1 two; at rank 3 up to AWAY_ORDERS_MAX', () => {
    const base = withLongTable(withAle());
    const arrived = (s: GameState) => catchUpTavern(s, world(s, false), 8 * 60 * MIN, seededRng(19));
    const first = arrived(withRenown(base, 0, 0));
    expect(openOrders(first.state.tavern).length).toBeLessThanOrEqual(1);
    const known = arrived({ ...withRenown(base, 150), player: { ...base.player, seen: served(3), level: 4 } });
    expect(openOrders(known.state.tavern).length).toBeLessThanOrEqual(2);
    const busy = arrived({ ...withRenown(base, 1500), player: { ...base.player, seen: served(3), level: 7 } });
    expect(openOrders(busy.state.tavern).length).toBeLessThanOrEqual(AWAY_ORDERS_MAX);
    expect(openOrders(busy.state.tavern).length).toBeGreaterThan(openOrders(first.state.tavern).length);
    expect(first.state.tavern.guests.every((g) => g.phase === 'order' && g.path.length === 0)).toBe(true);
  });
});

describe('guest ramp: the first ten minutes of a new tavern (a bot that serves 12 s after an order)', () => {
  it('two guests at most first, never more than 3 at once or 2 open orders, nobody stands still outside, and the room is not empty', () => {
    let s = withLongTable(withAle());
    const rng = seededRng(77);
    const servedAt = new Map<number, number>();
    let peak = 0;
    let peakOpen = 0;
    let standingOutside = 0;
    let firstPhasePeak = 0;
    let servedCount = 0;
    let busyTicks = 0;
    for (let t = SHOP_TICK_MS; t < 10 * MIN; t += SHOP_TICK_MS) {
      const r = stepTavern(s, world(s), SHOP_TICK_MS, rng, t);
      s = r.state;
      const w = world(s);
      peak = Math.max(peak, s.tavern.guests.length);
      peakOpen = Math.max(peakOpen, openOrders(s.tavern).length);
      if (servedCount < 3) firstPhasePeak = Math.max(firstPhasePeak, s.tavern.guests.length);
      if (s.tavern.guests.length > 0) busyTicks++;
      standingOutside += s.tavern.guests.filter((g) => g.phase === 'enter' && g.path.length === 0 && isOutside(w.room, g)).length;
      for (const g of openOrders(s.tavern)) {
        if (!servedAt.has(g.id)) servedAt.set(g.id, t);
        if (t - servedAt.get(g.id)! >= 12_000) {
          const x = { ...s, tavern: { ...s.tavern, guests: s.tavern.guests.map((o) => (o.id === g.id ? { ...o, phase: 'eat' as const, order: null, waitMs: 20_000 } : o)), renown: s.tavern.renown + 10 }, player: { ...s.player, seen: served(++servedCount) } };
          s = x;
        }
      }
      s = { ...s, tavern: { ...s.tavern, guests: s.tavern.guests.map((g) => (g.phase === 'eat' ? { ...g, waitMs: g.waitMs - SHOP_TICK_MS } : g)).map((g) => (g.phase === 'eat' && g.waitMs <= 0 ? { ...g, phase: 'leave' as const, seated: false, path: [] } : g)).filter((g) => !(g.phase === 'leave')) } };
    }
    expect(firstPhasePeak).toBe(2); // PACE 23 Dec: the second walks in while the first drinks
    expect(peakOpen).toBeLessThanOrEqual(2);
    expect(peak).toBeLessThanOrEqual(3);
    expect(standingOutside).toBe(0);
    expect(busyTicks).toBeGreaterThan(10 * MIN / SHOP_TICK_MS / 3);
    expect(servedCount).toBeGreaterThanOrEqual(4);

  });
});
