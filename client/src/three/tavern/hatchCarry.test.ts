import { createNewPlayer, STASH_CAP, STASH_SLOTS, stashPieces } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { carryFill } from './hatchCarry.ts';

const { tavern, items } = createNewPlayer();
const hatch = stashPieces(items, tavern.roomId)[0]!;
const dish = 'grilled_perch';
const view = { roomId: tavern.roomId, stash: [] };
const target = carryFill(items, view, dish, 1, 1)!;
const arrival = { uid: target.pieceUid, pos: target.at };

it('carries only the new batch, limited by remaining bag stock and available slot capacity', () => {
  expect(carryFill(items, view, dish, 1, 8, arrival)?.qty).toBe(1);
  expect(carryFill(items, view, dish, 4, 2, arrival)?.qty).toBe(2);
  expect(carryFill(items, view, dish, 4, 0, arrival)).toBeNull();
  const stash = [{ pieceUid: hatch.uid, slot: 1, dish, plates: STASH_CAP - 1 }] as const;
  expect(carryFill(items, { ...view, stash: [...stash] }, dish, 4, 8, arrival)).toMatchObject({ slot: 1, qty: 1 });
});

it('never loads a removed, moved, distant or full hatch, even when another hatch is empty', () => {
  const another = { ...hatch, uid: hatch.uid + 100 };
  expect(carryFill([another], view, dish, 1, 1, arrival)).toBeNull();
  expect(carryFill([{ ...hatch, x: hatch.x + 96 }], view, dish, 1, 1, arrival)).toBeNull();
  expect(carryFill(items, { ...view, roomId: view.roomId + 1 }, dish, 1, 1, arrival)).toBeNull();
  const stash = Array.from({ length: STASH_SLOTS }, (_, slot) => ({ pieceUid: hatch.uid, slot, dish, plates: STASH_CAP } as const));
  expect(carryFill([hatch, another], { ...view, stash }, dish, 1, 1, arrival)).toBeNull();
});
