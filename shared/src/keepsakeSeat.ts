// B13 KEEPSAKE SEAT (IDEAS-14DEC B13, "lay a keepsake out and the giver likes to sit beside it"). A regular whose keepsake (the bound piece
// they gave at the end of their story) stands in your tavern takes the free seat nearest to it, within KEEPSAKE_SEAT_RANGE_PX, before their
// favourite seat type. Sitting down there they say one of their own keepsake lines: always the first time (Player.seen 'keepsake_sat:<id>'),
// then on every KEEPSAKE_LINE_EVERY-th visit. Looks and words only: no money, no rng, no SAVE bump (a Player.seen key). Pure.

import { KEEPSAKE_LINE_EVERY, KEEPSAKE_SEAT_RANGE_PX } from './config.ts';
import type { Regular } from './regulars.ts';
import { addSeen } from './seen.ts';
import type { SeenMap } from './types.ts';

interface ItemAt {
  uid: number;
  typeId: string;
  roomId: number | null;
  x: number;
  y: number;
}

/** The Player.seen key set the first time a regular sat by their keepsake. */
export function keepsakeSatKey(regularId: string): string {
  return `keepsake_sat:${regularId}`;
}

/** The regular's keepsake placed in this room (the lowest uid when there are several), or null. */
export function placedKeepsake<I extends ItemAt>(r: Regular, items: readonly I[], roomId: number): I | null {
  if (!r.keepsake) return null;
  let best: I | null = null;
  for (const i of items) if (i.roomId === roomId && i.typeId === r.keepsake && (!best || i.uid < best.uid)) best = i;
  return best;
}

/** True when a seat's sit point is within range of the keepsake. */
export function seatByKeepsake(seat: { x: number; y: number }, keepsake: { x: number; y: number }): boolean {
  return Math.hypot(seat.x - keepsake.x, seat.y - keepsake.y) <= KEEPSAKE_SEAT_RANGE_PX;
}

/** The free seat nearest to their placed keepsake (ties: lower uid, then index), or null (no keepsake here or no free seat in range). */
export function keepsakeSeat<S extends { uid: number; index: number; x: number; y: number }, I extends ItemAt>(
  r: Regular,
  free: readonly S[],
  items: readonly I[],
  roomId: number,
): S | null {
  const k = placedKeepsake(r, items, roomId);
  if (!k) return null;
  let best: S | null = null;
  let bestD = Infinity;
  for (const s of free) {
    if (!seatByKeepsake(s, k)) continue;
    const d = Math.hypot(s.x - k.x, s.y - k.y);
    if (d < bestD || (d === bestD && best && (s.uid < best.uid || (s.uid === best.uid && s.index < best.index)))) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/**
 * Sitting down by their keepsake: the line to say now (or null) and the seen map (the first time marked). `visits` = their visit count;
 * the first time always speaks, later every KEEPSAKE_LINE_EVERY-th visit. A regular without keepsake lines says nothing.
 */
export function keepsakeSitLine(r: Regular, seen: SeenMap, visits: number, at: number): { text: string | null; seen: SeenMap } {
  const lines = r.keepsakeLines ?? [];
  if (lines.length === 0) return { text: null, seen };
  const key = keepsakeSatKey(r.id);
  const first = seen[key] === undefined;
  if (!first && visits % KEEPSAKE_LINE_EVERY !== 0) return { text: null, seen };
  const n = first ? 0 : Math.floor(visits / KEEPSAKE_LINE_EVERY);
  return { text: lines[n % lines.length]!, seen: first ? addSeen(seen, key, 1, at) : seen };
}
