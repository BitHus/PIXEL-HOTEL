// DOOR INTENT (owner 14 Dec: "you sometimes walk over the mat and you are immediately in another room"). Walking alone never changes the
// room or the scene: a door, gate or arch is used only when the player MEANS it:
//   1. a tap on the door itself (its picture, the doorway past the mat, the facade): walk there, then go (the caller's walkThen callback);
//   2. standing still on its mat: a 'door button' shows (doorOffer3d.ts); a tap on it goes; a second tap on the mat you stand on goes too;
//   3. the stick / WASD pushed out through the door for DOOR_LEAN_MS while on its mat.
// A floor tap, a hold-walk or a path that ends on or crosses a mat never goes. The pure step (doorStep) is tested; the watch (createDoorWatch)
// reads the stick store and drives the button. Open roads that need a walk to the map's far edge keep their walk-on exits (NOTES DOOR INTENT).
import { DOOR_LEAN_DOT, DOOR_LEAN_MS, doorZoneRect, isParkRoom, parkGateRect, type Point, type Room } from '@pixel-hotel/shared';
import { hideDoorOffer, showDoorOffer } from './doorOffer3d.ts';

export interface Vec {
  x: number;
  y: number;
}

/** Straight out through a room's bottom door (tavern, suite, visit, hall, park gate) and through a back-wall door. */
export const OUT_DOWN: Vec = { x: 0, y: 1 };
export const OUT_UP: Vec = { x: 0, y: -1 };
export const OUT_RIGHT: Vec = { x: 1, y: 0 };

/** Pure: does a push (stick / keys ground direction, room px) point out through a door (outward direction)? */
export function leansOut(push: Vec | null, out: Vec): boolean {
  if (!push) return false;
  const m = Math.hypot(push.x, push.y) * Math.hypot(out.x, out.y);
  return m > 0 && (push.x * out.x + push.y * out.y) / m >= DOOR_LEAN_DOT;
}

export interface DoorIntentState {
  /** The door the avatar stood on last frame (null = none). */
  key: string | null;
  /** The avatar was off this door since it arrived (an arrival on a mat shows no button until it stepped off once). */
  armed: boolean;
  /** How long the stick has pushed out through this door (ms). */
  leanMs: number;
  /** A push already went through: the next one needs the stick let go first (a held push never repeats). */
  spent: boolean;
}

export const doorIntentFresh = (): DoorIntentState => ({ key: null, armed: false, leanMs: 0, spent: false });

export interface DoorFrame {
  /** The door the avatar stands on now (null = none). */
  key: string | null;
  walking: boolean;
  /** The stick / keys push out through that door now. */
  leaning: boolean;
  dtMs: number;
}

/** Pure: one frame. go = through the door now (only a push held long enough); offer = show the door button. Standing or walking on it alone never goes. */
export function doorStep(s: DoorIntentState, f: DoorFrame): { s: DoorIntentState; go: boolean; offer: boolean } {
  if (f.key === null) return { s: { key: null, armed: true, leanMs: 0, spent: false }, go: false, offer: false };
  // Onto another door straight from one (two side by side): as if stepped off the first.
  const same = f.key === s.key;
  const armed = same ? s.armed : s.key !== null || s.armed;
  const spent = f.leaning && same && s.spent;
  const leanMs = !f.leaning || spent ? 0 : same ? s.leanMs + f.dtMs : f.dtMs;
  if (leanMs >= DOOR_LEAN_MS) return { s: { key: f.key, armed: false, leanMs: 0, spent: true }, go: true, offer: false };
  return { s: { key: f.key, armed, leanMs, spent }, go: false, offer: armed && !f.walking };
}

/** The middle of a room's door zone (room px). */
export function matMiddle(room: Room): Point {
  const z = isParkRoom(room) ? parkGateRect(room) : doorZoneRect(room);
  return { x: z.x + z.w / 2, y: z.y + z.h / 2 };
}

/** Pure: a tap on a room's bottom doorway itself (the rule and its zone live in shared/src/doorTap.ts, DB-2). */
export { tapsDoorway } from '@pixel-hotel/shared';

// ---------- the stick store (stickWalk3d.ts writes it every frame) ----------

let steer: Vec | null = null;
/** The stick / WASD ground direction now (room px; null = not steering). Written by stickWalk3d.ts. */
export function setDoorSteer(dir: Vec | null): void {
  steer = dir;
}
export const doorSteer = (): Vec | null => steer;

// ---------- the watch (one per place) ----------

export interface DoorHere {
  /** Stable id of the door (one place can have several). */
  key: string;
  /** Straight out through it (room px). */
  out: Vec;
  /** The door button's words ("Out to the square"). */
  label: string;
  go(): void;
}

export interface DoorWatch {
  /** A cancellable entrance stays available on the mat. A held push must still be released. */
  retry(here: DoorHere): void;
  /** Per frame: the door the avatar stands on now (null = none), walking, frame time (s); active false = never offer or go (building, a panel). */
  frame(here: DoorHere | null, walking: boolean, dt: number, active?: boolean): void;
  /** Arrival (a room switch, a load) or leaving the place: disarmed, the button hides. */
  reset(): void;
}

export function createDoorWatch(): DoorWatch {
  let s = doorIntentFresh();
  const owner = {};
  return {
    retry(here) {
      s = { key: here.key, armed: true, leanMs: 0, spent: leansOut(steer, here.out) };
    },
    frame(here, walking, dt, active = true) {
      if (!active) {
        s = { ...s, leanMs: 0 };
        hideDoorOffer(owner);
        return;
      }
      const st = doorStep(s, { key: here?.key ?? null, walking, leaning: !!here && leansOut(steer, here.out), dtMs: dt * 1000 });
      s = st.s;
      if (st.go && here) {
        hideDoorOffer(owner);
        here.go();
        return;
      }
      if (st.offer && here)
        showDoorOffer(owner, here.label, () => {
          s = { key: here.key, armed: false, leanMs: 0, spent: false };
          hideDoorOffer(owner);
          here.go();
        });
      else hideDoorOffer(owner);
    },
    reset() {
      s = doorIntentFresh();
      hideDoorOffer(owner);
    },
  };
}
