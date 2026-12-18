// F-C THE WEEKLY WEIGH-IN (docs/RESEARCH-PIXELWORLDS-NETHER-FISH-MINE.md F-C, solo first; PLAN-DEPTH-14DEC F4 'wanted board').
// Each week (Monday 00:00 UTC, cravings.ts) ONE target species of the lake's common and rare fish, the same for everyone: a fixed cycle
// through WEIGH_IN_POOL (never the same fish two weeks running, every fish once in |pool| weeks). Landing the target weighs it in at once
// (no trip to a board: the catch is the weigh-in); the heaviest of the week counts. WEIGH_IN_MARKS are fixed sizes per species (a share of
// its size range): everyone over a mark gets the same prize, ONCE a week per mark; items only (ledger 'fish', note 'weigh-in ...'), NEVER
// gems or gold, no entry ticket, no ranking. State lives in Player.seen (no SAVE bump, like farmOrders.ts): 'weighcm:<week>' = the best cm
// this week, 'weighin:<week>' = marks paid this week. Pure.

import { WEIGH_IN_ENABLED, WEIGH_IN_MARKS } from './config.ts';
import { weekIndexOf } from './cravings.ts';
import { BASE_CATCH_TYPES, type CatchType, getCatchType } from './fish.ts';
import { fishWeightG } from './fishWeight.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType } from './materials.ts';
import { addSeen } from './seen.ts';
import type { MaterialId, SeenMap } from './types.ts';

/** The fish a week can ask for: lake fish (no place-only ones) of rank common or rare, with a size range, in data order. */
export const WEIGH_IN_POOL: readonly CatchType[] = BASE_CATCH_TYPES.filter(
  (c) => c.kind === 'fish' && (c.rank === 'common' || c.rank === 'rare') && c.minCm !== undefined && c.maxCm !== undefined && c.maxCm > c.minCm,
);

/** A step through the pool that shares no factor with its size, so consecutive weeks differ and every fish comes once a cycle. */
function cycleStep(n: number): number {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  for (let k = Math.max(2, Math.floor(n / 2)); k < n; k++) if (gcd(k, n) === 1) return k;
  return 1;
}

/** The target species of a week (index from weekIndexOf). */
export function weighInTarget(week: number): CatchType {
  const n = WEIGH_IN_POOL.length;
  const i = (((week * cycleStep(n)) % n) + n) % n;
  return WEIGH_IN_POOL[i]!;
}

export type WeighMarkId = (typeof WEIGH_IN_MARKS)[number]['id'];

/** The length in cm a mark asks of a species (whole cm, rounded up so 'over the mark' is honest). */
export function markCm(type: Pick<CatchType, 'minCm' | 'maxCm'>, share: number): number {
  const lo = type.minCm ?? 0;
  const hi = type.maxCm ?? lo;
  return lo + Math.ceil(share * (hi - lo));
}

const CM_PREFIX = 'weighcm:';
const PAID_PREFIX = 'weighin:';
export const weighCmKey = (week: number): string => `${CM_PREFIX}${week}`;
export const weighPaidKey = (week: number): string => `${PAID_PREFIX}${week}`;

/** What one mark pays, as a short text ('2 Grilled perch', 'Fishing net'). */
export function prizeText(i: number): string {
  const m = WEIGH_IN_MARKS[i]!;
  const parts: string[] = [];
  for (const [id, n] of Object.entries(m.materials ?? {})) parts.push(`${n > 1 ? `${n} ` : ''}${getMaterialType(id as MaterialId).name}`);
  if (m.furniture) parts.push(getFurnitureType(m.furniture).name);
  return parts.join(' + ');
}

export interface WeighInMark {
  id: WeighMarkId;
  cm: number;
  g: number;
  prize: string;
  /** Paid this week. */
  reached: boolean;
}

/** What the fishing line and the catch card show about this week's weigh-in. */
export interface WeighInView {
  week: number;
  targetId: string;
  targetName: string;
  /** The best length / weight landed this week (0 = none yet). */
  bestCm: number;
  bestG: number;
  marks: WeighInMark[];
  /** The next mark still open, or null when all are reached. */
  next: WeighInMark | null;
  /** Next week's fish (shown ahead: nothing is a surprise). */
  nextWeekName: string;
}

/** Null while the weigh-in is switched off. */
export function weighInView(seen: SeenMap, at: number): WeighInView | null {
  if (!WEIGH_IN_ENABLED) return null;
  const week = weekIndexOf(at);
  const type = weighInTarget(week);
  const bestCm = seen[weighCmKey(week)]?.count ?? 0;
  const paid = seen[weighPaidKey(week)]?.count ?? 0;
  const marks = WEIGH_IN_MARKS.map((m, i) => {
    const cm = markCm(type, m.share);
    return { id: m.id, cm, g: fishWeightG(type.id, cm) ?? 0, prize: prizeText(i), reached: i < paid };
  });
  return {
    week,
    targetId: type.id,
    targetName: type.name,
    bestCm,
    bestG: bestCm > 0 ? (fishWeightG(type.id, bestCm) ?? 0) : 0,
    marks,
    next: marks.find((m) => !m.reached) ?? null,
    nextWeekName: weighInTarget(week + 1).name,
  };
}

/** What a landed fish did at the weigh-in (null = not this week's fish, or the switch is off). */
export interface WeighInCatch {
  state: GameState;
  /** Heavier than anything weighed in this week. */
  best: boolean;
  /** The marks this catch passed for the first time this week, with what they paid. */
  marks: { id: WeighMarkId; prize: string }[];
  view: WeighInView;
}

/** Weighs a landed fish in: records the week's best and pays every mark it newly passes (one ledger entry). */
export function weighInCatch(state: GameState, typeId: string, cm: number | null, at: number): WeighInCatch | null {
  if (!WEIGH_IN_ENABLED || cm === null || !(cm > 0)) return null;
  const week = weekIndexOf(at);
  const target = weighInTarget(week);
  if (typeId !== target.id || getCatchType(typeId).kind !== 'fish') return null;
  let seen = state.player.seen;
  const oldBest = seen[weighCmKey(week)]?.count ?? 0;
  const best = cm > oldBest;
  if (best) seen = addSeen(seen, weighCmKey(week), cm - oldBest, at);
  const paid = seen[weighPaidKey(week)]?.count ?? 0;
  const passed = WEIGH_IN_MARKS.filter((m) => cm >= markCm(target, m.share)).length;
  const newly: { id: WeighMarkId; prize: string }[] = [];
  let next: GameState = { ...state, player: { ...state.player, seen } };
  if (passed > paid) {
    const materials: Partial<Record<MaterialId, number>> = {};
    const furniture: string[] = [];
    for (let i = paid; i < passed; i++) {
      const m = WEIGH_IN_MARKS[i]!;
      for (const [id, n] of Object.entries(m.materials ?? {})) materials[id as MaterialId] = (materials[id as MaterialId] ?? 0) + n;
      if (m.furniture) furniture.push(m.furniture);
      newly.push({ id: m.id, prize: prizeText(i) });
    }
    const paidState = applyChange(
      next,
      { reason: 'fish', materials, ...(furniture.length > 0 ? { addFurniture: furniture } : {}), note: `weigh-in ${newly.map((m) => m.id).join(' ')}` },
      at,
    );
    if (!paidState) return null;
    next = { ...paidState, player: { ...paidState.player, seen: addSeen(paidState.player.seen, weighPaidKey(week), passed - paid, at) } };
  }
  return { state: next, best, marks: newly, view: weighInView(next.player.seen, at)! };
}
