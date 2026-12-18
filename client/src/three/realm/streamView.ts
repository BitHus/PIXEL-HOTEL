import { R_AIR, R_WATER, type RealmGrid, type realmWaterFlow } from '@pixel-hotel/shared';

type Flow = ReturnType<typeof realmWaterFlow>;
type FlowCell = Flow[number];

/** One step of the running front (and of the receding one), ms. */
export const STREAM_STEP_MS = 115;

/** What the water mesher needs of a running cell: its level (1 = the thin film) and whether water falls into it (a column). */
export interface FlowLook {
  level: number;
  falling?: true;
}

/** Only the water mesher sees travelling water. A dam targets the original dry cell.
 * A new edit cancels the previous front before it can cross a new wall.
 * BIG-LAND-1b RECEDING: a cell that leaves the stream (its source scooped, its edge dried) does not vanish at once: in order of its old
 * step (the source end first) it thins to a film, then one step later it is gone; a block built into it drops it at once. Building
 * checks (flowsAt) never see a drying cell. */
export function streamView(g: RealmGrid, redraw: (x: number, z: number) => void, onRecede?: () => void) {
  const view = { ...g, cells: g.cells.slice() };
  let wet = new Map<number, FlowCell>();
  const pending = new Set<number>();
  /** Cells drying out: `thin` = when it becomes a film, gone one step later. */
  let drying = new Map<number, { c: FlowCell; thin: number; film: boolean }>();
  let queue: Flow = [];
  let elapsed = 0;
  let head = 0;
  const index = (c: { x: number; y: number; z: number }) => (c.y * g.d + c.z) * g.w + c.x;
  function advance(ms: number) {
    elapsed += ms;
    while (head < queue.length && queue[head]!.step * STREAM_STEP_MS <= elapsed) {
      const c = queue[head++]!;
      const k = index(c);
      pending.delete(k);
      wet.set(k, c);
      view.cells[k] = R_WATER;
      redraw(c.x, c.z);
    }
    if (drying.size === 0) return;
    for (const [k, d] of drying) {
      if (elapsed >= d.thin + STREAM_STEP_MS) {
        drying.delete(k);
        view.cells[k] = g.cells[k]!;
        redraw(d.c.x, d.c.z);
      } else if (!d.film && elapsed >= d.thin) {
        d.film = true;
        redraw(d.c.x, d.c.z);
      }
    }
  }
  function sync(next: Flow, instant: boolean) {
    const keep = new Map<number, FlowCell>();
    const oldWet = wet;
    const oldDry = drying;
    queue = [];
    pending.clear();
    head = elapsed = 0;
    view.cells.set(g.cells);
    for (const c of next) {
      const k = index(c);
      const was = oldWet.get(k) ?? oldDry.get(k)?.c;
      if (was) {
        keep.set(k, c);
        view.cells[k] = R_WATER;
        if (was.level !== c.level || !was.falling !== !c.falling || oldDry.get(k)?.film) redraw(c.x, c.z);
      } else {
        queue.push(c);
        pending.add(k);
      }
    }
    // Cells that left the stream recede (source end first); only where the land is still open air.
    const leaving: FlowCell[] = [];
    for (const [k, c] of oldWet) if (!keep.has(k)) leaving.push(c);
    for (const [k, d] of oldDry) if (!keep.has(k) && !oldWet.has(k)) leaving.push(d.c);
    drying = new Map();
    const steps = leaving.map((c) => c.step);
    const first = steps.length ? Math.min(...steps) : 0;
    for (const c of leaving) {
      const k = index(c);
      if (g.cells[k] !== R_AIR) {
        redraw(c.x, c.z);
        continue;
      }
      const old = oldDry.get(k);
      drying.set(k, { c, thin: old?.film ? 0 : (c.step - first) * STREAM_STEP_MS, film: !!old?.film });
      view.cells[k] = R_WATER;
    }
    wet = keep;
    if (instant) advance(Infinity);
    else if (drying.size > 0) onRecede?.(); // 19 DEC SOUND: the stream starts to dry (one soft trickle per change)
  }
  // Building checks use the settled stream even while its front is moving.
  function flowsAt(x: number, y: number, z: number): boolean {
    const k = (y * g.d + z) * g.w + x;
    return wet.has(k) || pending.has(k);
  }
  /** The look of a running cell on screen (wet or still drying; a drying film is level 1), or undefined (not running water). */
  function flowAt(x: number, y: number, z: number): FlowLook | undefined {
    if (x < 0 || z < 0 || y < 0 || x >= g.w || z >= g.d || y >= g.h) return undefined;
    const k = (y * g.d + z) * g.w + x;
    const c = wet.get(k);
    if (c) return c;
    const d = drying.get(k);
    if (!d) return undefined;
    return d.film ? { level: 1 } : d.c;
  }
  return { view, sync, advance, flowsAt, flowAt, count: () => wet.size, drying: () => drying.size };
}
