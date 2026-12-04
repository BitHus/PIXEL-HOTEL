// FV7 WATERING (docs/PLAN-FARM-REVIVAL-4DEC.md FV7, owner FV-Q2): an optional care verb between plant and punch. One tap waters ONE
// growing plant (no area, L8): its time LEFT x WATER_GROW_MULT, once per growth stage (sprout, then small; Plant.watered = the stage it
// was last watered in, so a plant takes at most two waterings). Nothing wilts or rots: an unwatered plant grows exactly as before. A ripe
// or spliced plant is never watered (a splice grows a new seed: its own gate). Rain (LW7) waters every open plant at once (rainWater).
// FV20 gem guard: while WATER_HARVEST_GEMS is false a watered plant's harvest rolls no gems (farm.ts harvestPlant). Kill switch
// WATERING_ENABLED (false = everything here answers 'off'). Pure: time and the flag are passed in; no ledger change (watering costs
// nothing and gives no item); no save bump (Plant.watered is optional).
import { WATER_GROW_MULT, WATERING_ENABLED } from './config.ts';
import { blockReachOf, blockHitCooldownOf, bonusesOf } from './skillRules.ts';
import { inReach, roomOf, withRoom } from './blocks.ts';
import { growthStage } from './farm.ts';
import type { GameState } from './gameState.ts';
import { blockKey, plantInCell, type Plant } from './room.ts';
import type { Weather } from './realm/sky.ts';
import type { GearId, Point } from './types.ts';

export type WaterProblem =
  | 'off' // WATERING_ENABLED is false
  | 'no_plant'
  | 'ripe' // fully grown: punch it
  | 'spliced' // a spliced plant grows a new seed and is not watered
  | 'watered' // already watered in this stage (the next stage may be watered again)
  | 'not_owner'
  | 'reach'
  | 'cooldown'; // too soon after the last hit or watering (BLOCK_HIT_COOLDOWN_MS)

/** Why this plant cannot be watered at `at` (null = it can). */
export function waterProblem(plant: Plant | null | undefined, at: number, enabled: boolean = WATERING_ENABLED): WaterProblem | null {
  if (!enabled) return 'off';
  if (!plant) return 'no_plant';
  if (plant.with) return 'spliced';
  const stage = growthStage(plant, at);
  if (stage === 'full') return 'ripe';
  if (plant.watered === stage) return 'watered';
  return null;
}

/** The plant after one watering at `at` (time left x WATER_GROW_MULT, rounded up to a whole ms), or the same plant when it may not be watered. */
export function waterPlant(plant: Plant, at: number, enabled: boolean = WATERING_ENABLED, mult: number = WATER_GROW_MULT): Plant {
  if (waterProblem(plant, at, enabled) !== null) return plant;
  const stage = growthStage(plant, at) as 'sprout' | 'small';
  const left = plant.readyAt - Math.max(at, plant.plantedAt);
  return { ...plant, readyAt: plant.readyAt - left + Math.ceil(left * mult - 1e-6), watered: stage };
}

/** True when the plant can take a watering now (the client's can cursor / field card line). */
export function canWater(plant: Plant | null | undefined, at: number, enabled: boolean = WATERING_ENABLED): boolean {
  return waterProblem(plant, at, enabled) === null;
}

/** RAIN (LW7): every plant of the map that can take a watering now gets one. The same map comes back when nothing changed. */
export function rainWater(plants: Readonly<Record<string, Plant>>, at: number, enabled: boolean = WATERING_ENABLED): Record<string, Plant> {
  let out: Record<string, Plant> | null = null;
  for (const [k, p] of Object.entries(plants)) {
    const w = waterPlant(p, at, enabled);
    if (w !== p) {
      out ??= { ...plants };
      out[k] = w;
    }
  }
  return out ?? (plants as Record<string, Plant>);
}

/** The forged piece that waters (forge.json 'watering_can', slot 'can'; its bars are a PLACEHOLDER = the bucket's, OWNER OPEN). */
export const WATERING_CAN_ID: GearId = 'watering_can';

/** True when the player owns the watering can (Player.gear). */
export function ownsWateringCan(gear: readonly GearId[]): boolean {
  return gear.includes(WATERING_CAN_ID);
}

/** RAIN (LW7): only real rain waters (drizzle and snow do not). */
export function rainWaters(weather: Weather): boolean {
  return weather === 'rain';
}

/**
 * RAIN on the land (LW7 + FV7): while it rains every open plant of the realm takes a watering (rainWater). Null when it does not rain,
 * the slice is off or nothing changed; else the new state and the hosts that were watered. No ledger entry (no item, no gems).
 */
export function rainOnRealm(state: GameState, at: number, weather: Weather, enabled: boolean = WATERING_ENABLED): { state: GameState; watered: string[] } | null {
  if (!enabled || !rainWaters(weather)) return null;
  const plants = state.realm.plants;
  const next = rainWater(plants, at, enabled);
  if (next === plants) return null;
  const watered = Object.keys(next).filter((k) => next[k] !== plants[k]);
  return { state: { ...state, realm: { ...state.realm, plants: next } }, watered };
}

export type PlantWaterResult = { ok: true; state: GameState; plant: Plant } | { ok: false; problem: WaterProblem };

/** Waters the plant in a room cell (the player's own room, within BLOCK_REACH of `from` when given, the block hit cooldown after `lastHitAt`). */
export function waterRoomPlant(state: GameState, roomId: number, c: number, r: number, at: number, lastHitAt: number, from: Point | null, enabled: boolean = WATERING_ENABLED): PlantWaterResult {
  if (!enabled) return { ok: false, problem: 'off' };
  const room = roomOf(state, roomId);
  if (!room || room.ownerId !== state.player.id) return { ok: false, problem: 'not_owner' };
  const plant = plantInCell(room, c, r);
  const problem = waterProblem(plant, at, enabled);
  if (problem || !plant) return { ok: false, problem: problem ?? 'no_plant' };
  if (from && !inReach(from, c, r, blockReachOf(bonusesOf(state.player)))) return { ok: false, problem: 'reach' };
  if (at - lastHitAt < blockHitCooldownOf(bonusesOf(state.player))) return { ok: false, problem: 'cooldown' };
  const watered = waterPlant(plant, at, enabled);
  return { ok: true, plant: watered, state: withRoom(state, { ...room, plants: { ...room.plants, [blockKey(c, r)]: watered } }) };
}

/** The problems a realm watering can answer (reach and ownership are the caller's: the land is always the player's own). */
export type RealmWaterProblem = Exclude<WaterProblem, 'not_owner' | 'reach'>;

/** Waters the realm plant keyed `key` ("x,y,z" host; the caller checks reach with its own realm rule). */
export function waterRealmPlant(
  state: GameState,
  key: string,
  at: number,
  lastHitAt: number,
  enabled: boolean = WATERING_ENABLED,
): { ok: true; state: GameState; plant: Plant } | { ok: false; problem: RealmWaterProblem } {
  if (!enabled) return { ok: false, problem: 'off' };
  const plant = state.realm.plants[key];
  const problem = waterProblem(plant, at, enabled) as RealmWaterProblem | null;
  if (problem || !plant) return { ok: false, problem: problem ?? 'no_plant' };
  if (at - lastHitAt < blockHitCooldownOf(bonusesOf(state.player))) return { ok: false, problem: 'cooldown' };
  const watered = waterPlant(plant, at, enabled);
  return { ok: true, plant: watered, state: { ...state, realm: { ...state.realm, plants: { ...state.realm.plants, [key]: watered } } } };
}
