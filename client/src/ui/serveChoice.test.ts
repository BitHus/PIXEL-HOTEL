import { describe, expect, it } from 'vitest';
import { createNewPlayer, deliverOrder, guestsTrayCanServe, handOver, ordersStrip, pourOrder, requestServe, seededRng, type Guest } from '@pixel-hotel/shared';
import { serveChoice } from './serveChoice.ts';

function oneMug() {
  const state = createNewPlayer(undefined, 0);
  const guest = (id: number, patienceMs: number): Guest => ({
    id, kind: 'browser', look: state.look, x: 0, y: 0, facing: 'down', path: [], speed: 72,
    phase: 'order', groupId: id, seat: { uid: -id, index: 0 }, seated: true, tolerance: 2, waitMs: 0,
    order: { item: 'root_ale', price: 9, coins: 9 }, patienceMs, warned: false, talkInMs: 5000, sipInMs: 0, reaction: null,
  });
  const tam = guest(-1, 20000), bar = guest(-2, 1000), other = guest(-3, 30000);
  tam.regular = 'tam_rook';
  tam.order!.request = true;
  bar.kind2 = 'bar';
  bar.seat = null;
  bar.seated = false;
  bar.warned = true;
  state.tavern.guests = [tam, bar, other];
  state.tavern.tray = [{ item: 'root_ale' }];
  const labels = () => {
    const chips = ordersStrip(state.tavern);
    return state.tavern.guests.map(g => serveChoice(g, state.tavern.guests, chips, state.tavern.serveQueue));
  };
  return { state, tam, bar, other, labels };
}

describe('Choosing who gets an identical order', () => {
  it('distinguishes three tickets without assigning the mug to all three', () => {
    const { state, tam, bar, other, labels } = oneMug();
    state.tavern.serveQueue = [other.id];
    expect(labels()).toEqual([
      { who: 'Tam · Table', status: 'Request · Waiting', canRedirect: false },
      { who: 'Bar', status: 'Ready · Urgent', canRedirect: false },
      { who: 'Table', status: 'Queued', canRedirect: true },
    ]);
    expect(guestsTrayCanServe(state.tavern)).toEqual([tam.id, bar.id, other.id]);
  });
  it('shows no id for a missing name and drops the label when only one order is left', () => {
    const { tam, bar, other, labels } = oneMug();
    tam.regular = 'missing';
    expect(labels()[0]?.who).toBe('Table · Less time');
    bar.phase = 'leave';
    other.order!.item = 'potato_stew';
    expect(labels()).toEqual([null, null, null]);
  });
  it('does not disclose a hidden match until guessed', () => {
    const { tam, other, labels } = oneMug();
    other.order = null;
    tam.order!.riddle = { text: 'The usual', clues: [], answer: 'root_ale', seat: 0 };
    expect(labels()).toEqual([null, null, null]);
    tam.order!.riddle.guess = 'root_ale';
    expect(labels()[0]?.who).toBe('Tam · Table');
  });
  it('follows tray changes for matching dishes too', () => {
    const { state, tam, bar, other, labels } = oneMug();
    bar.phase = 'leave';
    tam.regular = 'hob_wicket';
    tam.order!.item = other.order!.item = 'potato_stew';
    expect(labels()[0]?.status).toBe('Request · Waiting');
    state.tavern.tray = [{ item: 'potato_stew' }];
    expect(labels()[0]).toEqual({ who: 'Hob · Table', status: 'Request · Ready', canRedirect: false });
    expect(labels()[2]?.status).toBe('Waiting');
  });
  it('distinguishes anonymous table orders by patience without inventing a difference for a tie', () => {
    const { state, tam, bar, other, labels } = oneMug();
    delete tam.regular;
    delete tam.order!.request;
    bar.phase = 'leave';
    tam.order!.item = other.order!.item = 'potato_stew';
    state.tavern.tray = [{ item: 'potato_stew' }, { item: 'potato_stew' }];
    expect(labels().map(c => c?.who)).toEqual(['Table · Less time', undefined, 'Table · More time']);
    state.tavern.guests.reverse();
    expect(labels().map(c => c?.who)).toEqual(['Table · More time', undefined, 'Table · Less time']);
    other.patienceMs = tam.patienceMs;
    expect(labels().map(c => c?.who)).toEqual(['Table', undefined, 'Table']);
  });
  it('compares two anonymous bar guests with each other, even when a table has less time', () => {
    const { tam, bar, other, labels } = oneMug();
    delete tam.regular;
    delete tam.order!.request;
    tam.patienceMs = 500;
    other.kind2 = 'bar';
    other.seat = null;
    other.seated = false;
    expect(labels().map(c => c?.who)).toEqual(['Table', 'Bar · Less time', 'Bar · More time']);
    other.patienceMs = bar.patienceMs;
    expect(labels().map(c => c?.who)).toEqual(['Table', 'Bar', 'Bar']);
    bar.phase = 'bar_drink';
    expect(labels().map(c => c?.who)).toEqual(['Table', undefined, 'Bar']);
  });
  it('does not redirect a queued drink when only another recipe is ready', () => {
    const { state, tam, other, labels } = oneMug();
    state.tavern.serveQueue = [tam.id];
    other.order!.item = 'potato_stew';
    state.tavern.tray = [{ item: 'potato_stew' }];
    expect(labels()[0]).toMatchObject({ status: 'Request · Queued', canRedirect: false });
  });
  it.each(['table', 'bar'] as const)('one real pour for A lets us choose the queued %s guest without losing the third ticket', where => {
    const { state, tam, bar, other } = oneMug();
    state.tavern.tray = [];
    state.tavern.taps = [{ standUid: state.items.find(i => i.typeId === 'tap_stand')!.uid, slot: 0, drink: 'root_ale', mugs: 3 }];
    let s = state;
    for (const id of [other.id, bar.id, tam.id]) s = requestServe(s, id)!;
    const choice = () => serveChoice(tam, s.tavern.guests, ordersStrip(s.tavern), s.tavern.serveQueue);
    expect(choice()).toMatchObject({ status: 'Request · Queued', canRedirect: false });
    const pour = pourOrder(s)!;
    expect(pour.guestId).toBe(other.id);
    s = pour.state;
    expect(s.tavern.serveQueue).toEqual([bar.id, tam.id]);
    expect(ordersStrip(s.tavern).filter(c => c.state === 'ready').map(c => c.guestId)).toEqual([bar.id]);
    expect(choice()).toMatchObject({ status: 'Request · Queued', canRedirect: true });
    const result = where === 'table' ? deliverOrder(s, seededRng(7), tam.id, 1000)! : handOver(s, seededRng(7), bar.id)!;
    s = result.state;
    expect(s.tavern.serveQueue).toEqual([where === 'table' ? bar.id : tam.id]);
    expect(s.tavern.guests.find(g => g.id === other.id)?.phase).toBe('order');
    expect(s.tavern.tray).toEqual([]);
    expect(s.tavern.taps[0]?.mugs).toBe(2);
    expect(s.player.seen['regular_req:tam_rook']?.count ?? 0).toBe(where === 'table' ? 1 : 0);
    if (where === 'bar') expect(choice()?.canRedirect).toBe(false);
  });
  it('handing the mug to the bar leaves the exact table request open and queued', () => {
    const { state, tam, bar } = oneMug();
    state.tavern.serveQueue = [tam.id, bar.id];
    const next = handOver(state, seededRng(7), bar.id)!.state;
    expect(next.tavern.tray).toEqual([]);
    expect(next.tavern.serveQueue).toEqual([tam.id]);
    expect(next.tavern.guests.find(g => g.id === tam.id)).toMatchObject({ phase: 'order', order: { item: 'root_ale', request: true } });
    expect(next.player.seen['regular_req:tam_rook']).toBeUndefined();
  });
  it('choosing Tam instead completes her request once and keeps the other two orders', () => {
    const { state, tam, bar, other } = oneMug();
    const next = deliverOrder(state, seededRng(7), tam.id, 1000)!.state;
    expect(next.tavern.tray).toEqual([]);
    expect(next.player.seen['regular_req:tam_rook']?.count).toBe(1);
    expect(ordersStrip(next.tavern).map(c => c.guestId)).toEqual([bar.id, other.id]);
    expect(deliverOrder(next, seededRng(7), tam.id, 2000)).toBeNull();
  });
});
