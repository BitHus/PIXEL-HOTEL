import { blockAt, digCellCenter, DUNGEON_BLOCK, getMaterialType, getMineBlock, heartGuarded, runGlintBlocks, MINE_BLOCKS, RUN_BAG_SLOTS, type DungeonRun, type MaterialId, type RunBag } from '@pixel-hotel/shared';

// Use the same non-filler nodes that glint in the mine. Several stacks of one material count once.
const ores = new Set(MINE_BLOCKS.flatMap((b) => b.drop && !b.filler && !b.unbreakable ? [b.drop.item] : []));

export function orePair(bag: RunBag): MaterialId[] {
  const pair: MaterialId[] = [];
  for (const slot of bag.slots) {
    if (slot.kind !== 'material' || slot.qty <= 0 || !ores.has(slot.id) || pair.includes(slot.id)) continue;
    pair.push(slot.id);
    if (pair.length === 2) break;
  }
  return pair;
}

/** Search from the current player cell through rock the equipped pick can break. */
function* reachableOres({ player, map, dig }: DungeonRun) {
  if (!dig) return;
  const { cols, rows } = map;
  const { c, r } = blockAt(player);
  if (c < 0 || c >= cols || r < 0 || r >= rows) return;
  const visited = new Uint8Array(cols * rows);
  for (const prop of map.decor ?? []) if (prop.solid) visited[prop.r * cols + prop.c] = 1;
  const queue: number[] = [];
  function visit(cell: number) {
    if (visited[cell]) return;
    visited[cell] = 1;
    queue.push(cell);
  }
  visit(r * cols + c);
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!;
    const kind = dig.kinds[cell];
    if (kind) {
      const block = getMineBlock(kind);
      if ((block.hard && !player.minesMithril) || block.unbreakable) continue;
      if (block.drop && ores.has(block.drop.item)) yield { cell, item: block.drop.item };
    } else if (map.blocks[cell] !== 'floor') continue;
    if (cell % cols > 0) visit(cell - 1);
    if (cell % cols < cols - 1) visit(cell + 1);
    if (cell >= cols) visit(cell - cols);
    if (cell + cols < visited.length) visit(cell + cols);
  }
}

/** Check once on entry or resume. Never require a descent to finish. */
export function canProspect(run: DungeonRun): boolean {
  if (!run.dig) return false;
  const possible = orePair(run.bag);
  if (possible.length === 2) return true;
  for (const { item } of reachableOres(run)) {
    if (possible.includes(item)) continue;
    possible.push(item);
    if (possible.length === 2) return true;
  }
  return false;
}

/** Each missing ore type needs its own slot, even if a duplicate stack has room. */
export function prospectBlocked(run: DungeonRun, pair = orePair(run.bag)): string | null {
  const free = (run.player.bagSlots ?? RUN_BAG_SLOTS) - run.bag.slots.length;
  if (pair.length === 2 || free >= 2 - pair.length) return null;
  return free <= 0 ? 'Bag full · Climb out' : 'Pair needs 2 slots · Climb out';
}

/** First by route length, restricted to visible ore inside the player's existing glint radius. */
export function nextProspect(run: DungeonRun, visible: ReadonlySet<number>): number | null {
  const pair = orePair(run.bag);
  if (!run.dig || pair.length === 2 || !visible.size || prospectBlocked(run, pair)) return null;
  const reach = runGlintBlocks(run.player) * DUNGEON_BLOCK; // M-E: the Glowcap helm too
  // The HUD polls while walking. Skip the flood fill when there is no candidate in the light.
  const candidates = new Set<number>();
  for (const cell of visible) {
    const kind = run.dig.kinds[cell];
    if (!kind || heartGuarded(run.dig, cell)) continue;
    const block = getMineBlock(kind);
    if ((block.hard && !run.player.minesMithril) || !block.drop || !ores.has(block.drop.item) || pair.includes(block.drop.item)) continue;
    const at = digCellCenter(cell, run.map.cols);
    if (Math.hypot(at.x - run.player.x, at.y - run.player.y) <= reach) candidates.add(cell);
  }
  if (candidates.size) for (const { cell } of reachableOres(run)) if (candidates.has(cell)) return cell;
  return null;
}

export function prospectNote(bag: RunBag): string | null {
  const pair = orePair(bag);
  return pair.length === 2 ? 'Ore pair complete! ' + pair.map((id) => getMaterialType(id).name).join(' + ') : null;
}
