// EV3-1 MIDWINTER LIGHTS (owner L4 + L5, 3 Dec; docs/RESEARCH-EVENTS-3DEC.md, NOTES MIDWINTER LIGHTS). A thin, calm event inside the loops
// the player already has, 15 Dec - 5 Jan every year from 2026 (UTC; config midwinterWindow, kill switch MIDWINTER_ENABLED):
//   1. serve MIDWINTER_SERVE_GOAL guests something WARM (riddle tag 'warm': warm drinks and hot dishes, riddleTags.json);
//   2. light MIDWINTER_LANTERNS lanterns that stand in the realm near the doorstep (walk up, tap);
//   3. fetch a pine bough: every realm tree felled while the event runs gives MIDWINTER_BOUGHS_PER_TREE (it also brews the festive drink).
// Finishing all three lets the player take the FIXED reward once: a lantern string decor + the dated keepsake stamp (LIMITED pieces, owner
// L4: inCatalog false, earned in play only, never sold for gems, gold or money, no pack, no countdown; they stay in the bag until trading).
// Pure: time is passed in; `force` = a debug / URL override (?season=midwinter) that opens the event before its dates (never past the kill switch).
// State: GameState.events.midwinter (OPTIONAL, missing = nothing done yet: no SAVE bump).
// EVERY YEAR FRESH (27 Dec): the progress carries its `year` (missing = 2026). From the next 15 Dec on it reads as empty (tasks, stall stock,
// chest). `past` keeps every other year's progress, so a year pays once whatever the device clock does, and a clock set ahead locks no year;
// a finished reward or chest an earlier year left behind is handed out first. Tickets, boughs and pieces are bag items: they stay.
import data from '../../data/midwinter.json';
import {
  MIDWINTER_BOUGH_GOAL,
  MIDWINTER_BOUGHS_PER_TREE,
  MIDWINTER_ENABLED,
  MIDWINTER_LANTERN_REACH,
  MIDWINTER_LANTERNS,
  MIDWINTER_SERVE_GOAL,
  MIDWINTER_START_MS,
  MIDWINTER_WARN_MS,
  MIDWINTER_YEAR,
  midwinterWindow,
} from '../config.ts';
import { stageFacts, stageStep, unlockedFrom } from '../staging.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { getDrinkType, isDrinkId } from '../materials.ts';
import { realmWindow } from '../realm/grid.ts';
import { REALM_GEN_WORLD } from '../config/worlds.ts';
import { inPlot, tavernPlot, type PlotLand } from '../realm/plots.ts';
import { surfacePoolOf } from '../realm/terrain.ts';
import { surpriseOn } from '../surprise.ts';
import { riddleTagsOf } from '../riddle.ts';
import type { MaterialId } from '../types.ts';

/** What the player did in the event (all optional in the save). */
export interface MidwinterProgress {
  /** Guests served something warm (counts up to MIDWINTER_SERVE_GOAL). */
  served: number;
  /** The lantern indexes lit (0..MIDWINTER_LANTERNS - 1). */
  lit: number[];
  /** Pine boughs fetched during the event. */
  boughs: number;
  /** The reward was taken (once). */
  claimed: boolean;
  /** The event chest was opened (midwinterChest.ts; optional, no SAVE bump). */
  chest?: boolean;
  /** EV3 tickets + event stall (events/midwinterTickets.ts; optional, no SAVE bump). */
  shop?: MidwinterShopProgress;
  /** The year this progress belongs to (missing = MIDWINTER_YEAR, the first one). */
  year?: number;
  /** The progress of the other years, by year (earlier ones, or later ones after a wrong device clock). */
  past?: Record<number, Omit<MidwinterProgress, 'year' | 'past'>>;
}

/** EV3: the serving streak and what this player bought at the event stall (the tickets themselves are a bag item). */
export interface MidwinterShopProgress {
  /** Serves in the current streak (each within MIDWINTER_STREAK_GAP_MS of the one before). */
  streak: number;
  /** When the last counted serve happened (UTC ms). */
  lastAt: number;
  /** Tickets earned this event (shown on the card; never a cap). */
  earned: number;
  /** Pieces bought per stall row id (the stock limit). */
  bought: Record<string, number>;
}

/** GameState.events (optional, no SAVE bump): one progress record per event. */
export interface EventsState {
  midwinter?: MidwinterProgress;
}

export const MIDWINTER = data as unknown as {
  id: string;
  name: string;
  label: string;
  rewards: { furniture: string[]; materials: Record<string, number> };
  bough: string;
  recipes: string[];
  lanternOffsets: [number, number][];
  ticket: string;
  shop: { seller: { name: string; role: string; line: string }; rows: { id: string; price: number; stock: number }[] };
};

export type MidwinterTaskId = 'serve' | 'lanterns' | 'bough';

export interface MidwinterTask {
  id: MidwinterTaskId;
  have: number;
  need: number;
  done: boolean;
}

export interface MidwinterView {
  /** The kill switch. */
  enabled: boolean;
  /** The event runs now (window or override, and enabled). */
  open: boolean;
  name: string;
  /** "Midwinter Lights 2026": the Book and card line of the limited pieces. */
  label: string;
  /** The same for `rewards`: an earlier year's name while that year's reward still waits. */
  rewardLabel: string;
  startMs: number;
  endMs: number;
  tasks: MidwinterTask[];
  lanterns: { x: number; z: number; lit: boolean }[];
  /** Every task done. */
  done: boolean;
  claimed: boolean;
  /** done and not claimed yet, or an earlier year's reward still waits (`rewards` is then that one). */
  canClaim: boolean;
  /** The event chest: 'later' = tasks not done yet, 'waits' = it stands beside the stall, 'opened' (missing = switched off). */
  chest?: 'later' | 'waits' | 'opened';
  rewards: { furniture: string[]; materials: Record<string, number> };
  recipes: string[];
  /** MW4: the window is over (real clock, never by a debug override; a forced look is not "ended"). */
  ended: boolean;
  /** MW8: the event runs and ends within MIDWINTER_WARN_MS (real clock only). */
  endsSoon: boolean;
  /**
   * MW3: a NEW staged save whose land is not open yet: the lantern and bough tasks wait for it (null = nothing waits). The card hides its
   * Menu tile while this is set (tickets, the stall and the warm serve still work from minute one).
   */
  landWaits: { renown: number; need: number } | null;
}

const EMPTY: MidwinterProgress = { served: 0, lit: [], boughs: 0, claimed: false };

/** True while the event runs: enabled, and inside its window (or forced by a debug override). */
export function midwinterOpen(at: number, force = false): boolean {
  return MIDWINTER_ENABLED && (force || (at >= MIDWINTER_START_MS && at < midwinterWindow(midwinterYear(at)).endMs));
}

/** The event year of a moment: the last one that began (the first one before that). It holds until the next 15 Dec. */
export function midwinterYear(at: number): number {
  const y = new Date(at).getUTCFullYear();
  return Math.max(MIDWINTER_YEAR, at >= midwinterWindow(y).startMs ? y : y - 1);
}

/** The progress of the event year of `at`: every year has its own, the others go to `past`. */
export function midwinterOf(state: Pick<GameState, 'events'>, at: number): MidwinterProgress {
  const p = state.events?.midwinter;
  const year = midwinterYear(at);
  const from = p?.year ?? MIDWINTER_YEAR;
  if (!p) return year === MIDWINTER_YEAR ? EMPTY : { ...EMPTY, year };
  if (from === year) return p;
  const { year: _y, past, ...left } = p;
  const { [year]: mine = EMPTY, ...others } = { ...past, [from]: left };
  return { ...mine, year, past: others };
}

/** The first EARLIER year that was finished but whose reward / chest nobody took (undefined = none). */
export function midwinterOwed(p: MidwinterProgress, what: 'claimed' | 'chest'): number | undefined {
  const now = p.year ?? MIDWINTER_YEAR;
  return Object.keys(p.past ?? {}).map(Number).sort((a, b) => a - b).find((y) => y < now && !p.past![y]![what] && tasksOf(p.past![y]!).every((t) => t.done));
}

/** Marks the reward / chest as taken: of the earlier year `owed`, or of this one. */
export function midwinterTaken(p: MidwinterProgress, what: 'claimed' | 'chest', owed: number | undefined): MidwinterProgress {
  return owed === undefined ? { ...p, [what]: true } : { ...p, past: { ...p.past, [owed]: { ...p.past![owed]!, [what]: true } } };
}

/** The fixed reward of a year: a dated keepsake (id ending in _<year>) only in its own year. */
export function midwinterRewards(year: number): { furniture: string[]; materials: Record<string, number> } {
  const mine = ([id]: [string, number]): boolean => !/_\d{4}$/.test(id) || id.endsWith(`_${year}`);
  return { furniture: [...MIDWINTER.rewards.furniture], materials: Object.fromEntries(Object.entries(MIDWINTER.rewards.materials).filter(mine)) };
}

/** "Midwinter Lights 2026". */
export const midwinterLabel = (year: number): string => `${MIDWINTER.name} ${year}`;

export function withMidwinter(state: GameState, p: MidwinterProgress): GameState {
  return { ...state, events: { ...state.events, midwinter: p } };
}

/** True for an item that counts for the serve task: a warm drink or a hot dish (riddle tag 'warm'). */
export function isWarmServe(item: string): boolean {
  return riddleTagsOf(item).has('warm');
}

/** True for an event-only recipe (drinks.json event set). */
export function isEventRecipe(id: string): boolean {
  return isDrinkId(id) && getDrinkType(id).event !== undefined;
}

/** May this recipe be brewed now? Plain recipes always; an event recipe only while its event runs. */
export function recipeOpen(id: string, at: number, force = false): boolean {
  if (!isEventRecipe(id)) return true;
  const ev = getDrinkType(id as never).event;
  return ev === 'midwinter' ? midwinterOpen(at, force) : false;
}

/** A guest was handed `item` (tavern delivery): counts for task 1 while the event runs. */
export function noteMidwinterServe(state: GameState, item: MaterialId, at: number, force = false): GameState {
  if (!midwinterOpen(at, force) || !isWarmServe(item)) return state;
  const p = midwinterOf(state, at);
  if (p.claimed || p.served >= MIDWINTER_SERVE_GOAL) return state;
  return withMidwinter(state, { ...p, served: p.served + 1 });
}

/** MW2: what one serve did for the event (tickets paid, the warm task ticked to `warm` of MIDWINTER_SERVE_GOAL, or null = not ticked). */
export interface MidwinterServeNote {
  tickets: number;
  warm: number | null;
  need: number;
}

/** MW2: the short toast line for a serve's event gains ('' = nothing to say). Pure. */
export function midwinterServeLine(n: MidwinterServeNote): string {
  const parts: string[] = [];
  if (n.tickets > 0) parts.push(`+${n.tickets} Midwinter ticket${n.tickets === 1 ? '' : 's'}`);
  if (n.warm !== null) parts.push(n.warm >= n.need ? `warm serves ${n.warm} of ${n.need}, done!` : `warm serves ${n.warm} of ${n.need}`);
  if (parts.length === 0) return '';
  const s = parts.join(', ');
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}${s.endsWith('!') ? '' : '.'}`;
}

/** MW3: the land gate of a staged save (null = the land is open, or the save is not staged). */
export function midwinterLandWaits(state: GameState): { renown: number; need: number } | null {
  const facts = stageFacts(state);
  if (unlockedFrom(facts).includes('land')) return null;
  return { renown: facts.renown, need: stageStep('land').renown };
}

/** MW8: the event runs (real window, not forced) and ends within MIDWINTER_WARN_MS. */
export function midwinterEndsSoon(at: number): boolean {
  return midwinterOpen(at) && midwinterWindow(midwinterYear(at)).endMs - at <= MIDWINTER_WARN_MS;
}

/**
 * A realm tree was felled: while the event runs it gives MIDWINTER_BOUGHS_PER_TREE pine boughs into the bag (ledger 'event'). Every felled
 * tree gives them (they brew the festive drink); task 3 counts the first ones.
 */
export function midwinterBoughs(state: GameState, at: number, force = false): { state: GameState; boughs: number } {
  if (!midwinterOpen(at, force)) return { state, boughs: 0 };
  const n = MIDWINTER_BOUGHS_PER_TREE;
  const paid = applyChange(state, { reason: 'event', materials: { [MIDWINTER.bough]: n } as Partial<Record<MaterialId, number>>, note: `${MIDWINTER.id}:bough` }, at);
  if (!paid) return { state, boughs: 0 };
  const p = midwinterOf(paid, at);
  return { state: withMidwinter(paid, { ...p, boughs: p.boughs + n }), boughs: n };
}

/**
 * The lantern columns of a land: the first MIDWINTER_LANTERNS candidates (data lanternOffsets from the doorstep) that lie outside the
 * tavern, shaft and pond plots (and the pond rim), inside the window and clear of the gen 1 surface lava pool. Pure, the same for the same land.
 */
export function midwinterLanternSpots(land: PlotLand): { x: number; z: number }[] {
  if (land.gen === REALM_GEN_WORLD) return []; // OWN WORLDS: the festival lanterns stand on the home land only
  const plots = tavernPlot(land);
  const pool = land.gen === 2 ? null : surfacePoolOf(land.seed);
  const rim = (p: typeof plots.pond, r: number) => ({ x0: p.x0 - r, z0: p.z0 - r, w: p.w + 2 * r, d: p.d + 2 * r });
  const win = realmWindow(land.size);
  const out: { x: number; z: number }[] = [];
  for (const [dx, dz] of [...MIDWINTER.lanternOffsets, ...RING]) {
    const x = plots.door.x + dx;
    const z = plots.door.z + dz;
    if (x < win.x0 + 1 || z < win.z0 + 1 || x >= win.x1 - 1 || z >= win.z1 - 1) continue;
    if (inPlot(plots.tavern, x, z) || inPlot(plots.shaft, x, z) || inPlot(rim(plots.pond, 1), x, z)) continue;
    if (pool && Math.hypot(x + 0.5 - pool.x, z + 0.5 - pool.z) < pool.r + 2) continue;
    if (out.some((o) => Math.max(Math.abs(o.x - x), Math.abs(o.z - z)) < 2)) continue;
    out.push({ x, z });
    if (out.length === MIDWINTER_LANTERNS) break;
  }
  return out;
}

/** The fallback candidates after the data list: every column 2..9 from the doorstep, nearest ring first (a fixed order). */
const RING: [number, number][] = [];
for (let r = 2; r <= 9; r++)
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r) RING.push([dx, dz]);

export type LanternProblem = 'closed' | 'unknown' | 'lit' | 'reach';

/**
 * Lights lantern `index` (task 2). `feet` = the avatar's feet cell (null = no reach check); it must stand within MIDWINTER_LANTERN_REACH
 * columns (x and z) of the lantern.
 */
export function lightMidwinterLantern(
  state: GameState,
  index: number,
  at: number,
  force: boolean,
  feet: { x: number; z: number } | null,
): { ok: true; state: GameState; lit: number } | { ok: false; problem: LanternProblem } {
  if (!midwinterOpen(at, force)) return { ok: false, problem: 'closed' };
  const spot = midwinterLanternSpots(state.realm)[index];
  if (!spot) return { ok: false, problem: 'unknown' };
  const p = midwinterOf(state, at);
  if (p.lit.includes(index)) return { ok: false, problem: 'lit' };
  if (feet && Math.max(Math.abs(feet.x - spot.x), Math.abs(feet.z - spot.z)) > MIDWINTER_LANTERN_REACH) return { ok: false, problem: 'reach' };
  const lit = [...p.lit, index].sort((a, b) => a - b);
  return { ok: true, state: withMidwinter(state, { ...p, lit }), lit: lit.length };
}

function tasksOf(p: MidwinterProgress): MidwinterTask[] {
  const t = (id: MidwinterTaskId, have: number, need: number): MidwinterTask => ({ id, have: Math.min(have, need), need, done: have >= need });
  return [t('serve', p.served, MIDWINTER_SERVE_GOAL), t('lanterns', p.lit.length, MIDWINTER_LANTERNS), t('bough', p.boughs, MIDWINTER_BOUGH_GOAL)];
}

/** Everything the progress card shows. */
export function midwinterView(state: GameState, at: number, force = false): MidwinterView {
  const p = midwinterOf(state, at);
  const tasks = tasksOf(p);
  const done = tasks.every((t) => t.done);
  const { startMs, endMs } = midwinterWindow(midwinterYear(at));
  // An earlier year's untaken reward shows (and is taken) first.
  const owed = midwinterOwed(p, 'claimed');
  const year = owed ?? midwinterYear(at);
  return {
    enabled: MIDWINTER_ENABLED,
    open: midwinterOpen(at, force),
    name: MIDWINTER.name,
    label: midwinterLabel(midwinterYear(at)),
    rewardLabel: midwinterLabel(year),
    startMs,
    endMs,
    tasks,
    lanterns: midwinterLanternSpots(state.realm).map((s, i) => ({ ...s, lit: p.lit.includes(i) })),
    done,
    claimed: p.claimed,
    canClaim: MIDWINTER_ENABLED && (owed !== undefined || (done && !p.claimed)),
    ...(MIDWINTER_ENABLED && surpriseOn('event_chest') ? { chest: midwinterOwed(p, 'chest') !== undefined ? 'waits' : p.chest ? 'opened' : done ? 'waits' : 'later' } : {}),
    rewards: midwinterRewards(year),
    recipes: [...MIDWINTER.recipes],
    ended: MIDWINTER_ENABLED && at >= endMs,
    endsSoon: midwinterEndsSoon(at),
    landWaits: midwinterLandWaits(state),
  };
}

/**
 * Takes the fixed reward once all three tasks are done (ledger 'event'; the pieces go to the bag). Also after the window, so a finished
 * card never expires; never twice. Null when not done, already taken, or switched off.
 */
export function claimMidwinter(state: GameState, at: number): GameState | null {
  const p = midwinterOf(state, at);
  const owed = midwinterOwed(p, 'claimed');
  if (!MIDWINTER_ENABLED || (owed === undefined && (p.claimed || !tasksOf(p).every((t) => t.done)))) return null;
  const year = owed ?? p.year ?? MIDWINTER_YEAR;
  const r = midwinterRewards(year);
  const paid = applyChange(
    state,
    { reason: 'event', addFurniture: r.furniture, materials: r.materials as Partial<Record<MaterialId, number>>, note: midwinterLabel(year) },
    at,
  );
  return paid && withMidwinter(paid, midwinterTaken(p, 'claimed', owed));
}

/** The ids of everything the event hands out or makes (the Book shows MIDWINTER.label as their source). */
export const MIDWINTER_ITEM_IDS: readonly string[] = [
  ...MIDWINTER.rewards.furniture,
  ...Object.keys(MIDWINTER.rewards.materials),
  MIDWINTER.bough,
  ...MIDWINTER.recipes,
  MIDWINTER.ticket,
  ...MIDWINTER.shop.rows.map((r) => r.id),
];
