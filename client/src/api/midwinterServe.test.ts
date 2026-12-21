import { expect, it } from 'vitest';
import {
  createNewPlayer, MIDWINTER_START_MS, MIDWINTER_STREAK_GAP_MS, MIDWINTER_TICKET, midwinterServeLine,
  type MaterialId,
} from '@pixel-hotel/shared';
import { eventsApi } from './eventsApi.ts';
import { ticketLine } from './midwinterServe.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

function shift(staged = false) {
  let at = MIDWINTER_START_MS + 1000;
  let state = createNewPlayer(undefined, 0);
  state.player.staged = staged;
  const h = { now: () => at } as LocalGameAPI;
  return {
    state: () => state,
    serve(item: MaterialId = 'roasted_turnip', gap = MIDWINTER_STREAK_GAP_MS) {
      at += gap;
      const r = eventsApi.served(h, state, item);
      state = r.state;
      return r.note && ticketLine(r.note, item);
    },
  };
}

it('keeps the original line for remote events without a count or an unconfirmed bonus', () => {
  const note = { tickets: 4, warm: null, need: 5 };
  expect(ticketLine(note, 'roasted_turnip')).toBe(midwinterServeLine(note));
  expect(ticketLine({ ...note, streakCount: 1 }, 'roasted_turnip')).toBe(midwinterServeLine(note));
  expect(ticketLine({ ...note, streakCount: 5, tickets: 0 }, 'roasted_turnip')).toBe('');
});

it('explains the paid bonus within the total, separate from the warm task and guest payment', () => {
  const s = shift();
  const wallet = { ...s.state().player.wallet };
  for (let i = 1; i < 5; i++) expect(s.serve()).toBe('+2 Midwinter tickets, warm serves ' + i + ' of 5.');
  expect(s.serve()).toBe('+4 Midwinter tickets: 2 extra for 5 quick serves in a row. Warm orders served: 5 of 5, done!');
  expect(s.state().player.materials[MIDWINTER_TICKET]).toBe(12);
  for (let i = 6; i < 10; i++) expect(s.serve()).toBe('+2 Midwinter tickets.');
  expect(s.serve()).toBe('+4 Midwinter tickets: 2 extra for 10 quick serves in a row.');
  expect(s.state().player.materials[MIDWINTER_TICKET]).toBe(24);
  expect(s.state().player.wallet).toEqual(wallet);
});

it('does not imply a streak when the fifth hot plate arrives just too late', () => {
  const s = shift();
  for (let i = 0; i < 4; i++) s.serve();
  expect(s.serve('roasted_turnip', MIDWINTER_STREAK_GAP_MS + 1)).toBe('+2 Midwinter tickets, warm serves 5 of 5, done!');
  expect(s.state().player.materials[MIDWINTER_TICKET]).toBe(10);
});

it('credits a plain drink on the fifth handoff and keeps the early land gate quiet', () => {
  const s = shift(), early = shift(true);
  for (let i = 0; i < 4; i++) s.serve();
  expect(s.serve('root_ale')).toBe('+3 Midwinter tickets: 2 extra for 5 quick serves in a row.');
  expect(s.serve()).toBe('+2 Midwinter tickets, warm serves 5 of 5, done!');
  for (let i = 0; i < 5; i++) expect(early.serve()).toBeUndefined();
  expect(early.state().player.materials[MIDWINTER_TICKET]).toBe(12);
});
