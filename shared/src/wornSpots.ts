// THE RUN-DOWN TAVERN (restore.ts): where each worn spot is, and what of it stands in the way. Pure geometry.
import { BUILD_CELL } from './config.ts';
import { roomApart, type Room } from './room.ts';
import type { Rect } from './types.ts';

export type RestoreId = 'cobweb' | 'pile' | 'floor' | 'window' | 'wall' | 'kitchen' | 'cellar_floor';

export interface WornSpot {
  /** The middle of the spot on the floor (px); a wall spot lies on its wall line. */
  x: number;
  y: number;
  /** The wall it is on, absent = the floor. */
  side?: 'back' | 'left';
}

const cell = (n: number): number => n * BUILD_CELL;

/** Where a worn spot is in this room, whatever its level (px), or null (the room has no such place). */
export function wornSpot(room: Room, id: RestoreId): WornSpot | null {
  if (id === 'cellar_floor') return room.kind === 'cellar' ? { x: cell(15), y: cell(9) } : null;
  const back = roomApart(room);
  if (!back || room.kind !== 'shop') return null;
  const top = back.shift;
  switch (id) {
    case 'cobweb': return { x: cell(0.5), y: top, side: 'back' };
    case 'pile': return { x: room.w - cell(1), y: top + cell(5) };
    case 'floor': return { x: cell(15), y: top + cell(7.5) };
    case 'window': return { x: 0, y: top + cell(6.5), side: 'left' };
    case 'wall': return { x: 0, y: top + cell(8.9), side: 'left' };
    case 'kitchen': return { x: back.floor[0]!.x + back.floor[0]!.w - cell(2.5), y: back.floor[0]!.y, side: 'back' };
  }
}

/** The covered pile stands on the floor until it is cleared: nobody walks through it and nothing is placed on it. */
export function wornBlockers(room: Room): Rect[] {
  // The cellar: a broken cask rack and a heap of stones by the right wall.
  if (room.kind === 'cellar') return room.worn?.includes('cellar_floor') ? [{ x: cell(14), y: cell(8), w: cell(2), h: cell(2) }] : [];
  const at = room.worn?.includes('pile') ? wornSpot(room, 'pile') : null;
  return at ? [{ x: at.x - cell(1), y: at.y - cell(1), w: cell(2), h: cell(2) }] : [];
}
