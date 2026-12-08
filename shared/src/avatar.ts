// Avatars (brief section 8) and walking along a path (section 6). Pure functions, no clock:
// the elapsed time is passed in.

import { HOTEL_WALK_SPEED } from './config.ts';
import type { Facing, Point } from './types.ts';

export interface AvatarLook {
  /** Colours are palette indices (shared/palette.ts); styles are clothing.json ids (step 7b). */
  skin: number;
  /** Hair colour. */
  hair: number;
  hairStyle: string;
  /** The top (clothing id) and its colour. */
  top: string;
  shirt: number;
  /** The bottoms (clothing id) and their colour. */
  bottoms: string;
  legs: number;
  shoes: number;
  /** A hat (clothing id, step 9g-1); missing or empty = no hat. Only an owned hat is allowed (lookAllowed). */
  hat?: string;
  /** An outer layer (clothing id of slot 'outer': belt, tabard, cloak; SG3c); missing or empty = none. Only an owned piece is allowed. */
  outer?: string;
  /** EI-R2 (docs/PLAN-EVERYTHING-ITEM.md 5.3): optional pieces of the new slots; missing or empty = none. Only owned pieces (lookAllowed).
   *  back = cape, wings, pack; hand = held in the LEFT hand (lantern, tankard, staff); face = spectacles; shoesStyle = a shoe piece
   *  (look.shoes stays the plain shoe colour). Optional fields: old saves need no migration. */
  back?: string;
  hand?: string;
  face?: string;
  shoesStyle?: string;
}

export type AvatarState = 'idle' | 'walk' | 'sit' | 'lie';

export interface Avatar {
  id: number;
  name: string;
  look: AvatarLook;
  roomId: number | null;
  /** The feet, in px. */
  x: number;
  y: number;
  facing: Facing;
  state: AvatarState;
}

/** An avatar and the points it still has to walk to (empty = arrived). */
export interface AvatarWalk {
  avatar: Avatar;
  path: Point[];
}

/** Rounding slack for "reached the point", in px. */
const REACH_EPS = 1e-9;

/** Facing from the dominant axis of a movement. Equal axes count as horizontal. */
export function facingFor(dx: number, dy: number, current: Facing): Facing {
  if (dx === 0 && dy === 0) return current;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

export function pathLength(points: readonly Point[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y);
  }
  return len;
}

/**
 * Moves the avatar along `path` (the points still to reach) for dtMs at `speed` px per second.
 * State is 'walk' while points remain and 'idle' once the last one is reached.
 */
export function walkAvatar(avatar: Avatar, path: readonly Point[], dtMs: number, speed = HOTEL_WALK_SPEED): AvatarWalk {
  let budget = (speed * dtMs) / 1000;
  let { x, y, facing } = avatar;
  let i = 0;
  while (i < path.length) {
    const p = path[i]!;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy);
    facing = facingFor(dx, dy, facing);
    if (d <= budget + REACH_EPS) {
      budget = Math.max(0, budget - d);
      x = p.x;
      y = p.y;
      i++;
      continue;
    }
    x += (dx / d) * budget;
    y += (dy / d) * budget;
    break;
  }
  const rest = path.slice(i);
  return { avatar: { ...avatar, x, y, facing, state: rest.length > 0 ? 'walk' : 'idle' }, path: rest };
}

/** A point slid from `from` to `to` in a straight line: t (elapsed ms) out of totalMs. */
export function slidePoint(from: Point, to: Point, t: number, totalMs: number): Point {
  const k = totalMs <= 0 ? 1 : Math.min(1, Math.max(0, t / totalMs));
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
}
