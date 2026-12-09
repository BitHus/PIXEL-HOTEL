import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, SQUARE_FOLK_MAX } from './config.ts';
import { cellAt, isCellFree } from './nav.ts';
import { blockedWords } from './net/chatFilter.ts';
import {
  buskerLine, carriesCrate, crierLine, faceToward, PLAZA_FIXED_ROLES, PLAZA_HOURS, PLAZA_LINES, plazaCrowd, plazaFolkPool, plazaHourAt, plazaSpots, rimSitter,
} from './plazaHours.ts';
import { squareArrival, squareGrid, squarePath, squareScene, TOWN } from './square.ts';
import { squareFolk } from './squareLife.ts';

const scene = squareScene();
const grid = squareGrid(scene);
const reach = (p: { x: number; y: number }): boolean => {
  const path = squarePath(scene, squareArrival(), p, grid);
  return path !== null && path.length >= 1;
};
const free = (p: { x: number; y: number }): boolean => {
  const c = cellAt(grid, p);
  return isCellFree(grid, c.c, c.r);
};

describe('SQ9 the hour table', () => {
  it('rows run in order from 0 and cover the day', () => {
    expect(PLAZA_HOURS[0]!.from).toBe(0);
    for (let i = 1; i < PLAZA_HOURS.length; i++) expect(PLAZA_HOURS[i]!.from).toBeGreaterThan(PLAZA_HOURS[i - 1]!.from);
    expect(PLAZA_HOURS[PLAZA_HOURS.length - 1]!.from).toBeLessThan(24);
  });

  it('never more than the peak out at once (gate guards fixed on top); rim sitters are walkers', () => {
    for (const r of PLAZA_HOURS) {
      expect(plazaCrowd(r), r.key).toBeLessThanOrEqual(SQUARE_FOLK_MAX);
      expect(r.rim).toBeLessThanOrEqual(r.walkers);
      expect(r.carry).toBeGreaterThanOrEqual(0);
      expect(r.carry).toBeLessThanOrEqual(1);
    }
    expect(PLAZA_FIXED_ROLES).toBe(TOWN.hourLife!.guards.length);
    expect(plazaFolkPool()).toBeLessThanOrEqual(SQUARE_FOLK_MAX);
    // Midday is the full market; the night is the quietest.
    const mid = plazaHourAt(12.5);
    expect(mid.key).toBe('midday');
    expect(mid.walkers).toBe(plazaFolkPool());
    expect(plazaHourAt(23).walkers).toBeLessThanOrEqual(Math.min(...PLAZA_HOURS.map((r) => r.walkers)));
  });

  it('BOX NPCS 9 DEC: about a third fewer strollers than SQ9 (owner: "maybe fewer NPCs?"), never more than 3 out', () => {
    // Hour-weighted strollers over a day (SQ9 had 75: 5 at midday); daytime 7.5 h to 21.5 h had 60.
    const weighted = (from: number, to: number): number => {
      let n = 0;
      for (let h = from; h < to; h += 0.25) n += plazaHourAt(h).walkers * 0.25;
      return n;
    };
    expect(plazaFolkPool()).toBeLessThanOrEqual(3);
    expect(weighted(0, 24)).toBeLessThanOrEqual(75 * 0.7);
    expect(weighted(7.5, 21.5)).toBeLessThanOrEqual(60 * 0.67);
    // Still lively: somebody strolls at every hour, more by day than at night.
    for (const r of PLAZA_HOURS) expect(r.walkers, r.key).toBeGreaterThan(0);
    expect(plazaHourAt(12).walkers).toBeGreaterThan(plazaHourAt(23).walkers);
  });

  it('the roles keep their hours: sweeper early, crier by day, busker evening, lamplighter at dusk, lanterns at night', () => {
    expect(plazaHourAt(6).sweeper).toBe(true);
    expect(plazaHourAt(14).sweeper).toBe(false);
    for (const h of [8, 12, 16.5]) expect(plazaHourAt(h).crier, String(h)).toBe(true);
    for (const h of [3, 19, 23]) expect(plazaHourAt(h).crier, String(h)).toBe(false);
    expect(plazaHourAt(17.5).busker).toBe(true);
    expect(plazaHourAt(12).busker).toBe(false);
    expect(plazaHourAt(19.5).lamplighter).toBe(true);
    expect(plazaHourAt(17.5).lamplighter).toBe(false);
    expect(plazaHourAt(1).lantern).toBe(true);
    expect(plazaHourAt(12).lantern).toBe(false);
    expect(plazaHourAt(19.5).rim).toBeGreaterThan(0);
  });

  it('any hour wraps round midnight and gives a row (pure)', () => {
    fc.assert(
      fc.property(fc.double({ min: -100, max: 100, noNaN: true }), (h) => {
        const r = plazaHourAt(h);
        expect(r).toBe(plazaHourAt(h + 24));
        expect(PLAZA_HOURS).toContain(r);
      }),
    );
    expect(plazaHourAt(Number.NaN).key).toBe('midday');
    expect(plazaHourAt(24).key).toBe('night');
  });

  it('the day\'s pool keeps the figures of the day (figure i looks the same with or without a pool size)', () => {
    for (let day = 0; day < 30; day++) {
      const day0 = squareFolk(day);
      const pool = squareFolk(day, plazaFolkPool());
      expect(pool.length).toBe(plazaFolkPool());
      day0.forEach((f, i) => i < pool.length && expect(pool[i]).toEqual(f));
    }
  });

  it('rim sitters and crates are fixed by the inputs', () => {
    const ev = plazaHourAt(19);
    const sitters = Array.from({ length: ev.walkers }, (_, i) => i).filter((i) => rimSitter(ev, i, 0));
    expect(sitters.length).toBe(ev.rim);
    expect(rimSitter(ev, ev.walkers - 1, 1)).toBe(false);
    expect(Array.from({ length: 40 }, (_, s) => carriesCrate(plazaHourAt(23), 0, s)).some(Boolean)).toBe(false);
    const early = Array.from({ length: 200 }, (_, s) => carriesCrate(plazaHourAt(6), 1, s)).filter(Boolean).length;
    expect(early).toBeGreaterThan(100);
    expect(carriesCrate(plazaHourAt(6), 3, 7)).toBe(carriesCrate(plazaHourAt(6), 3, 7));
  });
});

describe('SQ9 where they stand', () => {
  const s = plazaSpots(scene, grid);

  it('guards, crier and busker stand on free cells you can reach; the guards flank the south arch', () => {
    expect(s.guards.length).toBe(2);
    const arch = TOWN.exits.find((e) => e.id === 'south')!;
    const gate = TOWN.exits.find((e) => e.id === 'north')!;
    const xs = s.guards.map((g) => g.at.x / BUILD_CELL).sort((a, b) => a - b);
    expect(xs[0]).toBeLessThan(arch.col);
    expect(xs[1]).toBeGreaterThan(arch.col);
    for (const g of s.guards) expect(Math.abs(g.at.y / BUILD_CELL - arch.row)).toBeLessThan(3);
    for (const p of [...s.guards, s.crier!, s.busker!]) {
      expect(free(p.at), JSON.stringify(p)).toBe(true);
      expect(reach(p.at), JSON.stringify(p)).toBe(true);
    }
    // The crier is near the castle gate, the busker near the fountain.
    expect(Math.hypot(s.crier!.at.x / BUILD_CELL - gate.col, s.crier!.at.y / BUILD_CELL - gate.row)).toBeLessThan(6);
    expect(Math.hypot(s.busker!.at.x / BUILD_CELL - TOWN.plaza.col, s.busker!.at.y / BUILD_CELL - TOWN.plaza.row)).toBeLessThan(TOWN.plaza.r);
  });

  it('the lamplighter has a round of lamps, every stop free and reachable', () => {
    expect(s.lamps.length).toBeGreaterThanOrEqual(4);
    for (const l of s.lamps) {
      expect(free(l.at)).toBe(true);
      expect(reach(l.at)).toBe(true);
    }
  });

  it('rim seats sit on the fountain rim, their first step is a free reachable cell', () => {
    expect(s.rim.length).toBeGreaterThanOrEqual(3);
    for (const r of s.rim) {
      expect(free(r.approach)).toBe(true);
      expect(reach(r.approach)).toBe(true);
      expect(Math.hypot(r.approach.x - r.seat.x, r.approach.y - r.seat.y)).toBeLessThan(BUILD_CELL * 1.6);
    }
  });

  it('two ways in and out, both reachable', () => {
    expect(s.exits.length).toBe(2);
    for (const e of s.exits) expect(reach(e)).toBe(true);
  });

  it('faceToward picks the dominant axis', () => {
    expect(faceToward({ x: 0, y: 0 }, { x: 5, y: 1 })).toBe('right');
    expect(faceToward({ x: 0, y: 0 }, { x: 1, y: -5 })).toBe('up');
  });
});

describe('SQ9 the crier and the busker only inform', () => {
  const all = (): string[] => [...PLAZA_LINES.crier.open, ...PLAZA_LINES.crier.craving, ...PLAZA_LINES.crier.festival, ...PLAZA_LINES.busker];

  it('lines are short, clean and carry no pressure, price or money', () => {
    expect(PLAZA_LINES.crier.open.length).toBeGreaterThanOrEqual(4);
    expect(PLAZA_LINES.busker.length).toBeGreaterThanOrEqual(3);
    for (const l of all()) {
      expect(l.length, l).toBeLessThanOrEqual(70);
      expect(l.trim(), l).toBe(l);
      expect(blockedWords(l), l).toEqual([]);
    }
    const text = all().join(' ').toLowerCase();
    for (const bad of ['last chance', 'today only', 'hurry', 'sold out', '% off', 'discount', 'sale', 'limited', 'ends soon', 'only today', "don't miss", 'buy now', 'cheap', 'deal', 'gem', 'gold', 'coin', 'price', 'reward', 'free'])
      expect(text.includes(bad), bad).toBe(false);
  });

  it('the crier tells the festival and the craving only when there is one, filled in', () => {
    const none = { craving: null, festival: null };
    for (let n = 0; n < 12; n++) expect(PLAZA_LINES.crier.open).toContain(crierLine(none, n));
    const news = { craving: { drink: 'Root ale', dish: 'Roasted turnip' }, festival: 'Harvest Fair' };
    const lines = Array.from({ length: 12 }, (_, n) => crierLine(news, n));
    expect(lines.some((l) => l.includes('Harvest Fair'))).toBe(true);
    expect(lines.some((l) => l.includes('Root ale') || l.includes('Roasted turnip'))).toBe(true);
    for (const l of lines) expect(l.includes('{')).toBe(false);
    expect(crierLine(news, 5)).toBe(crierLine(news, 5));
  });

  it('the busker has a line for every call', () => {
    for (let n = 0; n < 10; n++) expect(PLAZA_LINES.busker).toContain(buskerLine(n));
  });
});
