// C3 TOY BLOCKS (docs/PLAN-WAVE-C.md C3, ROADMAP NEXT 10 item 8, owner Q28): blocks that DO something, never by chance and never for money.
//   song_block      plays a note when the player steps on it or punches it. PITCH = its height (stack level in a room, y in the realm) plus
//                   the TILE under it (SONG_TILE_SHIFT: planks +1 ... quartz +7), mod 8, on one pentatonic scale (SONG_NOTES_HZ):
//                   a staircase plays a scale, a flat path over different tiles plays a tune (FCC1 chime tiles).
//   spring_cushion  bounces the player (the realm: shared/src/realm/jump.ts, the jump rule with a higher apex).
//   call_bell       rings; in the tavern it calls the longest-waiting seated guest: +BELL_CALM_MS patience, once per guest (bellCall).
//   lantern_block   glows (a light in 3D) and counts as decor.
//   D7 (14 Dec): toy_door, kick_ball, campfire_block are TAP toys (a tap uses them, a long press breaks them; rules in toyActions.ts);
//                here only what reads them: toyWalkLevel (a shut door, a ball, a fire = a wall for the player; an open door = walk through).
// Toy blocks with `appeal` count for the tavern like decor (blockAppeal; copies of one id count half of the one before).
// Pure: no clock, no rng (the bell's cooldown time comes in). No use ever touches the ledger, the bag or the wallet.
import { getBlockType, isBlockId, type ToyUse } from './blockTypes.ts';
import { BELL_CALM_MS, BELL_COOLDOWN_MS, SONG_NOTES_HZ, SONG_TILE_SHIFT, TOY_WALL_LEVEL } from './config.ts';
import type { GameState } from './gameState.ts';
import { blockStack, type Room } from './room.ts';
import type { Guest } from './tavern.ts';

/** The use of a block id (null: a plain block or not a block). */
export function toyUseOf(id: string | null | undefined): ToyUse | null {
  if (!id || !isBlockId(id)) return null;
  return getBlockType(id).use ?? null;
}

/** The number of notes of the scale. */
export const SONG_NOTE_COUNT = SONG_NOTES_HZ.length;

/** The note-step shift of the tile under a song block (0 for any block not in SONG_TILE_SHIFT, or nothing). */
export function songTileShift(underId: string | null | undefined): number {
  return underId ? (SONG_TILE_SHIFT[underId] ?? 0) : 0;
}

/** The note index 0..7 of a song block at this height over this tile. Negative or fractional heights are floored and wrapped. */
export function songNote(level: number, underId: string | null | undefined): number {
  const n = Math.floor(level) + songTileShift(underId);
  return ((n % SONG_NOTE_COUNT) + SONG_NOTE_COUNT) % SONG_NOTE_COUNT;
}

/** The frequency (Hz) of a note index (clamped to 0..7). */
export function noteHz(note: number): number {
  const i = Math.max(0, Math.min(SONG_NOTE_COUNT - 1, Math.floor(note)));
  return SONG_NOTES_HZ[i]!;
}

/** ROOMS: the use of the TOP block of a cell's stack (what a step or a punch meets), or null. */
export function roomToyAt(room: Room, c: number, r: number): ToyUse | null {
  const s = blockStack(room, c, r);
  return s.length > 0 ? toyUseOf(s[s.length - 1]!.id) : null;
}

/** D7: the uses that have no flat top (nothing is stacked or planted on them) and that a TAP uses (toyActions.ts). */
export const TAP_TOYS: readonly ToyUse[] = ['door', 'ball', 'campfire'];

/** D7: true for a block id whose use is a tap toy (door, ball, campfire). */
export function isTapToy(id: string | null | undefined): boolean {
  const u = toyUseOf(id);
  return u !== null && TAP_TOYS.includes(u);
}

/** D7 ROOMS: the tap toy on top of a cell's stack (door, ball, campfire), or null. */
export function roomTapToyAt(room: Room, c: number, r: number): ToyUse | null {
  const u = roomToyAt(room, c, r);
  return u !== null && TAP_TOYS.includes(u) ? u : null;
}

/**
 * D7 ROOMS: the PLAYER's walk level of a cell when a tap toy is on top of its stack, else null (the normal rule). An OPEN door = the
 * stack under it (the player walks through it); a shut door, a ball or a campfire = TOY_WALL_LEVEL (a wall: never climbed onto).
 */
export function toyWalkLevel(room: Room, c: number, r: number): number | null {
  const s = blockStack(room, c, r);
  const top = s[s.length - 1];
  if (!top || !isTapToy(top.id)) return null;
  return toyUseOf(top.id) === 'door' && top.open === true ? s.length - 1 : TOY_WALL_LEVEL;
}

/** ROOMS: the note of the song block on top of a cell's stack (level = its place in the stack, tile = the block under it), or null. */
export function roomSongNote(room: Room, c: number, r: number): number | null {
  const s = blockStack(room, c, r);
  const top = s.length - 1;
  if (top < 0 || toyUseOf(s[top]!.id) !== 'song') return null;
  return songNote(top, top > 0 ? s[top - 1]!.id : null);
}

/**
 * TAVERN APPEAL of the room's blocks: every block whose type has `appeal`, in cell-key order, the first `fullCopies` of one id in full,
 * every further copy half of the one before (as appeal.ts halvedAppeal does for furniture). Unrounded.
 */
export function blockAppeal(room: Room, fullCopies = 1): number {
  const counted = new Map<string, number>();
  let sum = 0;
  for (const key of Object.keys(room.blocks ?? {}).sort()) {
    for (const b of room.blocks[key] ?? []) {
      if (!isBlockId(b.id)) continue;
      const a = getBlockType(b.id).appeal ?? 0;
      if (a <= 0) continue;
      const n = counted.get(b.id) ?? 0;
      counted.set(b.id, n + 1);
      sum += a * 0.5 ** Math.max(0, n - fullCopies + 1);
    }
  }
  return sum;
}

/** True if the room holds a call bell on top of a stack (the bell must be reachable to ring). */
export function roomHasBell(room: Room): boolean {
  return Object.values(room.blocks ?? {}).some((s) => s.length > 0 && toyUseOf(s[s.length - 1]!.id) === 'bell');
}

export type BellResult =
  | { ok: true; state: GameState; guestId: number | null }
  | { ok: false; problem: 'no_bell' | 'cooldown' };

/** A seated guest waiting for an order who was not belled yet. */
const bellable = (g: Guest): boolean => g.phase === 'order' && g.order !== null && g.seated && g.belled !== true;

/**
 * THE CALL BELL in the tavern: the seated guest with an open order and the LEAST patience left (ties: the lowest id) looks up:
 * +BELL_CALM_MS patience and `belled` (once per guest). `lastRingAt` = the last ring that counted (session state; -Infinity = none);
 * a ring within BELL_COOLDOWN_MS of it is refused ('cooldown': the client still plays the sound). No guest waiting = ok with guestId null
 * and the state unchanged. Needs a call bell on top of a stack in the tavern room ('no_bell').
 */
export function bellCall(state: GameState, at: number, lastRingAt: number): BellResult {
  const room = state.rooms.find((r) => r.id === state.tavern.roomId);
  if (!room || !roomHasBell(room)) return { ok: false, problem: 'no_bell' };
  if (at - lastRingAt < BELL_COOLDOWN_MS) return { ok: false, problem: 'cooldown' };
  let pick: Guest | null = null;
  for (const g of state.tavern.guests) {
    if (!bellable(g)) continue;
    if (!pick || g.patienceMs < pick.patienceMs || (g.patienceMs === pick.patienceMs && g.id < pick.id)) pick = g;
  }
  if (!pick) return { ok: true, state, guestId: null };
  const id = pick.id;
  const guests = state.tavern.guests.map((g) => (g.id === id ? { ...g, patienceMs: g.patienceMs + BELL_CALM_MS, belled: true } : g));
  return { ok: true, state: { ...state, tavern: { ...state.tavern, guests } }, guestId: id };
}
