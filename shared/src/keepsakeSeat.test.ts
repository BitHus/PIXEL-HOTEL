// B13 KEEPSAKE SEAT: a regular sits by their own keepsake in your tavern and says so (keepsakeSeat.ts, guests.ts arrival + sit).
import { describe, expect, it } from 'vitest';
import { FIRST_GUESTS_PATIENT, KEEPSAKE_LINE_EVERY, KEEPSAKE_SEAT_RANGE_PX, SHOP_TICK_MS } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { stepTavern, type TavernEvent } from './guests.ts';
import { keepsakeSatKey, keepsakeSeat, keepsakeSitLine, placedKeepsake, seatByKeepsake } from './keepsakeSeat.ts';
import { applyChange } from './ledger.ts';
import { REGULARS, regularOf } from './regulars.ts';
import { seededRng } from './rng.ts';
import type { Guest } from './tavern.ts';
import { tavernSeats } from './tavern.ts';
import { refillTaps, serveAll, tavernWorld, tidy, withAle, withItem, withLongTable } from './tavernTest.ts';

const hob = regularOf('hob_wicket')!;
const item = (uid: number, typeId: string, x: number, y: number, roomId: number | null = 5) => ({ uid, typeId, roomId, x, y });
const seat = (uid: number, index: number, x: number, y: number) => ({ uid, index, x, y });

describe('B13 keepsake seat data', () => {
  it('every regular with a keepsake has two keepsake lines, short enough for a bubble, and the keepsake is a real piece', () => {
    const withKeepsake = REGULARS.filter((r) => r.keepsake);
    expect(withKeepsake.length).toBeGreaterThanOrEqual(10);
    for (const r of withKeepsake) {
      expect(r.keepsakeLines?.length, r.id).toBe(2);
      for (const l of r.keepsakeLines!) expect(l.length, l).toBeLessThanOrEqual(70);
      expect(getFurnitureType(r.keepsake!).placeIn).not.toBe('hotel');
    }
  });
});

describe('B13 keepsake seat rule', () => {
  it('placedKeepsake: only their own piece, only in this room, lowest uid first', () => {
    const items = [item(9, 'keepsake_flour_barrel', 0, 0, 6), item(7, 'keepsake_washing_basket', 0, 0), item(8, 'keepsake_flour_barrel', 10, 0), item(4, 'keepsake_flour_barrel', 20, 0)];
    expect(placedKeepsake(hob, items, 5)?.uid).toBe(4);
    expect(placedKeepsake(hob, items, 6)?.uid).toBe(9);
    expect(placedKeepsake(hob, items, 7)).toBeNull();
    expect(placedKeepsake({ ...hob, keepsake: undefined }, items, 5)).toBeNull();
  });

  it('keepsakeSeat: the nearest free seat in range, ties by uid then index; none out of range or without the piece', () => {
    const items = [item(1, 'keepsake_flour_barrel', 100, 100)];
    const far = seat(10, 0, 100 + KEEPSAKE_SEAT_RANGE_PX + 1, 100);
    const near = seat(11, 0, 140, 100);
    const nearer = seat(12, 1, 100, 132);
    expect(keepsakeSeat(hob, [far, near, nearer], items, 5)).toBe(nearer);
    expect(keepsakeSeat(hob, [far, near], items, 5)).toBe(near);
    expect(keepsakeSeat(hob, [far], items, 5)).toBeNull();
    expect(keepsakeSeat(hob, [near], [], 5)).toBeNull();
    const a = seat(20, 1, 132, 100);
    const b = seat(20, 0, 68, 100);
    expect(keepsakeSeat(hob, [a, b], items, 5)).toBe(b);
    expect(seatByKeepsake({ x: 100 + KEEPSAKE_SEAT_RANGE_PX, y: 100 }, { x: 100, y: 100 })).toBe(true);
  });

  it('keepsakeSitLine: the first time always (and marked), then every n-th visit, never without lines', () => {
    const first = keepsakeSitLine(hob, {}, 7, 50);
    expect(first.text).toBe(hob.keepsakeLines![0]);
    expect(first.seen[keepsakeSatKey('hob_wicket')]).toEqual({ count: 1, firstSeenAt: 50 });
    const seen = first.seen;
    expect(keepsakeSitLine(hob, seen, KEEPSAKE_LINE_EVERY + 1, 60)).toEqual({ text: null, seen });
    const later = keepsakeSitLine(hob, seen, KEEPSAKE_LINE_EVERY * 3, 60);
    expect(later.text).toBe(hob.keepsakeLines![3 % hob.keepsakeLines!.length]);
    expect(later.seen).toBe(seen);
    expect(keepsakeSitLine({ ...hob, keepsakeLines: undefined }, {}, 3, 0).text).toBeNull();
  });
});

/** A save past the teaching serves (Hob comes first, alone), root ale on the taps, a long table with three stools. */
function learnedSave(): GameState {
  const s = refillTaps(applyChange(withLongTable(withAle()), { reason: 'debug', materials: { root_ale: 400 } }, 0)!, 0);
  const seen = { ...s.player.seen, 'served:root_ale': { count: FIRST_GUESTS_PATIENT, firstSeenAt: 0 } };
  return { ...s, player: { ...s.player, staged: true, seen } };
}

/** Steps the tavern until Hob has sat down; his guest and every line he said. */
function hobSits(s: GameState, ms = 90_000): { state: GameState; hob: Guest | null; said: string[] } {
  const rng = seededRng(11);
  let id: number | null = null;
  const said: string[] = [];
  for (let t = SHOP_TICK_MS; t <= ms; t += SHOP_TICK_MS) {
    const r = stepTavern(s, { ...tavernWorld(s, true), regulars: true }, SHOP_TICK_MS, rng, t);
    s = r.state;
    const g = s.tavern.guests.find((o) => o.regular === 'hob_wicket');
    if (g && id === null) id = g.id;
    for (const e of r.events as TavernEvent[]) if (e.t === 'say' && e.guestId === id) said.push(e.text);
    if (g?.seated) return { state: s, hob: g, said };
    s = tidy(serveAll(refillTaps(s, t), rng), t);
  }
  return { state: s, hob: null, said };
}

describe('B13 in the live tavern', () => {
  it('Hob takes the free seat nearest his flour barrel and says his keepsake line the first time', () => {
    const plain = hobSits(learnedSave());
    expect(plain.hob).not.toBeNull();
    const base = learnedSave();
    const seats = tavernSeats(base.items, base.tavern.roomId);
    // Put the barrel next to a stool that is NOT the one he takes without it.
    const target = seats.find((k) => k.uid !== plain.hob!.seat!.uid && k.uid >= 51)!;
    const withBarrel = withItem(base, 90, 'keepsake_flour_barrel', target.x, target.y - 32);
    const r = hobSits(withBarrel);
    expect(r.hob!.seat!.uid).toBe(target.uid);
    expect(r.said).toContain(hob.keepsakeLines![0]);
    expect(r.state.player.seen[keepsakeSatKey('hob_wicket')]?.count).toBe(1);
    // Without the barrel nothing of this is said or marked.
    expect(plain.said).not.toContain(hob.keepsakeLines![0]);
    expect(plain.state.player.seen[keepsakeSatKey('hob_wicket')]).toBeUndefined();
  });

  it('the barrel in another room changes nothing', () => {
    const plain = hobSits(learnedSave());
    const base = learnedSave();
    const elsewhere: GameState = { ...base, items: [...base.items, { uid: 90, typeId: 'keepsake_flour_barrel', ownerId: 1, roomId: base.tavern.roomId + 99, x: 80, y: 224, facing: 'down', onItemUid: null }] };
    const r = hobSits(elsewhere);
    expect(r.hob!.seat).toEqual(plain.hob!.seat);
    expect(r.said).toEqual(plain.said);
  });
});
