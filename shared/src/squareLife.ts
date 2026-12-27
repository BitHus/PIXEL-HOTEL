// CS2 SQUARE LIFE (docs/PLAN-CASTLE-SQUARE.md 1.3, 1.4, 5.2): what makes the castle square feel lived in, without any pressure.
// - SELLER LINES (shared/data/squareLines.json): one line of the day per seller; lines that read your tavern (a low tap, this week's
//   craving, your renown rank) win on some days. Lines only INFORM (square.test.ts bans hurry, price-cut and end-time words).
// - THE NOTICE BOARD: this week's and next week's cravings, your open commission requests (read only: they are handed in at the tavern),
//   the house rules.
// - TOWNSFOLK: 4 to 6 browsing figures of the day (looks only), walking between stall sides, the well and the board.
// - squareView: everything the client draws and the stall panel lists (front table this week + next week).
// Pure: day and week indexes come from the time passed in (UTC days, Monday weeks as cravings.ts). Nothing here is stored or pays.

import linesData from '../data/squareLines.json';
import { BUILD_CELL, COMMISSION_FROM_RANK, CRAVING_FROM_RANK, SQUARE_FOLK_MAX } from './config.ts';
import { commissionsOpen } from './commissions.ts';
import { cravings, cravingsOpen, weekIndexOf } from './cravings.ts';
import type { GameState } from './gameState.ts';
import { DRINK_TYPES, FIXED_FOOD_TYPES, getMaterialType } from './materials.ts';
import { lowStockMarks } from './refill.ts';
import { rankInfo, renownRankOf } from './renown.ts';
import {
  buildingCols, buildingRows, fixedGoods, frontTable, getStall, goodsRows, SQUARE_BOARD_CELL, squareScene, STALLS, stallFrontCells, stallOpen, stallStock, weeklyPick, type OddRow, type SquareView, type StallId, type StallRow,
  type StallView,
} from './square.ts';
import { squareFestivalAt } from './squareFestival.ts';
import { oddShelf } from './squareShelf.ts';
import type { Point } from './types.ts';

const DAY_MS = 86_400_000;

/** The UTC day index of a time (the square's day: seller lines, townsfolk). */
export const squareDayOf = (atMs: number): number => Math.floor(atMs / DAY_MS);

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------- seller lines ----------

export type LineWhen = 'always' | 'craving' | 'tap_low' | 'renown' | 'first_visit';
export interface SquareLine {
  text: string;
  when?: LineWhen;
}

export const SQUARE_LINES = (linesData as unknown as { lines: Record<StallId, SquareLine[]> }).lines;

/** What a seller may know about you: this week's craving (names, once cravings are open), a low or empty tap, your renown rank name. */
export interface SellerCtx {
  craving: { drink: string; dish: string; crop: string } | null;
  tapLow: boolean;
  rankName: string | null;
}

const nameOf = (id: string): string => {
  try {
    return getMaterialType(id as never).name;
  } catch {
    return id;
  }
};

/** The seller context of a state at a time. */
export function sellerCtx(state: GameState, atMs: number): SellerCtx {
  const t = state.tavern;
  let craving: SellerCtx['craving'] = null;
  if (cravingsOpen(t.renown)) {
    const c = cravings(weekIndexOf(atMs), state.player);
    const drink = DRINK_TYPES.find((d) => d.id === c.drink);
    const crop = Object.keys(drink?.inputs ?? {})[0];
    craving = { drink: nameOf(c.drink), dish: nameOf(c.dish), crop: crop ? nameOf(crop) : 'crops' };
  }
  const rank = renownRankOf(t.renown ?? 0);
  return {
    craving,
    tapLow: lowStockMarks(state).some((m) => m.kind === 'tap'),
    rankName: rank > 0 ? (rankInfo(rank)?.name ?? null) : null,
  };
}

/** True when a line may be said with this context. */
export function lineFits(line: SquareLine, ctx: SellerCtx): boolean {
  switch (line.when ?? 'always') {
    case 'always':
      return true;
    case 'craving':
      return ctx.craving !== null;
    case 'tap_low':
      return ctx.tapLow;
    case 'renown':
      return ctx.rankName !== null;
    case 'first_visit':
      return false;
  }
}

/** Fills {drink} {dish} {crop} {rank}. */
export function fillLine(text: string, ctx: SellerCtx): string {
  return text
    .replaceAll('{drink}', ctx.craving?.drink ?? '')
    .replaceAll('{dish}', ctx.craving?.dish ?? '')
    .replaceAll('{crop}', (ctx.craving?.crop ?? '').toLowerCase())
    .replaceAll('{rank}', ctx.rankName ?? '');
}

/** A seller's line of the day: a low-tap line when it fits; on half the days a craving line when one fits; else one of the plain and
 * renown lines, picked by the day. Falls back to the stall's own line. */
export function sellerLine(stallId: StallId, ctx: SellerCtx, day: number): string {
  const fallback = STALLS.find((s) => s.id === stallId)?.seller.line ?? '';
  const fit = (SQUARE_LINES[stallId] ?? []).filter((l) => lineFits(l, ctx));
  const h = hash(`line|${stallId}|${day}`);
  const tap = fit.filter((l) => l.when === 'tap_low');
  if (tap.length > 0) return fillLine(tap[h % tap.length]!.text, ctx);
  const crave = fit.filter((l) => l.when === 'craving');
  if (crave.length > 0 && h % 2 === 0) return fillLine(crave[(h >>> 1) % crave.length]!.text, ctx);
  const rest = fit.filter((l) => l.when !== 'craving' && l.when !== 'tap_low');
  return rest.length > 0 ? fillLine(rest[h % rest.length]!.text, ctx) : fallback;
}

// ---------- the notice board ----------

export interface SquareBoard {
  /** This week and next week (the same rotation as the tavern chalkboard). */
  weeks: { label: string; drink: string; dish: string }[];
  /** Your tavern's guests crave them (renown rank CRAVING_FROM_RANK and up). */
  cravingsOpen: boolean;
  cravingFromRank: number;
  /** Your open requests (handed in at the tavern's own board; read only here). */
  commissionsOpen: boolean;
  commissionFromRank: number;
  requests: { name: string; qty: number; gems: number; have: number; filled: boolean }[];
  rules: string[];
}

export const SQUARE_RULES: readonly string[] = [
  'Be kind to the sellers. They are up before the sun.',
  'Every price here is the same for everyone.',
  'Everything a stall sells is always on its list.',
  'Wave back. It costs nothing.',
];

export function squareBoard(state: GameState, atMs: number): SquareBoard {
  const week = weekIndexOf(atMs);
  const weeks = [0, 1].map((i) => {
    const c = cravings(week + i, state.player);
    return { label: i === 0 ? 'This week' : 'Next week', drink: nameOf(c.drink), dish: nameOf(c.dish) };
  });
  const t = state.tavern;
  const open = commissionsOpen(t.renown);
  const requests = open
    ? [...(t.commissions ?? [])]
        .sort((a, b) => a.slot - b.slot)
        .map((c) => ({ name: nameOf(c.item), qty: c.qty, gems: c.gems, have: state.player.materials[c.item as keyof typeof state.player.materials] ?? 0, filled: c.filledDay !== undefined }))
    : [];
  return {
    weeks,
    cravingsOpen: cravingsOpen(t.renown),
    cravingFromRank: CRAVING_FROM_RANK,
    commissionsOpen: open,
    commissionFromRank: COMMISSION_FROM_RANK,
    requests,
    rules: [...SQUARE_RULES],
  };
}

// ---------- the square view ----------

/** Everything the client draws and the stall panel lists (closed stalls carry no rows). Read only. */
export function squareView(state: GameState, atMs = 0, seasonForce: string | null = null): SquareView {
  const week = weekIndexOf(atMs);
  const day = squareDayOf(atMs);
  const ctx = sellerCtx(state, atMs);
  const stalls = STALLS.map((s): StallView => {
    const open = stallOpen(s);
    const rows = open ? stallStock(s.id, state, atMs) : [];
    const pick = (ids: string[]) => ids.map((id) => rows.find((r) => r.id === id)).filter((r) => r !== undefined);
    const one = (id: string | null): StallRow | null => (id === null ? null : (rows.find((r) => r.id === id) ?? null));
    // CS3 (Q4): a stall with fixed rows shows them + ONE weekly row; the others keep the CS2 front table.
    const fixedIds = fixedGoods(s.id);
    const fixed = open ? pick(fixedIds) : [];
    const front = open && fixedIds.length === 0 ? pick(frontTable(s.id, week)) : [];
    const next = open && fixedIds.length === 0 ? pick(frontTable(s.id, week + 1)) : [];
    const weekly = open ? one(weeklyPick(s.id, week)) : null;
    const nextWeekly = open ? one(weeklyPick(s.id, week + 1)) : null;
    const base: StallView = { id: s.id, sign: s.sign, awning: s.awning, seller: { ...s.seller, line: sellerLine(s.id, ctx, day) }, open, opens: s.opens ?? null, front, next, rows, fixed, weekly, nextWeekly };
    if (!open || s.id !== 'odd_shelf') return base;
    // CS5 THE ODD SHELF: this week's shelf of other stalls' goods (each row names its home stall) + next week's names.
    const shelf = oddShelf(week);
    const odd = goodsRows(shelf, state, atMs).map((r): OddRow => {
      const from = shelf.find((g) => g.kind === r.kind && g.id === r.id)!.from; // by id: a staged save's rows may miss some
      return { ...r, from, fromSign: getStall(from)?.sign ?? '' };
    });
    const nextOdd = goodsRows(oddShelf(week + 1), state, atMs).map((r) => r.name);
    return { ...base, odd, nextOdd };
  });
  // CS7: the festival dressing of the day (the event calendar, seasons.ts; looks only).
  // SQ5: the tavern front's name plaque and OPEN / CLOSED board read the tavern's own sign (tavern.ts tavernOpen: closed = the flag).
  const tavern = { name: state.player.innName, open: state.tavern.closed !== true };
  return { stalls, gems: state.player.wallet.gems, board: squareBoard(state, atMs), festival: squareFestivalAt(atMs, seasonForce), tavern };
}

// ---------- townsfolk ----------

/** At least this many browse on a day (SQUARE_FOLK_MAX at most). */
export const SQUARE_FOLK_MIN = 4;

export interface SquareFolk {
  /** The look seed (guestLook). */
  look: number;
  /** Walking speed, px/s (guests walk about 72). */
  speed: number;
}

/** Who browses today: 4 to 6 townsfolk, the same for everyone on a day. Looks only (they never buy, never pay). SQ9: `count` asks for a
 * fixed pool instead (plazaHours.ts: the hour table says how many of it are out); figure i is the same either way. */
export function squareFolk(day: number, count?: number): SquareFolk[] {
  const n = count ?? SQUARE_FOLK_MIN + (hash(`folk|${day}`) % (SQUARE_FOLK_MAX - SQUARE_FOLK_MIN + 1));
  return Array.from({ length: n }, (_, i) => {
    const h = hash(`folk|${day}|${i}`);
    return { look: 1000 + (h % 50_000), speed: 56 + (h % 17) };
  });
}

const cellPoint = (c: number, r: number): Point => ({ x: c * BUILD_CELL + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 });

/** Where townsfolk browse: at most two cells in front of every stall (the one before the seller is yours), beside the well, in front of the board.
 * Each comes with the way to face when standing there (y down: 'up' = toward the back wall). */
export function folkStops(): { at: Point; face: 'up' | 'down' | 'left' | 'right' }[] {
  const out: { at: Point; face: 'up' | 'down' | 'left' | 'right' }[] = [];
  for (const s of STALLS) {
    // Never the cell that hides the seller from the camera's first corner (south-east), nor yours.
    const [mine, ...rest] = stallFrontCells(s);
    const free = rest.filter((x) => x.c + x.r !== mine!.c + mine!.r + 1);
    for (const x of free.slice(0, 2)) out.push({ at: cellPoint(x.c, x.r), face: s.face === 'right' ? 'left' : 'up' });
  }
  // TOWN MAP slice 1: the fountain (its data footprint; SQ1 made it 6 x 6): its two sides and its front; then in front of the notice board.
  const f = squareScene().items.find((i) => i.typeId === 'square_fountain');
  if (f) {
    const w = buildingCols('square_fountain');
    const h = buildingRows('square_fountain');
    const c = Math.round(f.x / BUILD_CELL - w / 2);
    const r = Math.round(f.y / BUILD_CELL) - h;
    out.push({ at: cellPoint(c - 1, r + h / 2), face: 'right' }, { at: cellPoint(c + w, r + h / 2), face: 'left' }, { at: cellPoint(c + w / 2 - 1, r + h), face: 'up' });
  }
  out.push({ at: cellPoint(SQUARE_BOARD_CELL.col + 1, SQUARE_BOARD_CELL.row + 1), face: 'up' });
  return out;
}

/** The stop a townsfolk walks to next (never the one it stands at), and how long it lingers there (ms). Pure: the same day, figure and
 * step always give the same answer. */
export function folkNext(day: number, folk: number, step: number, from: number): { stop: number; waitMs: number } {
  const n = folkStops().length;
  const h = hash(`walk|${day}|${folk}|${step}`);
  let stop = h % n;
  if (stop === from) stop = (stop + 1 + ((h >>> 8) % (n - 1))) % n;
  return { stop, waitMs: 2500 + ((h >>> 4) % 4500) };
}
