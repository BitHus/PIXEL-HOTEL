import { createRoom, doorZoneRect, getFurnitureType, planGhost, startNewPlacing } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { ghostOnDoorMat } from './doorMat3d.ts';

describe('ghostOnDoorMat', () => {
  const room = createRoom(1, 'hotel', 1, 1, 'square');
  const zone = doorZoneRect(room);
  const plan = (typeId: string, x: number, y: number) => planGhost(room, [], startNewPlacing(typeId, { x, y }, null));

  it('says yes for a refused floor piece on the mat', () => {
    const p = plan('bar_stool', zone.x + 16, zone.y + 16);
    expect(p.ok).toBe(false);
    expect(ghostOnDoorMat(room, getFurnitureType('bar_stool'), p)).toBe(true);
  });

  it('says no away from the mat, and for no plan', () => {
    const p = plan('bar_stool', zone.x + 16, zone.y - 80);
    expect(ghostOnDoorMat(room, getFurnitureType('bar_stool'), p)).toBe(false);
    expect(ghostOnDoorMat(room, getFurnitureType('bar_stool'), null)).toBe(false);
  });

  it('never names the mat for a wall piece', () => {
    expect(ghostOnDoorMat(room, getFurnitureType('wall_torch'), { ...plan('bar_stool', zone.x + 16, zone.y + 16), ok: false })).toBe(false);
  });
});
