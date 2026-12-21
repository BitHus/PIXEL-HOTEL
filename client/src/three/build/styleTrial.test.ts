import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyStyle, createNewPlayer, floorCellList, floorStyleAt, styleKey, type Room } from '@pixel-hotel/shared';
import { RoomView3d } from '../room/roomView.ts';
import * as world from '../world.ts';
import { canWearStyles, coveredCells, wearsTrial, wornRoom } from './styleTrial.ts';

const state = createNewPlayer(undefined, 0);
const tavern = state.rooms.find((r) => r.kind === 'shop')!;
const hotel = state.rooms.find((r) => r.kind === 'hotel')!;
const spots = floorCellList(hotel).slice(0, 3);
const painted: Room = { ...hotel, floorCells: Object.fromEntries(spots.map((s, i) => [`${s.c},${s.r}`, i === 1 ? 'wood_planks' : 'stone_tiles'])) };
const floor = { kind: 'floor', id: 'wood_planks' } as const;
const wall = { kind: 'wall', id: 'brick' } as const;

describe('wornRoom', () => {
  it('looks exactly like the bought style and never touches the stored room', () => {
    const before = structuredClone(painted);
    const owned = { ...state, rooms: [painted], player: { ...state.player, unlockedStyles: [styleKey('floor', floor.id), styleKey('wall', wall.id)] } };
    for (const t of [floor, wall]) expect(wornRoom(painted, t)).toEqual(applyStyle(owned, painted.id, t.kind, t.id)!.rooms[0]);
    expect(painted).toEqual(before);
    expect(wornRoom(painted, null)).toBe(painted);
  });
  it('a wall keeps the painted cells, a floor covers them', () => {
    expect(wornRoom(painted, wall).floorCells).toEqual(painted.floorCells);
    expect(coveredCells(painted, wall)).toBe(0);
    expect(coveredCells(painted, floor)).toBe(3);
    expect(floorStyleAt(wornRoom(painted, floor), spots[0]!.c, spots[0]!.r)).toBe(floor.id);
  });
  it('is worn for real only without painted cells', () => {
    expect(wearsTrial({ ...painted, floorStyle: floor.id }, floor)).toBe(false);
    expect(wearsTrial({ ...hotel, floorStyle: floor.id }, floor)).toBe(true);
  });
  it('only dresses your own indoor rooms', () => {
    expect([tavern, hotel, { ...hotel, kind: 'cellar' as const }].every(canWearStyles)).toBe(true);
    expect(canWearStyles({ ...hotel, kind: 'farm' })).toBe(false);
    expect(canWearStyles({ ...hotel, kind: 'lakeside' })).toBe(false);
    expect(canWearStyles({ ...hotel, id: -1 })).toBe(false);
  });
});

describe('RoomView3d.setTrial', () => {
  beforeEach(() => {
    const ctx = new Proxy({}, { get: (_, p) => (p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 })) });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('draws the trial, keeps the stored room, and draws that same room again after Put back', () => {
    const view = new RoomView3d(new THREE.Scene(), painted, []);
    const built = vi.spyOn(world, 'buildWorld');
    view.setTrial(floor);
    expect(built.mock.lastCall![0].floorStyle).toBe(floor.id);
    expect(built.mock.lastCall![0].floorCells).toBeUndefined();
    expect(view.room).toBe(painted);
    view.setTrial(null);
    expect(built.mock.lastCall![0]).toBe(painted);
  });
  it('drops the trial in another room and when you come back', () => {
    const view = new RoomView3d(new THREE.Scene(), painted, []);
    const built = vi.spyOn(world, 'buildWorld');
    view.setTrial(wall);
    view.setRoom(tavern, []);
    expect(built.mock.calls.slice(1).every((c) => c[0] === tavern)).toBe(true);
    view.setRoom(painted, []);
    expect(built.mock.lastCall![0]).toBe(painted);
  });
  it('a redraw of the same room keeps it; the bought style ends it', () => {
    const view = new RoomView3d(new THREE.Scene(), hotel, []);
    const built = vi.spyOn(world, 'buildWorld');
    view.setTrial(floor);
    view.setRoom({ ...hotel }, []);
    expect(built.mock.lastCall![0].floorStyle).toBe(floor.id);
    const bought = { ...hotel, floorStyle: floor.id };
    view.setRoom(bought, []);
    const n = built.mock.calls.length;
    view.setTrial(null); // already over: no second rebuild
    expect(built.mock.calls.length).toBe(n);
    expect(view.room).toBe(bought);
  });
});
