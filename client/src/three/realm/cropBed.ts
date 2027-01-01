import {
  FOOD_BED, feetCell, isFoodSeed, realmKey, realmPlantProblem, realmTreeAt, realmTreeTrunkAt, rowLine3, swingDir3,
  type RealmBody, type RealmCell, type RealmGrid, type RealmState, type SeedId, type ToolKit,
} from '@pixel-hotel/shared';

/** Pick the next single target. Never skip a wall, different crop or change in level to reach a farther cell. */
export function nextBedCell(realm: RealmState, grid: RealmGrid, body: RealmBody, centre: RealmCell, seed: SeedId, bonus: number, shovel: ToolKit['shovel'] = 'hand',
  flowsAt?: (x: number, y: number, z: number) => boolean, otherCrops = 0, cropPlus = 0): RealmCell | null {
  const plant = realm.plants[realmKey(centre)];
  if (!plant || plant.with || plant.seed !== seed || !isFoodSeed(seed)) return null;
  const feet = feetCell(body);
  const dir = swingDir3(feet, centre);
  if (!dir) return null;
  const { width, rows } = FOOD_BED[shovel];
  // Runoff is air in the saved grid. Keep the stream open while extending the row.
  const free = (c: RealmCell) =>
    !flowsAt?.(c.x, c.y + 1, c.z) &&
    realmPlantProblem(realm, grid, c, seed, body, bonus, otherCrops, cropPlus) === null &&
    !realmTreeAt(realm, grid, c, plant.plantedAt) &&
    !realmTreeTrunkAt(realm, grid, { ...c, y: c.y + 1 }, plant.plantedAt);

  for (let r = 0; r < rows; r++) {
    const start = { x: centre.x + r * dir.x, y: centre.y, z: centre.z + r * dir.z };
    const middle = realm.plants[realmKey(start)];
    if (!middle) return free(start) ? start : null;
    if (middle.seed !== seed || middle.with) return null;
    // rowLine3 alternates right and left. A blocked side ends only that half of the row.
    const blocked = [false, false];
    const sides = rowLine3(feet, start, width);
    for (const [i, side] of sides.entries()) {
      if (blocked[i % 2]) continue;
      const previous = realm.plants[realmKey(side)];
      if (previous?.seed === seed && !previous.with) continue;
      if (free(side)) return side;
      blocked[i % 2] = true;
    }
  }
  return null;
}
