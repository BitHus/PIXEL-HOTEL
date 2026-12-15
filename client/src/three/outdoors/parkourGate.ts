// D13 PARKOUR: the two hook points of the practice course (outdoors/parkour3d.ts) in the room input (core/inputRouter3d.ts), kept in a tiny
// module so the router does not pull the course in. While a course run holds the avatar, the room stick walk keeps its hands off
// (parkourOn), and the router feeds the course the floating stick and the camera (feedParkour). No rules here.
import type * as THREE from 'three';
import type { StickVec } from '../core/moveMode.ts';

export interface ParkourFeed {
  /** The floating stick's vector now. */
  stick(): StickVec;
  /** The room camera (the stick's screen direction is turned by it). */
  camera(): THREE.Camera;
}

let active = false;
let feed: ParkourFeed | null = null;

/** True while the course holds the avatar (the room stick walk then does nothing). */
export const parkourOn = (): boolean => active;
export function setParkourOn(on: boolean): void {
  active = on;
}

/** The router hands over the stick and the camera once (core/inputRouter3d.ts). */
export function feedParkour(f: ParkourFeed): void {
  feed = f;
}
export const parkourFeed = (): ParkourFeed | null => feed;
