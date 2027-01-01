import { Raycaster, Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createRoom, parkRoom, WOODS_WAYS, woodsWayRect, type Point } from '@pixel-hotel/shared';
import { OUT_UP, setDoorSteer } from '../game/doorIntent.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import { addParkWood, type ParkWoodHooks } from './parkWood3d.ts';

const offer = vi.hoisted(() => vi.fn());
vi.mock('../game/doorOffer3d.ts', () => ({ showDoorOffer: offer, hideDoorOffer() {} }));
vi.mock('./woodsScene.ts', () => {
  const view = { group: { add() {} }, uniforms: { uMe: { value: { set() {} } } } };
  return { woodsView3d: () => view };
});
vi.mock('./woodsNodes.ts', () => ({ createWoodsNodes: () => ({ pick: () => null, set() {}, update() {} }) }));
vi.mock('./parkBall.ts', () => ({ createParkBall: () => null }));
vi.mock('../room/doorMats3d.ts', () => ({ matsMesh: () => null, roadMat() {}, stepMat: () => ({ spec: {} }) }));
vi.mock('../outdoors/parkLife3d.ts', () => ({ activeParkLife: () => null }));
vi.mock('../game/toolTake3d.ts', () => ({ lacksTool: async () => false }));
vi.mock('../audio/audio3d.ts', () => ({ audio3d: {} }));

afterEach(() => {
  setDoorSteer(null);
  offer.mockClear();
});

async function park(pos: Point) {
  const toRun = vi.fn();
  const walk = vi.fn(async (p: Point) => [pos, p]);
  const me = { pos, c: { walking: false, root: { position: new Vector3() } }, follow: vi.fn() };
  const baseTap = vi.fn(() => false);
  const cancelCastWalk = vi.fn(() => true);
  const lake = { fishing: false, pond: { fishing: false, ready: () => true }, tap: baseTap, cancelCastWalk, update() {} };
  const place = lake as unknown as Lake3d;
  const api = { walk, getPlayer: async () => ({ level: 99 }), woodsVisit() {}, getWoods: async () => ({}) };
  addParkWood(place, { api, me, toRun, playing: () => true } as unknown as ParkWoodHooks);
  await place.enter?.(parkRoom(createRoom(0, 'lakeside', 1, 0)));
  const tap = (p: Point) => place.tap!(new Raycaster(new Vector3(p.x / 32, 6, p.y / 32), new Vector3(0, -1, 0)), p);
  return { tap, lake, me, baseTap, cancelCastWalk, toRun, walk, frame: () => place.update(1, 0, 0) };
}

it.each(WOODS_WAYS)('a second tap on the bare %s mat opens it and cancellation permits a fresh push', async way => {
  const r = woodsWayRect(way);
  const p = { x: r.x + r.w - 8, y: r.y + r.h - 6 };
  const { tap, me, toRun, frame } = await park({ ...p });
  me.c.walking = true;
  expect(tap(p)).toBe(false);
  me.c.walking = false;
  expect(tap({ ...p, y: p.y + 32 })).toBe(false);
  expect(tap(p)).toBe(true);
  await Promise.resolve();
  expect(toRun).toHaveBeenCalledWith(way === 'mine' ? 'mine' : 'dungeon');
  frame();
  expect(offer).toHaveBeenCalledOnce();
  setDoorSteer(OUT_UP);
  frame();
  frame();
  await Promise.resolve();
  expect(toRun).toHaveBeenCalledTimes(2);
  setDoorSteer(null);
  frame();
  setDoorSteer(OUT_UP);
  frame();
  await Promise.resolve();
  expect(toRun).toHaveBeenCalledTimes(3);
});

it('a river tap redirects a pond approach and leaves an active line alone', async () => {
  const { tap, lake, me, cancelCastWalk, baseTap, walk } = await park({ x: 352, y: 1264 });
  lake.fishing = me.c.walking = true;
  const water = { x: 352, y: 1008 };
  tap(water);
  await Promise.resolve();
  expect(cancelCastWalk).toHaveBeenCalledOnce();
  expect(baseTap).not.toHaveBeenCalled();
  expect(walk).toHaveBeenCalledOnce();
  cancelCastWalk.mockReturnValue(false);
  tap(water);
  expect(baseTap).toHaveBeenCalledOnce();
});
