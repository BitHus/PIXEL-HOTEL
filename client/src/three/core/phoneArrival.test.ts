import { Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { carnivalArrival, carnivalScene, castleArrival, castleScene, createNewPlayer, freeCentre, getFurnitureType, type FurnitureItem, type Point, type Room } from '@pixel-hotel/shared';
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

it('keeps the player away from the castle hall edge', () => {
  frame(castleScene().room, castleArrival());
});

it('keeps the returning tavern player in view with the work line', () => {
  const s = createNewPlayer();
  const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
  frame(room, { x: 464, y: 688 }, s.items.filter((i) => i.roomId === room.id));
});
