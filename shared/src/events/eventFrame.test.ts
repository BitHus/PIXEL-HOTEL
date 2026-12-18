// EF10 EVENT FRAME: tests that run over EVERY row of shared/data/events.json (a new event needs no new test code), plus the proof that
// row 1 reproduces the live Midwinter Lights window and numbers exactly, while the frame itself stays OFF.
import { describe, expect, it } from 'vitest';
import seasonsData from '../../data/seasons.json';
import festivalsData from '../../data/squareFestivals.json';
import riddleData from '../../data/riddleTags.json';
import { isBookKeepsake } from '../book.ts';
import {
  EVENT_FRAME_ENABLED,
  MIDWINTER_BOUGH_GOAL,
  MIDWINTER_BOUGHS_PER_TREE,
  MIDWINTER_ENABLED,
  MIDWINTER_END_MS,
  MIDWINTER_LANTERNS,
  MIDWINTER_SERVE_GOAL,
  MIDWINTER_START_MS,
  MIDWINTER_STREAK_BONUS,
  MIDWINTER_STREAK_EVERY,
  MIDWINTER_STREAK_GAP_MS,
  MIDWINTER_TICKETS_PER_SERVE,
  MIDWINTER_TICKETS_WARM_BONUS,
  MIDWINTER_YEAR,
} from '../config.ts';
import { getClothing } from '../clothing.ts';
import { FURNITURE_TYPES } from '../furniture.ts';
import { getDrinkType, isDrinkId, isMaterialId } from '../materials.ts';
import { MIDWINTER, midwinterOpen } from './midwinter.ts';
import {
  activeEvents,
  EVENT_DEFS,
  type EventDef,
  type EventView,
  eventActive,
  eventLabel,
  eventLimitedIds,
  eventViews,
  eventWindowAt,
  eventWindowFor,
  getEventDef,
  parseMonthDay,
} from './eventFrame.ts';

const HOOKS = ['serve', 'serveTag', 'lanternLit', 'treeFelled'];
const KINDS = ['week', 'day', 'fair'];
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const isItem = (id: string) => isMaterialId(id) || FURNITURE_TYPES.some((f) => f.id === id) || getClothing(id) !== undefined;
/** Every key anywhere in a value (to prove a row never names gems or gold). */
const keysOf = (v: unknown): string[] =>
  Array.isArray(v) ? v.flatMap(keysOf) : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => [k, ...keysOf(x)]) : [];

/** Vite / Vitest: every data file as text, read at build time (shared has no node types). */
declare global {
  interface ImportMeta {
    glob(pattern: string, opts: { eager: true; query: '?raw'; import: 'default' }): Record<string, string>;
  }
}
const DATA_FILES = import.meta.glob('../../data/**/*.json', { eager: true, query: '?raw', import: 'default' });

/** Every shared/data JSON file except the event data itself and the item definitions (the ticket gate scans them). */
function otherDataFiles(): { name: string; text: string }[] {
  const skip = ['events.json', 'midwinter.json', 'materials.json'];
  return Object.entries(DATA_FILES)
    .filter(([name]) => !skip.includes(name.split('/').pop() ?? ''))
    .map(([name, text]) => ({ name, text }));
}

describe('EF10 event frame: every row', () => {
  it('the ticket gate really reads the data folder (sub folders too)', () => {
    const names = Object.keys(DATA_FILES);
    expect(names.length).toBeGreaterThan(20);
    expect(names.some((n) => n.endsWith('furniture/events.json'))).toBe(true);
    expect(Object.entries(DATA_FILES).some(([n, t]) => n.endsWith('/midwinter.json') && t.includes('"midwinter_ticket"'))).toBe(true);
  });

  it('has at least one row and unique ids', () => {
    expect(EVENT_DEFS.length).toBeGreaterThan(0);
    expect(new Set(EVENT_DEFS.map((d) => d.id)).size).toBe(EVENT_DEFS.length);
  });

  for (const def of EVENT_DEFS) {
    describe(`row ${def.id}`, () => {
      it('has a name, a {year} label, a known kind and a boolean kill switch', () => {
        expect(def.name.length).toBeGreaterThan(0);
        expect(def.label).toContain('{year}');
        expect(KINDS).toContain(def.kind);
        expect(typeof def.enabled).toBe('boolean');
      });

      it('has valid dates: real month-days, a sane year range, a window of 1 to 60 days', () => {
        expect(parseMonthDay(def.window.from), def.window.from).not.toBeNull();
        expect(parseMonthDay(def.window.to), def.window.to).not.toBeNull();
        expect(Number.isInteger(def.years.from)).toBe(true);
        if (def.years.to !== undefined) expect(def.years.to).toBeGreaterThanOrEqual(def.years.from);
        const w = eventWindowFor(def, def.years.from);
        const days = (w.endMs - w.startMs) / DAY;
        expect(days).toBeGreaterThanOrEqual(1);
        expect(days).toBeLessThanOrEqual(def.kind === 'day' ? 3 : 60);
      });

      it('names only items that exist; recipes are event drinks of THIS row; season and dressing exist', () => {
        for (const id of eventLimitedIds(def)) expect(isItem(id), id).toBe(true);
        for (const id of def.recipes) {
          expect(isDrinkId(id), id).toBe(true);
          if (isDrinkId(id)) expect(getDrinkType(id).event, id).toBe(def.id);
        }
        if (def.season) expect(seasonsData.seasons.some((s) => s.id === def.season && s.from === def.window.from && s.to === def.window.to), def.season).toBe(true);
        if (def.dressing) expect(festivalsData.festivals.some((f) => f.season === def.dressing), def.dressing).toBe(true);
      });

      it('uses known hooks; tags exist; goals, earns and drops are whole and positive', () => {
        const tags = riddleData.order as string[];
        for (const t of def.tasks) {
          expect(HOOKS).toContain(t.on);
          expect(Number.isInteger(t.goal) && t.goal > 0, t.id).toBe(true);
          if (t.on === 'serveTag') expect(tags).toContain(t.tag);
        }
        expect(new Set(def.tasks.map((t) => t.id)).size).toBe(def.tasks.length);
        for (const e of def.ticket?.earn ?? []) {
          expect(HOOKS).toContain(e.on);
          expect(Number.isInteger(e.n) && e.n > 0).toBe(true);
          if (e.on === 'serveTag') expect(tags).toContain(e.tag);
        }
        for (const d of def.drops) expect(HOOKS.includes(d.on) && Number.isInteger(d.n) && d.n > 0, d.item).toBe(true);
      });

      it('no gem or gold faucet: the row never names gems or gold, every limited piece is play-only furniture or a material', () => {
        const keys = keysOf(def);
        for (const bad of ['gems', 'gold', 'gem', 'coins', 'money']) expect(keys, bad).not.toContain(bad);
        for (const id of eventLimitedIds(def)) {
          expect(['gems', 'gold'], id).not.toContain(id);
          const f = FURNITURE_TYPES.find((x) => x.id === id);
          if (f) expect(f.inCatalog, id).toBe(false);
        }
      });

      it('stall: every limited row has stock, a whole ticket price and needs the row ticket', () => {
        if (def.stall.length > 0) expect(def.ticket, 'a stall needs a ticket item').toBeDefined();
        for (const r of def.stall) {
          expect(Number.isInteger(r.stock) && r.stock >= 1, r.item).toBe(true);
          expect(Number.isInteger(r.price) && r.price >= 1, r.item).toBe(true);
          // EI-A3: a stall row is limited decor or a limited wardrobe piece (the Midwinter fur mantle)
          expect(FURNITURE_TYPES.some((f) => f.id === r.item) || getClothing(r.item) !== undefined, r.item).toBe(true);
        }
      });

      it('generic ticket gate: the ticket is not taken or given by any other data file (no recipe, pack, loot, shop, quest ...)', () => {
        if (!def.ticket) return;
        const hits = otherDataFiles().filter((f) => f.text.includes(`"${def.ticket!.item}"`)).map((f) => f.name);
        expect(hits).toEqual([]);
      });

      it('EF16: every limited id is a Book keepsake (late joiners can still finish every tab)', () => {
        for (const id of eventLimitedIds(def)) expect(isBookKeepsake(id), id).toBe(true);
      });

      it('kill switch: the row switched off, or the frame switched off, never runs at any hour of its window', () => {
        const year = def.years.from;
        const w = eventWindowFor(def, year);
        const off: EventDef = { ...def, enabled: false };
        for (let t = w.startMs - DAY; t < w.endMs + DAY; t += HOUR) {
          expect(eventActive(off, t, { frame: true })).toBe(false);
          expect(eventActive(def, t, { frame: false })).toBe(false);
          expect(eventActive(off, t, { frame: true, force: [def.id] })).toBe(false);
        }
      });
    });
  }

  it("two 'week' events never overlap in any year from 2026 to 2035", () => {
    const weeks = EVENT_DEFS.filter((d) => d.kind === 'week');
    for (let y = 2026; y <= 2035; y++)
      for (let i = 0; i < weeks.length; i++)
        for (let j = i + 1; j < weeks.length; j++) {
          const wi = weeks[i] as EventDef;
          const wj = weeks[j] as EventDef;
          for (const yi of [y - 1, y]) {
            const a = eventWindowFor(wi, yi);
            const b = eventWindowFor(wj, y);
            expect(a.startMs < b.endMs && b.startMs < a.endMs, `${wi.id} ${yi} / ${wj.id} ${y}`).toBe(false);
          }
        }
  });
});

describe('EF10 event frame: Midwinter Lights is row 1 and matches the live event exactly', () => {
  const mw = getEventDef('midwinter') as EventDef;

  it('is the first row, and the frame is OFF today (no behaviour change)', () => {
    expect(EVENT_DEFS[0]?.id).toBe('midwinter');
    expect(EVENT_FRAME_ENABLED).toBe(false);
    expect(activeEvents(MIDWINTER_START_MS + DAY)).toEqual([]);
    expect(eventViews(MIDWINTER_START_MS + DAY)).toEqual([]);
  });

  it('window = MIDWINTER_START_MS .. MIDWINTER_END_MS to the millisecond, kill switch = MIDWINTER_ENABLED', () => {
    expect(eventWindowFor(mw, MIDWINTER_YEAR)).toEqual({ startMs: MIDWINTER_START_MS, endMs: MIDWINTER_END_MS });
    expect(mw.enabled).toBe(MIDWINTER_ENABLED);
    for (const t of [MIDWINTER_START_MS - 1, MIDWINTER_START_MS, MIDWINTER_END_MS - 1, MIDWINTER_END_MS]) expect(eventActive(mw, t, { frame: true }), String(t)).toBe(midwinterOpen(t));
  });

  it('the frame (switched on in the test) agrees with midwinterOpen at every hour from 2025 to 2028', () => {
    for (let t = Date.UTC(2025, 0, 1); t < Date.UTC(2029, 0, 1); t += HOUR) {
      if (eventActive(mw, t, { frame: true }) !== midwinterOpen(t)) throw new Error(`frame and live Midwinter differ at ${new Date(t).toISOString()}`);
    }
    expect(eventWindowAt(mw, Date.UTC(2027, 11, 20))).toBeNull(); // 2027 is not in the live code: the frame stays shut too
  });

  it('a forced override opens it like ?season=midwinter does (and never past the kill switch)', () => {
    const t = Date.UTC(2026, 5, 1);
    expect(eventActive(mw, t, { frame: true, force: ['midwinter'] })).toBe(midwinterOpen(t, true));
  });

  it('label, tasks, tickets, stall and rewards equal the live config and midwinter.json', () => {
    expect(eventLabel(mw, MIDWINTER_YEAR)).toBe(MIDWINTER.label);
    expect(mw.name).toBe(MIDWINTER.name);
    expect(mw.tasks.map((t) => [t.id, t.goal])).toEqual([
      ['serve', MIDWINTER_SERVE_GOAL],
      ['lanterns', MIDWINTER_LANTERNS],
      ['bough', MIDWINTER_BOUGH_GOAL],
    ]);
    expect(mw.tasks[0]?.tag).toBe('warm');
    expect(mw.drops).toEqual([{ on: 'treeFelled', item: MIDWINTER.bough, n: MIDWINTER_BOUGHS_PER_TREE }]);
    expect(mw.recipes).toEqual(MIDWINTER.recipes);
    expect(mw.rewards).toEqual(MIDWINTER.rewards);
    expect(mw.ticket?.item).toBe(MIDWINTER.ticket);
    expect(mw.ticket?.earn).toEqual([
      { on: 'serve', n: MIDWINTER_TICKETS_PER_SERVE },
      { on: 'serveTag', tag: 'warm', n: MIDWINTER_TICKETS_WARM_BONUS },
    ]);
    expect(mw.ticket?.streak).toEqual({ gapMs: MIDWINTER_STREAK_GAP_MS, every: MIDWINTER_STREAK_EVERY, bonus: MIDWINTER_STREAK_BONUS });
    expect(mw.stall.map((r) => ({ id: r.item, price: r.price, stock: r.stock }))).toEqual(MIDWINTER.shop.rows);
    expect(mw.host?.name).toBe(MIDWINTER.shop.seller.name);
  });

  it('the view (frame on) shows the dated label and window', () => {
    const v = eventViews(MIDWINTER_START_MS + DAY, { frame: true })[0] as EventView;
    expect(v).toMatchObject({ id: 'midwinter', label: MIDWINTER.label, startMs: MIDWINTER_START_MS, endMs: MIDWINTER_END_MS });
    expect(v.enables.recipes).toEqual(['pinewarm_cider']);
    expect(v.enables.season).toBe('midwinter');
  });
});

describe('parseMonthDay', () => {
  it('takes real days and refuses the rest', () => {
    expect(parseMonthDay('12-15')).toEqual({ m: 12, d: 15 });
    for (const bad of ['02-29', '13-01', '00-10', '04-31', '1-5', '12-1', 'xx-yy']) expect(parseMonthDay(bad), bad).toBeNull();
  });
});
