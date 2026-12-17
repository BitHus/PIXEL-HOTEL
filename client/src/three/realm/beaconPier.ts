import {
  isPierKind, isRealmWater, isRoofKind, isStairKind, isTerrainKind, kindOf, realmKey,
  standable, steps, type RealmCell, type RealmGrid,
} from '@pixel-hotel/shared';
import { coastalBeacon } from './coastalBeacon.ts';

const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const deck = (kind: string) => isPierKind(kind) && !isRoofKind(kind) && kind !== 'plank_fence';

/** BW1. Supply the lantern block, not the lens. Return stand cells from shore to the last plank.
 * Traverse only the local connected deck on a build or water change, never the whole island. */
export function beaconPier(g: RealmGrid, lantern: RealmCell, flows?: (x: number, y: number, z: number) => boolean): RealmCell[] | null {
  const lens = coastalBeacon(g, lantern.x, lantern.y, lantern.z);
  if (!lens) return null;
  const floor = (c: RealmCell) => kindOf(g, c.x, c.y - 1, c.z);
  const overWater = ({ x, y, z }: RealmCell) => {
    for (let h = y - 2; h >= 0; h--) {
      if (isRealmWater(g, x, h, z) || flows?.(x, h, z)) return true;
      if (kindOf(g, x, h, z) !== 'air') break;
    }
    return false;
  };
  type Route = { path: RealmCell[]; wet: boolean; stair: boolean };
  const queue: Route[] = [];
  const seen = new Set<string>();
  const push = (c: RealmCell, path: RealmCell[], wet: boolean, stair: boolean) => {
    const key = realmKey(c) + (wet ? 'w' : '-') + (stair ? 's' : '-');
    if (seen.has(key)) return;
    seen.add(key);
    queue.push({ path: [c, ...path], wet, stair });
  };
  for (const anchor of [{ dx: 0, dz: 0 }, lens]) {
    for (const [dx, dz] of sides) {
      const x = lantern.x + anchor.dx + dx, z = lantern.z + anchor.dz + dz;
      for (const y of [lantern.y, lantern.y - 1, lantern.y + 1]) {
        const c = { x, y, z };
        if (deck(floor(c)) && standable(g, x, y, z)) push(c, [], overWater(c), false);
      }
    }
  }
  // Keep the actual route, so a walk out and back along a dead-end stair cannot qualify.
  for (const { path, wet, stair } of queue) {
    const c = path[0]!;
    for (const { cell: next } of steps(g, c)) {
      if (Math.abs(next.x - c.x) + Math.abs(next.z - c.z) !== 1 || Math.abs(next.y - c.y) > 1) continue;
      if (path.some(p => realmKey(p) === realmKey(next))) continue;
      const kind = floor(next);
      const wood = deck(kind);
      if (!wood && !isTerrainKind(kind) && kind !== 'dirt' && kind !== 'stone') continue;
      if (!steps(g, next).some(s => realmKey(s.cell) === realmKey(c))) continue;
      const usedStair = stair || (next.y !== c.y && (isStairKind(floor(c)) || (wood && isStairKind(kind))));
      if (wood) push(next, path, wet || overWater(next), usedStair);
      else if (wet && usedStair && path.length >= 2 && !overWater(next)) return [next, ...path];
    }
  }
  return null;
}
