// A9 THE TRAVELLING BARD (MI-14 BARD'S CORNER, docs/IDEAS-14DEC.md A9). Pure: the client passes every time in; no rng, no DOM.
//
// Now and then, while the player is in an open tavern with seated guests, the square's busker comes in at the door, walks to the stage
// (a placed Stage boards, else the nearest Bard's Corner piece, else the middle of the guest floor), plays ONE tune for BARD_SET_MS
// (two minutes), bows and walks out. Guests near him tap along (look only).
// THE REASON TO COME BACK: until you know them all, each set is a tune you have not learned yet (the `taught` rows of bardTunes.json,
// in data order). Stay for the whole set and it is yours: Player.seen 'bardtune:<id>' (an existing map: no SAVE bump), and the tune
// shows in Bard's Beat. Leave early and nothing is lost: the gap only starts after a FULL set, so he comes back at the next visit with
// the same tune. No timer punishes, no money: he never pays or costs gems, gold or items.

import { BARD_GAP_MS, BARD_LOOP_REST_BEATS, BARD_MIN_SEATED, BARD_SET_MS, BARD_SETTLE_MS, BARD_VISIT_ENABLED } from './config.ts';
import { bardBeatMs, bardBeats, bardTune, bardTunes, type BardTune } from './bardBeat.ts';
import { doorPoint, footprintRect, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { BARDS_CORNER_PIECES } from './moreItems.ts';
import { cellCenter, type NavGrid } from './nav.ts';
import { npcPath, reachableFrom } from './npcNav.ts';
import { addSeen, isSeen } from './seen.ts';
import type { Room } from './room.ts';
import type { FurnitureItem, Point, SeenMap } from './types.ts';

/** The Player.seen key of a tune the bard taught (no Book entry of its own, like 'served:' and 'felled:'). */
export function bardTuneKey(id: string): string {
  return `bardtune:${id}`;
}

/** The tunes only the bard teaches, in data order. */
export function bardTaughtTunes(): BardTune[] {
  return bardTunes().filter((t) => t.taught === true);
}

export function bardTuneLearned(seen: SeenMap, id: string): boolean {
  return isSeen(seen, bardTuneKey(id));
}

/** The tunes Bard's Beat lists: every house tune, plus each taught tune once learned. Data order. */
export function bardBeatTunes(seen: SeenMap): BardTune[] {
  return bardTunes().filter((t) => t.taught !== true || bardTuneLearned(seen, t.id));
}

export interface BardVisitIn {
  now: number;
  /** When the player came into the tavern this time (null = not in the tavern). */
  hereSince: number | null;
  /** The end of the last FULL set (0 = never). */
  lastSetEnd: number;
  /** Guests seated now. */
  seated: number;
  /** The OPEN sign is up. */
  open: boolean;
  /** Staged discovery: the bard's beat is open for this save. */
  staged: boolean;
}

/** True when the bard may come in now. */
export function bardVisitDue(o: BardVisitIn): boolean {
  if (!BARD_VISIT_ENABLED || !o.staged || !o.open || o.hereSince === null) return false;
  if (o.seated < BARD_MIN_SEATED) return false;
  if (o.now - o.hereSince < BARD_SETTLE_MS) return false;
  return o.now - o.lastSetEnd >= BARD_GAP_MS;
}

/** The tune of a set starting at `now`: the first taught tune not learned yet; once all are known, a tune of the whole list by the clock. */
export function bardSetTune(seen: SeenMap, now: number): BardTune | null {
  const next = bardTaughtTunes().find((t) => !bardTuneLearned(seen, t.id));
  if (next) return next;
  const all = bardTunes();
  if (all.length === 0) return null;
  return all[Math.floor(Math.max(0, now) / BARD_GAP_MS) % all.length]!;
}

/** True when this set teaches its tune (a taught tune not learned yet). */
export function bardSetTeaches(seen: SeenMap, tune: BardTune): boolean {
  return tune.taught === true && !bardTuneLearned(seen, tune.id);
}

export interface BardNote {
  /** ms since the set started. */
  ms: number;
  hz: number;
  lenMs: number;
}

/** The notes of a set: the tune again and again with BARD_LOOP_REST_BEATS of rest between, every note inside `setMs` (at least one round). */
export function bardSetNotes(tune: BardTune, setMs: number = BARD_SET_MS): BardNote[] {
  const beats = bardBeats(tune, 0);
  const last = beats[beats.length - 1];
  if (!last) return [];
  const restMs = BARD_LOOP_REST_BEATS * bardBeatMs(tune);
  const round = last.ms + last.lenMs + restMs;
  const rounds = Math.max(1, Math.floor((setMs + restMs) / round));
  const out: BardNote[] = [];
  for (let k = 0; k < rounds; k++) for (const b of beats) out.push({ ms: k * round + b.ms, hz: b.hz, lenMs: b.lenMs });
  return out;
}

/** The line when a set ends: what he taught, or a thank-you. */
export function bardSetEndLine(tune: BardTune, taught: boolean): string {
  return taught ? `The bard taught you '${tune.name}'!` : `The bard bows. '${tune.name}' was lovely.`;
}

/** The line while he plays. */
export function bardSetStartLine(tune: BardTune, teaches: boolean): string {
  return teaches ? `A bard plays '${tune.name}'. Stay to learn it.` : `A travelling bard plays '${tune.name}'.`;
}

/**
 * GameAPI learnBardTune: the player heard a whole set of a taught tune. Null = not a taught tune, or known already.
 * Only Player.seen changes (one 'bardtune:<id>' entry): no gems, gold or items.
 */
export function learnBardTune(state: GameState, id: string, at: number): GameState | null {
  const t = bardTune(id);
  if (!t || t.taught !== true || bardTuneLearned(state.player.seen, id)) return null;
  return { ...state, player: { ...state.player, seen: addSeen(state.player.seen, bardTuneKey(id), 1, at) } };
}

/** Cells this close (px) to the door point stay free: the bard never plays in the doorway. */
const DOOR_CLEAR_PX = 80;

/**
 * Where the bard plays: on a placed Stage boards (its middle), else the nearest Bard's Corner piece, else the middle of the floor guests
 * can reach. Always a free cell of the guest grid that the door reaches, never in the doorway. Null = nowhere (the bard does not come).
 */
export function bardSpot(room: Room, items: readonly FurnitureItem[], guestGrid: NavGrid): Point | null {
  const door = doorPoint(room);
  const reach = reachableFrom(guestGrid, door);
  const cells = reach
    .map((i) => {
      const c = i % guestGrid.cols;
      return cellCenter(guestGrid, c, (i - c) / guestGrid.cols);
    })
    .filter((p) => Math.hypot(p.x - door.x, p.y - door.y) > DOOR_CLEAR_PX);
  if (cells.length === 0) return null;
  const here = items.filter((i) => i.roomId === room.id);
  const stage = here.find((i) => i.typeId === 'stage_boards');
  let target: Point;
  if (stage) {
    const r = footprintRect(stage, getFurnitureType(stage.typeId));
    target = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  } else {
    const piece = here.find((i) => BARDS_CORNER_PIECES.includes(i.typeId));
    if (piece) target = { x: piece.x, y: piece.y };
    else {
      const sum = cells.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 });
      target = { x: sum.x / cells.length, y: sum.y / cells.length };
    }
  }
  let best = cells[0]!;
  let bestD = Infinity;
  for (const p of cells) {
    const d = (p.x - target.x) ** 2 + (p.y - target.y) ** 2;
    if (d < bestD - 1e-6) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** The bard's way in: from the door to his spot (world points, the door first). */
export function bardWayIn(room: Room, guestGrid: NavGrid, spot: Point): Point[] {
  const door = doorPoint(room);
  return [door, ...npcPath(guestGrid, door, spot)];
}
