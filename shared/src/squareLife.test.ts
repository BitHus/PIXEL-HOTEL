import { describe, expect, it } from 'vitest';
import linesData from '../data/squareLines.json';
import { SQUARE_FOLK_MAX } from './config.ts';
import { cravings, weekIndexOf, weekStartMs } from './cravings.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType } from './materials.ts';
import { blockedWords } from './net/chatFilter.ts';
import { createNewPlayer } from './newPlayer.ts';
import {
  frontTable, onSquareArch, onSquareHotelDoor, squareArrival, squareGrid, squareHotelArrival, squareHotelDoorRect, squarePath, squareScene,
  STALL_IDS, spotlightIds, stallGoods,
} from './square.ts';
import {
  folkNext, folkStops, lineFits, SQUARE_FOLK_MIN, SQUARE_LINES, squareBoard, squareDayOf, squareFolk, squareView, sellerCtx, sellerLine, type SellerCtx,
} from './squareLife.ts';
import { BUILD_CELL, SQUARE_FRONT_TABLE } from './config.ts';

const fresh = (): GameState => createNewPlayer(undefined, 0);
const withRenown = (s: GameState, renown: number): GameState => ({ ...s, tavern: { ...s.tavern, renown } });
/** A Wednesday in Dec 2026. */
const AT = Date.UTC(2026, 11, 2, 12);
const PLAIN: SellerCtx = { craving: null, tapLow: false, rankName: null };

describe('square seller lines (CS2)', () => {
  it('every stall has lines, each with a known condition and known placeholders', () => {
    for (const id of STALL_IDS) {
      const lines = SQUARE_LINES[id];
      expect(lines?.length, id).toBeGreaterThanOrEqual(3);
      expect(lines!.some((l) => (l.when ?? 'always') === 'always'), id).toBe(true);
      for (const l of lines!) {
        expect(['always', 'craving', 'tap_low', 'renown', 'first_visit']).toContain(l.when ?? 'always');
        for (const ph of l.text.match(/\{[a-z]+\}/g) ?? []) expect(['{drink}', '{dish}', '{crop}', '{rank}']).toContain(ph);
        expect(l.text.length).toBeLessThanOrEqual(90);
      }
    }
  });

  it('no pressure and no bad words: lines only inform', () => {
    const text = JSON.stringify(linesData.lines).toLowerCase();
    for (const bad of ['last chance', 'today only', 'hurry', 'sold out', '% off', 'discount', 'sale', 'limited', 'ends soon', 'only today', "don't miss", 'before it', 'while it lasts', 'buy now', 'cheap', 'deal'])
      expect(text.includes(bad), bad).toBe(false);
    for (const id of STALL_IDS) for (const l of SQUARE_LINES[id]!) expect(blockedWords(l.text), l.text).toEqual([]);
  });

  it('a new tavern: no craving, no rank, no low tap; plain lines only', () => {
    const ctx = sellerCtx(fresh(), AT);
    expect(ctx).toEqual(PLAIN);
    for (let day = 0; day < 30; day++)
      for (const id of STALL_IDS) {
        const line = sellerLine(id, ctx, day);
        expect(line).not.toMatch(/\{|\}/);
        expect(SQUARE_LINES[id]!.filter((l) => lineFits(l, ctx)).map((l) => l.text)).toContain(line);
      }
  });

  it('the line of the day is the same for everyone on a day and changes over days', () => {
    expect(sellerLine('plank_peg', PLAIN, 20_000)).toBe(sellerLine('plank_peg', PLAIN, 20_000));
    const seen = new Set(Array.from({ length: 20 }, (_, d) => sellerLine('plank_peg', PLAIN, d)));
    expect(seen.size).toBeGreaterThan(2);
  });

  it('the greengrocer names this week\'s craved drink and its crop once cravings are open (renown rank 2)', () => {
    const s = withRenown(fresh(), 700);
    const ctx = sellerCtx(s, AT);
    const c = cravings(weekIndexOf(AT));
    expect(ctx.craving?.drink).toBe(getMaterialType(c.drink as never).name);
    expect(ctx.craving?.dish).toBe(getMaterialType(c.dish as never).name);
    expect(ctx.rankName).toBe('Warm stop');
    const lines = Array.from({ length: 14 }, (_, d) => sellerLine('seed_barrow', ctx, d));
    expect(lines.some((l) => l.includes(ctx.craving!.drink) || l.includes(ctx.craving!.dish))).toBe(true);
    expect(lines.some((l) => !l.includes(ctx.craving!.drink) && !l.includes(ctx.craving!.dish))).toBe(true);
    // Rank 1 only: no craving yet, but the rank name.
    const r1 = sellerCtx(withRenown(fresh(), 200), AT);
    expect(r1.craving).toBeNull();
    expect(r1.rankName).toBe('Known door');
  });

  it('a low tap: the cooper says so (a tap_low line wins)', () => {
    const s = fresh();
    const low: GameState = { ...s, tavern: { ...s.tavern, taps: s.tavern.taps.map((t) => ({ ...t, mugs: 1 })) } };
    expect(s.tavern.taps.length).toBeGreaterThan(0);
    const ctx = sellerCtx(low, AT);
    expect(ctx.tapLow).toBe(true);
    for (let d = 0; d < 5; d++) expect(sellerLine('hoop_stave', ctx, d)).toMatch(/tap/i);
  });

  it('falls back to the stall line when nothing fits', () => {
    expect(sellerLine('odd_shelf', PLAIN, 3).length).toBeGreaterThan(0);
  });
});

describe('weekly front table (CS2, CQ3)', () => {
  it('one cycle shows every good of the stall; weeks differ; small stalls show everything', () => {
    for (const id of STALL_IDS) {
      const goods = spotlightIds(id); // R21-PACK-1: packs have their own rows, never the front table
      if (goods.length <= SQUARE_FRONT_TABLE) {
        expect(frontTable(id, 1)).toEqual(goods);
        expect(frontTable(id, 2)).toEqual(goods);
        continue;
      }
      const weeks = Math.ceil(goods.length / SQUARE_FRONT_TABLE);
      for (const cycle of [0, 7, 300]) {
        const seen = new Set<string>();
        for (let w = cycle * weeks; w < (cycle + 1) * weeks; w++) {
          const f = frontTable(id, w);
          expect(f).toHaveLength(SQUARE_FRONT_TABLE);
          expect(new Set(f).size).toBe(SQUARE_FRONT_TABLE);
          for (const x of f) seen.add(x);
        }
        expect(seen.size, `${id} cycle ${cycle}`).toBe(goods.length);
      }
      expect(frontTable(id, 4000)).not.toEqual(frontTable(id, 4001));
    }
  });

  it('the view shows this week and next week; every spotlit good is also in Everything at the same price', () => {
    const v = squareView(fresh(), AT);
    const peg = v.stalls.find((s) => s.id === 'plank_peg')!;
    const w = weekIndexOf(AT);
    // A good a staged save has not discovered yet (e.g. the curio shelf) is not in its rows, so it is not spotlit either (MI-1 moved the rotation onto one).
    const shown = (ids: string[]): string[] => ids.filter((id) => peg.rows.some((r) => r.id === id));
    expect(peg.front.map((r) => r.id)).toEqual(shown(frontTable('plank_peg', w)));
    expect(peg.next.map((r) => r.id)).toEqual(shown(frontTable('plank_peg', w + 1)));
    for (const r of [...peg.front, ...peg.next]) expect(peg.rows.find((x) => x.id === r.id)?.price).toBe(r.price);
    // A week later the spotlight moved on by one week, for everyone.
    const later = squareView(fresh(), AT + 7 * 86_400_000).stalls.find((s) => s.id === 'plank_peg')!;
    expect(later.front.map((r) => r.id)).toEqual(peg.next.map((r) => r.id));
    expect(JSON.stringify(v)).not.toMatch(/until|ends|expire|deadline|countdown/i);
  });

  it('is read only', () => {
    const s = fresh();
    const before = JSON.stringify(s);
    squareView(s, AT);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('square notice board (CS2)', () => {
  it('shows this week and next week of the cravings rotation', () => {
    const b = squareBoard(fresh(), AT);
    const w = weekIndexOf(AT);
    expect(b.weeks.map((x) => x.label)).toEqual(['This week', 'Next week']);
    expect(b.weeks[0]!.drink).toBe(getMaterialType(cravings(w).drink as never).name);
    expect(b.weeks[1]!.dish).toBe(getMaterialType(cravings(w + 1).dish as never).name);
    expect(b.cravingsOpen).toBe(false);
    expect(b.commissionsOpen).toBe(false);
    expect(b.requests).toEqual([]);
    expect(b.rules.length).toBeGreaterThan(0);
    // The board is the same all week.
    expect(squareBoard(fresh(), weekStartMs(w))).toEqual(squareBoard(fresh(), weekStartMs(w + 1) - 1));
  });

  it('lists your open requests once the commission board is open', () => {
    const s = withRenown(fresh(), 200);
    const withReq: GameState = { ...s, tavern: { ...s.tavern, commissions: [{ slot: 0, item: 'turnip', qty: 3, gems: 9, renown: 24 }] as never } };
    const b = squareBoard(withReq, AT);
    expect(b.commissionsOpen).toBe(true);
    expect(b.requests).toEqual([{ name: getMaterialType('turnip' as never).name, qty: 3, gems: 9, have: withReq.player.materials.turnip ?? 0, filled: false }]);
  });
});

describe('square townsfolk (CS2)', () => {
  it('4 to 6 browse on a day, the same for everyone that day', () => {
    const counts = new Set<number>();
    for (let d = 20_000; d < 20_060; d++) {
      const f = squareFolk(d);
      expect(f.length).toBeGreaterThanOrEqual(SQUARE_FOLK_MIN);
      expect(f.length).toBeLessThanOrEqual(SQUARE_FOLK_MAX);
      expect(squareFolk(d)).toEqual(f);
      counts.add(f.length);
      for (const x of f) expect(x.speed).toBeGreaterThan(40);
    }
    expect(counts.size).toBeGreaterThan(1);
    expect(squareDayOf(AT)).toBe(Math.floor(AT / 86_400_000));
  });

  it('every browsing stop is a free cell reachable from the arrival', () => {
    const sc = squareScene();
    const grid = squareGrid(sc);
    const stops = folkStops();
    expect(stops.length).toBeGreaterThan(10);
    for (const s of stops) {
      expect(squarePath(sc, squareArrival(), s.at, grid), JSON.stringify(s.at)).not.toBeNull();
      expect(onSquareArch(s.at)).toBe(false);
      expect(onSquareHotelDoor(s.at)).toBe(false);
    }
  });

  it('the next stop is never the one it stands at; lingering stays between 2.5 and 7 s', () => {
    const n = folkStops().length;
    for (let step = 0; step < 200; step++) {
      const from = step % n;
      const r = folkNext(20_000, step % 6, step, from);
      expect(r.stop).not.toBe(from);
      expect(r.stop).toBeGreaterThanOrEqual(0);
      expect(r.stop).toBeLessThan(n);
      expect(r.waitMs).toBeGreaterThanOrEqual(2500);
      expect(r.waitMs).toBeLessThan(7000);
    }
  });
});

describe('the Grand Hotel door on the square (CS2, CQ2)', () => {
  it('sits on the back wall, is reachable, and coming out never stands on it or the arch', () => {
    const sc = squareScene();
    const grid = squareGrid(sc);
    const door = squareHotelDoorRect();
    expect(door.y).toBe(0);
    const mid = { x: door.x + door.w / 2, y: door.y + BUILD_CELL / 2 };
    expect(onSquareHotelDoor(mid)).toBe(true);
    expect(squarePath(sc, squareArrival(), mid, grid)).not.toBeNull();
    const out = squareHotelArrival();
    expect(onSquareHotelDoor(out)).toBe(false);
    expect(onSquareArch(out)).toBe(false);
    expect(squarePath(sc, out, squareArrival(), grid)).not.toBeNull();
    expect(onSquareHotelDoor(squareArrival())).toBe(false);
  });
});

import { marketNote as _marketNote, STALL_IDS as _STALLS } from './square.ts';
describe('I5 marketNote', () => {
  it('is calm, deterministic and rotates through every stall', () => {
    const seen = new Set<string>();
    for (let w = 0; w < _STALLS.length; w++) {
      const n = _marketNote(w);
      expect(n).not.toBeNull();
      expect(_marketNote(w)).toEqual(n);
      seen.add(n!.stall);
    }
    expect(seen.size).toBe(_STALLS.length);
    expect(_marketNote(-3)).not.toBeNull();
  });
});
