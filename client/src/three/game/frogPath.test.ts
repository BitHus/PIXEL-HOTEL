import { describe, expect, it } from 'vitest';
import {
  BUILD_CELL, createRoom, createNewPlayer, OPENING_BEFORE_22DEC, doorPoint, footprintRect, furnishInn, rectInsideFloor, rectsOverlap,
  roomBlockers, type FurnitureItem, type Room,
} from '@pixel-hotel/shared';
import { FROG_HOP_MAX, frogCrowds, hopPose, type XZ } from './guideFrog.ts';
import { createFrogNavigator, frogPath, FROG_RADIUS, type FrogRoute } from './frogPath.ts';

const room = () => createRoom(1, 'hotel', 1, 1, 'square');
const player = { x: 3, z: 6 }, target = { x: 14, z: 6 };
const piece = (typeId: string, x: number, z: number, facing: FurnitureItem['facing'] = 'down'): FurnitureItem => ({
  typeId, x: x * BUILD_CELL, y: z * BUILD_CELL, facing, uid: z * 100 + x * 2, roomId: 1, ownerId: 1, onItemUid: null,
});

// Independent of the path's expanded rectangles: sample the actual easing, including crouch and landing.
function checkTrip(r: Room, items: FurnitureItem[], trip: FrogRoute) {
  const occupied = roomBlockers(r, items);
  let a = trip.start;
  for (const b of [trip.start, ...trip.hops]) {
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThanOrEqual(FROG_HOP_MAX + 1e-8);
    for (let k = 0; k <= 20; k++) {
      const t = hopPose(k / 20).along;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const body = { x: (x - FROG_RADIUS) * BUILD_CELL, y: (z - FROG_RADIUS) * BUILD_CELL,
        w: FROG_RADIUS * 2 * BUILD_CELL, h: FROG_RADIUS * 2 * BUILD_CELL };
      expect(rectInsideFloor(r, body)).toBe(true);
      expect(occupied.some(o => rectsOverlap(o, body))).toBe(false);
    }
    a = b;
  }
  expect(a).toEqual(trip.seat);
}

describe('guide frog floor routes', () => {
  it('detours around a chair, a table and a rotated sofa with the whole lamp clear', () => {
    const r = room();
    const items = [piece('chair', 5.5, 6), piece('table', 8, 7), piece('sofa', 11.5, 8, 'left')];
    const nav = frogPath(r, items);
    const trip = nav.route(player, target)!;
    expect(trip.hops.length).toBeGreaterThan(0);
    expect(nav.clear(trip.start, trip.seat)).toBe(false);
    checkTrip(r, items, trip);
  });

  it('HUD 27 DEC: never sits on, in front of or behind you or the guest beside you, from any of eight views', () => {
    const me = { x: 8, z: 8 }, guest = { x: 9.5, z: 8 };
    const nav = frogPath(room(), []);
    for (let k = 0; k < 8; k++) {
      const cam = { x: Math.sin((k * Math.PI) / 4), z: Math.cos((k * Math.PI) / 4) };
      const crowded = (p: XZ): boolean => frogCrowds(p, me, cam) || frogCrowds(p, guest, cam);
      expect(crowded(nav.route(me, me, undefined, crowded)!.seat)).toBe(false);
    }
    // No free seat at all: the nearest one, as before.
    expect(nav.route(me, me, undefined, () => true)!.seat).toEqual(nav.route(me, me)!.seat);
  });

  it('rejects a short hop clipping a corner even though both endpoints fit', () => {
    const nav = frogPath(room(), [piece('table', 8, 7)]);
    const a = { x: 6, z: 5.4 }, b = { x: 6.4, z: 5 };
    expect(nav.clear(a, a)).toBe(true);
    expect(nav.clear(b, b)).toBe(true);
    expect(nav.clear(a, b)).toBe(false);
  });

  it('leaves the brewhouse through the hall instead of crossing the kitchen cutout', () => {
    const r = { ...createRoom(1, 'shop', 1, 1, 'square_shop'), planV: 1 as const }; // the kept brewhouse wing
    const nav = frogPath(r, []);
    const trip = nav.route({ x: 2, z: 2 }, { x: 14, z: 2 })!;
    expect(nav.clear(trip.start, trip.seat)).toBe(false);
    expect(trip.hops.some(p => p.z > 7)).toBe(true);
    checkTrip(r, [], trip);
  });

  it('leaves only as far as the nearest wall or chair allows', () => {
    const nav = frogPath(room(), []);
    expect(nav.leave({ x: 16.5, z: 6 }, target)).toEqual([]);
    expect(nav.leave({ x: 16, z: 6 }, target)).toHaveLength(1);
    expect(nav.leave({ x: 15, z: 6 }, target)).toHaveLength(2);
    expect(frogPath(room(), [piece('chair', 16.5, 6)]).leave({ x: 15, z: 6 }, target)).toEqual([]);
  });

  it('retains the current position when retargeted mid-jump', () => {
    const from = { x: 7.135, z: 4.35 };
    const trip = frogPath(room(), []).route(player, target, from)!;
    expect(trip.start).toEqual(from);
    checkTrip(room(), [], trip);
  });

  it('pops in safely beyond a sealed row and stays hidden at a completely filled target', () => {
    const items = Array.from({ length: 12 }, (_, k) => piece('chair', 8.5, k + 1));
    const trip = frogPath(room(), items).route(player, target)!;
    expect(trip.hops).toEqual([]);
    expect(trip.start.x).toBeGreaterThan(11);
    checkTrip(room(), items, trip);
    for (let x = 12.5; x < 16; x++) for (let z = 5; z <= 8; z++) items.push(piece('chair', x, z));
    expect(frogPath(room(), items).route(player, target)).toBeNull();
  });

  it('reuses equivalent maps and detects in-place moves, rotations and new blocks', () => {
    const r = room();
    const items = [piece('chair', 4.5, 4), piece('sofa', 8, 6)];
    const get = createFrogNavigator();
    const a = get(r, items);
    expect(get({ ...r }, [...items].reverse().map(i => ({ ...i })))).toBe(a);
    expect(get(r, [...items, piece('rug', 9, 6), { ...piece('chair', 6, 6), onItemUid: 5 }])).toBe(a);
    items[1]!.facing = 'left';
    const b = get(r, items);
    expect(b).not.toBe(a);
    items[0]!.x += BUILD_CELL;
    const c = get(r, items);
    expect(c).not.toBe(b);
    r.blocks['3,3'] = [{ id: 'stone', hits: 0, hitAt: 0 }];
    expect(get(r, items)).not.toBe(c);
    expect(get(r, items).clear({ x: 3.5, z: 3.5 }, player)).toBe(false);
  });

  it('checks the actual furnished inn from the entrance', () => {
    const s = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC), 0);
    const r = s.rooms.find(x => x.id === s.tavern.roomId)!;
    const { x, y } = doorPoint(r);
    const nav = frogPath(r, s.items);
    for (const type of ['register', 'tap_stand', 'brewing_barrel', 'stove', 'serving_hatch']) {
      const item = s.items.find(i => i.roomId === r.id && i.typeId === type)!;
      const rect = footprintRect(item);
      const goal = { x: (rect.x + rect.w / 2) / BUILD_CELL, z: (rect.y + rect.h / 2) / BUILD_CELL };
      const trip = nav.route({ x: x / BUILD_CELL, z: y / BUILD_CELL }, goal)!;
      expect(trip.hops.length, type).toBeGreaterThan(0);
      expect(Math.hypot(trip.seat.x - goal.x, trip.seat.z - goal.z)).toBeLessThanOrEqual(2.25);
      checkTrip(r, s.items, trip);
    }
  });
});
