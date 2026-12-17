import {
  fishable, getCell, R_AIR, REALM_FISH_MIN_SURFACE, waterBodyAt,
  type RealmCell, type RealmGrid, type RealmState,
} from '@pixel-hotel/shared';
import { waterGauge } from './waterGauge.ts';

/** Null leaves ordinary blocks alone. A gauge can only point into its own connected water.
 * The existing realmFish API still decides the walk, reach, bait and session. */
export function gaugeCast(g: RealmGrid, realm: Pick<RealmState, 'water'>, post: RealmCell,
  flows?: (x: number, y: number, z: number) => boolean): RealmCell | string | null {
  const meter = waterGauge(g, post, flows);
  if (!meter) return null;
  if (meter.kind === 'dry') return 'Dry gauge.';
  if (meter.kind === 'flow') return 'Flow only.';
  const body = waterBodyAt(realm, g, { x: post.x, y: meter.waterY, z: post.z });
  if (!body) return 'Dry gauge.';
  if (!fishable(body)) {
    const n = REALM_FISH_MIN_SURFACE - body.surface.length;
    return `${n} more water tile${n === 1 ? '' : 's'} needed.`;
  }
  // Keep the bobber in sight, outside the deck and away from any other pond.
  for (const cell of body.surface) {
    if (Math.abs(cell.x - post.x) + Math.abs(cell.z - post.z) !== 1 || cell.y !== meter.waterY) continue;
    let y = cell.y + 1;
    while (y < g.h && getCell(g, cell.x, y, cell.z) === R_AIR && !flows?.(cell.x, y, cell.z)) y++;
    if (y === g.h) return cell;
  }
  return 'No open water beside the post.';
}
