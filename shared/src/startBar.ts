// START BEHIND YOUR BAR (trial, owner Q85; REVIEW-WHOLE-GAME C2). A new-game VARIANT next to today's start, so the owner can compare both:
// a deliberately shabby tavern (short bar, one tap stand, a table with three stools, worn floor), the first guest at once, a short first
// evening (FIRST_EVENING_GUESTS paying guests, then a gentle "first night" card) and the land note as the reward.
// Pure. The same rules as any tavern: only the START STATE differs (barStart), and the evening is a small counter the client keeps on the
// device (not in the save: no SAVE_VERSION bump) and feeds with the tavern's own events.
import startBarData from '../data/startBar.json';
import { BAR_START_FIRST_GUEST_MS, BAR_START_PIECES, BUILD_CELL, FIRST_EVENING_GUESTS } from './config.ts';
import type { GameState } from './gameState.ts';
import { GUIDE_V2_IDS, GUIDE_V2_NEW, type GuideV2State } from './guideV2.ts';
import { getRoomShape, mainShiftOf, paintFloorCells, type Room } from './room.ts';
import type { FurnitureItem } from './types.ts';

export type StartVariant = 'classic' | 'bar';
export const START_VARIANTS: readonly StartVariant[] = ['classic', 'bar'];
export const START_BAR_TEXT = startBarData;

/** The variant a text names (the ?start= value, a stored choice); anything else is today's start. */
export function startVariantOf(text: string | null | undefined): StartVariant {
  return text === 'bar' ? 'bar' : 'classic';
}

const BAR_PIECE = 'bar';
const STOOL = 'bar_stool';
/** Working pieces every tavern keeps (serving needs them). */
const ALWAYS = new Set(['register', 'tap_stand', 'serving_hatch']);

/** Worn cells: bare earth where the boards are gone, on the MAIN floor only (cells are counted from its top-left; the kitchen annex keeps its stone). */
function wornFloor(room: Room, taken: ReadonlySet<string>): Room {
  const top = Math.round(mainShiftOf(room) / BUILD_CELL);
  let next = room;
  for (const [c, r] of startBarData.wornCells as [number, number][]) {
    const cell = { c, r: r + top };
    if (taken.has(`${cell.c},${cell.r}`)) continue;
    next = paintFloorCells(next, cell, cell, startBarData.wornStyle);
  }
  return next;
}

/**
 * A fresh game (createNewPlayer) turned into the shabby start: the bar keeps its first BAR_START_PIECES pieces (and every piece something
 * stands on), the dining table keeps three stools instead of four chairs, the bar stools are gone, the floor is worn and the first guest
 * is at the door. Pieces that leave are simply not there (nothing goes to the bag: a poor start). Everything else is unchanged.
 */
export function barStart(state: GameState): GameState {
  const roomId = state.tavern.roomId;
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) return state;
  const spots = (getRoomShape(room.shape).shopStart ?? {}) as Record<string, { x: number; y: number } | undefined>;
  const here = (i: FurnitureItem, key: string): boolean => spots[key] !== undefined && spots[key].x === i.x && spots[key].y === i.y;
  const ridden = new Set(state.items.filter((i) => i.roomId === roomId && i.onItemUid !== null).map((i) => i.onItemUid));
  const bars = state.items.filter((i) => i.roomId === roomId && i.typeId === BAR_PIECE).sort((a, b) => a.x - b.x || a.y - b.y);
  const keptBars = new Set(bars.filter((b, k) => k < BAR_START_PIECES || ridden.has(b.uid)).map((b) => b.uid));
  const items = state.items.flatMap((i): FurnitureItem[] => {
    if (i.roomId !== roomId) return [i];
    if (i.typeId === BAR_PIECE) return keptBars.has(i.uid) ? [i] : [];
    if (ALWAYS.has(i.typeId) || startBarData.keep.includes(i.typeId)) return [i];
    if (startBarData.stools.some((key) => here(i, key))) return [{ ...i, typeId: STOOL }];
    return [];
  });
  // No worn patch under a piece (a 2-cell table covers the cell left of its anchor cell too; a spare cell either side costs nothing).
  const taken = new Set<string>();
  for (const i of items) {
    if (i.roomId !== roomId) continue;
    const c = Math.floor(i.x / BUILD_CELL);
    const r = Math.floor((i.y - 1) / BUILD_CELL);
    for (const dc of [-1, 0, 1]) taken.add(`${c + dc},${r}`);
  }
  return {
    ...state,
    items,
    rooms: state.rooms.map((r) => (r.id === roomId ? wornFloor(r, taken) : r)),
    tavern: { ...state.tavern, nextGuestInMs: BAR_START_FIRST_GUEST_MS },
  };
}

/** The guide v2 state a bar start begins with: the steps you have already done by standing behind your bar are resolved, so the guide points at the tap. */
export function barStartGuide(): GuideV2State {
  return { ...GUIDE_V2_NEW, done: [], bonus: [], skipped: GUIDE_V2_IDS.filter((id) => startBarData.guideSkip.includes(id)) };
}

// ---------- the first evening (a counter on the device) ----------

/** evening = guests come and are served; card = the "first night" card is due or open; land = the land note is due or open; done = over for good. */
export type FirstEveningStage = 'evening' | 'card' | 'land' | 'done';

export interface FirstEvening {
  stage: FirstEveningStage;
  /** Orders handed over. */
  served: number;
  /** Guests who paid. */
  paid: number;
  /** Gems they left. */
  gems: number;
  /** Perfect pours. */
  perfect: number;
}

export const FIRST_EVENING_NEW: FirstEvening = { stage: 'evening', served: 0, paid: 0, gems: 0, perfect: 0 };
const STAGES: readonly FirstEveningStage[] = ['evening', 'card', 'land', 'done'];

export type FirstEveningEvent = { t: 'served' } | { t: 'perfect' } | { t: 'paid'; gems: number };

/** A tavern event during the evening; the card is due once FIRST_EVENING_GUESTS guests have paid. Outside the evening nothing changes. */
export function eveningEvent(e: FirstEvening, ev: FirstEveningEvent): FirstEvening {
  if (e.stage !== 'evening') return e;
  if (ev.t === 'served') return { ...e, served: e.served + 1 };
  if (ev.t === 'perfect') return { ...e, perfect: e.perfect + 1 };
  const paid = e.paid + 1;
  return { ...e, paid, gems: e.gems + Math.max(0, Math.floor(ev.gems)), stage: paid >= FIRST_EVENING_GUESTS ? 'card' : 'evening' };
}

/** The player closed the card (-> the land note) or the note (-> done). */
export function eveningNext(e: FirstEvening): FirstEvening {
  return e.stage === 'card' ? { ...e, stage: 'land' } : e.stage === 'land' ? { ...e, stage: 'done' } : e;
}

/** The chip's line while the evening runs ('' otherwise). */
export function eveningLine(e: FirstEvening): string {
  if (e.stage !== 'evening') return '';
  const lines = startBarData.lines;
  return lines[Math.min(e.served, lines.length - 1)] ?? '';
}

/** The chip's count, e.g. "2 of 4". */
export function eveningCount(e: FirstEvening): string {
  return `${Math.min(e.served, FIRST_EVENING_GUESTS)} of ${FIRST_EVENING_GUESTS}`;
}

export function serializeFirstEvening(e: FirstEvening): string {
  return JSON.stringify(e);
}

/** The stored text back to a state; nothing stored or unreadable = null (this save is not a bar start, or the trial is unknown here). */
export function parseFirstEvening(text: string | null): FirstEvening | null {
  if (text === null) return null;
  try {
    const o = JSON.parse(text) as Record<string, unknown>;
    if (typeof o !== 'object' || o === null || !STAGES.includes(o.stage as FirstEveningStage)) return null;
    const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    return { stage: o.stage as FirstEveningStage, served: n(o.served), paid: n(o.paid), gems: n(o.gems), perfect: n(o.perfect) };
  } catch {
    return null;
  }
}
