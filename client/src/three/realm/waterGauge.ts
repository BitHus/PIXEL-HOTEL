import { getCell, kindOf, R_AIR, R_WATER, type RealmCell, type RealmGrid } from '@pixel-hotel/shared';

export type WaterGauge =
  | { kind: 'dry'; waterY: null; depth: 0 }
  | { kind: 'source' | 'flow'; waterY: number; depth: number };

/** Read the open column below the deck on a build or flow change. The surface
 * sets the reading, and depth counts only consecutive wet cells below it. */
export function waterGauge(
  g: RealmGrid,
  post: RealmCell,
  flows?: (x: number, y: number, z: number) => boolean,
): WaterGauge | null {
  const { x, y, z } = post;
  if (kindOf(g, x, y, z) !== 'rope_post' || kindOf(g, x, y - 1, z) !== 'dock_planks') return null;

  let reading: WaterGauge = { kind: 'dry', waterY: null, depth: 0 };
  for (let h = y - 2; h >= 0; h--) {
    const cell = getCell(g, x, h, z);
    if (cell !== R_AIR && cell !== R_WATER) break;
    if (cell === R_AIR && !flows?.(x, h, z)) {
      if (reading.kind !== 'dry') break;
      continue;
    }
    if (reading.kind === 'dry') {
      reading = { kind: cell === R_WATER ? 'source' : 'flow', waterY: h, depth: 1 };
    } else reading.depth++;
  }
  return reading;
}
