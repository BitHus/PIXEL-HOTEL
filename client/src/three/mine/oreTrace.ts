import { addToBag, blockAt, oreQtyOf, digCellCenter, DUNGEON_BLOCK, getMineBlock, heartGuarded, runGlintBlocks, type DungeonRun, type MaterialId } from '@pixel-hotel/shared';
import { orePair, prospectBlocked } from './prospect.ts';

export interface OreTrace {
  item: MaterialId;
  cell: number;
  steps: number[];
  haul?: { space: 'stack' | 'slot'; carried: number };
}

/** Count only ore already packed. A loose drop is still on the ground. */
export function carriedOre(run: DungeonRun, item: MaterialId): number {
  return run.bag.slots.reduce((n, s) => n + (s.kind === 'material' && s.id === item ? s.qty : 0), 0);
}

/** One short path per missing ore, or one per packable ore for an optional extra haul. Never look beyond the lantern, inspect buried finds
 * or cross a different deposit (it could fill the last bag slot before reaching the target). */
export function oreTraces(run: DungeonRun, lit: ReadonlySet<number>, goal: 'pair' | 'haul' = 'pair'): OreTrace[] {
  const { dig, map, player } = run;
  const pair = orePair(run.bag);
  if (!dig || run.status !== 'active' || (pair.length === 2) !== (goal === 'haul') || prospectBlocked(run, pair)) return [];
  const { cols, rows } = map;
  const { c, r } = blockAt(player);
  const start = r * cols + c;
  if (c < 0 || r < 0 || c >= cols || r >= rows || !lit.has(start)) return [];
  const reach = runGlintBlocks(player) * DUNGEON_BLOCK; // M-E: the Glowcap helm too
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
      if ((b.hard && !player.minesMithril) || b.unbreakable || heartGuarded(dig, cell)) return; // VEIN HEARTS: never lead to a heart before its vein
      if (!b.filler) {
        const item = b.drop?.item;
        if (!item || (goal === 'pair' && pair.includes(item)) || routes.some(route => route.item === item)) return;
        const center = digCellCenter(cell, cols);
        if (Math.hypot(center.x - player.x, center.y - player.y) > reach) return;
        const steps: number[] = [];
        for (let at = cell; at !== start; at = parent.get(at)!) steps.push(at);
        const route: OreTrace = { item, cell, steps: steps.reverse() };
        if (goal === 'haul') {
          // Plan for the largest possible ore drop, including Prospector, using a copy of the bag.
          // Recheck en route as filler, other drops or a changed stack can consume the space.
          const qty = oreQtyOf(b.drop!.max, player.skill, () => 0);
          const packed = addToBag(run.bag, [{ item, qty }], player.bagSlots);
          if (packed.leftBehind.length) return;
          const space = packed.bag.slots.length === run.bag.slots.length ? 'stack' : 'slot';
          route.haul = { space, carried: carriedOre(run, item) };
        }
        routes.push(route);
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
  // Preserve shortest path order within each group. A stack leaves a slot for a deeper find.
  if (goal === 'haul') routes.sort((a,b) => Number(a.haul?.space === 'slot') - Number(b.haul?.space === 'slot'));
  return routes;
}
