import { blockAt, digCellCenter, DUNGEON_BLOCK, getMineBlock, glintBlocksOf, type DungeonRun, type MaterialId } from '@pixel-hotel/shared';
import { orePair, prospectBlocked } from './prospect.ts';

export interface OreTrace {
  item: MaterialId;
  cell: number;
  steps: number[];
}

/** One short, hand-dug path per missing ore. Never look beyond the lantern, inspect buried finds
 * or cross a different deposit (it could fill the last bag slot before reaching the target). */
export function oreTraces(run: DungeonRun, lit: ReadonlySet<number>): OreTrace[] {
  const { dig, map, player } = run;
  const pair = orePair(run.bag);
  if (!dig || run.status !== 'active' || pair.length === 2 || prospectBlocked(run, pair)) return [];
  const { cols, rows } = map;
  const { c, r } = blockAt(player);
  const start = r * cols + c;
  if (c < 0 || r < 0 || c >= cols || r >= rows || !lit.has(start)) return [];
  const reach = glintBlocksOf(player.skill) * DUNGEON_BLOCK;
  const skip = new Set<number>([map.exit.r * cols + map.exit.c]);
  for (const prop of map.decor ?? []) if (prop.solid) skip.add(prop.r * cols + prop.c);
  for (const h of dig.hazards) if (h.state === 'cracking') skip.add(h.r * cols + h.c);
  const parent = new Map<number, number>([[start, start]]);
  const queue = [start];
  const routes: OreTrace[] = [];
  function visit(cell: number, prev: number) {
    if (!lit.has(cell) || parent.has(cell) || skip.has(cell)) return;
    parent.set(cell, prev);
    const kind = dig!.kinds[cell];
    if (kind) {
      const b = getMineBlock(kind);
      if (b.hard || b.unbreakable) return;
      if (!b.filler) {
        const item = b.drop?.item;
        if (!item || pair.includes(item) || routes.some(route => route.item === item)) return;
        const center = digCellCenter(cell, cols);
        if (Math.hypot(center.x - player.x, center.y - player.y) > reach) return;
        const steps = [];
        for (let at = cell; at !== start; at = parent.get(at)!) steps.push(at);
        routes.push({ item, cell, steps: steps.reverse() });
        return;
      }
    } else if (map.blocks[cell] !== 'floor') return;
    queue.push(cell);
  }
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!;
    if (cell % cols > 0) visit(cell - 1, cell);
    if (cell % cols < cols - 1) visit(cell + 1, cell);
    if (cell >= cols) visit(cell - cols, cell);
    if (cell + cols < cols * rows) visit(cell + cols, cell);
  }
  return routes;
}
