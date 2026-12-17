import type { MaterialId } from '@pixel-hotel/shared';

// Front elevation, bottom to top. Show a substitute only if it is in the bag.
const parts: readonly [MaterialId, MaterialId?][] = [
  ['sea_brick', 'granite'],
  ['shell_tile', 'tidestone'],
  ['lantern_block'],
  ['glass', 'leaded_window'],
  ['terracotta_edge', 'copper_plate'],
];

export function beaconPlan(stock: (id: MaterialId) => number) {
  return parts.map(([primary, alternate]) => {
    if (stock(primary) > 0) return { id: primary, held: true };
    if (alternate && stock(alternate) > 0) return { id: alternate, held: true };
    return { id: primary, held: false };
  });
}
