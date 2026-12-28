// IDEAS B4 REGULARS KNOW EACH OTHER (regularChat.ts): two served regulars here at once trade one line each by name. Words only.
import { describe, expect, it } from 'vitest';
import remarks from '../data/regularRemarks.json';
import { FIRST_GUESTS_PATIENT, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { stepTavern, type TavernEvent } from './guests.ts';
import { applyChange } from './ledger.ts';
import { callName, chatLines, regularChat } from './regularChat.ts';
import { REGULARS, regularKey } from './regulars.ts';
import { seededRng } from './rng.ts';
import type { Guest } from './tavern.ts';
import { refillTaps, tavernWorld, withAle, withLongTable } from './tavernTest.ts';

const g = (p: Partial<Guest> & { id: number }): Guest =>
  ({
    kind: 'browser',
    look: {} as Guest['look'],
    x: 200,
    y: 200,
    facing: 'down',
    path: [],
    speed: 72,
    phase: 'eat',
    groupId: p.id,
    seat: null,
    seated: true,
    tolerance: 1,
    waitMs: 60_000,
    order: { item: 'root_ale', price: 5, coins: 5 },
    patienceMs: 30_000,
    warned: false,
    talkInMs: 600_000,
    sipInMs: 600_000,
    reaction: null,
    ...p,
  }) as Guest;
const hob = (p: Partial<Guest> = {}) => g({ id: -1, regular: 'hob_wicket', ...p });
const gorran = (p: Partial<Guest> = {}) => g({ id: -2, regular: 'old_gorran', ...p });
const visits = (n: number) => () => n;

describe('B4 chat data and names', () => {
  it('every pair is an opener and a reply that fit a name tag with the longest call names', () => {
    const chats = (remarks as unknown as { chat: [string, string][] }).chat;
    expect(chats.length).toBeGreaterThanOrEqual(3);
    const longest = REGULARS.map((r) => r.name).reduce((a, b) => (callName(b).length > callName(a).length ? b : a));
    for (let i = 0; i < chats.length; i++) {
      expect(chats[i]).toHaveLength(2);
      const l = chatLines(longest, longest, i);
      expect(l.a.length).toBeLessThanOrEqual(80);
      expect(l.b.length).toBeLessThanOrEqual(80);
      expect(l.a + l.b).not.toContain('{');
    }
  });

  it('the winter lines fit too and are only said while snow lies', () => {
    const { chat, winterChat } = remarks as unknown as Record<string, [string, string][]>;
    const longest = REGULARS.map((r) => r.name).reduce((a, b) => (callName(b).length > callName(a).length ? b : a));
    const said = (winter: boolean): string[] => Array.from({ length: 40 }, (_, i) => chatLines(longest, longest, i, winter)).flatMap((l) => [l.a, l.b]);
    expect(said(true).every((t) => t.length <= 80 && !t.includes('{'))).toBe(true);
    expect(new Set(said(false)).size).toBe(chat!.length * 2);
    expect(new Set(said(true)).size).toBe((chat!.length + winterChat!.length) * 2);
  });

  it('calls a regular by the first name; Old keeps the next word', () => {
    expect(callName('Hob Wicket')).toBe('Hob');
    expect(callName('Old Gorran')).toBe('Old Gorran');
    expect(callName('Nell Brackwater')).toBe('Nell');
    expect(chatLines('Hob Wicket', 'Old Gorran', 0).a).toContain('Old Gorran');
    expect(chatLines('Hob Wicket', 'Old Gorran', 0).b).toContain('Hob');
  });
});

describe('B4 regularChat rule', () => {
  it('two seated, served regulars who have not chatted: the lower id opens, the other replies', () => {
    const c = regularChat([gorran(), hob()], visits(3))!;
    expect(c.aId).toBe(-2);
    expect(c.bId).toBe(-1);
    expect(c).toEqual({ aId: -2, bId: -1, ...chatLines('Old Gorran', 'Hob Wicket', 6) });
  });

  it('nothing with one regular, one still waiting, one walking, one who already chatted, or a busy room', () => {
    expect(regularChat([hob()], visits(3))).toBeNull();
    expect(regularChat([hob(), gorran({ phase: 'order' })], visits(3))).toBeNull();
    expect(regularChat([hob(), gorran({ seated: false })], visits(3))).toBeNull();
    expect(regularChat([hob(), gorran({ chatted: true })], visits(3))).toBeNull();
    expect(regularChat([hob(), g({ id: 1 })], visits(3))).toBeNull(); // an ordinary guest eating is no regular
    const busy = [g({ id: 2, phase: 'order' }), g({ id: 3, phase: 'order' })];
    expect(regularChat([hob(), gorran(), ...busy], visits(3))).toBeNull();
    // A bar guest waiting does not make the room busy.
    expect(regularChat([hob(), gorran(), g({ id: 2, phase: 'order' }), g({ id: 3, phase: 'order', kind2: 'bar' })], visits(3))).not.toBeNull();
  });
});

/** A save past the teaching serves, Hob and Gorran met before, root ale on the taps, a long table. */
function knownSave(): GameState {
  const s = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
  const seen = {
    ...s.player.seen,
    'served:root_ale': { count: FIRST_GUESTS_PATIENT, firstSeenAt: 0 },
    [regularKey('hob_wicket')]: { count: 3, firstSeenAt: 0 },
    [regularKey('old_gorran')]: { count: 2, firstSeenAt: 0 },
  };
  return { ...s, player: { ...s.player, staged: true, seen } };
}

describe('B4 in the live tavern', () => {
  it('two served regulars trade one line each, once per visit; words only; not while away', () => {
    const s0 = knownSave();
    const s: GameState = { ...s0, tavern: { ...s0.tavern, guests: [hob(), gorran()], nextGuestInMs: 600_000 } };
    const run = (st: GameState, regulars: boolean, here = true, at = SHOP_TICK_MS) => stepTavern(st, { ...tavernWorld(st, here), regulars }, SHOP_TICK_MS, seededRng(3), at);
    const r = run(s, true);
    const said = (r.events as TavernEvent[]).filter((e) => e.t === 'say');
    expect(said.map((e) => e.t === 'say' && e.guestId)).toEqual([-2, -1]);
    expect(said[0]!.t === 'say' && said[0]!.text).toContain('Hob');
    expect(r.state.tavern.guests.filter((x) => x.chatted).map((x) => x.id).sort((p, q) => p - q)).toEqual([-2, -1]);
    const r2 = run(r.state, true, true, 2 * SHOP_TICK_MS);
    expect((r2.events as TavernEvent[]).some((e) => e.t === 'say')).toBe(false);
    expect(r.state.player.wallet).toEqual(run(s, false).state.player.wallet);
    expect((run(s, false).events as TavernEvent[]).some((e) => e.t === 'say')).toBe(false);
    expect((run(s, true, false).events as TavernEvent[]).some((e) => e.t === 'say')).toBe(false);
  });
});
