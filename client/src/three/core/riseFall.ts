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

  /** How far up a thing stands (0 = down, or never seen). */
  at(key: number): number {
    return this.p.get(key) ?? 0;
  }

  forget(key: number): void {
    this.p.delete(key);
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

/**
 * Things that come and go with the plan of the moment (the boulders round a cave, what lies on them): one that is no longer in the plan sinks
 * away first, a new one comes up, neither ever blinks. What nobody sees changes at once.
 */
export class Cast<T> {
  private items = new Map<number, { it: T; up: boolean }>();
  private born = new Set<number>();
  private readonly rise = new RiseFall();

  get moving(): boolean {
    return this.rise.moving;
  }

  clear(): void {
    this.items.clear();
    this.born.clear();
    this.rise.clear();
  }

  /** The new plan (key, thing, whether it has room to stand); `seen` = it lies in the picture. */
  plan(next: Iterable<readonly [key: number, it: T, up: boolean]>, seen: (it: T) => boolean): void {
    const first = this.items.size === 0;
    const was = this.items;
    this.items = new Map();
    this.born.clear();
    for (const [key, it, up] of next) {
      this.items.set(key, { it, up });
      if (!first && !was.has(key) && seen(it)) this.born.add(key);
    }
    for (const [key, w] of was) {
      if (this.items.has(key)) continue;
      if (seen(w.it) && this.rise.at(key) > 0) this.items.set(key, { it: w.it, up: false });
      else this.rise.forget(key);
    }
  }

  /** One frame: every thing that shows, with how far up it stands (0..1]. */
  each(dtS: number, draw: (it: T, up: number, key: number) => void): void {
    this.rise.begin();
    for (const [key, { it, up }] of this.items) {
      const k = this.rise.step(key, up, dtS, this.born.has(key) ? 0 : undefined);
      if (k > 0) draw(it, k, key);
    }
    this.born.clear();
  }
}
