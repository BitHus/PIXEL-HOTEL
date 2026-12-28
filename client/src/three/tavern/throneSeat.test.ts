import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { FURNITURE_TYPES, type FurnitureItem, type Guest } from '@pixel-hotel/shared';
import { furnitureModel } from '../models.ts';
import { loadPlaygroundFurniture } from '../models/playgroundFurniture.ts';
import { DEFAULT_SEAT_Y } from '../people/blocky/seatDefaults.ts';
import { SQUISH_S } from '../room/interactiveFx.ts';
import { lightPoolPlan, TABLE_POOL, THRONE_POOL } from '../room/shell/lightPoolPlan.ts';
import { seatHeight } from './guestPose.ts';
import { isThrone, throneDip, throneWatchers } from './throneSeat.ts';

/** The seat's top on the model itself: the second highest of five rays round the sitter's spot (a button, or the gap between two boards, is no seat). */
function cushion(id: string): number[] {
  const t = FURNITURE_TYPES.find((f) => f.id === id)!;
  const root = furnitureModel(id, t.w, t.d);
  root.updateMatrixWorld(true);
  return t.seats.filter((s) => s.pose === 'sit').map((s) => {
    const [x, z] = [s.dx / 32, (t.d / 2 + s.dy) / 32];
    const ys = [[0, 0], [0.1, 0], [-0.1, 0], [0, 0.1], [0, 0.15]].map(([dx, dz]) => {
      // From just over the lap: a canopy or a crest above the head is no seat.
      const hit = new THREE.Raycaster(new THREE.Vector3(x + dx!, 1.05, z + dz!), new THREE.Vector3(0, -1, 0)).intersectObject(root, true)[0];
      return hit?.point.y ?? 0;
    });
    return ys.sort((a, b) => a - b)[3]!;
  });
}

describe('seat heights', () => {
  beforeAll(() => loadPlaygroundFurniture());
  const seats = FURNITURE_TYPES.filter((t) => t.seats.some((s) => s.pose === 'sit')).map((t) => t.id);
  it.each(seats)('%s: the doll sits on the cushion, not in it', (id) => {
    for (const y of cushion(id)) expect(Math.abs(y - (seatHeight(id) ?? DEFAULT_SEAT_Y)), `top ${y.toFixed(3)}`).toBeLessThanOrEqual(0.05);
  });
});

describe('thrones', () => {
  it('only the legendary seats', () => {
    expect(['heartwood_throne', 'bone_throne', 'grand_jelly_throne', 'sunken_throne'].every(isThrone)).toBe(true);
    expect(['chair', 'lord_chair', 'table'].some(isThrone)).toBe(false);
  });
  it('the cushion gives, springs back and rests; nothing with less motion', () => {
    expect(throneDip(SQUISH_S * 0.15, false)).toBeGreaterThan(0.05);
    expect(throneDip(SQUISH_S * 0.15, false)).toBeLessThan(0.08);
    expect(throneDip(SQUISH_S, false)).toBeNull();
    expect(throneDip(0.1, true)).toBeNull();
  });
  it('the three nearest waiting guests look up, nobody who eats or stands', () => {
    const g = (id: number, x: number, o: Partial<Guest> = {}): Guest => ({ id, x, y: 0, seated: true, warned: false, phase: 'order', ...o }) as Guest;
    expect(throneWatchers([g(1, 90), g(2, 30), g(3, 60), g(4, 120), g(5, 10, { phase: 'eat' }), g(6, 20, { seated: false }), g(7, 900)], { x: 0, y: 0 })).toEqual([2, 3, 1]);
  });
});

describe('light pools', () => {
  const item = (uid: number, typeId: string, x: number, y: number): FurnitureItem => ({ uid, typeId, ownerId: 1, roomId: 1, x, y, facing: 'down', onItemUid: null });
  it('every table and throne has one; far tables keep their full light', () => {
    const pools = lightPoolPlan([...Array.from({ length: 7 }, (_, i) => item(i + 1, 'table', 100 + i * 128, 100)), item(20, 'bone_throne', 100, 400)], 1);
    expect(pools.filter((p) => p.s === TABLE_POOL)).toHaveLength(7);
    expect(pools.filter((p) => p.s === THRONE_POOL)).toHaveLength(1);
  });
  it('tables pushed together never light the floor more than one and a half table', () => {
    const pools = lightPoolPlan(Array.from({ length: 9 }, (_, i) => item(i + 1, 'long_table', 200 + (i % 3) * 128, 100 + Math.floor(i / 3) * 64)), 1);
    for (const at of pools) expect(pools.reduce((n, p) => n + p.s * Math.max(0, 1 - Math.hypot(p.x - at.x, p.z - at.z) / p.r), 0)).toBeLessThanOrEqual(TABLE_POOL * 1.5);
  });
});
