import { baitFitsRanks, WATER_TIERS } from '@pixel-hotel/shared';

/** A small pond accepts a bare hook. Show how to enlarge it for the selected dish. */
export function pondBaitHint(family: Parameters<typeof baitFitsRanks>[0], surface: number) {
  const next = WATER_TIERS.find(t => !t.naturalOnly && t.minDepth === 1 && baitFitsRanks(family, t.ranks));
  if (!next || next.minSurface <= surface) return 'Bait kept. Try a deeper pond.';
  const count = next.minSurface - surface;
  return 'Bait kept. Add ' + count + ' more water tile' + (count === 1 ? '' : 's') + ' to use it.';
}
