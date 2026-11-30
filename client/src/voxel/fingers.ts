// VOXEL PROTOTYPE: which finger does what (pure; owner 30 Nov, docs/PLAN-CONTROLS-MOBS.md part A). MOVING NEVER SHARES A FINGER WITH
// ACTING: a finger that lands in the stick zone is the stick for its whole life (it never punches or places); every other finger on the
// world is a WORLD finger (acts); two world fingers are a pinch. Buttons are HTML and never reach this.
import { type Hit, intentOf } from './actions.ts';
import { type Cell, inReach, standOn } from './path.ts';
import type { Realm } from './world.ts';

export type MoveMode = 'joystick' | 'tap' | 'both';
export const MOVE_MODES: readonly MoveMode[] = ['joystick', 'tap', 'both'];

export const stickOn = (m: MoveMode): boolean => m !== 'tap';
export const tapWalkOn = (m: MoveMode): boolean => m !== 'joystick';

/** Phone landscape = Joystick, phone portrait = Both; a PC = Both (keys, and a click on the floor walks). */
export function defaultMode(touch: boolean, w: number, h: number): MoveMode {
  return touch && w > h ? 'joystick' : 'both';
}

/** The stick zone: this left share of the width. */
export const STICK_ZONE_W = 0.4;
/** In portrait only the part below this share of the height (the thumb's corner, the rest stays free for acting). */
export const STICK_ZONE_TOP_PORTRAIT = 0.55;
/** A touch waits this long before it acts, so the second finger of a pinch does not punch (input stays under 100 ms). */
export const ACT_GRACE_MS = 70;
/** A held target changes only after the finger itself moved this far (CSS px): a resting thumb jitters, and the camera moves. */
export const SLIDE_PX = 12;

export function inStickZone(x: number, y: number, w: number, h: number): boolean {
  return x < w * STICK_ZONE_W && (w > h || y > h * STICK_ZONE_TOP_PORTRAIT);
}

/** Did the finger itself slide off the spot where its target was picked? Only screen points: the camera cannot change this. */
export function slid(anchor: { x: number; y: number }, at: { x: number; y: number }): boolean {
  return Math.hypot(at.x - anchor.x, at.y - anchor.y) >= SLIDE_PX;
}

/** `spent` = it was part of a pinch: it does nothing until it lifts. */
export type Role = 'stick' | 'world' | 'pinch' | 'spent';

export interface Finger {
  id: number;
  x: number;
  y: number;
  role: Role;
}

export class Fingers {
  private readonly all = new Map<number, Finger>();

  /**
   * A finger lands. `touch` = a finger or pen (a mouse is never the stick). The role is 'pinch' when it made a pair with another world
   * finger: `ended` is then that finger, whose acting stops.
   */
  down(id: number, x: number, y: number, touch: boolean, mode: MoveMode, w: number, h: number): { role: Role; ended: number | null } {
    const list = [...this.all.values()];
    let role: Role = 'world';
    let ended: number | null = null;
    if (touch && stickOn(mode) && inStickZone(x, y, w, h) && !list.some((f) => f.role === 'stick')) role = 'stick';
    else if (list.some((f) => f.role === 'pinch' || f.role === 'spent')) role = 'spent';
    else {
      const other = list.find((f) => f.role === 'world');
      if (other) {
        other.role = 'pinch';
        ended = other.id;
        role = 'pinch';
      }
    }
    this.all.set(id, { id, x, y, role });
    return { role, ended };
  }

  move(id: number, x: number, y: number): Finger | null {
    const f = this.all.get(id);
    if (!f) return null;
    f.x = x;
    f.y = y;
    return f;
  }

  up(id: number): Finger | null {
    const f = this.all.get(id) ?? null;
    this.all.delete(id);
    // The other half of a pinch does nothing more until it lifts too.
    if (f?.role === 'pinch') for (const o of this.all.values()) if (o.role === 'pinch') o.role = 'spent';
    return f;
  }

  /** The distance between the two pinch fingers (0 = no pinch). */
  spread(): number {
    const [a, b] = [...this.all.values()].filter((f) => f.role === 'pinch');
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  clear(): void {
    this.all.clear();
  }
}

export type TapDoes = 'punch' | 'place' | 'walk' | 'far';

/**
 * What a tap on this block face does. Joystick only: in reach = act, else "too far" (never a walk). With tap-to-walk: intentOf in
 * reach (the floor further than the next cell walks), and out of reach only a floor you can stand on walks.
 */
export function tapDoes(r: Realm, feet: Cell, hit: Hit, tool: Parameters<typeof intentOf>[2], tapWalk: boolean): TapDoes {
  if (inReach(feet, hit)) {
    if (!tapWalk) return tool === 'fist' ? 'punch' : 'place';
    return intentOf(feet, hit, tool);
  }
  return tapWalk && hit.n[1] === 1 && standOn(r, hit) ? 'walk' : 'far';
}
