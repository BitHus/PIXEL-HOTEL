import { Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { carnivalArrival, carnivalScene, castleArrival, castleScene, createNewPlayer, createRoom, freeCentre, getFurnitureType, parkRoom, WOODS, woodsArrival, type FurnitureItem, type Point, type Room } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { releaseYaw, rememberYaw } from './cameraPrefs.ts';
import { createCameraRig } from './cameraRig.ts';
import { setupFirstView3d } from './firstView3d.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  releaseYaw();
});

function frame(room: Room, pos: Point, items: FurnitureItem[] = []) {
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 780);
  const rig = createCameraRig({ x: pos.x / U, z: pos.y / U });
  const view = { room, items, centreOf(uid: number) {
    const item = items.find((i) => i.uid === uid)!;
    return freeCentre(item, getFurnitureType(item.typeId));
  } };
  const first = setupFirstView3d({ rig, view, stage: { onResize() {} }, me: { pos }, focus: null } as unknown as Parameters<typeof setupFirstView3d>[0]);
  if (room.kind !== 'shop') first.arrived(room);
  const p = rig.toScreen(new Vector3(pos.x / U, 1, pos.y / U));
  expect(p.x).toBeGreaterThanOrEqual(119.99);
  expect(p.x).toBeLessThanOrEqual(240.01);
  expect(p.y).toBeGreaterThan(150);
  expect(p.y).toBeLessThan(570);
  return rig;
}

it.each([0, Math.PI / 2, Math.PI, 3 * Math.PI / 2])('keeps the fair entrance close at yaw %s', (yaw) => {
  rememberYaw(yaw);
  const rig = frame(carnivalScene(true).room, carnivalArrival());
  expect(rig.camera.zoom).toBeGreaterThanOrEqual(0.6);
  expect(Math.cos(rig.yaw - yaw)).toBeCloseTo(1);
});

it.each([false, true])('faces the pond path on a portrait phone from town (previous turn: %s)', turned => {
  const previousYaw = -Math.PI / 2;
  if (turned) rememberYaw(previousYaw);
  const rig = frame(parkRoom(createRoom(0, 'lakeside', 1, 0)), woodsArrival('town'));
  const ground = (x: number, z: number) => rig.toScreen(new Vector3(x, 0, z));
  const me = ground(WOODS.arrival.x, WOODS.arrival.y);
  const fork = ground(...WOODS.paths[1]![0]!);
  const gate = WOODS.exits.town;
  expect(fork.y).toBeLessThan(me.y - 100);
  expect(fork.y).toBeGreaterThan(60);
  expect(fork.x).toBeGreaterThan(36);
  expect(fork.x).toBeLessThan(324);
  expect(ground(gate.c + gate.w / 2, gate.r + gate.h / 2).y).toBeGreaterThan(me.y);
  const mine = WOODS.ways.mine;
  expect(ground(mine.x, mine.y).x).toBeLessThan(0);
  if (turned) {
    rig.setHomeYaw(null);
    expect(Math.cos(rig.yaw - previousYaw)).toBeCloseTo(1);
  }
});

it('keeps the player away from the castle hall edge', () => {
  frame(castleScene().room, castleArrival());
});

it('keeps the returning tavern player in view with the work line', () => {
  const s = createNewPlayer();
  const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
  frame(room, { x: 464, y: 688 }, s.items.filter((i) => i.roomId === room.id));
});

it('1 JAN: in by the front door of a new tavern you see the whole bar, the taps and the table, not an empty floor', () => {
  const s = createNewPlayer();
  const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
  const items = s.items.filter((i) => i.roomId === room.id);
  const rig = frame(room, { x: 416, y: 672 }, items);
  expect(rig.camera.zoom).toBeGreaterThan(0.64);
  for (const i of items.filter((x) => ['bar', 'tap_stand', 'register', 'table', 'brewing_barrel'].includes(x.typeId))) {
    const c = freeCentre(i, getFurnitureType(i.typeId))!;
    const p = rig.toScreen(new Vector3(c.x / U, 0.6, c.y / U));
    expect(p.x, i.typeId).toBeGreaterThan(8);
    expect(p.x, i.typeId).toBeLessThan(352);
    expect(p.y, i.typeId).toBeGreaterThan(104);
    expect(p.y, i.typeId).toBeLessThan(690);
  }
});
