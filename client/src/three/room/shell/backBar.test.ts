import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createNewPlayer, createRoom, roomAtLevel, wallPieces } from '@pixel-hotel/shared';
import { backBarBays, buildBackBar } from './backBar.ts';
import { SHELL_DEPTH, YieldBatch } from './shellKit.ts';

const start = createNewPlayer();
const tavern = start.rooms.find((room) => room.id === start.tavern.roomId)!;

describe('back bar on the staff wall', () => {
  it('frames the starter window between the brewhouse gate and the pass', () => {
    expect(backBarBays(tavern)).toEqual([{ x: 6, z: 6, wide: true }, { x: 9, z: 6, wide: true }]);
    expect(backBarBays(createRoom(1, 'hotel', 1, 1, 'square'))).toEqual([]);
    expect(backBarBays(createRoom(1, 'shop', 1, 1, 'long'))).toEqual([]);
  });

  for (const level of [1, 2, 3] as const) {
    it(`keeps clear of windows and folds into one existing batch at level ${level}`, () => {
      const room = roomAtLevel(tavern, level);
      const north = new THREE.Group();
      const batch = new YieldBatch();
      buildBackBar(room, north, batch);
      const mesh = batch.finish(north)!;
      expect(north.children).toEqual([mesh]);
      expect(mesh.geometry.attributes.position!.count / 3).toBeLessThan(1000);
      expect(batch.boxes.length).toBe(2);
      for (const b of batch.boxes) {
        expect(b.minZ).toBeCloseTo(6);
        expect(b.maxZ - b.minZ).toBeLessThanOrEqual(SHELL_DEPTH);
        expect(b.minY).toBeGreaterThan(0.84);
        expect(b.maxY).toBeLessThan(2.12);
        for (const p of wallPieces(room).filter((p) => p.side === 'back' && p.r === 6 && p.window)) {
          expect(b.maxX <= p.c || b.minX >= p.c + 1).toBe(true);
        }
      }
      expect(batch.yieldTo([batch.boxes[0]!])).toBe(1);
      expect(batch.hiddenCount).toBe(1);
      batch.setLowered('north', true);
      expect(batch.hiddenCount).toBe(2);
      batch.setLowered('north', false);
      expect(batch.hiddenCount).toBe(1);
      expect(batch.yieldTo([])).toBe(0);
      expect(batch.hiddenCount).toBe(0);
    });
  }
});
