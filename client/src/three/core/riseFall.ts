// RISE AND FALL (27 Dec, owner's phone: walls came up half and vanished while he turned): anything that must get out of the way of the view
// (a wall between the camera and the doll, a gate, what hangs on that wall) goes down and comes up as ONE smooth movement, whatever way the
// player turns. Every thing has its own progress 0 (down) .. 1 (up); a turn back halfway simply runs back. Pure: the caller passes the time.

/** Seconds for the whole way down or up. */
export const RISE_S = 0.32;

export class RiseFall {
  private readonly p = new Map<number, number>();
  /** True while something is still on its way: draw again next frame. */
  moving = false;

  constructor(private readonly seconds = RISE_S) {}

  /** A new floor: nothing is on its way. */
  clear(): void {
    this.p.clear();
    this.moving = false;
  }

  /** Before a round of `step`s. */
  begin(): void {
    this.moving = false;
  }

  /** One frame of one thing on its way up or down; returns how far up it stands (0..1, eased). `born` = where a new one starts (missing = there already). */
  step(key: number, up: boolean, dtS: number, born?: number): number {
    const goal = up ? 1 : 0;
    const was = this.p.get(key) ?? born ?? goal;
    const d = Math.max(0, dtS) / this.seconds;
    const now = up ? Math.min(1, was + d) : Math.max(0, was - d);
    this.p.set(key, now);
    if (now !== goal) this.moving = true;
    return now * now * (3 - 2 * now);
  }
}

/** Half of the picture in ground units: across the screen and along the view (the camera looks down 30 degrees, so it is twice the height). */
export interface ViewHalf {
  across: number;
  along: number;
}

export function viewHalf(cam: { left: number; right: number; top: number; bottom: number; zoom: number }): ViewHalf {
  return { across: (cam.right - cam.left) / 2 / cam.zoom, along: (cam.top - cam.bottom) / cam.zoom };
}

/** True when a thing at ground offset (dx, dz) from the avatar can show, `pad` units more on every side: only what no one can see is left out. */
export function inView(dx: number, dz: number, g: { x: number; z: number }, half: ViewHalf, pad: number): boolean {
  return Math.abs(dx * g.z - dz * g.x) <= half.across + pad && Math.abs(dx * g.x + dz * g.z) <= half.along + pad;
}
