import { feetCell, inRealmReach, isFoodSeed, isRipe, realmKey, type Plant, type RealmBody, type RealmCell } from '@pixel-hotel/shared';

type Plants = Readonly<Record<string, Plant>>;
const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Freeze a connected patch at the first pick. Never cross an immature crop, splice, change of level or empty cell. */
export function ripeBed(plants: Plants, start: RealmCell, body: RealmBody, at: number, bonus: number) {
  const feet = feetCell(body);
  const seed = plants[realmKey(start)]?.seed;
  if (!seed || !isFoodSeed(seed)) return null;
  const matches = (plant: Plant | undefined, now: number): plant is Plant =>
    !!plant && plant.seed === seed && !plant.with && isRipe(plant, now);
  const todo: RealmCell[] = [start];
  const seen = new Set<string>();
  const row: { cell: RealmCell; plantedAt: number }[] = [];
  for (const cell of todo) {
    const key = realmKey(cell);
    if (seen.has(key)) continue;
    seen.add(key);
    const plant = plants[key];
    if (!matches(plant, at) || !inRealmReach(feet, cell, bonus)) continue;
    row.push({ cell, plantedAt: plant.plantedAt });
    for (const [dx, dz] of neighbours) todo.push({ x: cell.x + dx, y: cell.y, z: cell.z + dz });
  }
  if (!row.length) return null;
  return {
    x: body.x, z: body.z,
    contains: (cell: RealmCell) => row.some(r => realmKey(r.cell) === realmKey(cell)),
    next(current: Plants, from: RealmBody, now: number, reach: number): RealmCell | null {
      const f = feetCell(from);
      for (const { cell, plantedAt } of row) {
        const p = current[realmKey(cell)];
        if (matches(p, now) && p.plantedAt === plantedAt && inRealmReach(f, cell, reach)) return cell;
      }
      return null;
    },
  };
}
