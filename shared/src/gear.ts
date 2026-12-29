// Gear (brief sections 10 and 10c). Since step 9c weapons, armor and the pickaxe are made at the
// forge from bars (shared/data/forge.json, forge.ts) and kept forever in Player.gear, at most one
// piece per slot: an upgrade replaces the piece before it. The Blacksmith only sells health
// potions now (shared/data/gear.json): carried, at most carryMax. Buying goes through economy.ts
// buyGear. Old saves that bought the iron_sword or leather_armor keep them: those ids are the iron
// sword and leather armor tiers.

import gearData from '../data/gear.json';
import forgeData from '../data/forge.json';
import type { Icon } from './icons.ts';
import type { BarId, GearId, Rank } from './types.ts';

export type GearSlot = 'weapon' | 'armor' | 'pickaxe' | 'axe' | 'shovel' | 'hoe' | 'rod' | 'bucket';
/** FV7: every forge slot; 'can' (the watering can) stays out of GearSlot until the workshop panel lists it (its slot tables are Record<GearSlot>). */
export type ToolSlot = GearSlot | 'can' | 'net';

interface PieceBase {
  id: GearId;
  name: string;
  slot: ToolSlot;
  /** The piece this one replaces (it must be owned), or null for the first tier. */
  needs: GearId | null;
  /** Bars it costs at the forge. */
  bars: Partial<Record<BarId, number>>;
  /** Not made at the forge: the fishmonger trades it (fishTrade.ts). */
  trade?: true;
  /** The square icon (step BG2). */
  icon: Icon;
}
export interface WeaponType extends PieceBase {
  slot: 'weapon';
  attackMin: number;
  attackMax: number;
}
export interface ArmorType extends PieceBase {
  slot: 'armor';
  /** Each enemy hit does this much less damage... */
  damageReduction: number;
  /** ...but at least this much. */
  minDamage: number;
}
export interface PickaxeType extends PieceBase {
  slot: 'pickaxe';
  /** Each swing counts this many hits on a rock. */
  hitsPerSwing: number;
  minesMithril: boolean;
}
export interface AxeType extends PieceBase {
  slot: 'axe';
  /** Each swing counts this many hits on a tree (the steel axe: 2). */
  hitsPerSwing: number;
}
/** WG10: the shovel breaks SOIL blocks in fewer hits (its tier: config/sweep.ts SHOVEL_TIER_OF_SHOVEL; shared/src/toolClass.ts). */
export interface ShovelType extends PieceBase {
  slot: 'shovel';
}
/** GP3-5: the wide hoe plants a row of seeds with one tap (config/sweep.ts HOE_ROW). */
export interface HoeType extends PieceBase {
  slot: 'hoe';
}
export interface RodType extends PieceBase {
  slot: 'rod';
  /** Multiplies the rank odds of a cast (RANK_WEIGHTS): a better rod shifts them toward the higher ranks. */
  rankMultiplier: Partial<Record<Rank, number>>;
  /** The reel (step 9f): the catch box is this much wider (bar units)... */
  boxBonus: number;
  /** ...and falls this much as fast (1 = the basic rod; less = a better drag). */
  gravityScale: number;
  /** FISHING LADDER: the line holds this many times as long under a hard pull before it snaps (1 = the basic rod). */
  lineHold: number;
  /** Fish run to the long end of their kind (fishing.ts rollCm `lean`; missing = 0). */
  sizeLean?: number;
}
/** SAVE 86: the insect net (one tier, free): held in the mine to net insects (dungeon/mineBugs.ts). Like the can it stays out of the GearPiece union: the forge does not list it. */
export interface NetType extends PieceBase {
  slot: 'net';
}
/** WG4: the bucket carries water in the realm (shared/src/realm/water.ts; how much: config REALM_BUCKET_CAP). */
export interface BucketType extends PieceBase {
  slot: 'bucket';
}
/**
 * FV7: the watering can waters one young plant per tap in the realm (shared/src/watering.ts; WATERING_ENABLED). It is in forge.json (so
 * GEAR_PIECES holds it at run time) but NOT yet in the GearPiece union: the workshop panel's slot tables and pieceEffect switch are typed
 * on GearSlot. When the panel lists the 'can' slot, add WateringCanType to the union and 'can' to GearSlot (one batch).
 */
export interface WateringCanType extends PieceBase {
  slot: 'can';
}
export type GearPiece = WeaponType | ArmorType | PickaxeType | AxeType | ShovelType | HoeType | RodType | BucketType;

export interface PotionType {
  id: 'health_potion';
  name: string;
  kind: 'potion';
  price: number;
  icon: Icon;
  heal: number;
  cooldownMs: number;
  carryMax: number;
}
/** What the Blacksmith sells (potions only since step 9c). */
export type GearType = PotionType;
export type ShopGearId = 'health_potion';

export const GEAR_TYPES = gearData as GearType[];
export const GEAR_PIECES = forgeData.pieces as GearPiece[];

export function getGear(id: ShopGearId): GearType {
  const g = GEAR_TYPES.find((x) => x.id === id);
  if (!g) throw new Error(`unknown gear ${id}`);
  return g;
}

export function getPiece(id: GearId): GearPiece {
  const g = GEAR_PIECES.find((x) => x.id === id);
  if (!g) throw new Error(`unknown gear piece ${id}`);
  return g;
}

export const POTION = GEAR_TYPES.find((g): g is PotionType => g.kind === 'potion')!;

/** The piece the player has in a slot, or null (starting sword, no armor, basic pickaxe). */
export function ownedPiece(gear: readonly GearId[], slot: ToolSlot): GearPiece | null {
  // An old save may hold more than one (it never should since step 9c): the last tier wins.
  const owned = GEAR_PIECES.filter((g) => g.slot === slot && gear.includes(g.id));
  return owned[owned.length - 1] ?? null;
}

/** The weapon the player owns, or null (the starting sword, attack 4-6). */
export function ownedWeapon(gear: readonly GearId[]): WeaponType | null {
  return ownedPiece(gear, 'weapon') as WeaponType | null;
}

/** The armor the player owns, or null. */
export function ownedArmor(gear: readonly GearId[]): ArmorType | null {
  return ownedPiece(gear, 'armor') as ArmorType | null;
}

/** The pickaxe the player owns, or null (the basic pickaxe: 1 hit per swing, no mithril). */
export function ownedPickaxe(gear: readonly GearId[]): PickaxeType | null {
  return ownedPiece(gear, 'pickaxe') as PickaxeType | null;
}

/** The axe the player owns, or null (the basic axe: 1 hit per swing). */
export function ownedAxe(gear: readonly GearId[]): AxeType | null {
  return ownedPiece(gear, 'axe') as AxeType | null;
}

/** The shovel the player owns, or null (no shovel: soil breaks by hand). */
export function ownedShovel(gear: readonly GearId[]): ShovelType | null {
  return ownedPiece(gear, 'shovel') as ShovelType | null;
}

/** The hoe the player owns, or null (no hoe: one cell per tap). */
export function ownedHoe(gear: readonly GearId[]): HoeType | null {
  return ownedPiece(gear, 'hoe') as HoeType | null;
}

/** The rod the player owns, or null (the basic rod: the base rank odds). */
export function ownedRod(gear: readonly GearId[]): RodType | null {
  return ownedPiece(gear, 'rod') as RodType | null;
}
