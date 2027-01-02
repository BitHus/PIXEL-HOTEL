// HOLD AND SWEEP (owner 17 Dec, Growtopia / Pixel Worlds feel): on the land a press that STARTS on a block or a thing and then drags
// breaks everything the finger (or mouse) passes over, ONE AFTER THE OTHER at the normal hit beat: the block in work is finished first,
// then the next one swept over. One target at a time (no multi-block tool); the rules (hits, drops, reach) stay in the GameAPI.
// What a passing drag never takes: a PRECIOUS block (ultra rare, legendary) unless the press started on it (its own deliberate hold),
// a growing plant (an unripe crop is left alone, never its host block), and what cannot break (bedrock, the bottom layer, lava, air).
// A RIPE plant is harvested and then done: the sweep never goes on into the block it grew on. Pure (no DOM, no Three).
// TESTER 18 DEC M1: a passing drag takes PLACED blocks and ripe crops; the land's own untouched GROUND (grass, dirt, stone as generated)
// only when the press itself started on ground (a deliberate dig), so sweeping over your blocks never leaves a pit under the avatar.
import type { RealmCell } from '@pixel-hotel/shared';

/** What a swept cell holds, as far as the sweep cares. */
export type SweepLook = 'block' | 'ground' | 'precious' | 'ripe' | 'growing' | 'none';

/** At most this many cells wait behind the one in work (a long fast drag does not queue the whole land). */
export const SWEEP_QUEUE_MAX = 24;

export interface SweepQueue {
  /** The press cell "x,y,z": a precious block there may be broken (its own hold). */
  readonly origin: string;
  /** The press started on natural ground: the drag digs ground too (else it leaves the land's own ground alone). */
  readonly digs: boolean;
  /** The cell in work and what it was when it started (a harvested plant is done, its host stays). */
  current: RealmCell | null;
  currentLook: SweepLook | null;
  /** Swept cells waiting, in the order the finger passed them, with what they held then (a plant there is never taken as a block). */
  readonly queue: { cell: RealmCell; look: SweepLook }[];
  /** Every cell this press already took or skipped: a drag back over it does not take it again. */
  readonly seen: Set<string>;
}

const key = (c: RealmCell): string => `${c.x},${c.y},${c.z}`;

/** A new sweep from the press cell (it is the first target). */
export function startSweep(origin: RealmCell, look: SweepLook): SweepQueue {
  const k = key(origin);
  const q: SweepQueue = { origin: k, digs: look === 'ground', current: null, currentLook: null, queue: [], seen: new Set([k]) };
  if (takes(q, k, look)) {
    q.current = { x: origin.x, y: origin.y, z: origin.z };
    q.currentLook = look;
  }
  return q;
}

function takes(q: SweepQueue, k: string, look: SweepLook): boolean {
  if (look === 'block' || look === 'ripe') return true;
  if (look === 'ground') return q.digs;
  return look === 'precious' && k === q.origin;
}

/** The finger passed over `cell`: it joins the queue when the sweep takes it. True = queued. */
export function sweepOver(q: SweepQueue, cell: RealmCell, look: SweepLook): boolean {
  const k = key(cell);
  if (q.seen.has(k) || q.queue.length >= SWEEP_QUEUE_MAX) return false;
  if (look === 'none') return false; // air or unbreakable now: a later pass (after the block above went) may still take it
  q.seen.add(k);
  if (!takes(q, k, look)) return false;
  q.queue.push({ cell: { x: cell.x, y: cell.y, z: cell.z }, look });
  return true;
}

/**
 * The player walked away with the stick or keys: everything waiting is dropped and `cell` (under the finger, else in front) is next.
 * Null, precious or untakeable = nothing; the next slide goes on. Natural ground still needs a press that started on it.
 */
export function redirectSweep(q: SweepQueue, cell: RealmCell | null, look: SweepLook): void {
  // Only interrupted blocks may rejoin on a fresh pass. Keep crop hosts and finished cells protected.
  if (q.current && (q.currentLook === 'block' || q.currentLook === 'ground')) q.seen.delete(key(q.current));
  for (const pending of q.queue) {
    if (pending.look === 'block' || pending.look === 'ground') q.seen.delete(key(pending.cell));
  }
  q.current = null;
  q.currentLook = null;
  q.queue.length = 0;
  if (!cell || look === 'precious') return;
  const k = key(cell);
  // Walking may resume a ripe crop, but never dig its exposed host in the same press.
  if (!takes(q, k, look) || (look !== 'ripe' && q.seen.has(k))) return;
  q.seen.add(k);
  q.current = { x: cell.x, y: cell.y, z: cell.z };
  q.currentLook = look;
}

/** The cell still holds what the sweep took it for (a ripe plant stays a ripe plant; a block may turn out precious, or back). */
function still(q: SweepQueue, c: RealmCell, was: SweepLook | null, now: SweepLook): boolean {
  const isBlock = (l: SweepLook | null): boolean => l === 'block' || l === 'ground' || l === 'precious';
  const same = now === was || (isBlock(was) && isBlock(now));
  return same && takes(q, key(c), now);
}

/**
 * The cell to hit now: the one in work while it still holds what it started as, else the next queued cell the sweep still takes
 * (looked at again now: a block may have gone, a crop may have ripened or been picked). Null = nothing left (the press waits).
 */
export function sweepTarget(q: SweepQueue, look: (c: RealmCell) => SweepLook): RealmCell | null {
  if (q.current) {
    if (still(q, q.current, q.currentLook, look(q.current))) return q.current;
    q.current = null;
    q.currentLook = null;
  }
  while (q.queue.length > 0) {
    const { cell, look: was } = q.queue.shift()!;
    const now = look(cell);
    if (!still(q, cell, was, now)) continue;
    q.current = cell;
    q.currentLook = now;
    return cell;
  }
  return null;
}
