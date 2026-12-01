import { describe, expect, it } from 'vitest';
import { COMFORT_COSY, COMFORT_LOVELY, SHOP_TICK_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { catchUpTavern, stepTavern } from './guests.ts';
import { DEFAULT_NEW_PLAYER, createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { comfortLine, comfortTier, isWorkingPiece, seatComfort, seatGems } from './seatComfort.ts';
import { getFurnitureType } from './furniture.ts';
import { openOrders, pickSeats, seatKey, tavernSeats, type TavernSeat } from './tavern.ts';
import { tavernWorld, withAle, withItem, withLongTable } from './tavernTest.ts';
import { kitchenZone } from './kitchen.ts';

const MIN = 60_000;
const seatsOf = (s: GameState): TavernSeat[] => tavernSeats(s.items, s.tavern.roomId);
/** Two ember lamps (8 each) right above the legacy table: 8 + 4 = 12 = Cosy for both stools. */
const cosy = (s: GameState): GameState => withItem(withItem(s, 70, 'ember_lamp', 448, 192), 71, 'ember_lamp', 416, 192);

describe('K1 seat comfort (slice 2)', () => {
  it('tiers: Plain under 8, Cosy from 8, Lovely from 16; the build-mode line', () => {
    expect(comfortTier(COMFORT_COSY - 1)).toBe(0);
    expect(comfortTier(COMFORT_COSY)).toBe(1);
    expect(comfortTier(COMFORT_LOVELY)).toBe(2);
    expect(comfortLine(9)).toBe('Cosy: 9. Lovely at 16');
    expect(comfortLine(3)).toBe('Plain: 3. Cosy at 8');
    expect(comfortLine(20)).toBe('Lovely: 20.');
  });

  it('working pieces never count: bar, register, taps, stove, barrel, keg rack, kitchen pieces, hatch', () => {
    for (const id of ['bar', 'counter', 'register', 'tap_stand', 'stove', 'brewing_barrel', 'keg_rack', 'prep_table', 'pantry', 'sink', 'serving_hatch']) expect(isWorkingPiece(getFurnitureType(id)), id).toBe(true);
    for (const id of ['lamp', 'ember_lamp', 'banner', 'shop_rug', 'gilded_chair']) expect(isWorkingPiece(getFurnitureType(id)), id).toBe(false);
  });

  it('every seat of a NEW game is Plain (the start tavern gives nothing free)', () => {
    for (const shopShape of ['square_shop', 'long', 'l_shape', 'plus', 'wide_hall']) {
      const s = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape }, 0);
      const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
      const seats = tavernSeats(s.items, room.id, kitchenZone(room));
      expect(seats.length, shopShape).toBeGreaterThan(0);
      for (const seat of seats) expect(seatGems(s.items, room.id, seat), `${shopShape} ${seatKey(seat)}`).toBe(0);
    }
  });

  it('decor within 3 cells counts, copies half, farther decor and the own table do not', () => {
    const s = withAle();
    const [seat] = seatsOf(s);
    expect(seatComfort(s.items, s.tavern.roomId, seat!)).toBe(0);
    const one = withItem(s, 70, 'ember_lamp', 448, 192);
    expect(seatComfort(one.items, s.tavern.roomId, seat!)).toBe(8);
    expect(seatComfort(cosy(s).items, s.tavern.roomId, seat!)).toBe(12);
    // A different piece instead of a copy counts in full.
    const mixed = withItem(one, 71, 'lollipop_lamp', 416, 192);
    expect(seatComfort(mixed.items, s.tavern.roomId, seat!)).toBe(15);
    // Far away (more than 3 cells): nothing.
    const far = withItem(s, 72, 'ember_lamp', 448, 32);
    expect(seatComfort(far.items, s.tavern.roomId, seat!)).toBe(0);
  });

  it('pickSeats: with comfort the group takes the comfiest table about half the time; equal comfort = the old pick, same rng use', () => {
    const s = withLongTable(cosy(withAle()));
    const free = seatsOf(s);
    const gems = (k: TavernSeat): number => seatGems(s.items, s.tavern.roomId, k);
    const comfy = new Set(free.filter((k) => gems(k) > 0).map((k) => k.tableUid));
    expect(comfy.size).toBe(1);
    let best = 0;
    for (let i = 0; i < 400; i++) if (comfy.has(pickSeats(free, 1, seededRng(i), gems)![0]!.tableUid)) best++;
    // 50% prefer + half of the other 50% by the random pick = about 75%.
    expect(best / 400).toBeGreaterThan(0.65);
    expect(best / 400).toBeLessThan(0.85);
    // No difference in comfort: exactly the old pick.
    for (let i = 0; i < 20; i++) expect(pickSeats(free, 2, seededRng(i), () => 0)).toEqual(pickSeats(free, 2, seededRng(i)));
  });

  it('stepTavern: a guest on a Cosy seat pays +1 on a 9-gem ale (the fifth cap), in the order and in the coins', () => {
    let s = cosy(withAle());
    const rng = seededRng(4);
    for (let t = SHOP_TICK_MS; t < 3 * MIN && openOrders(s.tavern).length === 0; t += SHOP_TICK_MS) s = stepTavern(s, tavernWorld(s), SHOP_TICK_MS, rng, t).state;
    const [g] = openOrders(s.tavern);
    expect(g?.order).toEqual({ item: 'root_ale', price: 9, coins: 10, extra: { menu: 0, seat: 1 }, renown: 2 });
  });

  it('catchUpTavern: the same bonus for the guests who sat down while the game was closed', () => {
    const s0 = cosy(withAle());
    const r = catchUpTavern(s0, tavernWorld(s0, false), 6 * 60 * MIN, seededRng(19));
    expect(r.arrived).toBeGreaterThan(0);
    for (const g of r.state.tavern.guests) expect(g.order).toEqual({ item: 'root_ale', price: 9, coins: 10, extra: { menu: 0, seat: 1 }, renown: 2 });
  });
});
