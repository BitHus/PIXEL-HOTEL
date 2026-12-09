import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  CASTLE, CASTLE_FIGURES, CASTLE_LINES, CASTLE_LINE_MAX, CASTLE_OPENS, castleArrival, castleExitRect, castleFigureAt, castleFigureDesk, castleFront, castleGateRect,
  castleGrid, castleLine, castleLookup, castleOnOf, castleOpensOf, castlePath, castleScene, castleSeats, castleSquareArrival, castleView, castleViewItems,
  isCastleType, onCastleExit, onCastleGate, type CastleFacts,
} from './castle.ts';
import { BUILD_CELL, CASTLE_ROOM_ID } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import { squareArrival, squareGrid, squareScene } from './square.ts';
import { findPath } from './nav.ts';
import { planSit } from './seats.ts';
import { STAGE_IDS, stageStep } from './staging.ts';
import { blockedWords } from './net/chatFilter.ts';

const scene = castleScene();
const grid = castleGrid(scene);

describe('SQ10 the great hall: the room', () => {
  it('is a public data room: negative id, never a saved kind of its own, 18 x 12 cells', () => {
    expect(scene.room.id).toBe(CASTLE_ROOM_ID);
    expect(scene.room.id).toBeLessThan(0);
    expect(scene.room.w).toBe(18 * BUILD_CELL);
    expect(scene.room.h).toBe(12 * BUILD_CELL);
    expect(scene.items.every((i) => i.uid < 0 && i.roomId === CASTLE_ROOM_ID)).toBe(true);
    expect(new Set(scene.items.map((i) => i.uid)).size).toBe(scene.items.length);
  });

  it('every piece type exists (hall type or registered furniture); hall types never reach the registry', () => {
    for (const i of scene.items) expect(() => castleLookup(i.typeId)).not.toThrow();
    for (const t of CASTLE.types) {
      expect(isCastleType(t.id)).toBe(true);
      expect(() => getFurnitureType(t.id)).toThrow();
    }
    // The room view draws only registered pieces (none: the hall draws its own tables and benches).
    expect(castleViewItems(scene).every((i) => !isCastleType(i.typeId))).toBe(true);
  });

  it('nothing overlaps another piece and every piece lies on the floor', () => {
    const taken = new Set<string>();
    for (const s of CASTLE.items) {
      const t = castleLookup(s.typeId);
      const vertical = s.facing === 'left' || s.facing === 'right';
      const w = (vertical ? t.d : t.w) / BUILD_CELL;
      const d = (vertical ? t.w : t.d) / BUILD_CELL;
      for (let c = s.col; c < s.col + w; c++)
        for (let r = s.row; r < s.row + d; r++) {
          expect(c >= 0 && c < CASTLE.w && r >= 0 && r < CASTLE.h, `${s.typeId} at ${c},${r}`).toBe(true);
          expect(taken.has(`${c},${r}`), `${s.typeId} overlaps at ${c},${r}`).toBe(false);
          taken.add(`${c},${r}`);
        }
    }
  });

  it('the arrival is free and reaches the door, every front, every figure and every bench seat (long tables to sit)', () => {
    const at = castleArrival();
    const exit = castleExitRect();
    expect(castlePath(scene, at, { x: exit.x + exit.w / 2, y: exit.y + exit.h / 2 }, grid)).not.toBeNull();
    for (const typeId of Object.keys(CASTLE.fronts)) {
      const f = castleFront(typeId)!;
      const path = castlePath(scene, at, f, grid);
      expect(path, typeId).not.toBeNull();
      expect(path!.at(-1)).toEqual(f);
    }
    for (const fig of CASTLE_FIGURES) expect(castlePath(scene, at, castleFigureAt(fig), grid), fig.id).not.toBeNull();
    // 16 benches x 2 seats: the cell in front of every bench (on its open side) is reachable.
    expect(castleSeats(scene)).toBe(32);
    for (const b of scene.items.filter((i) => i.typeId === 'hall_bench')) {
      const side = b.facing === 'down' ? -1.5 : 0.5;
      expect(castlePath(scene, at, { x: b.x, y: b.y + side * BUILD_CELL }, grid), `bench ${b.x},${b.y}`).not.toBeNull();
    }
  });

  it('every piece that opens something has a front, and every target is one of the existing panels', () => {
    for (const t of CASTLE.types) {
      const o = castleOpensOf(t.id);
      if (o === null) continue;
      expect(CASTLE_OPENS).toContain(o);
      expect(castleFront(t.id), t.id).not.toBeNull();
    }
    expect(castleFigureDesk('steward')).toBe('hall_steward_desk');
    expect(castleFigureDesk('herald')).toBe('hall_herald_stand');
    expect(castleFigureDesk('guard_w')).toBeNull();
  });

  it('the stamp lectern waits for the Book step; everything else is always there', () => {
    const none = castleScene([]);
    expect(none.items.some((i) => i.typeId === 'hall_lectern')).toBe(false);
    expect(castleScene(['book']).items.some((i) => i.typeId === 'hall_lectern')).toBe(true);
    expect(none.items.length).toBe(scene.items.length - 1);
  });

  it('the door walks you out; the arrival is not on it (arriving never sends you away)', () => {
    expect(onCastleExit(castleArrival())).toBe(false);
    const e = castleExitRect();
    expect(onCastleExit({ x: e.x + 4, y: e.y + 4 })).toBe(true);
  });

  it('figures say short, kind lines (reading pace, no banned words) and go round', () => {
    for (const f of CASTLE_FIGURES) {
      expect(f.lines.length).toBeGreaterThan(0);
      for (const l of f.lines) {
        expect(l.length, l).toBeLessThanOrEqual(CASTLE_LINE_MAX);
        expect(blockedWords(l), l).toEqual([]);
      }
      expect(castleLine(f.id, f.lines.length)).toBe(f.lines[0]);
      expect(castleLine(f.id, -1)).toBe(f.lines.at(-1));
    }
    for (const l of Object.values(CASTLE_LINES)) expect(blockedWords(l), l).toEqual([]);
    expect(castleLine('nobody', 0)).toBe('');
  });
});

describe('SQ10 the castle gate on the square', () => {
  it('the gate is the north exit, reachable from the square arrival; coming out lands on free floor off the gate', () => {
    const r = castleGateRect()!;
    expect(r).not.toBeNull();
    expect(r.y).toBe(0);
    const sq = squareScene();
    const g = squareGrid(sq);
    const mid = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    expect(onCastleGate(mid)).toBe(true);
    expect(findPath(g, squareArrival(), mid)).not.toBeNull();
    const back = castleSquareArrival()!;
    expect(onCastleGate(back)).toBe(false);
    expect(findPath(g, back, squareArrival())).not.toBeNull();
  });
});

describe('SQ10 castleView: informs only (SQ-Q4: no rewards, no timers)', () => {
  const facts = (o: Partial<CastleFacts> = {}): CastleFacts => ({ open: null, questsReady: 0, requestReady: false, errand: false, event: false, ...o });

  it('dots follow the facts', () => {
    expect(castleView(facts()).steward.ready).toBe(false);
    expect(castleView(facts({ questsReady: 2 })).steward.ready).toBe(true);
    expect(castleView(facts({ requestReady: true })).board.ready).toBe(true);
    expect(castleView(facts({ requestReady: true, open: [] })).board.ready).toBe(false);
    expect(castleView(facts({ errand: true })).errand.ready).toBe(true);
    expect(castleView(facts({ event: true })).herald.ready).toBe(true);
    expect(castleView(facts({ open: [] })).lectern.shown).toBe(false);
    expect(castleView(facts({ open: ['book'] })).lectern.shown).toBe(true);
  });

  it('carries no money, reward or time field, whatever the facts', () => {
    fc.assert(
      fc.property(
        fc.record({ q: fc.nat(50), r: fc.boolean(), e: fc.boolean(), ev: fc.boolean(), open: fc.option(fc.subarray([...STAGE_IDS]), { nil: null }) }),
        ({ q, r, e, ev, open }) => {
          const v = castleView({ open, questsReady: q, requestReady: r, errand: e, event: ev });
          const text = JSON.stringify(v);
          expect(text).not.toMatch(/gem|gold|coin|reward|ms|until|end|time|left/i);
          for (const spot of Object.values(v)) expect(Object.keys(spot).sort()).toEqual(['ready', 'shown']);
        },
      ),
    );
  });

  it('the hall data names no price, gem or gold anywhere', () => {
    expect(JSON.stringify(CASTLE.items) + JSON.stringify(CASTLE.types)).not.toMatch(/price|gems|gold"|baseValue/i);
  });
});

describe('SQ10 flag and staging', () => {
  it('?hall=0 turns it off, ?hall=1 on, else the kill switch', () => {
    expect(castleOnOf('0', true)).toBe(false);
    expect(castleOnOf('1', false)).toBe(true);
    expect(castleOnOf(null, true)).toBe(true);
    expect(castleOnOf(null, false)).toBe(false);
    expect(castleOnOf('maybe', false)).toBe(false);
  });

  it('the great hall is a staged step with its New card', () => {
    const s = stageStep('castle');
    expect(s.renown).toBeGreaterThan(0);
    expect(s.title).toMatch(/hall/i);
  });
});

describe('SQ10 the long tables: you can sit on every bench', () => {
  it('a sit plan reaches both seats of every hall bench from the arrival (the guard plans it the same way)', () => {
    for (const b of scene.items.filter((i) => i.typeId === 'hall_bench')) {
      const t = castleLookup(b.typeId);
      for (const dx of [-16, 16]) {
        const tap = { x: b.x + dx, y: b.y - 16 };
        const plan = planSit(grid, castleArrival(), b, t, tap, []);
        expect(plan, `bench ${b.x},${b.y} seat ${dx}`).not.toBeNull();
      }
    }
  });
});
