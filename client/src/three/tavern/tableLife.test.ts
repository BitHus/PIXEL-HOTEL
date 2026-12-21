import { describe, expect, it } from 'vitest';
import type { Guest } from '@pixel-hotel/shared';
import { hash01, inviteTable, joinsIn, LAUGH_S, ROUND_MIN, ROUND_SLOT_S, tableLife, TALK_SLOT_S, TOAST_S, TOAST_SLOT_S, TURN_MAX, turnToward } from './tableLife.ts';

const guest = (id: number, o: Partial<Guest> = {}): Guest =>
  ({ id, groupId: -1, x: 100, y: 100, facing: 'down', seated: true, path: [], phase: 'order', order: null, warned: false, ...o }) as unknown as Guest;
const drinker = (id: number, o: Partial<Guest> = {}): Guest => guest(id, { phase: 'eat', order: { item: 'root_ale' } as Guest['order'], ...o });
const diner = (id: number, o: Partial<Guest> = {}): Guest => guest(id, { phase: 'eat', order: { item: 'roasted_turnip' } as Guest['order'], ...o });

/** Every time step (s) over a span. */
const times = (from: number, to: number, step = 0.1): number[] => Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + i * step);

describe('tableLife', () => {
  it('lets the player toast the nearest served party without changing orders or joining another party', () => {
    const guests = [drinker(-7, { groupId: -7 }), drinker(-3, { x: 120 }), drinker(-4, { x: 160 }),
      drinker(-5, { x: 310, groupId: -5 }), drinker(-6, { x: 340, groupId: -5 }), diner(-8), guest(-9)];
    const before = structuredClone(guests);
    const invited = inviteTable(guests, {x: 100, y: 100}, 9, null);
    expect(invited).toEqual({startS: 9, ids: [-3, -4]});
    const life = tableLife(guests, 9.7, invited);
    expect(life.toasts.find(k => k.key === 'player:9')).toMatchObject({x: 140, y: 100, n: 2, round: false});
    expect(life.beats.get(-3)?.g).toBe('toast');
    expect(life.beats.get(-4)?.g).toBe('toast');
    expect(guests).toEqual(before);
  });

  it('stops at a new order or departure, rings once and leaves ordinary table life alone after the toast', () => {
    const a = drinker(-1), b = drinker(-2);
    const invited = inviteTable([a,b], a, 1, null);
    expect(invited).not.toBeNull();
    for (const t of [1, 1.65, 2.45]) expect(tableLife([a,b], t, invited).toasts.map(k => k.key)).toEqual(['player:1']);
    for (const rest of [[], [guest(-2)], [diner(-2)]]) expect(tableLife([a,...rest], 1.3, invited).toasts).toEqual([]);
    expect(tableLife([a,b], 3, invited)).toEqual(tableLife([a,b], 3));
    expect(inviteTable([a,b], a, 20, invited)).toBe(invited);
    expect(inviteTable([a,b], a, 21, invited)?.startS).toBe(21);
  });

  it('skips unrelated mugs, dishes, orders, bar stools, distant or upset guests', () => {
    const a = drinker(-1);
    const others = [drinker(-2, {groupId:-2}), diner(-3), guest(-4), drinker(-5, {kind2:'bar'}),
      drinker(-6, {x: 470}), drinker(-7, {warned:true})];
    expect(inviteTable([a,...others], a, 4, null)).toBeNull();
  });
  it('hash01 is stable and in 0..1', () => {
    expect(hash01(3, 4)).toBe(hash01(3, 4));
    for (let i = 0; i < 50; i++) {
      const h = hash01(i, i * 0.7);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });

  it('only calm seated table guests join in', () => {
    expect(joinsIn(guest(-1))).toBe(true);
    expect(joinsIn(guest(-1, { seated: false }))).toBe(false);
    expect(joinsIn(guest(-1, { warned: true }))).toBe(false);
    expect(joinsIn(guest(-1, { kind2: 'bar' }))).toBe(false);
    expect(joinsIn(guest(-1, { phase: 'leave' }))).toBe(false);
  });

  it('a lone guest has no beat', () => {
    for (const t of times(0, 60, 0.5)) expect(tableLife([guest(-1)], t).beats.size).toBe(0);
  });

  it('a pair talks: one tells, the other turns toward them; never both tell', () => {
    const a = guest(-1, { x: 100, y: 100, facing: 'right' });
    const b = guest(-2, { x: 164, y: 100, facing: 'left' });
    let talked = 0;
    for (const t of times(0, 60, 0.25)) {
      const { beats } = tableLife([a, b], t);
      const tellers = [...beats.values()].filter((x) => x.g === 'talk');
      expect(tellers.length).toBeLessThanOrEqual(1);
      if (tellers.length) talked++;
    }
    expect(talked).toBeGreaterThan(0);
  });

  it('turns are clamped and face the other guest', () => {
    const a = guest(-1, { x: 100, y: 100, facing: 'down' });
    // straight ahead = no turn; far to the side = clamped
    expect(turnToward(a, { x: 100, y: 200 })).toBeCloseTo(0);
    expect(turnToward(a, { x: 300, y: 100 })).toBe(TURN_MAX);
    expect(turnToward(a, { x: -300, y: 100 })).toBe(-TURN_MAX);
    expect(turnToward(a, { x: 100, y: 100 })).toBe(0);
  });

  it('a laugh comes only at the end of a talk slot', () => {
    const a = guest(-3, { groupId: -3 });
    const b = guest(-4, { groupId: -3, x: 132 });
    for (const t of times(0, 200, 0.1)) {
      const { beats } = tableLife([a, b], t);
      if ([...beats.values()].some((x) => x.g === 'laugh')) {
        const off = hash01(-3, 2.9) * TALK_SLOT_S;
        const into = (t + off) % TALK_SLOT_S;
        expect(into).toBeGreaterThan(TALK_SLOT_S - LAUGH_S - 1e-6);
      }
    }
  });

  it('two drinks up at a table clink sometimes, for TOAST_S at most, with one toast key per slot', () => {
    const a = drinker(-1, { groupId: -1 });
    const b = drinker(-2, { groupId: -1, x: 132 });
    const keys = new Set<string>();
    let run = 0;
    let longest = 0;
    for (const t of times(0, TOAST_SLOT_S * 20, 0.1)) {
      const life = tableLife([a, b], t);
      const both = life.beats.get(-1)?.g === 'toast' && life.beats.get(-2)?.g === 'toast';
      run = both ? run + 1 : 0;
      longest = Math.max(longest, run);
      for (const k of life.toasts) keys.add(k.key);
    }
    expect(keys.size).toBeGreaterThan(0);
    expect(longest * 0.1).toBeLessThanOrEqual(TOAST_S + 0.11);
  });

  it('a dish and a drink never clink (talk instead)', () => {
    const a = drinker(-1, { groupId: -1 });
    const b = diner(-2, { groupId: -1, x: 132 });
    for (const t of times(0, 120, 0.2)) expect(tableLife([a, b], t).toasts.length).toBe(0);
  });

  it(`the toast round: ${ROUND_MIN} drinks up across tables all go up together, and one who called out never joins`, () => {
    const gs = [drinker(-1, { groupId: -1 }), drinker(-2, { groupId: -2, x: 300 }), drinker(-3, { groupId: -3, x: 500 }), drinker(-4, { groupId: -4, x: 700, warned: true })];
    let rounds = 0;
    for (const t of times(0, ROUND_SLOT_S * 10, 0.2)) {
      const life = tableLife(gs, t);
      const r = life.toasts.find((x) => x.round);
      if (!r) continue;
      rounds++;
      expect(r.n).toBe(3);
      for (const id of [-1, -2, -3]) expect(life.beats.get(id)?.g).toBe('toast');
      expect(life.beats.has(-4)).toBe(false);
    }
    expect(rounds).toBeGreaterThan(0);
    // two drinks up across two tables = no round
    for (const t of times(0, ROUND_SLOT_S * 5, 0.2)) expect(tableLife(gs.slice(0, 2), t).toasts.some((x) => x.round)).toBe(false);
  });

  it('is deterministic', () => {
    const gs = [drinker(-1, { groupId: -1 }), guest(-2, { groupId: -1, x: 140 }), guest(-3, { groupId: -1, x: 120, y: 140 })];
    for (const t of [0.3, 5.1, 17.7, 41]) expect(tableLife(gs, t)).toEqual(tableLife(gs, t));
  });
});
