// D-TR1 WAITING BENCH + DOOR LINE: the pure line rules and the line in the guest step.
import { describe, expect, it } from 'vitest';
import { DOOR_LINE_BASE, DOOR_LINE_LIMIT_MS, DOOR_LINE_MAX, DOOR_LINE_PER_BENCH, DOOR_LINE_WAIT_RATE, SHOP_TICK_MS, WAITING_BENCH_ID } from './config.ts';
import { catalogPrice } from './economy.ts';
import { doorPoint, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { stepTavern, type TavernWorld } from './guests.ts';
import { kitchenZone } from './kitchen.ts';
import { cellAt, isCellFree } from './nav.ts';
import { npcGrid, guestZones } from './npcNav.ts';
import { lineCap, lineGivesUp, lineSpots, lineWaitStep, waitingBenches } from './queue.ts';
import { seededRng } from './rng.ts';
import { doorZoneRect, rectsOverlap } from './room.ts';
import { menuOffers, tavernSeats } from './tavern.ts';
import { startNight } from './tavernNight.ts';
import { tavernWorld, withAle, withItem } from './tavernTest.ts';

const BENCH_AT = { x: 144, y: 192 };
const withBench = (s: GameState, uid = 70, at = BENCH_AT): GameState => withItem(s, uid, WAITING_BENCH_ID, at.x, at.y);
const lineWorld = (s: GameState, extra: Partial<TavernWorld> = {}): TavernWorld => ({ ...tavernWorld(s), doorLine: true, ...extra });
const guestGrid = (s: GameState) => {
  const w = tavernWorld(s);
  return npcGrid(w.grid, guestZones(w.items, w.room));
};

describe('the waiting bench (data)', () => {
  it('is a common catalog piece for the tavern with 3 seats and small appeal', () => {
    const t = getFurnitureType(WAITING_BENCH_ID);
    expect(t).toMatchObject({ rank: 'common', inCatalog: true, placeIn: 'shop', sittable: true });
    expect(t.seats).toHaveLength(DOOR_LINE_PER_BENCH);
    expect(t.appeal).toBeGreaterThanOrEqual(1);
    expect(t.appeal).toBeLessThanOrEqual(2);
    expect(catalogPrice(WAITING_BENCH_ID)).toBe(t.baseValue * 3);
  });

  it('its seats are never table seats, even next to a table', () => {
    const s = withAle();
    const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    const before = tavernSeats(s.items, room.id, kitchenZone(room)).length;
    const table = s.items.find((i) => i.typeId === 'table')!;
    const next = withBench(s, 70, { x: table.x, y: table.y + 64 });
    expect(tavernSeats(next.items, room.id, kitchenZone(room))).toHaveLength(before);
  });
});

describe('line rules (queue.ts)', () => {
  it('the cap: the base, more per bench, never over the max', () => {
    const s = withAle();
    const id = s.tavern.roomId;
    expect(lineCap(s.items, id)).toBe(DOOR_LINE_BASE);
    expect(lineCap(withBench(s).items, id)).toBe(DOOR_LINE_BASE + DOOR_LINE_PER_BENCH);
    let many = s;
    for (let k = 0; k < 5; k++) many = withBench(many, 70 + k, { x: 144, y: 64 + k * 32 });
    expect(waitingBenches(many.items, id)).toHaveLength(5);
    expect(lineCap(many.items, id)).toBe(DOOR_LINE_MAX);
  });

  it('places without a bench: free cells near the door, outside the door zone, first nearest', () => {
    const s = withAle();
    const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    const g = guestGrid(s);
    const spots = lineSpots(s.items, room, g);
    expect(spots).toHaveLength(DOOR_LINE_BASE);
    const door = doorPoint(room);
    for (const p of spots) {
      const c = cellAt(g, p);
      expect(isCellFree(g, c.c, c.r)).toBe(true);
      expect(rectsOverlap({ x: c.c * g.cell, y: c.r * g.cell, w: g.cell, h: g.cell }, doorZoneRect(room))).toBe(false);
      expect(p.seated).toBe(false);
      expect(Math.hypot(p.x - door.x, p.y - door.y)).toBeLessThan(5 * g.cell);
    }
    expect(lineSpots(s.items, room, g)).toBe(spots); // cached
  });

  it('a bench gives its seats first, then the standing places', () => {
    const s = withBench(withAle());
    const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    const spots = lineSpots(s.items, room, guestGrid(s));
    expect(spots).toHaveLength(DOOR_LINE_BASE + DOOR_LINE_PER_BENCH);
    expect(spots.slice(0, 3).every((p) => p.seated && p.bench?.uid === 70)).toBe(true);
    expect(spots.slice(3).every((p) => !p.seated)).toBe(true);
  });

  it('line time runs slower and only with the player here; the limit ends it', () => {
    expect(lineWaitStep(0, 1000, true)).toBe(1000 * DOOR_LINE_WAIT_RATE);
    expect(lineWaitStep(500, 1000, false)).toBe(500);
    expect(lineGivesUp(DOOR_LINE_LIMIT_MS - 1)).toBe(false);
    expect(lineGivesUp(DOOR_LINE_LIMIT_MS)).toBe(true);
  });
});

/** Steps with guests arriving on every step (the arrival timer forced to 0) while `arrive` says so. */
function run(s: GameState, ms: number, w: (s: GameState) => TavernWorld, arrive: (t: number) => boolean, each?: (s: GameState, t: number) => void): GameState {
  const rng = seededRng(7);
  for (let t = SHOP_TICK_MS; t <= ms; t += SHOP_TICK_MS) {
    if (arrive(t)) s = { ...s, tavern: { ...s.tavern, nextGuestInMs: 0 } };
    s = stepTavern(s, w(s), SHOP_TICK_MS, rng, t).state;
    each?.(s, t);
  }
  return s;
}

describe('the door line in the guest step', () => {
  it('with every seat taken, newcomers wait in line (never more than the cap) instead of turning round', () => {
    const s0 = withAle();
    const room = s0.rooms.find((r) => r.id === s0.tavern.roomId)!;
    const all = tavernSeats(s0.items, room.id, kitchenZone(room)).map((k) => ({ uid: k.uid, index: k.index }));
    let most = 0;
    const s = run(s0, 20_000, (x) => lineWorld(x, { seatsTaken: all }), () => true, (x) => {
      most = Math.max(most, x.tavern.guests.filter((g) => g.phase === 'line').length);
    });
    expect(most).toBe(DOOR_LINE_BASE);
    const line = s.tavern.guests.filter((g) => g.phase === 'line');
    expect(line).toHaveLength(DOOR_LINE_BASE);
    // They stand on the line places.
    const spots = lineSpots(s.items, room, guestGrid(s)).map((p) => `${p.x},${p.y}`);
    for (const g of line) if (g.path.length === 0) expect(spots).toContain(`${g.x},${g.y}`);
  });

  it('without the line (or with the player away) nobody waits', () => {
    const s0 = withAle();
    const room = s0.rooms.find((r) => r.id === s0.tavern.roomId)!;
    const all = tavernSeats(s0.items, room.id, kitchenZone(room)).map((k) => ({ uid: k.uid, index: k.index }));
    const off = run(s0, 10_000, (x) => ({ ...tavernWorld(x), seatsTaken: all }), () => true);
    expect(off.tavern.guests.some((g) => g.phase === 'line')).toBe(false);
    const away = run(s0, 10_000, (x) => lineWorld(x, { seatsTaken: all, playerHere: false }), () => true);
    expect(away.tavern.guests.some((g) => g.phase === 'line')).toBe(false);
  });

  it('the first in line takes a seat that frees up, then orders as usual', () => {
    const s0 = withAle();
    const room = s0.rooms.find((r) => r.id === s0.tavern.roomId)!;
    const all = tavernSeats(s0.items, room.id, kitchenZone(room)).map((k) => ({ uid: k.uid, index: k.index }));
    let s = run(s0, 15_000, (x) => lineWorld(x, { seatsTaken: all }), () => true);
    const first = s.tavern.guests.find((g) => g.phase === 'line')!;
    expect(first).toBeDefined();
    // The player stands up: the seats are free again; nobody new comes (the timer is not forced).
    s = { ...s, tavern: { ...s.tavern, nextGuestInMs: 1e9 } };
    s = run(s, 20_000, (x) => lineWorld(x), () => false);
    const now = s.tavern.guests.find((g) => g.id === first.id)!;
    expect(now.seat).not.toBeNull();
    expect(['to_seat', 'settle', 'order', 'no_menu']).toContain(now.phase);
    expect(now.lineMs).toBeUndefined();
  });

  it('a guest who waits too long gives up, unhappy (the night card counts no seat), and the line pays nothing', () => {
    const s0 = withAle();
    const r = startNight(s0, 0, menuOffers(s0).length);
    if (!('state' in r)) throw new Error('refused');
    const room = s0.rooms.find((x) => x.id === s0.tavern.roomId)!;
    const all = tavernSeats(s0.items, room.id, kitchenZone(room)).map((k) => ({ uid: k.uid, index: k.index }));
    const gemsBefore = r.state.player.wallet.gems;
    const ledgerBefore = r.state.ledger.length;
    // Fill the line in 5 s, then no newcomers: they wait DOOR_LINE_LIMIT_MS / DOOR_LINE_WAIT_RATE of real time and leave.
    const s = run(r.state, 5_000 + DOOR_LINE_LIMIT_MS / DOOR_LINE_WAIT_RATE + 2_000, (x) => lineWorld(x, { seatsTaken: all }), (t) => t <= 5_000);
    expect(s.tavern.guests.some((g) => g.phase === 'line')).toBe(false);
    expect(s.tavern.night?.leftUnhappy?.seat ?? 0).toBeGreaterThanOrEqual(DOOR_LINE_BASE);
    expect(s.player.wallet.gems).toBe(gemsBefore);
    expect(s.ledger.length).toBe(ledgerBefore);
  });
});
