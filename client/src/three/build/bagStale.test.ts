// BAG ITEM WILL NOT PLACE (owner 5 Dec): the build side's item list went stale when a piece came into the bag without an items answer.
import { describe, expect, it } from 'vitest';
import type { FurnitureItem } from '@pixel-hotel/shared';
import { bagItemsStale } from './build3d.ts';

const item = (uid: number, roomId: number | null): FurnitureItem => ({ uid, typeId: 'claw_toy_blocks', ownerId: 1, roomId, x: 0, y: 0, facing: 'down', onItemUid: null });

describe('bagItemsStale', () => {
  it('is false when every bag piece is known as a bag piece', () => {
    expect(bagItemsStale([item(1, 2), item(2, null)], [item(2, null)])).toBe(false);
    expect(bagItemsStale([], [])).toBe(false);
  });
  it('is true for a piece that came in after the last items answer (a claw prize)', () => {
    expect(bagItemsStale([item(1, 2)], [item(7, null)])).toBe(true);
  });
  it('is true for a piece the list still knows as placed', () => {
    expect(bagItemsStale([item(3, 2)], [item(3, null)])).toBe(true);
  });
});
