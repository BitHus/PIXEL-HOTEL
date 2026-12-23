import { describe, expect, it } from 'vitest';
import { BUILD_CELL, MIDWINTER_ENABLED, SQUARE_H, SQUARE_W } from './config.ts';
import { isPaletteName } from './palette.ts';
import stallData from '../data/stalls.json';
import { buildingCols, getStall, SQUARE_HOTEL_DOOR, squareArrival, squareGrid, squareScene, STALLS, stallYard, STALL_D, STALL_W, TOWN } from './square.ts';
import {
  FESTIVAL_STALL_UID, festivalStallFront, festivalStallRect, festivalOfVisit, festivalSwags, festivalWithStall, onSquareCells, SQUARE_FESTIVALS, squareFestivalAt, WALL_SWAG_MAX, withFestivalStall,
} from './squareFestival.ts';
import { stallFront } from './square.ts';
import type { NavGrid } from './nav.ts';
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

/** The cells a walker reaches from `from` (px) on a grid (4-way flood; enough to find a cut-off area). */
function reach(g: NavGrid, from: { x: number; y: number }): Set<number> {
  const start = Math.floor(from.y / BUILD_CELL) * g.cols + Math.floor(from.x / BUILD_CELL);
  const seen = new Set<number>([start]);
  const todo = [start];
  while (todo.length > 0) {
    const i = todo.pop()!;
    const c = i % g.cols;
    const r = Math.floor(i / g.cols);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = c + dc;
      const nr = r + dr;
      const j = nr * g.cols + nc;
      if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows || g.blocked[j] || seen.has(j)) continue;
      seen.add(j);
      todo.push(j);
    }
  }
  return seen;
}

describe('BIG-ALL-6 EVENT STALL on the square (the festival brings its own booth while its event stall is open)', () => {
  const withStall = SQUARE_FESTIVALS.filter((f) => f.stall);

  it('Midwinter Lights brings a stall that opens the midwinter card', () => {
    const mw = SQUARE_FESTIVALS.find((f) => f.season === 'midwinter');
    expect(mw?.stall?.event).toBe('midwinter');
    expect(mw?.stall?.name).toBe('Midwinter stall');
  });

  it('the booth stands on free square cells, off every stall, stall front, side yard, stander and door, and its front is free', () => {
    const plain = squareGrid(squareScene());
    const taken = new Set<string>();
    for (const s of STALLS) {
      const front = stallFront(s.id)!;
      taken.add(`${Math.floor(front.x / BUILD_CELL)},${Math.floor(front.y / BUILD_CELL)}`);
      const y = stallYard(s);
      if (y) for (const r of [0, 1]) taken.add(`${y.c},${y.r + r}`);
    }
    for (const st of TOWN.standers) for (const [c, r] of st.cells) taken.add(`${c},${r}`);
    for (const f of withStall) {
      const s = f.stall!;
      expect(isPaletteName(s.awning), s.awning).toBe(true);
      expect(s.name.length).toBeLessThanOrEqual(20);
      const rect = festivalStallRect(s);
      expect(rect).toEqual({ x: s.col * BUILD_CELL, y: s.row * BUILD_CELL, w: STALL_W * BUILD_CELL, h: STALL_D * BUILD_CELL });
      for (let c = s.col; c < s.col + STALL_W; c++)
        for (let r = s.row; r < s.row + STALL_D; r++) {
          expect(onSquareCells(c, r)).toBe(true);
          expect(plain.blocked[r * plain.cols + c], `${f.season} cell ${c},${r}`).toBeFalsy();
          expect(taken.has(`${c},${r}`), `${f.season} cell ${c},${r} is a stall front / yard / stander`).toBe(false);
        }
      const front = festivalStallFront(s);
      expect(plain.blocked[Math.floor(front.y / BUILD_CELL) * plain.cols + Math.floor(front.x / BUILD_CELL)]).toBeFalsy();
      expect(taken.has(`${Math.floor(front.x / BUILD_CELL)},${Math.floor(front.y / BUILD_CELL)}`)).toBe(false);
    }
  });

  it('the booth blocks walking, and nothing else is cut off: every cell reached from the arrival before is reached after', () => {
    const scene = squareScene();
    const plain = squareGrid(scene);
    const before = reach(plain, squareArrival());
    for (const f of withStall) {
      const next = withFestivalStall(scene, f);
      expect(next.items.length).toBe(scene.items.length + 1);
      expect(scene.items.some((i) => i.uid === FESTIVAL_STALL_UID)).toBe(false); // the plain scene is untouched
      expect(withFestivalStall(next, f).items.length).toBe(next.items.length); // never twice
      const g = squareGrid(next);
      const s = f.stall!;
      const booth = new Set<number>();
      for (let c = s.col; c < s.col + STALL_W; c++)
        for (let r = s.row; r < s.row + STALL_D; r++) {
          booth.add(r * g.cols + c);
          expect(g.blocked[r * g.cols + c], `${c},${r}`).toBeTruthy();
        }
      const after = reach(g, squareArrival());
      for (const i of before) if (!booth.has(i)) expect(after.has(i), `cell ${i % g.cols},${Math.floor(i / g.cols)} cut off`).toBe(true);
      const front = festivalStallFront(s);
      expect(after.has(Math.floor(front.y / BUILD_CELL) * g.cols + Math.floor(front.x / BUILD_CELL))).toBe(true);
    }
    expect(withFestivalStall(scene, null)).toBe(scene);
  });

  it('festivalOfVisit: after the festival only the booth is left, and only for a player with tickets', () => {
    const f = withStall.find((x) => x.stall?.event === 'midwinter')!;
    expect(festivalOfVisit(f, { open: true, leftover: false })).toBe(f);
    expect(festivalOfVisit(f, null)?.stall).toBeUndefined();
    const left = festivalOfVisit(null, { open: true, leftover: true })!;
    expect(left).toMatchObject({ stallOnly: true, snow: false, tree: null, stall: f.stall, line: f.stall!.leftLine });
    expect(left.banner).toBeUndefined();
    expect(festivalOfVisit(null, { open: true, leftover: false })).toBeNull();
    expect(festivalOfVisit(null, { open: false, leftover: false })).toBeNull();
    expect(festivalOfVisit(null, null)).toBeNull();
  });

  it('festivalWithStall: an open event stall keeps it, a closed one (a later year of the season) drops it, the rest is unchanged', () => {
    for (const f of withStall) {
      expect(festivalWithStall(f, true)).toBe(f);
      const shut = festivalWithStall(f, false)!;
      expect(shut.stall).toBeUndefined();
      expect({ ...shut, stall: f.stall }).toEqual(f);
      expect(withFestivalStall(squareScene(), shut).items.length).toBe(squareScene().items.length);
    }
    expect(festivalWithStall(null, true)).toBeNull();
  });
});
