import { describe, expect, it } from 'vitest';
import { CHEER_RING, PARTY_HOLD_MS, PARTY_REST_MS, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import type { CheerMark } from './houseCheer.ts';
import { houseFull, packedMarksView, seatedAtTables, stepPacked, type PackedStep } from './packedHouse.ts';
import type { Guest } from './tavern.ts';
import { withAle } from './tavernTest.ts';
import { addXp } from './levels.ts';
import { xpFor } from './xp.ts';

const seats = (n: number): { uid: number; index: number }[] => Array.from({ length: n }, (_, k) => ({ uid: 900 + Math.floor(k / 4), index: k % 4 }));
const sitting = (list: { uid: number; index: number }[], seated = true): Guest[] => list.map((s, k) => ({ id: -1 - k, seat: s, seated }) as unknown as Guest);
const withGuests = (s: GameState, guests: Guest[], cheer?: CheerMark[]): GameState => ({ ...s, tavern: { ...s.tavern, guests, ...(cheer ? { cheer } : {}) } });
const step = (s: GameState, p: Partial<PackedStep> & { seats: PackedStep['seats'] }) => stepPacked(s, { dtMs: SHOP_TICK_MS, at: 0, playerHere: true, ...p });

describe('D-TR15 packed house', () => {
  it('counts only seated guests on table seats', () => {
    const list = seats(4);
    expect(seatedAtTables(sitting(list), list)).toBe(4);
    expect(seatedAtTables(sitting(list, false), list)).toBe(0);
    expect(seatedAtTables(sitting(list), list.slice(0, 2))).toBe(2);
    expect(houseFull(2, 2)).toBe(false); // under PARTY_MIN_SEATS
    expect(houseFull(3, 3)).toBe(true);
  });

  it('nothing changes in an empty, quiet tavern (same state back)', () => {
    const s = withAle();
    const r = step(s, { seats: seats(3) });
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });

  it('4 and 8 seated earn their marks once, with the claim xp only (no gems, gold or items)', () => {
    const list = seats(10);
    const s = withGuests(withAle(), sitting(list.slice(0, 8)));
    const r = step(s, { seats: list });
    expect(r.events.filter((e) => e.t === 'packed_mark').map((e) => (e.t === 'packed_mark' ? e.id : ''))).toEqual(['packed_4', 'packed_8']);
    expect(r.state.player).toEqual(addXp(s.player, 2 * xpFor({ t: 'claim' })));
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.player.materials).toEqual(s.player.materials);
    expect(r.state.items).toEqual(s.items);
    expect(r.state.ledger).toEqual(s.ledger);
    expect(r.state.tavern.packed?.best).toBe(8);
    const again = step(r.state, { seats: list });
    expect(again.events.filter((e) => e.t === 'packed_mark')).toEqual([]);
  });

  it('a full house held PARTY_HOLD_MS throws a party (and the Full House mark), then rests PARTY_REST_MS', () => {
    const list = seats(3);
    let s = withGuests(withAle(), sitting(list));
    let parties = 0;
    let at = 0;
    for (; at <= PARTY_HOLD_MS + 2 * SHOP_TICK_MS; at += SHOP_TICK_MS) {
      const r = step(s, { seats: list, at });
      s = r.state;
      parties += r.events.filter((e) => e.t === 'party').length;
    }
    expect(parties).toBe(1);
    expect(s.tavern.packed?.marks).toContain('full_house');
    // Still full, but resting: no party before PARTY_REST_MS.
    for (let k = 0; k < PARTY_HOLD_MS / SHOP_TICK_MS + 5; k++, at += SHOP_TICK_MS) parties += step(s, { seats: list, at }).events.filter((e) => e.t === 'party').length;
    expect(parties).toBe(1);
  });

  it('the full clock resets when the player is away or a seat frees', () => {
    const list = seats(3);
    let s = withGuests(withAle(), sitting(list));
    s = step(s, { seats: list, dtMs: PARTY_HOLD_MS - 100 }).state;
    expect(s.tavern.packed?.fullMs).toBe(PARTY_HOLD_MS - 100);
    const away = step(s, { seats: list, playerHere: false });
    expect(away.state.tavern.packed?.fullMs).toBe(0);
    expect(away.events.some((e) => e.t === 'party')).toBe(false);
    const half = withGuests(s, sitting(list.slice(0, 2)));
    expect(step(half, { seats: list }).state.tavern.packed?.fullMs).toBe(0);
  });

  it('a party may come again once rested', () => {
    const list = seats(3);
    let s = withGuests(withAle(), sitting(list));
    s = step(s, { seats: list, dtMs: PARTY_HOLD_MS, at: 1000 }).state;
    expect(s.tavern.packed?.partyAt).toBe(1000);
    const r = step(s, { seats: list, dtMs: PARTY_HOLD_MS, at: 1000 + PARTY_REST_MS });
    expect(r.events.some((e) => e.t === 'party')).toBe(true);
    expect(r.events.some((e) => e.t === 'packed_mark')).toBe(false); // the mark is once
  });

  it('a full cheer gauge and a clean night earn their marks', () => {
    const s = withGuests(withAle(), [], Array(CHEER_RING).fill(2));
    const r = step(s, { seats: seats(3) });
    expect(r.state.tavern.packed?.marks).toEqual(['cheer_full']);
    const night = step(withAle(), { seats: seats(3), nightDone: { served: 6, unhappy: 0 } });
    expect(night.state.tavern.packed?.marks).toEqual(['clean_night']);
    expect(step(withAle(), { seats: seats(3), nightDone: { served: 6, unhappy: 1 } }).events).toEqual([]);
    expect(step(withAle(), { seats: seats(3), nightDone: { served: 2, unhappy: 0 } }).events).toEqual([]);
  });

  it('the marks view lists every mark with its earned flag', () => {
    const v = packedMarksView({ packed: { marks: ['packed_4'], best: 4, fullMs: 0 } });
    expect(v.find((m) => m.id === 'packed_4')?.earned).toBe(true);
    expect(v.filter((m) => m.earned).length).toBe(1);
  });
});
