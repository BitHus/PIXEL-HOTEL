// FLOOR PAINT in 3D (BG1), the pure part: the cell rectangle between the cell a press started on and the cell it is on now, and which
// of those cells lie on the floor (the preview colours them; the GameAPI paintFloor decides). The brushes a room offers: the farm
// paints soil and grass (free, Room > Paint soil), every other room the player's unlocked floors. No rules of the game live here.
import { cellOnFloor, STYLE_TYPES, styleKey, type Room } from '@pixel-hotel/shared';

export interface Cell {
  c: number;
  r: number;
}

/** The preview never draws more cells than this (a drag across a huge room stays cheap); the paint itself is not capped here. */
export const PAINT_PREVIEW_MAX = 400;

/** The rectangle from a to b (any order), inclusive. */
export function cellRect(a: Cell, b: Cell): { c0: number; r0: number; c1: number; r1: number } {
  return { c0: Math.min(a.c, b.c), r0: Math.min(a.r, b.r), c1: Math.max(a.c, b.c), r1: Math.max(a.r, b.r) };
}

/** Every cell of the rectangle a..b with ok = on the room's floor (at most PAINT_PREVIEW_MAX, row by row). */
export function previewCells(room: Room, a: Cell, b: Cell): (Cell & { ok: boolean })[] {
  const { c0, r0, c1, r1 } = cellRect(a, b);
  const out: (Cell & { ok: boolean })[] = [];
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (out.length >= PAINT_PREVIEW_MAX) return out;
      out.push({ c, r, ok: cellOnFloor(room, c, r) });
    }
  }
  return out;
}

/** The floor style keys the paint bar offers in this room (as ui/paintBar wants them: 'floor:<id>'). */
export function paintableStyles(room: Room, unlocked: readonly string[]): string[] {
  return room.kind === 'farm' ? [styleKey('floor', 'soil'), styleKey('floor', 'grass')] : unlocked.filter((k) => k.startsWith('floor:'));
}

/** The brush a paint session starts with: the first offered floor that is not the room's own (painting the own floor erases paint). */
export function firstBrush(room: Room, unlocked: readonly string[]): string | null {
  const offered = paintableStyles(room, unlocked);
  const floors = STYLE_TYPES.filter((s) => s.kind === 'floor' && offered.includes(styleKey('floor', s.id))).map((s) => s.id);
  if (room.kind === 'farm') return floors.includes('soil') ? 'soil' : (floors[0] ?? null);
  return floors.find((id) => id !== room.floorStyle) ?? floors[0] ?? null;
}
