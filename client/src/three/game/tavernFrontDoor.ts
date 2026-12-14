// COLD READER round 3 (9 Dec): the guide's last step says "Step out through your tavern door", but the tavern's front door led nowhere:
// a new player walked onto the door mat and stood there. Now (castle square on, own tavern) the FRONT DOOR (the door zone, shared
// grandHotel.ts onMainDoor) steps out onto the castle square, like the suite's main door opens onto the landing (hotel3d.ts): a walk that ENDS
// on the door zone leaves (crossing it does not); a tap on the door zone while already standing there leaves too. Arriving on the door zone (a room switch,
// a load) never leaves by itself: only a step onto it from inside counts.
import { onMainDoor, type Point, type Room } from '@pixel-hotel/shared';
import type * as THREE from 'three';
import type { Place3d } from './places3d.ts';

/** Pure: does this frame step out? Only the move from off the door zone onto it, never while building or switched off. */
export function frontDoorLeaves(wasOn: boolean, on: boolean, active: boolean): boolean {
  return active && on && !wasOn;
}

export interface FrontDoorHooks {
  room(): Room;
  /** The avatar's position (room px). */
  me(): Point;
  walking(): boolean;
  /** True while the front door may lead out: the square is on, play mode (not build), no panel covers play. */
  active(): boolean;
  /** Out onto the castle square. */
  leave(): void;
}

/** The tavern's place with its front door added (the tavern's own taps go first). */
export function withFrontDoor(inner: Place3d, h: FrontDoorHooks): Place3d {
  let wasOn = true; // arriving on the door counts as already there
  return {
    ...inner,
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (inner.tap(ray, ground)) return true;
      if (!ground || !h.active() || !onMainDoor(h.room(), ground)) return false;
      if (onMainDoor(h.room(), h.me()) && !h.walking()) {
        h.leave();
        return true;
      }
      return false; // the router walks there; update() steps out on arrival
    },
    update(dt: number, t: number, yaw: number): void {
      inner.update(dt, t, yaw);
      // Only where a walk ENDS counts: a path that just crosses the door zone stays inside (T14-1).
      if (h.walking()) return;
      const on = onMainDoor(h.room(), h.me());
      const leave = frontDoorLeaves(wasOn, on, h.active());
      wasOn = on;
      if (leave) h.leave();
    },
    enter(room: Room): void {
      wasOn = true;
      inner.enter?.(room);
    },
  };
}
