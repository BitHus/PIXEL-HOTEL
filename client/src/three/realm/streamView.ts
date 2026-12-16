import { R_WATER, type RealmGrid, type realmWaterFlow } from '@pixel-hotel/shared';

type Flow = ReturnType<typeof realmWaterFlow>;

/** Only the water mesher sees travelling water. A dam targets the original dry cell.
 * A new edit cancels the previous front before it can cross a new wall. */
export function streamView(g: RealmGrid, redraw: (x: number, z: number) => void) {
  const view = { ...g, cells: g.cells.slice() };
  let wet = new Map<number, Flow[number]>();
  let queue: Flow = [];
  let elapsed = 0;
  let head = 0;
  const index = (c: Flow[number]) => (c.y * g.d + c.z) * g.w + c.x;
  function advance(ms: number) {
    elapsed += ms;
    while (head < queue.length && queue[head]!.step * 115 <= elapsed) {
      const c = queue[head++]!;
      const k = index(c);
      wet.set(k, c);
      view.cells[k] = R_WATER;
      redraw(c.x, c.z);
    }
  }
  function sync(next: Flow, instant: boolean) {
    const keep = new Map<number, Flow[number]>();
    queue = [];
    head = elapsed = 0;
    view.cells.set(g.cells);
    for (const c of next) {
      const k = index(c);
      if (wet.has(k)) {
        keep.set(k, c);
        view.cells[k] = R_WATER;
      } else queue.push(c);
    }
    for (const [k,c] of wet) if (!keep.has(k)) redraw(c.x,c.z);
    wet = keep;
    if (instant) advance(Infinity);
  }
  return { view, sync, advance, count: () => wet.size };
}
