import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createNewPlayer, OPENING_BEFORE_22DEC, footprintRect, guestLook, kitchenZone, tavernSeats, type Guest } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { GuestViews3d, tableMapSpot } from './guests3d.ts';

function starterTable() {
  const { items, rooms, tavern } = createNewPlayer(OPENING_BEFORE_22DEC);
  const room = rooms.find((r) => r.id === tavern.roomId)!;
  const table = items.find((i) => i.roomId === room.id && i.typeId === 'table')!;
  const seats = tavernSeats(items, room.id, kitchenZone(room)).filter((s) => s.tableUid === table.uid);
  const guest = (i: number): Guest => {
    const { x, y, facing, uid, index } = seats[i]!;
    return {
      id: -3 - i, groupId: -3, kind: 'chatty', look: guestLook(i + 3), x, y, facing, speed: 72,
      path: [], seat: { uid, index }, seated: true, phase: 'settle', waitMs: 5500, order: null,
      tolerance: 1, patienceMs: 90000, warned: false, talkInMs: 0, sipInMs: 0, reaction: null,
    };
  };
  return { room, items, table, a: guest(0), b: guest(1), other: { ...guest(2), groupId: -5 } };
}

describe('D15 map at the starter table', () => {
  it('leaves room for the candle and skips tables with decor, another guest or leftovers', () => {
    const { room, items, table, a, b, other } = starterTable();
    const spot = tableMapSpot([a, b], room, items, [])!;
    const r = footprintRect(table);
    expect(Math.hypot(spot.x - r.x - r.w / 2, spot.y - r.y - r.h / 2)).toBeCloseTo(U / 2);
    const decor = { ...table, uid: 999, typeId: 'shell_lamp', onItemUid: table.uid };
    expect(tableMapSpot([a, b], room, [...items, decor], [])).toBeNull();
    expect(tableMapSpot([a, b, other], room, items, [])).toBeNull();
    const { uid, index } = other.seat!;
    expect(tableMapSpot([a, b], room, items, [{
      id: 1, seatUid: uid, seatIndex: index, x: spot.x, y: spot.y, dish: 'root_ale', coins: 0, gems: 0,
    }])).toBeNull();
  });

  it('requires 700 ms left for both guests to start or resume, but lets a visible map finish', () => {
    const { room, items, a, b } = starterTable();
    const scene = new THREE.Scene();
    const views = new GuestViews3d(scene);
    views.mapSpot = (guests) => tableMapSpot(guests, room, items, []);
    const visible = () => scene.getObjectByName('table-map')?.visible ?? false;
    views.sync([{ ...a, waitMs: 699 }, b]);
    views.update(0.01, 0);
    views.update(0.01, 0.01);
    expect(visible()).toBe(false);
    views.sync([]);
    views.sync([a, { ...b, waitMs: 700 }]);
    views.update(0.01, 1);
    views.update(0.01, 1.01);
    expect(visible()).toBe(true);
    views.sync([a, { ...b, waitMs: 100 }]);
    views.update(0.01, 1.61);
    expect(visible()).toBe(true);
    views.react(b, 1, 'wave', 300);
    views.update(0.01, 1.62);
    views.update(0.01, 3.3);
    views.update(0.01, 3.31);
    expect(visible()).toBe(false);
    views.sync([]);
  });

  it('yields to a wave and an order, reuses the mesh and expires even without another sync', () => {
    const { room, items, a, b } = starterTable();
    const scene = new THREE.Scene();
    const views = new GuestViews3d(scene);
    views.winter = true;
    views.mapSpot = (guests) => tableMapSpot(guests, room, items, []);
    const sit = (time: number) => {
      views.sync([a, b]);
      views.update(0.01, time);
      views.update(0.01, time + 0.01);
    };
    sit(0);
    const map = scene.getObjectByName('table-map')!;
    expect(map.visible).toBe(true);
    views.react(a, 1, 'wave', 300);
    views.update(0.01, 0.1);
    expect(map.visible).toBe(false);
    views.update(0.01, 2);
    views.update(0.01, 2.01);
    expect(map.visible).toBe(true);
    views.sync([a, { ...b, phase: 'order', order: { item: 'root_ale', price: 9, coins: 9 } }]);
    expect(map.visible).toBe(false);
    views.sync([]);
    sit(4);
    expect(scene.getObjectByName('table-map')).toBe(map);
    expect(map.visible).toBe(true);
    views.update(0.01, 7.01);
    expect(map.visible).toBe(false);
    views.sync([]);
  });
});
