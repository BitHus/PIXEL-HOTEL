import { getBlockType, isBlockId, isRoofBlock, isStairsId, kindOf, type BlockId, type Face, type RealmGrid } from '@pixel-hotel/shared';

/** Use the shared shape so newly added stair materials work without another input list. */
export function stairTool(tool: string | null): tool is BlockId {
  return !!tool && isBlockId(tool) && (isStairsId(tool) || isRoofBlock(tool));
}

/** Only the top, where normal stacking is forbidden. Side faces still place a neighbour. */
export function stairSample(g: RealmGrid, hit: Face, tool: string | null): { tool: BlockId; facing: number } | null {
  if (hit.n[1] !== 1 || !stairTool(tool)) return null;
  const source = /^([^@]+)@([0-3])$/.exec(kindOf(g, hit.x, hit.y, hit.z));
  if (!source || !stairTool(source[1]!)) return null;
  return { tool, facing: Number(source[2]) };
}

/** A one-placement direction override. The actual block always comes from the selected stack. */
export class StairMatch {
  facing: number | undefined;
  private request = 0;

  clear(): void {
    this.request++;
    this.facing = undefined;
  }

  async take(sample: { tool: BlockId; facing: number }, stocked: (id: BlockId) => Promise<boolean>, current: () => boolean, toast: (s: string) => void): Promise<void> {
    const cancel = this.facing === sample.facing;
    this.clear();
    if (cancel) {
      toast('Back to building away from you.');
      return;
    }
    const request = this.request;
    const available = await stocked(sample.tool).catch(() => null);
    if (request !== this.request || !current()) return;
    if (available === null) return toast('Could not check your bag. Try again.');
    if (!available) return toast('No ' + getBlockType(sample.tool).name.toLowerCase() + ' in your bag.');
    this.facing = sample.facing;
    const piece = isRoofBlock(sample.tool) ? 'roof' : 'stair';
    toast('Next ' + piece + ' rises ' + ['north', 'east', 'south', 'west'][sample.facing] + '. Tap again to cancel.');
  }
}
