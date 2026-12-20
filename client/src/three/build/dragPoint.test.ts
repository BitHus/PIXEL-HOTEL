import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { confirmPlacing, createRoom, getFurnitureType, poseAtCell, wallHeightOf, type FurnitureItem } from '@pixel-hotel/shared';
import { cameraOffset, ISO_YAW0 } from '../core/isoCamera.ts';
import { itemPose3d } from '../room/itemPose.ts';
import { surfaceY } from '../room/roomView.ts';
import { Placer3d } from './placer3d.ts';
import { grabAim } from './freeAim.ts';

afterEach(() => vi.unstubAllGlobals());

describe('3D grab point', () => {
  it('uses the visible snapped footprint when a bag preview is grabbed again', () => {
    vi.stubGlobal('window', { addEventListener: () => {} });
    const room = createRoom(1, 'hotel', 1, 1);
    const placer = new Placer3d(new THREE.Scene(), {
      room: () => room,
      items: () => [{ uid: 3, ownerId: 1, roomId: null, typeId: 'sofa', facing: 'down', onItemUid: null, x: 0, y: 0 }],
      changed: () => {},
      commit: async () => false,
    });
    expect(placer.startNew('sofa', { x: 150, y: 150 })).toBe(true);
    expect(placer.planned).toMatchObject({ ok: true, x: 144, y: 160 });
    expect(placer.dragAnchor).toMatchObject({ x: 144 / 32, y: 0, z: 144 / 32 });
    placer.cancel();
    expect(placer.dragAnchor).toBeNull();
  });

  it('tracks the hanging midpoint including the height on a side wall', () => {
    vi.stubGlobal('window', { addEventListener: () => {} });
    const room = createRoom(1, 'hotel', 1, 1);
    const placer = new Placer3d(new THREE.Scene(), {
      room: () => room,
      items: () => [{ uid: 1, ownerId: 1, roomId: room.id, typeId: 'claw_pennant', facing: 'down', onItemUid: null, x: 576, y: 32, wallSide: 'right', z: 4 }],
      changed: () => {},
      commit: async () => false,
    });
    expect(placer.startMove(1)).toBe(true);
    const half = wallHeightOf(getFurnitureType('claw_pennant')) / 2;
    expect(placer.dragAnchor).toMatchObject({ y: (4 + half) / 32, z: 1 });
    placer.moveTo({ x: 576, y: 100 }, { side: 'right', mid: 8 + half });
    expect(placer.planned).toMatchObject({ ok: true, wallSide: 'right', z: 8, y: 100 });
    expect(placer.dragAnchor).toMatchObject({ y: (8 + half) / 32, z: 100 / 32 });
  });

  it('keeps the same hold even at the top edge of the screen', () => {
    const aim = grabAim({ x: 70, y: 430 }, { x: 66, y: 458 });
    expect(aim({ x: 96, y: 2 })).toEqual({ x: 92, y: 30 });
  });

  it.each([ISO_YAW0, ISO_YAW0 + 1.18])('keeps the candle under the pointer from table to floor at yaw %f', async (yaw) => {
    vi.stubGlobal('window', { addEventListener: () => {} });
    const room = createRoom(1, 'hotel', 1, 1);
    const common = { ownerId: 1, roomId: room.id, facing: 'down' as const };
    const table = { ...common, uid: 1, typeId: 'round_table', onItemUid: null, ...poseAtCell(getFurnitureType('round_table'), 'down', 6, 5) };
    const candle = { ...common, uid: 2, typeId: 'candle_stand', onItemUid: 1, x: 212, y: 208, rot: 45 };
    let items: FurnitureItem[] = [table, candle];
    const placer = new Placer3d(new THREE.Scene(), {
      room: () => room,
      items: () => items,
      changed: () => {},
      commit: async (s, snap) => {
        items = confirmPlacing(room, items, s, { ownerId: 1, newUid: () => 3 }, snap)!;
        return !!items;
      },
    });
    const camera = new THREE.OrthographicCamera(-4, 4, 7, -7, 0.1, 150);
    const target = new THREE.Vector3(9, 0, 6);
    camera.position.copy(target).add(new THREE.Vector3().copy(cameraOffset(yaw)));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const screen = (v: THREE.Vector3) => {
      const p = v.clone().project(camera);
      return { x: (1 + p.x) * 180, y: (1 - p.y) * 315 };
    };
    const type = getFurnitureType(candle.typeId);
    const foot = new THREE.Vector3().copy(itemPose3d(room, candle, type, surfaceY(table.typeId)));
    const grip = new THREE.Vector3(0.06, 0.4, 0);
    expect(placer.startMove(2)).toBe(true);
    const press = screen(foot.clone().add(grip));
    const aim = grabAim(press, screen(placer.dragAnchor!));
    expect(aim(press)).toEqual(screen(foot));
    const dest = new THREE.Vector3(11, 0, 6);
    const pointer = screen(dest.clone().add(grip));
    const at = aim(pointer);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(at.x / 180 - 1, 1 - at.y / 315), camera);
    const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3())!;
    placer.moveTo({ x: p.x * 32, y: p.z * 32 });
    expect(screen(placer.dragAnchor!.clone().add(grip))).toEqual(pointer);
    expect(await placer.place()).toBe(true);
    const placed = items.find((i) => i.uid === 2)!;
    expect(placed).toMatchObject({ onItemUid: null, rot: 45 });
    expect(itemPose3d(room, placed, type, null)).toEqual({ x: 11, y: 0, z: 6 });
  });
});
