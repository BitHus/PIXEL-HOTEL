// RUN 3D-3 #5: smooth drawing of a thing the run moves in fixed 100 ms ticks. Each run update pushes the thing's position at the
// run's tick time; the frame draws it at a render time one tick behind the run clock, interpolated between the two samples around it,
// so the drawn speed is constant (no 5-frames-glide-then-wait judder). A big jump (stairs, a new floor) starts a new trail: no glide.
// Pure (no three.js), tested. Units: ms and px.

export interface TrailPoint {
  t: number;
  x: number;
  y: number;
}

/** Faster than this between two samples (px per ms, plus a little slack) is a jump, not a walk. */
const JUMP_PX_PER_MS = 0.25;
const JUMP_SLACK_PX = 24;
const KEEP = 8;

export class TickTrail {
  private pts: TrailPoint[] = [];

  reset(): void {
    this.pts = [];
  }

  /** The position at run time `t` (ms; the run's timeMs after its last tick). */
  push(t: number, x: number, y: number): void {
    const last = this.pts[this.pts.length - 1];
    if (last && t < last.t) this.pts = [];
    else if (last) {
      const jump = Math.hypot(x - last.x, y - last.y) > JUMP_SLACK_PX + (t - last.t) * JUMP_PX_PER_MS;
      if (jump) this.pts = [];
      else if (t === last.t) {
        last.x = x;
        last.y = y;
        return;
      }
    }
    this.pts.push({ t, x, y });
    if (this.pts.length > KEEP) this.pts.shift();
  }

  /** The drawn position at render time `rt` (clamped to the samples), or null before any sample. */
  at(rt: number): { x: number; y: number } | null {
    const p = this.pts;
    if (p.length === 0) return null;
    if (rt <= p[0]!.t) return { x: p[0]!.x, y: p[0]!.y };
    for (let i = 1; i < p.length; i++) {
      const b = p[i]!;
      if (rt <= b.t) {
        const a = p[i - 1]!;
        const k = (rt - a.t) / (b.t - a.t);
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      }
    }
    const l = p[p.length - 1]!;
    return { x: l.x, y: l.y };
  }
}

/** Trails per id (enemies): push all, forget the ones that are gone. */
export class TickTrails {
  private readonly m = new Map<number, TickTrail>();

  push(t: number, list: readonly { id: number; x: number; y: number }[]): void {
    const here = new Set<number>();
    for (const e of list) {
      here.add(e.id);
      let tr = this.m.get(e.id);
      if (!tr) this.m.set(e.id, (tr = new TickTrail()));
      tr.push(t, e.x, e.y);
    }
    for (const id of [...this.m.keys()]) if (!here.has(id)) this.m.delete(id);
  }

  at(id: number, rt: number): { x: number; y: number } | null {
    return this.m.get(id)?.at(rt) ?? null;
  }

  clear(): void {
    this.m.clear();
  }
}

/** Draw-only separation (RUN 3D-3 #10): a body nearer than `min` to the avatar is pushed out to `min` (same units in and out). */
export function pushOut(x: number, z: number, ax: number, az: number, min: number): { x: number; z: number } {
  const dx = x - ax;
  const dz = z - az;
  const d = Math.hypot(dx, dz);
  if (d >= min) return { x, z };
  if (d < 1e-4) return { x: ax, z: az + min };
  return { x: ax + (dx / d) * min, z: az + (dz / d) * min };
}

/**
 * RUN 3D-4 #5 (mine judder): the render time for TickTrail.at. The old formula (run clock + in-flight + pending ms - one tick)
 * ran PAST the newest tick sample whenever carry + in-flight reached a tick, so the drawn position clamped (0.07 px) and then
 * jumped (2.66 px) every few frames. This clock advances by the real frame time, is gently pulled toward one tick behind the
 * run's known clock (timeMs + carryMs, which never includes requests still in flight) and never passes the newest sample.
 * Pure: times in ms.
 */
export class RenderClock {
  private rt: number | null = null;

  reset(): void {
    this.rt = null;
  }

  /** One frame: `realMs` passed; the run is known up to `timeMs` (its newest tick) + `carryMs`; `tickMs` = one rule tick. */
  step(realMs: number, timeMs: number, carryMs: number, tickMs: number): number {
    const target = timeMs + carryMs - tickMs;
    if (this.rt === null || Math.abs(this.rt + realMs - target) > tickMs) this.rt = target;
    else this.rt += realMs + (target - (this.rt + realMs)) * 0.1;
    if (this.rt > timeMs) this.rt = timeMs;
    return this.rt;
  }
}

/**
 * RUN 3D-4 #10: where to walk to open a chest: `stop` px short of it on the side the avatar comes from (the rule opens a chest
 * within CHEST_OPEN_REACH, so `stop` must stay under that), so the avatar does not end standing inside the chest model.
 */
export function approachPoint(from: { x: number; y: number }, to: { x: number; y: number }, stop: number): { x: number; y: number } {
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const d = Math.hypot(dx, dy);
  if (d <= stop) return { x: from.x, y: from.y };
  return { x: to.x + (dx / d) * stop, y: to.y + (dy / d) * stop };
}

/** 1.9c: the chest model is ~32 px wide (half 16), so the walk ends 1 px inside the open reach (19 of 20), clear of the model. */
export function chestApproach(from: { x: number; y: number }, chest: { x: number; y: number }, openReach: number): { x: number; y: number } {
  return approachPoint(from, chest, openReach - 1);
}
