import { getMaterialType, getMineBlock, MINE_BLOCKS, type DungeonRun, type MaterialId, type RunBag } from '@pixel-hotel/shared';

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

/** Check once on entry or resume. Never require a steel pick or a descent to finish. */
export function canProspect(run: Pick<DungeonRun, 'bag' | 'dig'>): boolean {
  if (!run.dig) return false;
  const possible = orePair(run.bag);
  if (possible.length === 2) return true;
  for (const kind of run.dig.kinds) {
    if (!kind || kind === 'bedrock') continue;
    const block = getMineBlock(kind);
    if (block.hard || !block.drop || !ores.has(block.drop.item) || possible.includes(block.drop.item)) continue;
    possible.push(block.drop.item);
    if (possible.length === 2) return true;
  }
  return false;
}

export function prospectNote(bag: RunBag): string | null {
  const pair = orePair(bag);
  return pair.length === 2 ? 'Ore pair complete! ' + pair.map((id) => getMaterialType(id).name).join(' + ') : null;
}
