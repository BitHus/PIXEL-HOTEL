import {
  BUILD_CELL, FURNITURE_TYPES, blocksWallHook, canPlace, createNewPlayer, createRoom, fitsRoomKind, getFurnitureType, readSave, toSaveText, wallHookBlocked, type FurnitureItem, type FurnitureType,
} from '@pixel-hotel/shared';
import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { furnitureModel } from '../models.ts';
import { loadPlaygroundFurniture } from '../models/playgroundFurniture.ts';

await loadPlaygroundFurniture();

// The shared placement rule cannot inspect Three meshes. Measure the floor-to-top
// distance here, including overhangs such as the pot on the stove, before any wall lift.
function topOfModel(type: FurnitureType): number {
  const model = furnitureModel(type.id, type.w, type.d);
  return new Box3().setFromObject(model, true).max.y;
}

describe('tavern hook clearance against the actual furniture models', () => {
  it.each([
    ['barrel', 1.13, false],
    ['shelf', 2.11, true],
    ['display_case', 1.74, true],
    ['boat_shelf', 1.68, true],
    ['stove', 1.69, false],
    ['lord_chair', 1.69, false],
    ['keg_rack', 2.17, true],
    ['cellar_cask', 1.33, false],
  ] as const)('%s keeps its clearance within one world pixel of the audit', (id, auditedHeight, blocked) => {
    const type = getFurnitureType(id);
    const height = topOfModel(type);
    expect(Math.abs(height - auditedHeight), `${id} top ${height} cells`).toBeLessThanOrEqual(1 / BUILD_CELL);
    expect(blocksWallHook(type)).toBe(blocked);
  });

  it('catches missing and stale tall silhouettes even when the sprite height includes the floor', () => {
    const shop = createRoom(1, 'shop', 1, 1, 'square_shop');
    const drift: string[] = [];
    for (const type of FURNITURE_TYPES) {
      if (!fitsRoomKind(type, shop) || type.wall || !type.blocks) continue;
      const height = topOfModel(type);
      const surface = (type.top?.h ?? 0) / BUILD_CELL;
      // Float32 vertices store 1.8 as 1.7999999523162842.
      const expected = surface >= 1.6 || height >= Math.fround(1.8);
      if (blocksWallHook(type) !== expected) {
        drift.push(`${type.id} model=${height.toFixed(4)} surface=${surface.toFixed(4)} expected blocked=${expected}`);
      }
    }
    expect(drift).toEqual([]);
  });

  it('a rack grown over 1.8 (25 Dec) refuses NEW hooks behind it; a torch that already hung there stays through a load', () => {
    const s0 = createNewPlayer(undefined, 0);
    const room = s0.rooms.find((r) => r.id === s0.tavern.roomId)!;
    const piece = (uid: number, typeId: string, x: number, y: number): FurnitureItem => ({ uid, typeId, ownerId: s0.player.id, roomId: room.id, x, y, facing: 'down', onItemUid: null });
    // A free stretch of the back wall (doors and windows take the rest).
    const x = Array.from({ length: room.w / 32 - 1 }, (_, k) => (k + 1) * 32).find((at) => canPlace(room, [], getFurnitureType('wall_torch'), at, -8, 'down') && canPlace(room, [], getFurnitureType('keg_rack'), at, 32, 'down'))!;
    const rack = piece(9001, 'keg_rack', x, 32);
    const torch = piece(9002, 'wall_torch', x, -8);
    expect(wallHookBlocked(room, [rack], torch, 'wall_torch')).toBe(true);
    expect(wallHookBlocked(room, [piece(9001, 'cellar_cask', x + 16, 32)], torch, 'wall_torch')).toBe(false);
    const file = JSON.parse(toSaveText({ ...s0, nextUid: 9003, items: [...s0.items.filter((i) => i.roomId !== room.id), rack, torch] }, 1)) as { version: number };
    file.version = 77;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.state.items.filter((i) => i.uid > 9000)).toEqual([rack, torch]);
  });
});
