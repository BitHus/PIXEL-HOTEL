import { describe, expect, it } from 'vitest';
import { SHOP_TICK_MS } from './config.ts';
import { catchUpTavern, stepTavern, type TavernEvent } from './guests.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { canServeSoon } from './serveReady.ts';
import { setTavernOpen } from './tavern.ts';
import { legacyStart, runTavern, tavernWorld, withAle } from './tavernTest.ts';
import type { GameState } from './gameState.ts';

const MIN = 60_000;

/** The legacy tavern with nothing at all: no mugs on the taps, no plates, nothing brewing or cooking. */
function bare(): GameState {
  const s = legacyStart();
  return { ...s, tavern: { ...s.tavern, taps: [], stash: [], brews: [], cooks: [] } };
}

describe('NOTHING TO SERVE, NOBODY COMES (owner 4 Dec)', () => {
  it('canServeSoon: a mug on a tap, or a brew / cook of something on the menu', () => {
    expect(canServeSoon(bare())).toBe(false);
    expect(canServeSoon(withAle())).toBe(true);
    // A brew of a drink on the menu counts (drinks are on by default); switched off it does not.
    const brewing = { ...bare(), tavern: { ...bare().tavern, brews: [{ barrelUid: 6, drink: 'root_ale' as const, readyAt: 5 * MIN }] } };
    expect(canServeSoon(brewing)).toBe(true);
    expect(canServeSoon({ ...brewing, tavern: { ...brewing.tavern, menu: { root_ale: { on: false, price: 9 } } } })).toBe(false);
    // A dish cooking counts only while it is on the menu (dishes are off by default).
    const cooking = { ...bare(), tavern: { ...bare().tavern, cooks: [{ stoveUid: 7, food: 'roasted_turnip' as const, qty: 2, readyAt: 2 * MIN }] } };
    expect(canServeSoon(cooking)).toBe(false);
    expect(canServeSoon({ ...cooking, tavern: { ...cooking.tavern, menu: { roasted_turnip: { on: true, price: 6 } } } })).toBe(true);
  });

  it('every mug spoken for by an open order counts as nothing to serve', () => {
    const s = runTavern(withAle(), 0, 10 * MIN, seededRng(4), true);
    const open = s.tavern.guests.filter((g) => g.phase === 'order').length;
    const mugs = s.tavern.taps.reduce((n, t) => n + t.mugs, 0);
    expect(canServeSoon(s)).toBe(mugs > open);
  });

  it('nobody comes while nothing can be served; the clock waits at 0 and the hint fires once', () => {
    let s = bare();
    const events: TavernEvent[] = [];
    s = runTavern(s, 0, 10 * MIN, seededRng(1), true, (st, ev) => {
      events.push(...ev);
      return st;
    });
    expect(s.tavern.guests).toHaveLength(0);
    expect(s.tavern.nextGuestInMs).toBe(0);
    expect(events.filter((e) => e.t === 'quiet')).toHaveLength(1);
  });

  it('restocking brings ONE group at once, not a backlog burst', () => {
    const s0 = runTavern(bare(), 0, 30 * MIN, seededRng(2), true);
    expect(s0.tavern.guests).toHaveLength(0);
    const ale = withAle();
    const restocked = { ...s0, player: ale.player, tavern: { ...s0.tavern, taps: ale.tavern.taps } };
    const r = stepTavern(restocked, tavernWorld(restocked), SHOP_TICK_MS, seededRng(2), 30 * MIN + SHOP_TICK_MS);
    const n = r.state.tavern.guests.length;
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(3);
    expect(new Set(r.state.tavern.guests.map((g) => g.groupId)).size).toBe(1);
    expect(r.state.tavern.nextGuestInMs).toBeGreaterThan(0);
  });

  it('guests already inside stay when the taps run dry', () => {
    const s = runTavern(withAle(), 0, 5 * MIN, seededRng(7), true);
    const inside = s.tavern.guests.length;
    expect(inside).toBeGreaterThan(0);
    const dry = { ...s, tavern: { ...s.tavern, taps: [] } };
    const r = stepTavern(dry, tavernWorld(dry), SHOP_TICK_MS, seededRng(7), 5 * MIN + SHOP_TICK_MS);
    expect(r.state.tavern.guests.length).toBe(inside);
  });

  it('no hint while away or with the sign closed', () => {
    const events: TavernEvent[] = [];
    runTavern(bare(), 0, 5 * MIN, seededRng(1), false, (st, ev) => {
      events.push(...ev);
      return st;
    });
    runTavern(setTavernOpen(bare(), false), 0, 5 * MIN, seededRng(1), true, (st, ev) => {
      events.push(...ev);
      return st;
    });
    expect(events.filter((e) => e.t === 'quiet')).toHaveLength(0);
  });

  it('the kill switch (waitForMenu false) brings back the old arrivals', () => {
    let s = bare();
    // GW-1: guests now come in one by one through the door's in-lane, so count everyone who came (not who happens to be inside at 5 min).
    let came = 0;
    for (let t = SHOP_TICK_MS; t <= 5 * MIN; t += SHOP_TICK_MS) {
      s = stepTavern(s, { ...tavernWorld(s), waitForMenu: false }, SHOP_TICK_MS, seededRng(t), t).state;
      came = Math.max(came, s.tavern.guests.length);
    }
    expect(came).toBeGreaterThan(0);
  });

  it('offline catch-up seats nobody when nothing can be ordered, and leaves the clock at 0', () => {
    const s = { ...bare(), tavern: { ...bare().tavern, updatedAt: 0 } };
    const r = catchUpTavern(s, tavernWorld(s, false), 4 * 60 * MIN, seededRng(5));
    expect(r.arrived).toBe(0);
    expect(r.state.tavern.guests).toHaveLength(0);
    expect(r.state.tavern.nextGuestInMs).toBe(0);
  });

  it('a new game can serve at once and its first guest comes (the guide step "serve the first drink")', () => {
    const s = createNewPlayer(undefined, 0);
    expect(canServeSoon(s)).toBe(true);
    const after = runTavern(s, 0, 3 * MIN, seededRng(3), true);
    // tavernWorld turns specials off; the real new game has 3+ seats and 7 root ale on a tap.
    expect(after.tavern.guests.length).toBeGreaterThan(0);
  });
});
