import { expect, it } from 'vitest';
import { createRoom, planGhost, startMovePlacing, wallBands, type FurnitureItem } from '@pixel-hotel/shared';
import { wallCentreMove } from './alignGuides3d.ts';

it('Centre preserves the exact height of a wall torch hung with Shift', () => {
  // The starting hotel has a doorway at the centre. Use a clear wall above the cellar.
  const room = { ...createRoom(1, 'cellar', 1, 1), planV: 4 as const };
  const band = wallBands(room)[0]!;
  const torch: FurnitureItem = {
    uid: 1, typeId: 'wall_torch', ownerId: 1, roomId: room.id, facing: 'down', onItemUid: null,
    x: band.x + band.w / 2 + 40, y: band.y + band.h - 7,
  };
  const move = wallCentreMove(room, torch)!;
  const plan = planGhost(room, [torch], { ...startMovePlacing(torch), center: move.center, facing: move.facing }, move.snap);
  expect(plan).toMatchObject({ ok: true, x: band.x + band.w / 2, y: torch.y });
});
