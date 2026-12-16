import { feetCell, isFoodSeed, realmKey, realmPlantProblem, realmTreeAt, realmTreeTrunkAt, rowLine3, type RealmBody, type RealmCell, type RealmGrid, type RealmState, type SeedId } from '@pixel-hotel/shared';

/** The Plant button can finish a short bed across the keeper's reach. One press still plants one seed. */
export function nextBedCell(realm: RealmState, grid: RealmGrid, body: RealmBody, centre: RealmCell, seed: SeedId, bonus: number): RealmCell | null {
  const plant = realm.plants[realmKey(centre)];
  if (!plant || plant.with || plant.seed !== seed || !isFoodSeed(seed)) return null;
  return rowLine3(feetCell(body), centre, 3).find(c =>
    realmPlantProblem(realm, grid, c, seed, body, bonus) === null &&
    !realmTreeAt(realm, grid, c, plant.plantedAt) &&
    !realmTreeTrunkAt(realm, grid, { ...c, y: c.y + 1 }, plant.plantedAt)) ?? null;
}
