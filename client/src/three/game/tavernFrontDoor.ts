// COLD READER round 3 (9 Dec): the guide's last step says "Step out through your tavern door"; the tavern's FRONT DOOR (the door zone,
// shared grandHotel.ts onMainDoor) steps out onto the castle square, like the suite's main door opens onto the landing (hotel3d.ts).
// DOOR INTENT (owner 14 Dec, doorIntent.ts): only when meant. A tap on the doorway itself (past the mat) walks there and steps out; standing
// still on the mat shows the door button 'Out to the square'; a second tap on the mat you stand on steps out; the stick / WASD pushed out
// through the door for a moment steps out. A floor tap, a hold-walk or a path that ends on or crosses the mat stays inside (T14-1).
import { onMainDoor, type Point, type Room } from '@pixel-hotel/shared';
import type * as THREE from 'three';
import { createDoorWatch, matMiddle, OUT_DOWN, tapsDoorway } from './doorIntent.ts';
import type { Place3d } from './places3d.ts';

export interface FrontDoorHooks {
  room(): Room;
  /** The avatar's position (room px). */
  me(): Point;
  walking(): boolean;
  /** True while the front door may lead out: the square is on, play mode (not build), no panel covers play. */
  active(): boolean;
  /** Out onto the castle square. */
  leave(): void;
  /** Walk to a point, then run `then` on arrival (at once when already there). */
  walkTo(p: Point, then: () => void): void;
}

/** The tavern's place with its front door added (the tavern's own taps go first). */
export function withFrontDoor(inner: Place3d, h: FrontDoorHooks): Place3d {
  const watch = createDoorWatch();
  const here = { key: 'tavern-front', out: OUT_DOWN, label: 'Out to the square', go: () => h.leave() };
  return {
    ...inner,
    tap(ray: THREE.Raycaster, ground: Point | null): boolean {
      if (inner.tap(ray, ground)) return true;
      if (!ground || !h.active()) return false;
      const room = h.room();
      const standing = onMainDoor(room, h.me()) && !h.walking();
      if (onMainDoor(room, ground)) {
        if (!standing) return false; // the router walks onto the mat; the door button shows there
        h.leave();
        return true;
      }
      if (!tapsDoorway(room, ground)) return false;
      // A tap on the doorway itself: walk onto the mat, then out.
      if (standing) h.leave();
      else h.walkTo(matMiddle(room), () => {
        if (h.active() && onMainDoor(h.room(), h.me())) h.leave();
      });
      return true;
    },
    update(dt: number, t: number, yaw: number): void {
      inner.update(dt, t, yaw);
      watch.frame(onMainDoor(h.room(), h.me()) ? here : null, h.walking(), dt, h.active());
    },
    enter(room: Room): void {
      watch.reset();
      inner.enter?.(room);
    },
    leave(): void {
      watch.reset();
      inner.leave?.();
    },
  };
}
