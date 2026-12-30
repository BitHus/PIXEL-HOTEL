import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createNewPlayer, DEFAULT_NEW_PLAYER, createRoom, roomAtLevel, roomAnnex, wallPieces, BUILD_CELL } from '@pixel-hotel/shared';
import { openAnnexRoom } from '../../../../../shared/src/tavernTest.ts';
import { innDoorCells } from '../doorCells.ts';
import { backBarBays, buildBackBar } from './backBar.ts';
import { SHELL_DEPTH, YieldBatch } from './shellKit.ts';

const start = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: 'square_shop' }); // the tavern from before SAVE 92
const tavern = start.rooms.find((room) => room.id === start.tavern.roomId)!;

describe('back bar on the staff wall', () => {
  it('frames the starter window between the brewhouse gate and the pass', () => {
    // R21-LAYOUT-1a: the cellar stairs take the bay at column 9 (the arch behind the bar); the back bar keeps the bay left of it.
    expect(backBarBays({ ...tavern, planV: 2 })).toEqual([{ x: 6, z: 6, wide: true }]);
    // TAVERN 22 DEC: the cellar door stands left of the bar, so both bays are back.
    expect(backBarBays(tavern)).toEqual([{ x: 6, z: 6, wide: true }, { x: 9, z: 6, wide: true }]);
    expect(backBarBays({ ...tavern, planV: 1 })).toEqual([{ x: 6, z: 6, wide: true }, { x: 9, z: 6, wide: true }]);
    expect(backBarBays(createRoom(1, 'hotel', 1, 1, 'square'))).toEqual([]);
    expect(backBarBays(createRoom(1, 'shop', 1, 1, 'long'))).toEqual([]);
  });

  for (const level of [1, 2, 3] as const) {
    it('uses only a free side wall in an open starter at level ' + level, () => {
      const room = openAnnexRoom(2, level);
      const annex = roomAnnex(room)!;
      const bays = backBarBays(room);
      expect(bays).toHaveLength(1);
      const { x, z, wide } = bays[0]!;
      const c = Math.floor(x);
      expect(wide).toBe(false);
      expect(c * BUILD_CELL).toBeGreaterThanOrEqual(annex.x + annex.w);
      expect(innDoorCells(room).has(c + ',' + z)).toBe(false);
      const wall = wallPieces(room).find(p => p.side === 'back' && p.r === z && p.c === c);
      expect(wall?.window).toBe(false);
      expect(wall!.n % 3).toBe(1);
      const north = new THREE.Group();
      const batch = new YieldBatch();
      buildBackBar(room, north, batch);
      const mesh = batch.finish(north)!;
      expect(north.children).toEqual([mesh]);
      expect(mesh.geometry.attributes.position!.count / 3).toBeLessThan(350);
      const box = batch.boxes[0]!;
      expect(box.minX).toBeGreaterThan(c);
      expect(box.maxX).toBeLessThan(c + 1);
      expect(box.maxZ - box.minZ).toBeLessThanOrEqual(SHELL_DEPTH);
      expect(batch.yieldTo([box])).toBe(1);
      expect(batch.yieldTo([])).toBe(0);
      batch.setLowered('north', true);
      expect(batch.hiddenCount).toBe(1);
      batch.setLowered('north', false);
      expect(batch.hiddenCount).toBe(0);
    });

    it(`keeps clear of windows and folds into one existing batch at level ${level}`, () => {
      const room = roomAtLevel(tavern, level);
      const north = new THREE.Group();
      const batch = new YieldBatch();
      buildBackBar(room, north, batch);
      const mesh = batch.finish(north)!;
      expect(north.children).toEqual([mesh]);
      expect(mesh.geometry.attributes.position!.count / 3).toBeLessThan(1000 * 2);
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
