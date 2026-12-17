import { blockAt, DUNGEON_BLOCK, GAS_RADIUS_PX, isFloorBlock, type DungeonRun } from '@pixel-hotel/shared';

/** A route to this floor's entry, using only floor the lantern has already exposed.
 * No digging, diagonal corner cutting, descending or peeking at dormant hazards. */
export function entryTrail(run: DungeonRun, seen: ReadonlySet<number>): number[] | null {
  const { map, dig } = run;
  if (!dig || run.status !== 'active') return null;
  const { cols, rows } = map;
  const from = blockAt(run.player), to = blockAt(map.spawn);
  const start = from.r * cols + from.c, goal = to.r * cols + to.c;
  if (!isFloorBlock(map, from.c, from.r) || !isFloorBlock(map, to.c, to.r) || !seen.has(start) || !seen.has(goal)) return null;
  const skip = new Set([map.exit.r * cols + map.exit.c]);
  for (const prop of map.decor ?? []) if (prop.solid) skip.add(prop.r * cols + prop.c);
  for (const h of dig.hazards) {
    if (h.state !== 'cracking' || !seen.has(h.r * cols + h.c)) continue;
    const radius = h.kind === 'gas' ? GAS_RADIUS_PX / DUNGEON_BLOCK : 0;
    const n = Math.floor(radius);
    for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) {
      if (Math.hypot(x,z) <= radius && isFloorBlock(map,h.c+x,h.r+z)) skip.add((h.r+z)*cols + h.c+x);
    }
  }
  const queue = [start];
  const parent = new Map<number, number>([[start, start]]);
  function visit(cell: number, prev: number) {
    if (!seen.has(cell) || parent.has(cell) || skip.has(cell) || map.blocks[cell] !== 'floor' || dig?.kinds[cell]) return;
    parent.set(cell, prev);
    queue.push(cell);
  }
  for (let i = 0; i < queue.length && !parent.has(goal); i++) {
    const cell = queue[i]!;
    if (cell % cols > 0) visit(cell - 1, cell);
    if (cell % cols < cols - 1) visit(cell + 1, cell);
    if (cell >= cols) visit(cell - cols, cell);
    if (cell + cols < cols * rows) visit(cell + cols, cell);
  }
  if (!parent.has(goal)) return null;
  const steps: number[] = [];
  for (let cell = goal; cell !== start; cell = parent.get(cell)!) steps.push(cell);
  return steps.reverse();
}

/** Stop at the first unlit step, even if a later bend comes back into the light. */
export function litTrail(steps: readonly number[], lit: ReadonlySet<number>, limit: number): number[] {
  const shown: number[] = [];
  for (const cell of steps) {
    if (!lit.has(cell) || shown.length >= limit) break;
    shown.push(cell);
  }
  return shown;
}
