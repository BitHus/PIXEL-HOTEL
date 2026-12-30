import { expect, it } from 'vitest';
import { applyChange, createNewPlayer, OPENING_BEFORE_22DEC, POUR_FULL_MS, regularKey, requestKey, saveKey, seededRng, serveStops, toSaveText, type TavernClientEvent } from '@pixel-hotel/shared';
import { withStartTap } from '../../../shared/src/tavernTest.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { prepareInn } from './roomsApi.ts';
import { memoryStorage } from './saveStorage.ts';

const hob = 'hob_wicket';
const stew = 'potato_stew';
const visits = regularKey(hob);
const requests = requestKey(hob);

// On Sunday none of the stew regulars has evening priority. Guest -12 cycles back to Hob
// after Maudie and Brannoc (who likes hearty food). The seeds fix group sizes and seats.
// Close on the empty tap, so the first evening ends through the player's normal supply loop.
const sunday = Date.UTC(2026, 11, 20, 19);
const tick = 200;

async function closeAfterFirstVisit(api: LocalGameAPI, advance: () => void) {
  let firstId: number | undefined;
  let servedHob = false;
  let target: number | undefined;
  let pour = false;
  api.onTavern(e => {
    if (e.t === 'pour_ready') pour = true;
    if (e.t === 'served') {
      if (e.guestId === firstId && e.item === 'root_ale') servedHob = true;
      target = undefined;
    }
  });
  for (let elapsed = 0; elapsed < 450_000; elapsed += tick) {
    api.update();
    const t = api.state.tavern;
    if (pour) {
      pour = false;
      expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
      expect(await api.carryHeld(target!)).toBe(true);
    }
    for (const guest of t.guests) {
      if (guest.regular === hob) firstId = guest.id;
      if (target === undefined && guest.phase === 'order' && await api.serveGuest(guest.id)) target = guest.id;
    }
    if (!t.closed && !t.taps.some(tap => tap.mugs > 0)) await api.setTavernOpen(false);
    if (t.closed && !t.guests.length) break;
    advance();
  }
  expect(servedHob).toBe(true);
  expect(api.state.player.seen[visits]?.count).toBe(1);
  expect(api.state.tavern).toMatchObject({ closed: true, guests: [], tray: [], serveQueue: [] });
  return firstId;
}

async function serveReturningHob() {
  let now = sunday;
  const advance = () => { now += tick; };
  const open = async (text: string, seed: number) => {
    const { api } = LocalGameAPI.open(memoryStorage({ [saveKey()]: text }), () => now, seededRng(seed));
    prepareInn(api);
    api.guestRamp = false; // about a regular's return and payment, not the guest ramp
    await api.enterRoom(api.state.player.shopRoomId);
    return api;
  };
  // Only the ingredients are supplied. Both visits, all orders and the payout come from the game.
  const start = { ...withStartTap(createNewPlayer(OPENING_BEFORE_22DEC, now)), playerCreated: true };
  const stocked = applyChange(start, { reason: 'debug', materials: { potato: 2, turnip: 1 } }, now)!;
  const first = await open(toSaveText(stocked, now), 1);
  const firstId = await closeAfterFirstVisit(first, advance);
  const stove = first.state.items.find(i => i.typeId === 'stove')!;
  expect(await first.startCook(stove.uid, stew, 1)).toBe(true);
  const readyAt = first.state.tavern.cooks[0]!.readyAt;
  while (now < readyAt) {
    advance();
    first.update();
  }
  expect(await first.collectCook(stove.uid)).toMatchObject({ food: stew, qty: 2 });
  expect(await first.addToStash(stew)).toBe(2);
  await first.setMenuEntry(stew, { on: true });

  const api = await open(toSaveText(first.snapshot(), now), 7);
  const events: TavernClientEvent[] = [];
  api.onTavern(e => events.push(e));
  const balance = api.state.player.wallet.gems;
  const lastEntry = api.state.ledger.at(-1)!.id;
  const sales = () => api.state.ledger.filter(e => e.id > lastEntry && e.reason === 'tavern');
  const step = () => {
    advance();
    api.update();
  };
  const phases = new Set<string>();
  const until = now + 120_000;
  await api.setTavernOpen(true);
  while (now < until) {
    step();
    if ((now - until) % 5000 === 0) console.log('DBG', now - until, JSON.stringify(api.state.tavern.guests.map(g => [g.id, g.regular, g.phase, g.order?.item])));
    const guest = api.state.tavern.guests.find(g => g.regular === hob);
    if (!guest) continue;
    phases.add(guest.phase);
    if (guest.phase !== 'order') continue;
    expect(guest.id).not.toBe(firstId);
    expect(guest.order).toMatchObject({ item: stew, request: true });
    expect(api.state.player.seen[visits]?.count).toBe(2);
    expect(api.state.player.seen[requests]).toBeUndefined();
    expect([...phases]).toEqual(expect.arrayContaining(['enter', 'to_seat', 'settle']));
    const seat = guest.seat!;
    const spot = serveStops(api.state, guest.id)!.table;
    expect(await api.serveGuest(guest.id)).toBe(true);
    const current = () => api.state.tavern.guests.find(g => g.id === guest.id);
    while (now < until && current()?.phase === 'order') step();
    expect(current()?.phase).toBe('eat');
    expect(api.state.player.seen[requests]?.count).toBe(1);
    expect(api.state.tavern.stash.find(s => s.dish === stew)?.plates).toBe(1);
    return { api, events, balance, sales, step, current, guestId: guest.id, seat, spot };
  }
  throw Error('Hob did not return and order the stew');
}

it('counts the request at handover but does not pay while Hob is eating', async () => {
  const { api, events, balance, sales, current, step } = await serveReturningHob();
  expect(events.filter(e => e.t === 'served')).toHaveLength(1);
  let samples = 0;
  while (current()?.phase === 'eat' && samples < 90_000 / tick) {
    expect(events.some(e => e.t === 'coins' || e.t === 'collected')).toBe(false);
    expect(api.state.player.wallet.gems).toBe(balance);
    expect(sales()).toHaveLength(0);
    samples++;
    step();
  }
  expect(samples).toBeGreaterThan(1);
  expect(current()?.phase).not.toBe('eat');
});

it('banks exactly one payment at the seat Hob chose on his return', async () => {
  const { api, events, balance, sales, step, current, guestId, seat, spot } = await serveReturningHob();
  // Keep checking after collection until Hob has left, so a second payout on departure fails too.
  for (let elapsed = 0; elapsed < 120_000 && current(); elapsed += tick) step();
  expect(current()).toBeUndefined();
  expect(events.filter(e => e.t === 'served')).toMatchObject([{ guestId, item: stew, spot }]);
  const payments = events.filter(e => e.t === 'coins');
  expect(payments).toMatchObject([{
    guestId, mess: { dish: stew, seatUid: seat.uid, seatIndex: seat.index, ...spot },
  }]);
  const { id, gems, coins } = payments[0]!.mess;
  const award = coins + (gems ?? 0);
  expect(award).toBeGreaterThan(0);
  expect(events.filter(e => e.t === 'collected')).toMatchObject([
    { messId: id, spot, coins, gains: [{ itemId: 'gems', count: award }] },
  ]);
  expect(events.filter(e => e.t === 'cleared')).toMatchObject([{ messId: id, spot }]);
  expect(api.state.player.wallet.gems - balance).toBe(award);
  expect(sales()).toMatchObject([{ gemsDelta: award }]);
  expect(api.state.player.seen[requests]?.count).toBe(1);
  expect(api.state.tavern.stash.find(s => s.dish === stew)?.plates).toBe(1);
});
