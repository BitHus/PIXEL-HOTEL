import { describe, expect, it } from 'vitest';
import { RIDDLE_RENOWN, RIDDLES_ENABLED, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { deliverOrder, makeOrder, stepTavern } from './guests.ts';
import { grabAll, serveRoute } from './guestsBar.ts';
import { applyChange } from './ledger.ts';
import { renownFor } from './renown.ts';
import { fitsClues, isRiddleGuest, makeRiddle, riddleTip } from './riddle.ts';
import { guessRiddle, riddleChoices } from './riddleGuess.ts';
import { seededRng } from './rng.ts';
import { stashPieces, loadStash } from './stash.ts';
import { loadTap } from './taps.ts';
import { menuOffers, pourOrder, requestServe, setMenu, type Guest } from './tavern.ts';
import { tavernWorld, withAle, withHatch, withLongTable } from './tavernTest.ts';
import { guestsTrayCanServe, guestsWaitingFor, ordersStrip } from './tray.ts';

/** root ale + sweetmead on the taps, roasted turnip in the food stash and on the menu: three different things to order. */
function menuOf3(): GameState {
  let s = withHatch(withAle());
  s = applyChange(s, { reason: 'debug', materials: { sweetmead: 6, roasted_turnip: 6 } }, 0)!;
  const stand = s.items.find((i) => i.typeId === 'tap_stand')!;
  s = loadTap(s, stand.uid, 1, 'sweetmead', 6, 0)!;
  s = loadStash(s, stashPieces(s.items, s.tavern.roomId)[0]!.uid, 0, 'roasted_turnip', 6, 0)!;
  return setMenu(s, 'roasted_turnip', { on: true })!;
}

function guest(s: GameState, id: number, order: Guest['order']): Guest {
  return {
    id, kind: 'browser', look: s.look, x: 0, y: 0, facing: 'down', path: [], speed: 72, phase: 'order', groupId: id, seat: { uid: 3, index: 0 },
    seated: true, tolerance: 1, waitMs: 0, order, patienceMs: 60_000, warned: false, talkInMs: 5000, sipInMs: 0, reaction: null,
  };
}

/** A riddle guest (-1) whose wish is `wish`, plus a plain root ale guest (-2). */
function withRiddle(wish: string): GameState {
  const s = menuOf3();
  const offers = menuOffers(s);
  const o = offers.find((x) => x.id === wish)!;
  const riddle = makeRiddle(-1, o.id, offers.map((x) => x.id), 0)!;
  expect(riddle).not.toBeNull();
  const ale = offers.find((x) => x.id === 'root_ale')!;
  return { ...s, tavern: { ...s.tavern, guests: [guest(s, -1, { ...makeOrder(o, offers, 0), riddle }), guest(s, -2, makeOrder(ale, offers, 0))] } };
}

describe('guessing a riddle (2.13)', () => {
  it('a hidden answer cannot take the only prepared mug or justify a spare pour', () => {
    const s = withRiddle('root_ale');
    const poured = pourOrder(requestServe(s, -2)!)!;
    if (poured.empty) throw new Error('Expected a root ale');
    const ready = poured.state;
    expect(requestServe(ready, -2)).toBeNull();
    expect(deliverOrder(ready, seededRng(1), -1)).toBeNull();
    expect(serveRoute(ready.tavern.tray, ready.tavern.guests, { x: 0, y: 0 })).toEqual([-2]);
    const served = deliverOrder(ready, seededRng(1), -2)!;
    expect(served.state.tavern.tray).toEqual([]);
    expect(served.state.tavern.guests[0]!.phase).toBe('order');
  });

  it('one mug goes to the least patient matching guest after the riddle is answered', () => {
    const s = withRiddle('root_ale');
    const poured = pourOrder(requestServe(s, -2)!)!;
    if (poured.empty) throw new Error('Expected a root ale');
    const guessed = guessRiddle(poured.state, -1, 'root_ale', 0)!.state;
    const t = guessed.tavern;
    const guests = t.guests.map(g => g.id === -2 ? { ...g, patienceMs: 100 } : g);
    expect(ordersStrip({ ...t, guests })).toMatchObject([
      { guestId: -2, state: 'ready', urgent: true },
      { guestId: -1, state: 'waiting' },
    ]);
    expect(serveRoute(t.tray, guests, { x: 0, y: 0 })).toEqual([-2]);
    expect(requestServe(guessed, -1)).not.toBeNull();
  });

  it('an unguessed riddle is not queued, poured, pulsed or grabbed; its chip shows the words, never ready', () => {
    let s = withRiddle('root_ale');
    expect(requestServe(s, -1)).toBeNull();
    s = { ...s, tavern: { ...s.tavern, tray: [{ item: 'root_ale' as never }, { item: 'root_ale' as never }] } };
    expect(guestsTrayCanServe(s.tavern)).toEqual([-2]);
    expect(guestsWaitingFor(s.tavern, 'root_ale' as never)).toEqual([-2]);
    const chips = ordersStrip(s.tavern);
    const chip = chips.find((c) => c.guestId === -1)!;
    expect(chip.riddle).toBe(s.tavern.guests[0]!.order!.riddle!.text);
    expect(chip.state).toBe('waiting');
    expect(chips.find((c) => c.guestId === -2)!.riddle).toBeUndefined();
    const g = grabAll({ ...s, tavern: { ...s.tavern, tray: [] } });
    expect(g?.queued).toEqual([-2]);
    // The wish stays reserved: the taps keep a mug for it.
    expect(menuOffers(s).find((o) => o.id === 'root_ale')!.stock).toBe(4);
  });

  it('choices: what guests can order now, the own wish included', () => {
    const s = withRiddle('sweetmead');
    expect(riddleChoices(s, -1).sort()).toEqual(['roasted_turnip', 'root_ale', 'sweetmead']);
    expect(riddleChoices(s, -2)).toEqual([]);
    expect(riddleChoices(s, -9)).toEqual([]);
  });

  it('a hit: the normal order of that item + 25% tip + renown, then served like any order', () => {
    const s = withRiddle('sweetmead');
    const r = guessRiddle(s, -1, 'sweetmead', 0)!;
    expect(r.hit).toBe(true);
    const o = r.state.tavern.guests[0]!.order!;
    const plain = makeOrder(menuOffers(s).find((x) => x.id === 'sweetmead')!, menuOffers(s), 0);
    expect(r.tip).toBe(riddleTip(plain.price));
    expect(o.item).toBe('sweetmead');
    expect(o.coins).toBe(plain.coins + r.tip);
    expect(o.riddle).toMatchObject({ guess: 'sweetmead', hit: true, tip: r.tip });
    expect(renownFor(o, false) - renownFor(plain, false)).toBe(RIDDLE_RENOWN);
    // Now it is a normal order: queued, poured, delivered.
    const q = requestServe(r.state, -1)!;
    const p = pourOrder(q)!;
    expect(p.empty).toBe(false);
    if (p.empty) return;
    const d = deliverOrder(p.state, seededRng(1), -1)!;
    expect(d.item).toBe('sweetmead');
    expect(d.state.tavern.guests[0]!.phase).toBe('eat');
  });

  it('a miss: served at its normal price, no tip, no extra renown, nothing lost', () => {
    const s = withRiddle('sweetmead');
    const r = guessRiddle(s, -1, 'roasted_turnip', 0)!;
    expect(r.hit).toBe(false);
    expect(r.tip).toBe(0);
    const o = r.state.tavern.guests[0]!.order!;
    const plain = makeOrder(menuOffers(s).find((x) => x.id === 'roasted_turnip')!, menuOffers(s), 0);
    expect(o).toMatchObject({ item: 'roasted_turnip', price: plain.price, coins: plain.coins });
    expect(o.riddle).toMatchObject({ guess: 'roasted_turnip', hit: false });
    expect(r.state.tavern.guests[0]!.patienceMs).toBe(s.tavern.guests[0]!.patienceMs);
    expect(r.state.player.materials).toEqual(s.player.materials);
  });

  it('refused: no riddle, guessed already, not orderable', () => {
    const s = withRiddle('sweetmead');
    expect(guessRiddle(s, -2, 'root_ale', 0)).toBeNull();
    expect(guessRiddle(s, -1, 'glowcap_tonic', 0)).toBeNull();
    const once = guessRiddle(s, -1, 'root_ale', 0)!.state;
    expect(guessRiddle(once, -1, 'sweetmead', 0)).toBeNull();
  });

  it('a hit counts any item that fits every clue (the menu changed after the riddle)', () => {
    const s = withRiddle('roasted_turnip');
    const clues = s.tavern.guests[0]!.order!.riddle!.clues;
    expect(fitsClues('roasted_turnip', clues)).toBe(true);
    expect(guessRiddle(s, -1, 'roasted_turnip', 0)!.hit).toBe(true);
  });
});

describe('riddles in the running tavern', () => {
  it('only seated guests with a riddle id get one; the clues fit the wish; the rng and the orders are the same with riddles off', () => {
    expect(RIDDLES_ENABLED).toBe(true);
    expect(tavernWorld(menuOf3()).riddles).toBe(false); // older seeded tests step without them
    const run = (on: boolean) => {
      let s = withLongTable(menuOf3());
      const rng = seededRng(3);
      const orders: string[] = [];
      const riddles: Guest[] = [];
      for (let t = SHOP_TICK_MS; t <= 600_000; t += SHOP_TICK_MS) {
        const r = stepTavern(s, { ...tavernWorld(s), riddles: on }, SHOP_TICK_MS, rng, t);
        for (const e of r.events) if (e.t === 'order') orders.push(`${e.guestId}:${e.item}`);
        for (const g of r.state.tavern.guests) if (g.order?.riddle && !riddles.some((x) => x.id === g.id)) riddles.push(g);
        s = r.state;
      }
      return { orders, riddles, next: rng() };
    };
    const on = run(true);
    const off = run(false);
    expect(on.orders).toEqual(off.orders);
    expect(on.next).toBe(off.next);
    expect(off.riddles).toHaveLength(0);
    expect(on.riddles.length).toBeGreaterThan(0);
    for (const g of on.riddles) {
      expect(isRiddleGuest(g.id)).toBe(true);
      expect(g.kind2).not.toBe('bar');
      expect(g.order!.riddle!.answer).toBe(g.order!.item);
      expect(fitsClues(g.order!.item, g.order!.riddle!.clues)).toBe(true);
    }
  });
});
