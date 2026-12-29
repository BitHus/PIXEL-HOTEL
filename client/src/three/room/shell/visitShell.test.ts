import { createRoom, HOTEL_LOBBY_ID, isPublicRoomId, VISIT_ROOM_ID, type Room } from '@pixel-hotel/shared';
import { Mesh } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { buildWorld } from '../../world.ts';
import { frontPlace } from '../doorLanguage.ts';
import { roomMats } from '../doorMats3d.ts';
import { isHomeRoom } from './homeRoom.ts';

afterEach(() => { vi.unstubAllGlobals(); });

it('gives the visit the suite finish and a lit way home without changing public access', () => {
  const owner = createRoom(1, 'hotel', 1, 1);
  const visit = { ...owner, id: VISIT_ROOM_ID, ownerId: 0 };
  expect(isPublicRoomId(visit.id)).toBe(true);
  expect(isHomeRoom(visit)).toBe(true);
  expect(isHomeRoom({ ...owner, id: HOTEL_LOBBY_ID })).toBe(false);
  expect(isHomeRoom(createRoom(VISIT_ROOM_ID, 'shop', 1, 1))).toBe(false);
  expect(frontPlace(visit)).toBe('suite');
  expect(frontPlace(owner)).toBe('landing');
  expect(roomMats(visit)).toEqual(roomMats(owner));
});

it('builds the same suite geometry for a visitor, including the garden and painted floor', () => {
  // Only the texture canvas is stubbed. Build the actual Three.js meshes.
  const ctx = new Proxy({}, {
    get: (_, k) => {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'createImageData' || k === 'getImageData') return (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
      return () => {};
    },
  });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx, style: {} }) });
  const geometry = (room: Room) => {
    const counts: number[] = [];
    buildWorld(room).group.traverse(o => {
      if (o instanceof Mesh) counts.push(o.geometry.index?.count ?? o.geometry.attributes.position!.count);
    });
    return counts.sort((a, b) => a - b);
  };
  const room = createRoom(1, 'hotel', 1, 1);
  room.floorCells = { '1,1': 'kitchen_tiles' };
  const owner = geometry(room);
  expect(owner.length).toBeGreaterThan(0);
  expect(geometry({ ...room, id: VISIT_ROOM_ID, ownerId: 0 })).toEqual(owner);
});
