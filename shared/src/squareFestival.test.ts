import { describe, expect, it } from 'vitest';
import { BUILD_CELL, MIDWINTER_ENABLED, SQUARE_H, SQUARE_W } from './config.ts';
import { isPaletteName } from './palette.ts';
import stallData from '../data/stalls.json';
import { buildingCols, getStall, SQUARE_HOTEL_DOOR, STALLS, TOWN } from './square.ts';
import { festivalSwags, onSquareCells, SQUARE_FESTIVALS, squareFestivalAt, WALL_SWAG_MAX } from './squareFestival.ts';
import { squareView } from './squareLife.ts';
import { SEASONS } from './seasons.ts';
import { createNewPlayer } from './newPlayer.ts';

const day = (y: number, m: number, d: number): number => Date.UTC(y, m - 1, d, 12);

describe('CS7 SQUARE EVENTS (festival dressing from the event calendar)', () => {
  it('every festival belongs to a season of the calendar, and every season has at most one festival', () => {
    for (const f of SQUARE_FESTIVALS) expect(SEASONS.some((s) => s.id === f.season), f.season).toBe(true);
    expect(new Set(SQUARE_FESTIVALS.map((f) => f.season)).size).toBe(SQUARE_FESTIVALS.length);
  });

  it('Midwinter Lights dresses the square from 15 Dec to 5 Jan (UTC, both inclusive), not before or after', () => {
    expect(squareFestivalAt(day(2026, 12, 14))).toBeNull();
    expect(squareFestivalAt(day(2026, 12, 15))?.season).toBe(MIDWINTER_ENABLED ? 'midwinter' : undefined);
    expect(squareFestivalAt(day(2027, 1, 5))?.season).toBe(MIDWINTER_ENABLED ? 'midwinter' : undefined);
    expect(squareFestivalAt(day(2027, 1, 6))).toBeNull();
    expect(squareFestivalAt(day(2027, 6, 1))).toBeNull();
  });

  it('the ?season= override shows it on any day; an unknown override shows nothing', () => {
    expect(squareFestivalAt(day(2027, 6, 1), 'midwinter')?.name).toBe(MIDWINTER_ENABLED ? 'Midwinter Lights' : undefined);
    expect(squareFestivalAt(day(2027, 6, 1), 'summer')).toBeNull();
  });

  it('colours are palette names, the sign is short and the line has no hurry or end-time words', () => {
    for (const f of SQUARE_FESTIVALS) {
      for (const c of [...f.garland, ...f.bulbs, f.lantern]) expect(isPaletteName(c), c).toBe(true);
      expect(f.bulbs.length).toBeGreaterThan(0);
      expect(f.sign.text.length).toBeLessThanOrEqual(20);
      expect(f.line).not.toMatch(/hurry|last chance|ends|only \d|left|limited|sale|discount|\d+ ?(h|hours|days|min)/i);
    }
  });

  it('the sign hangs over the fountain and the dressed pine stands inside a blocking flower bed (walkers go round it)', () => {
    const sq = stallData.square;
    const inside = (typeId: string, col: number, row: number): boolean =>
      sq.items.some((it) => {
        if (it.typeId !== typeId) return false;
        const t = sq.types.find((x) => x.id === typeId)!;
        return t.blocks && col >= it.col && col < it.col + t.w / BUILD_CELL && row >= it.row && row < it.row + t.d / BUILD_CELL;
      });
    for (const f of SQUARE_FESTIVALS) {
      expect(onSquareCells(f.sign.col, f.sign.row)).toBe(true);
      expect(inside('square_fountain', f.sign.col - 0.5, f.sign.row - 0.5), 'sign on the fountain').toBe(true);
      if (f.tree) expect(inside('square_bed_long', f.tree.col, f.tree.row) || inside('square_bed', f.tree.col, f.tree.row), 'tree in a bed').toBe(true);
    }
  });

  it('garland swags: the wall plus one per stall, all on the square, never over the Grand Hotel door', () => {
    const swags = festivalSwags();
    const wallN = swags.filter((s) => s.z < 0.5).length;
    expect(wallN).toBeGreaterThan(0);
    expect(swags).toHaveLength(wallN + STALLS.length);
    for (const s of swags) {
      expect(s.x0).toBeLessThan(s.x1);
      expect(s.x0).toBeGreaterThanOrEqual(0);
      expect(s.x1).toBeLessThanOrEqual(SQUARE_W);
      expect(s.z).toBeGreaterThanOrEqual(0);
      expect(s.z).toBeLessThanOrEqual(SQUARE_H);
      expect(s.y - s.sag).toBeGreaterThan(1.4); // above a doll's head
    }
    const wall = swags.filter((s) => s.z < 0.5);
    const d = SQUARE_HOTEL_DOOR;
    for (const s of wall) {
      expect(s.x1 <= d.col - 0.4 || s.x0 >= d.col + d.w + 0.4, `${s.x0}-${s.x1}`).toBe(true);
      expect(s.x1 - s.x0).toBeLessThanOrEqual(WALL_SWAG_MAX + 1e-9);
      // TOWN MAP slice 1: never across a house front on the back wall.
      for (const b of TOWN.buildings.filter((x) => x.row === 0)) expect(s.x1 <= b.col || s.x0 >= b.col + buildingCols(b.typeId), `${b.name} ${s.x0}-${s.x1}`).toBe(true);
    }
    expect(getStall('seed_barrow')).not.toBeNull();
  });

  it('the square view carries the dressing of the day (looks only; stalls and prices unchanged)', () => {
    const s = createNewPlayer(undefined, 0);
    const plain = squareView(s, day(2027, 6, 1));
    const dressed = squareView(s, day(2027, 6, 1), 'midwinter');
    expect(plain.festival).toBeNull();
    if (MIDWINTER_ENABLED) expect(dressed.festival?.season).toBe('midwinter');
    expect(dressed.stalls.map((x) => x.rows.map((r) => r.price))).toEqual(plain.stalls.map((x) => x.rows.map((r) => r.price)));
  });
});
