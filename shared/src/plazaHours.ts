// SQ9 PLAZA LIFE BY THE HOUR (docs/PLAN-SQUARE-POLISH.md SQ9, = LW15): who is out on the castle square at an hour. Early the sweeper
// works and carriers bring crates; midday is the full market (3 walkers + the crier; BOX NPCS 9 DEC, owner "maybe fewer NPCs?": about a third fewer strollers than SQ9's 5, so every
// doll can be the real doll at any zoom and online players have room); in the evening a
// BUSKER plays south of the fountain and people sit on the fountain RIM; at dusk the LAMPLIGHTER walks the plaza lamps; at night the
// square is quiet and the two GATE GUARDS at the south arch hold lanterns (they salute once a visit as you pass). A town CRIER by the castle gate tells this week's craving and the festival by day:
// it INFORMS only (no price, no hurry, pays nothing; plazaHours.test.ts bans the words). Looks only: nothing here pays, stores or sells.
// Pure: the hour (local, 0..24) is passed in; places come from the town data (stalls.json town.hourLife, the lamps, the rim).

import data from '../data/townLines.json';
import { BUILD_CELL } from './config.ts';
import { cellAt, isCellFree, nearestFreeCell, type NavGrid } from './nav.ts';
import { seatSpots } from './seats.ts';
import { SQUARE_HOTEL_DOOR, squareLookup, TOWN, type SquareScene } from './square.ts';
import type { Facing, Point } from './types.ts';

export type PlazaKey = 'night' | 'early' | 'morning' | 'midday' | 'evening' | 'dusk';

/** What the square looks like from an hour on (until the next row). */
export interface PlazaHour {
  key: PlazaKey;
  /** Local hour this row starts at (0..24). */
  from: number;
  /** Townsfolk out walking (the first `walkers` of the day's pool). */
  walkers: number;
  /** Of them, how many like to sit on the fountain rim. */
  rim: number;
  /** Share of walks (0..1) that carry a crate. */
  carry: number;
  /** The sweeper sweeps (else it idles like any stander). */
  sweeper: boolean;
  crier: boolean;
  busker: boolean;
  lamplighter: boolean;
  /** The two gate guards (always there) hold a lantern instead of a sword. */
  lantern: boolean;
}

const row = (key: PlazaKey, from: number, walkers: number, o: Partial<Omit<PlazaHour, 'key' | 'from' | 'walkers'>> = {}): PlazaHour => ({
  key, from, walkers, rim: 0, carry: 0, sweeper: false, crier: false, busker: false, lamplighter: false, lantern: false, ...o,
});

/** The hour table, in order of `from` (local hours). Walkers + crier + busker + lamplighter never pass SQUARE_FOLK_MAX (test: the
 * dolls on the square stay what they were before SQ9; the two guards took the old gate_guard stander's place + one). */
export const PLAZA_HOURS: readonly PlazaHour[] = [
  row('night', 0, 1, { lantern: true }),
  row('early', 5, 2, { carry: 0.7, sweeper: true, lantern: true }),
  row('morning', 7.5, 3, { carry: 0.5, sweeper: true, crier: true }),
  row('midday', 10, 3, { rim: 1, carry: 0.2, crier: true }),
  row('evening', 17, 3, { rim: 2, busker: true }),
  row('dusk', 18.5, 2, { rim: 1, busker: true, lamplighter: true }),
  row('night', 21.5, 1, { lantern: true }),
];

/** The fixed roles that stand all day (the two gate guards at the south arch): not part of the crowd. */
export const PLAZA_FIXED_ROLES = 2;

/** The row of an hour (any number: wraps round midnight; NaN = midday). */
export function plazaHourAt(hour: number): PlazaHour {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 12;
  let out = PLAZA_HOURS[0]!;
  for (const r of PLAZA_HOURS) if (h >= r.from) out = r;
  return out;
}

/** The hour figures out at once (walkers + crier + busker + lamplighter; the gate guards are fixed). */
export const plazaCrowd = (r: PlazaHour): number => r.walkers + (r.crier ? 1 : 0) + (r.busker ? 1 : 0) + (r.lamplighter ? 1 : 0);

/** How many townsfolk the day's pool must hold: the most walkers of any hour. */
export const plazaFolkPool = (): number => Math.max(...PLAZA_HOURS.map((r) => r.walkers));

/** True when townsfolk `i` sits on the rim on its `step`-th trip at this hour (the last `rim` walkers, every other trip). */
export const rimSitter = (r: PlazaHour, i: number, step: number): boolean => r.rim > 0 && i >= r.walkers - r.rim && i < r.walkers && step % 2 === 0;

/** True when the `step`-th walk of townsfolk `i` carries a crate at this hour (pure: same inputs, same answer). */
export function carriesCrate(r: PlazaHour, i: number, step: number): boolean {
  if (r.carry <= 0) return false;
  return (hash(`carry|${i}|${step}`) % 100) / 100 < r.carry;
}

// ---------- where they stand ----------

export interface PlazaSpot {
  at: Point;
  face: Facing;
}
/** A rim seat: where the doll sits, the way it faces (out, away from the water) and the free cell it walks to first. */
export interface RimSeat {
  seat: Point;
  face: Facing;
  approach: Point;
}

export interface PlazaSpots {
  guards: PlazaSpot[];
  crier: PlazaSpot | null;
  busker: PlazaSpot | null;
  /** Where the lamplighter stands at each plaza lamp (and the lamp's own point), in walking order round the plaza. */
  lamps: (PlazaSpot & { lamp: Point })[];
  rim: RimSeat[];
  /** Where townsfolk come in and go out: the south arch and the Grand Hotel's front door. */
  exits: Point[];
}

const cellPoint = (c: number, r: number): Point => ({ x: c * BUILD_CELL + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 });
const STEP: Readonly<Record<Facing, Point>> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/** The way from a point toward another (the dominant axis). */
export function faceToward(from: Point, to: Point): Facing {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** The places of the hour roles on a square (from the town data and its items). */
export function plazaSpots(scene: SquareScene, grid: NavGrid): PlazaSpots {
  const life = TOWN.hourLife;
  const plaza = cellPoint(TOWN.plaza.col, TOWN.plaza.row);
  const spot = (c: [number, number] | undefined): PlazaSpot | null => {
    if (!c) return null;
    const at = cellPoint(c[0], c[1]);
    return { at, face: 'down' };
  };
  const guards = (life?.guards ?? []).map((c) => spot(c)!);
  const crier = spot(life?.crier);
  const busker = spot(life?.busker);
  // The lamps round the plaza (within its radius + 2 cells), in order of their angle round the middle: a walk round, not a zigzag.
  const reach = (TOWN.plaza.r + 2) * BUILD_CELL;
  const lamps = scene.items
    .filter((i) => i.typeId === 'square_lamp' && Math.hypot(i.x - plaza.x, i.y - BUILD_CELL / 2 - plaza.y) <= reach)
    .map((i) => {
      const lamp = { x: i.x, y: i.y - BUILD_CELL / 2 };
      const toward = { x: lamp.x + Math.sign(plaza.x - lamp.x) * BUILD_CELL, y: lamp.y + Math.sign(plaza.y - lamp.y) * BUILD_CELL };
      const k = nearestFreeCell(grid, toward);
      if (k === null) return null;
      const at = cellPoint(k % grid.cols, Math.floor(k / grid.cols));
      return { at, face: faceToward(at, lamp), lamp, angle: Math.atan2(lamp.y - plaza.y, lamp.x - plaza.x) };
    })
    .filter((x): x is PlazaSpot & { lamp: Point; angle: number } => x !== null)
    .sort((a, b) => a.angle - b.angle)
    .map(({ at, face, lamp }) => ({ at, face, lamp }));
  // The rim seats (square_rim pieces lie on the fountain and face out): the approach is the free cell one step out.
  const rim: RimSeat[] = [];
  for (const item of scene.items) {
    if (item.typeId !== 'square_rim') continue;
    for (const s of seatSpots(item, squareLookup(item.typeId))) {
      const d = STEP[s.facing];
      const c = cellAt(grid, s);
      const ac = { c: c.c + d.x, r: c.r + d.y };
      if (!isCellFree(grid, ac.c, ac.r)) continue;
      rim.push({ seat: { x: s.x, y: s.y }, face: s.facing, approach: cellPoint(ac.c, ac.r) });
    }
  }
  const south = TOWN.exits.find((e) => e.id === 'south');
  const exits = [
    ...(south ? [cellPoint(Math.min(grid.cols - 1, south.col), Math.min(grid.rows - 1, south.row))] : []),
    cellPoint(SQUARE_HOTEL_DOOR.col, 0),
  ].filter((p) => {
    const c = cellAt(grid, p);
    return isCellFree(grid, c.c, c.r);
  });
  return { guards, crier, busker, lamps, rim, exits };
}

// ---------- what they say ----------

export interface PlazaLines {
  crier: { open: string[]; craving: string[]; festival: string[] };
  busker: string[];
}
export const PLAZA_LINES = (data as unknown as { plaza: PlazaLines }).plaza;

/** What the crier knows: this week's craving (names; null until your guests crave things) and the festival's name (null = none). */
export interface CrierNews {
  craving: { drink: string; dish: string } | null;
  festival: string | null;
}

/** The crier's `n`-th call: the festival and the craving take turns with the plain town news (filled in; informs only). */
export function crierLine(news: CrierNews, n: number): string {
  const L = PLAZA_LINES.crier;
  const k = ((n % 3) + 3) % 3;
  const pick = (list: string[]): string => list[(hash(`crier|${n}`) >>> 2) % list.length]!;
  if (k === 0 && news.festival) return pick(L.festival).replaceAll('{festival}', news.festival);
  if (k === 1 && news.craving) return pick(L.craving).replaceAll('{drink}', news.craving.drink).replaceAll('{dish}', news.craving.dish);
  return pick(L.open);
}

/** What the busker says when you stop by (the `n`-th time). */
export const buskerLine = (n: number): string => PLAZA_LINES.busker[hash(`busk|${n}`) % PLAZA_LINES.busker.length]!;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
