import { describe, expect, it } from 'vitest';
import { BUILD_CELL, MIDWINTER_ENABLED, SQUARE_H, SQUARE_W } from './config.ts';
import { isPaletteName } from './palette.ts';
import stallData from '../data/stalls.json';
import { squareArrival, squareGrid, squareScene, STALLS, stallYard, STALL_D, STALL_W, TOWN } from './square.ts';
import {
  FESTIVAL_STALL_UID, festivalStallFront, festivalStallRect, festivalOfVisit, festivalWithStall, isFestival, onSquareCells, SQUARE_FESTIVALS, squareFestivalAt, withFestivalStall,
} from './squareFestival.ts';
import { stallFront } from './square.ts';
import type { NavGrid } from './nav.ts';
import { squareView } from './squareLife.ts';
import { SEASONS } from './seasons.ts';
import { createNewPlayer } from './newPlayer.ts';
import { applyChange } from './ledger.ts';
import { MIDWINTER_TICKET, midwinterStallView } from './events/midwinterTickets.ts';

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
    expect(isFestival(squareFestivalAt(day(2027, 1, 5)))).toBe(MIDWINTER_ENABLED);
    expect(isFestival(squareFestivalAt(day(2027, 1, 6)))).toBe(false);
    expect(squareFestivalAt(day(2027, 2, 1))).toBeNull();
    expect(squareFestivalAt(day(2027, 6, 1))).toBeNull();
  });

  it('the ?season= override shows it on any day; an unknown override shows nothing', () => {
    expect(squareFestivalAt(day(2027, 6, 1), 'midwinter')?.name).toBe(MIDWINTER_ENABLED ? 'Midwinter Lights' : undefined);
    expect(squareFestivalAt(day(2027, 6, 1), 'summer')).toBeNull();
  });

  it('colours are palette names and the line has no hurry or end-time words', () => {
    for (const f of SQUARE_FESTIVALS) {
      for (const c of [...f.garland, ...f.bulbs, f.lantern]) expect(isPaletteName(c), c).toBe(true);
      expect(f.bulbs.length).toBeGreaterThan(0);
      expect(f.line).not.toMatch(/hurry|last chance|ends|only \d|left|limited|sale|discount|\d+ ?(h|hours|days|min)/i);
    }
  });

  it('the dressed pine stands inside a blocking flower bed (walkers go round it)', () => {
    const sq = stallData.square;
    const inside = (typeId: string, col: number, row: number): boolean =>
      sq.items.some((it) => {
        if (it.typeId !== typeId) return false;
        const t = sq.types.find((x) => x.id === typeId)!;
        return t.blocks && col >= it.col && col < it.col + t.w / BUILD_CELL && row >= it.row && row < it.row + t.d / BUILD_CELL;
      });
    for (const f of SQUARE_FESTIVALS) {
      if (f.tree) expect(inside('square_bed_long', f.tree.col, f.tree.row) || inside('square_bed', f.tree.col, f.tree.row), 'tree in a bed').toBe(true);
    }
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

  it('JANUARY: snow without decorations; the old booth stands in it while there are tickets, up to the stall\'s last day', () => {
    const jan = squareFestivalAt(day(2027, 1, 7))!;
    expect(jan).toMatchObject({ season: 'january', snow: true, tree: null });
    expect(jan.stall).toBeUndefined();
    const old = withStall.find((x) => x.stall?.event === 'midwinter')!.stall!;
    expect(festivalOfVisit(jan, { open: true, leftover: true })).toEqual({ ...jan, stall: old, line: old.leftLine, leftover: true });
    for (const v of [{ open: true, leftover: false }, { open: false, leftover: false }, null]) expect(festivalOfVisit(jan, v)).toBe(jan);
    // With the real stall rule on the real dates: a ticket in the bag shows the booth on 6 and 12 January, not on the 13th, never without one.
    const s = createNewPlayer(undefined, 0);
    const rich = applyChange(s, { reason: 'debug', materials: { [MIDWINTER_TICKET]: 9 } as never }, 1)!;
    const booth = (g: typeof s, at: number): boolean => festivalOfVisit(squareFestivalAt(at), midwinterStallView(g, at))?.stall !== undefined;
    if (!MIDWINTER_ENABLED) return;
    expect([Date.UTC(2027, 0, 5, 23, 59), Date.UTC(2027, 0, 6), day(2027, 1, 7), Date.UTC(2027, 0, 12, 23, 59), Date.UTC(2027, 0, 13), day(2027, 1, 31)].map((t) => booth(rich, t))).toEqual([true, true, true, true, false, false]);
    expect(booth(s, day(2027, 1, 7))).toBe(false);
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
