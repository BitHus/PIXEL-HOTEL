import { getBlockType, kindOf, type Face, type RealmGrid } from '@pixel-hotel/shared';

export type Stair = 'plank_stairs' | 'oak_stairs';

/** Only the top, where normal stacking is forbidden. Side faces still place a neighbour. */
export function stairSample(g: RealmGrid, hit: Face, tool: string | null): { tool: Stair; facing: number } | null {
  if (hit.n[1] !== 1 || (tool !== 'plank_stairs' && tool !== 'oak_stairs')) return null;
  const kind = kindOf(g, hit.x, hit.y, hit.z);
  if (!kind.startsWith(tool + '@') || !/^[0-3]$/.test(kind.slice(tool.length + 1))) return null;
  return { tool, facing: Number(kind.slice(-1)) };
}

/** A one-placement direction override. The actual block always comes from the selected stack. */
export class StairMatch {
  facing: number | undefined;
  private request = 0;

  clear(): void {
    this.request++;
    this.facing = undefined;
  }

  async take(sample: { tool: Stair; facing: number }, stocked: (id: Stair) => Promise<boolean>, current: () => boolean, toast: (s: string) => void): Promise<void> {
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
    toast('Next stair rises ' + ['north', 'east', 'south', 'west'][sample.facing] + '. Tap again to cancel.');
  }
}
