// REALM PLANTS (B1 S2, docs/PLAN-REALM-B1.md 2): seeds on realm blocks. A plant sits on the top face of a solid, non-stair HOST block with
// air above (RealmState.plants keyed by the host "x,y,z"); food crops need a soil host (dirt, grass, rich soil); bedrock and lava never host;
// at most REALM_PLANT_CAP plants. Growth, splicing and the harvest reuse the farm's pure parts (farm.ts harvestPlant / harvestToState,
// splice.ts); the ledger reasons are the room ones ('plant', 'splice', 'harvest'), notes "<seed>@realm@x,y,z". Plants do not block walking.
import { REALM_CROP_CAP, REALM_GEN_PLATE, REALM_LAND_PLANT_CAP, REALM_PLANT_CAP, REALM_PLATE_CROP_CAP, REALM_PLATE_SEED_TREE_CAP } from '../config/realm.ts';
import { FIRST_TURNIP_MS } from '../config/pace.ts';
import { harvestPlant, harvestToState, isRipe, readyInMs, type HarvestRoll } from '../farm.ts';
import { allWorlds } from './worldState.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { isSeedId } from '../materials.ts';
import type { Plant } from '../room.ts';
import { applyCompanions, realmNeighbourKeys } from '../farmCompanions.ts';
import { isFoodSeed, seedGrowMs } from '../seeds.ts';
import { blockHitCooldownOf, bonusesOf, cropPlusOf, growMsScaled } from '../skillRules.ts';
import { recipeFor, spliceGrowMs } from '../splice.ts';
import type { Rng, SeedId } from '../types.ts';
import { getCell, inside, isSolid, kindOf, R_AIR, R_BEDROCK, type RealmCell, type RealmGrid } from './grid.ts';
import { realmNoTop, realmSoilHost } from './kinds.ts';
import { popRealmBreakDrops } from './drops.ts';
import { realmReachBonus, type RealmProblem } from './place.ts';
import { inRealmReach } from './reach.ts';
import { realmKey, type RealmState } from './state.ts';
import { feetCell } from './target.ts';
import { plantRealmTree, realmTreeAt, realmTreeTrunkAt } from './trees.ts';
import { isSaplingId } from '../treeData.ts';
import { ownedClothing } from '../wardrobe.ts';
import type { RealmBody } from './walk.ts';
import { protectedPlot } from './plots.ts';

const above = (c: RealmCell): RealmCell => ({ x: c.x, y: c.y + 1, z: c.z });

/** LAND PLATE S4: a plant is a CROP (its first seed is a food seed) or a SEED TREE (every other seed); a splice keeps the first seed's kind. */
export const isRealmCrop = (plant: Pick<Plant, 'seed'>): boolean => isFoodSeed(plant.seed);

/** Crops and seed trees of a realm (the plate's two caps). */
export function realmPlantCounts(plants: Readonly<Record<string, Plant>>): { crops: number; trees: number } {
  let crops = 0;
  let trees = 0;
  for (const p of Object.values(plants)) if (isRealmCrop(p)) crops++;
  else trees++;
  return { crops, trees };
}

/**
 * OWN WORLDS: the food crops standing on the player's OTHER lands than `state.realm` (the home land and every own world share ONE crop cap, so
 * more worlds never mean more crop gems).
 */
export function otherCropsOf(state: Pick<GameState, 'realm' | 'worlds' | 'lens'>): number {
  const at = state.lens?.id ?? 0;
  const lands = [...(state.lens ? [state.lens.home] : []), ...allWorlds(state.worlds).filter((w) => w.id !== at).map((w) => w.realm)];
  return lands.reduce((n, r) => n + realmPlantCounts(r.plants).crops, 0);
}

/** FH-C1: ripe and growing plants on the land (Try next and the welcome card point at the land like at the farm room). */
export function landRipeCounts(plants: Readonly<Record<string, Plant>> | undefined, now: number): { ripe: number; growing: number } {
  let ripe = 0;
  let growing = 0;
  for (const p of Object.values(plants ?? {})) if (isRipe(p, now)) ripe++;
  else growing++;
  return { ripe, growing };
}

/**
 * The plant caps. A PLATE (gen 3) counts crops (REALM_PLATE_CROP_CAP) and seed trees (REALM_PLATE_SEED_TREE_CAP) apart: a food seed is
 * refused 'too_many_plants' when the crops are full, any other seed 'too_many_seed_trees' when the trees are; without a seed only a full
 * plate refuses. FV17 OWN CAP FOR CROPS: every other land counts crops (REALM_CROP_CAP) and seed trees (REALM_PLANT_CAP, the old cap for all
 * plants, so nobody loses room) apart, both together at most REALM_LAND_PLANT_CAP; a full land refuses any seed with 'too_many_plants'.
 * `otherCrops` = crops on the player's other lands (otherCropsOf): they count for the crop cap only, on every land. `plus` = BIG GARDEN's extra
 * crops (cropPlusOf): on top of the crop cap and of the land's total, never of the seed trees. A land over its cap keeps what grows there.
 */
export function realmPlantCapProblem(plants: Readonly<Record<string, Plant>>, gen: number, seed: SeedId | null, otherCrops = 0, plus = 0): RealmProblem | null {
  const n = realmPlantCounts(plants);
  const crops = n.crops + otherCrops;
  if (gen !== REALM_GEN_PLATE) {
    if (n.crops + n.trees >= REALM_LAND_PLANT_CAP + plus) return 'too_many_plants';
    if (seed === null) return crops >= REALM_CROP_CAP + plus && n.trees >= REALM_PLANT_CAP ? 'too_many_plants' : null;
    if (isFoodSeed(seed)) return crops >= REALM_CROP_CAP + plus ? 'too_many_plants' : null;
    return n.trees >= REALM_PLANT_CAP ? 'too_many_seed_trees' : null;
  }
  const cropsFull = crops >= REALM_PLATE_CROP_CAP + plus;
  const treesFull = n.trees >= REALM_PLATE_SEED_TREE_CAP;
  if (seed === null) return cropsFull && treesFull ? 'too_many_plants' : null;
  if (isFoodSeed(seed)) return cropsFull ? 'too_many_plants' : null;
  return treesFull ? 'too_many_seed_trees' : null;
}

/**
 * Why `seed` cannot be planted on `host` now (null = it can). Without a seed only the host is judged. `body` null = no reach check.
 */
export function realmPlantProblem(realm: Pick<RealmState, 'plants'>, g: RealmGrid, host: RealmCell, seed: SeedId | null, body: RealmBody | null, bonus = 0, otherCrops = 0, plus = 0): RealmProblem | null {
  if (!inside(g, host.x, host.y, host.z)) return 'outside';
  if (host.y + 1 >= g.h) return 'too_high';
  // LAND PLATE S4: nothing grows inside the tavern plot (the plate there is open ground; older lands unchanged)
  if (g.gen === REALM_GEN_PLATE && protectedPlot(g, host.x, host.z)) return 'protected';
  const idx = getCell(g, host.x, host.y, host.z);
  if (!isSolid(g, host.x, host.y, host.z)) return 'no_block';
  // LAND PLATE S4: the plate itself (y 0) hosts seed trees; food crops still need a soil block you place (needs_soil below)
  const plate = g.gen === REALM_GEN_PLATE;
  if (idx === R_BEDROCK && !(plate && host.y === 0)) return 'no_soil';
  const kind = kindOf(g, host.x, host.y, host.z);
  if (realmNoTop(kind)) return 'stairs'; // a roof slope, a half slab or a post (S4) has no flat top either (like place.ts)
  if (realm.plants[realmKey(host)] || getCell(g, host.x, host.y + 1, host.z) !== R_AIR) return 'taken';
  if (seed !== null && isFoodSeed(seed) && !realmSoilHost(kind)) return 'needs_soil';
  const capped = realmPlantCapProblem(realm.plants, g.gen, seed, otherCrops, plus);
  if (capped) return capped;
  if (body && !inRealmReach(feetCell(body), host, bonus)) return 'reach';
  return null;
}

export type RealmPlantResult = { ok: true; state: GameState } | { ok: false; problem: RealmProblem };

/** Plants one bag seed on a host block (ledger 'plant'). */
export function plantRealmSeed(state: GameState, g: RealmGrid, host: RealmCell, seed: string, at: number, body: RealmBody | null): RealmPlantResult {
  if (!isSeedId(seed)) return { ok: false, problem: 'unknown' };
  if (isSaplingId(seed)) return plantRealmTree(state, g, host, seed, at, body); // WG1: a sapling grows a tree entity, never a block plant
  if ((state.player.materials[seed] ?? 0) < 1) return { ok: false, problem: 'empty' };
  const problem = realmPlantProblem(state.realm, g, host, seed, body, realmReachBonus(state.player), otherCropsOf(state), cropPlusOf(bonusesOf(state.player)));
  if (problem) return { ok: false, problem };
  if (realmTreeAt(state.realm, g, host, at) || realmTreeTrunkAt(state.realm, g, above(host), at)) return { ok: false, problem: 'tree' };
  const key = realmKey(host);
  const paid = applyChange(state, { reason: 'plant', materials: { [seed]: -1 }, note: `${seed}@realm@${key}` }, at);
  if (!paid) return { ok: false, problem: 'empty' };
  // Folded plant records no longer identify the seed. Never grant another fast crop after losing that history.
  const firstTurnip = seed === 'turnip_seed' && state.player.staged === true && !state.quests.folded?.plant
    && !state.ledger.some((e) => e.reason === 'plant' && (e.materials?.turnip_seed ?? 0) < 0);
  const growMs = growMsScaled(seedGrowMs(seed), bonusesOf(state.player));
  const plant: Plant = { seed, plantedAt: at, readyAt: at + (firstTurnip ? Math.min(growMs, FIRST_TURNIP_MS) : growMs) };
  const plants = applyCompanions({ ...state.realm.plants, [key]: plant }, key, realmNeighbourKeys(host), at); // GP3-7 companion rows
  return { ok: true, state: { ...paid, realm: { ...state.realm, plants } } };
}

/** A second seed on a young realm plant (farm.ts spliceSeed rules; ledger 'splice'). */
export function spliceRealmSeed(state: GameState, host: RealmCell, seed: string, at: number, body: RealmBody | null): RealmPlantResult {
  if (!isSeedId(seed)) return { ok: false, problem: 'unknown' };
  const key = realmKey(host);
  const plant = state.realm.plants[key];
  if (!plant) return { ok: false, problem: 'no_plant' };
  if (plant.with) return { ok: false, problem: 'already_spliced' };
  if (isRipe(plant, at)) return { ok: false, problem: 'ripe' };
  if ((state.player.materials[seed] ?? 0) < 1) return { ok: false, problem: 'empty' };
  if (!recipeFor(plant.seed, seed)) return { ok: false, problem: 'nothing_happens' };
  if (body && !inRealmReach(feetCell(body), host, realmReachBonus(state.player))) return { ok: false, problem: 'reach' };
  const paid = applyChange(state, { reason: 'splice', materials: { [seed]: -1 }, note: `${plant.seed}+${seed}@realm@${key}` }, at);
  if (!paid) return { ok: false, problem: 'empty' };
  const spliced: Plant = { seed: plant.seed, with: seed, plantedAt: at, readyAt: at + spliceGrowMs(plant.seed, seed, bonusesOf(state.player)) };
  return { ok: true, state: { ...paid, realm: { ...state.realm, plants: { ...state.realm.plants, [key]: spliced } } } };
}

export type RealmHarvestResult =
  | { ok: false; problem: RealmProblem; leftMs?: number }
  | { ok: true; state: GameState; roll: HarvestRoll; seed: SeedId };

/**
 * One punch at the plant on `host`: an unripe plant is left alone ('unripe' with the time left), a grown one is harvested exactly like a
 * room plant (farm.ts harvestToState); with `ground` (default) the materials pop out on the host's top as realm drops.
 */
export function hitRealmPlant(state: GameState, host: RealmCell, at: number, lastHitAt: number, rng: Rng, body: RealmBody | null, ground = true): RealmHarvestResult {
  const key = realmKey(host);
  const plant = state.realm.plants[key];
  if (!plant) return { ok: false, problem: 'no_plant' };
  if (body && !inRealmReach(feetCell(body), host, realmReachBonus(state.player))) return { ok: false, problem: 'reach' };
  if (!isRipe(plant, at)) return { ok: false, problem: 'unripe', leftMs: readyInMs(plant, at) };
  if (at - lastHitAt < blockHitCooldownOf(bonusesOf(state.player))) return { ok: false, problem: 'cooldown' };
  const roll = harvestPlant(plant, rng, ownedClothing(state.player), bonusesOf(state.player));
  const done = harvestToState(state, plant, roll, at, {
    key: `realm@${key}`,
    remove: (s) => {
      const plants = { ...s.realm.plants };
      delete plants[key];
      return { ...s, realm: { ...s.realm, plants } };
    },
    ...(ground ? { pop: (s: GameState, materials: Parameters<typeof popRealmBreakDrops>[2], reason: Parameters<typeof popRealmBreakDrops>[3]) => popRealmBreakDrops(s, above(host), materials, reason, at) } : {}),
  });
  if (!done) return { ok: false, problem: 'no_plant' };
  return { ok: true, state: done, roll, seed: plant.seed };
}
