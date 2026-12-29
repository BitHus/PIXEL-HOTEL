// WHAT YOU WEAR AND HOLD (SAVE 72, vault 03 Ontwerp 'Alles wat je draagt en gebruikt', package 1). Player.equipped = the ONE hand (a tool
// SLOT, never a piece id, so an upgrade can never point at an old piece), the armor on / off and shown, and "Keep my look" (the pieces
// that work while state.look stays as it is). Everything here is READ TOLERANTLY: a tool that is gone, a piece no longer in the wardrobe
// or a damaged field simply does not count; it never blocks a save. Pure: no clock, no rng.

import { ownedPiece, type ToolSlot } from './gear.ts';
import type { GameState } from './gameState.ts';
import weaponData from '../data/weapons.json';
import type { WearActivity, Equipped, GearId, HandSlot, Player, WeaponId } from './types.ts';
import { clothingCount, WORN_FIELDS, wornClothing, type WornFields } from './wardrobe.ts';

/** Every slot that can be in the hand (all forge slots but the armor). */
export const HAND_SLOTS: readonly HandSlot[] = ['weapon', 'pickaxe', 'net', 'axe', 'shovel', 'hoe', 'rod', 'bucket', 'can'];
export const ACTIVITIES: readonly WearActivity[] = ['fishing', 'mining', 'fighting', 'chopping', 'farming', 'tavern'];

/** The ids only: weapons.ts itself reads this file. */
const WEAPON_IDS: readonly string[] = weaponData.weapons.map((w) => w.id);

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function isHandSlot(x: unknown): x is HandSlot {
  return (HAND_SLOTS as readonly unknown[]).includes(x);
}

/** The start: an empty hand, armor on as soon as there is one. `showArmor`: new players see it, older saves keep their outfit. */
export function newEquipped(showArmor: boolean): Equipped {
  return { hand: null, armor: true, showArmor, keepLook: false, power: {}, kits: {} };
}

/** Only the worn fields that hold a piece id. */
function cleanPieces(x: unknown): Partial<Record<WornFields, string>> {
  const out: Partial<Record<WornFields, string>> = {};
  if (isObj(x)) for (const f of WORN_FIELDS) if (typeof x[f] === 'string' && x[f] !== '') out[f] = x[f];
  return out;
}

/** A readable Equipped from whatever a save holds; missing or damaged fields get the older-save start (armor on, not shown). */
export function cleanEquipped(x: unknown): Equipped {
  const base = newEquipped(false);
  if (!isObj(x)) return base;
  const kits: Equipped['kits'] = {};
  if (isObj(x.kits)) {
    for (const a of ACTIVITIES) {
      const kit = cleanPieces(x.kits[a]);
      if (Object.keys(kit).length > 0) kits[a] = kit;
    }
  }
  return {
    hand: isHandSlot(x.hand) ? x.hand : null,
    ...(typeof x.weapon === 'string' && WEAPON_IDS.includes(x.weapon) ? { weapon: x.weapon as WeaponId } : {}),
    armor: x.armor !== false,
    showArmor: x.showArmor === true,
    keepLook: x.keepLook === true,
    power: x.keepLook === true ? cleanPieces(x.power) : {},
    kits,
  };
}

/** The slot in the hand, or null: empty, or a tool the player does not have. */
export function handOf(p: Pick<Player, 'gear' | 'equipped'>): HandSlot | null {
  const slot = p.equipped?.hand ?? null;
  return isHandSlot(slot) && ownedPiece(p.gear ?? [], slot) ? slot : null;
}

/** Takes the tool of `slot` in the hand (null = empty hand). Null = refused (nothing owned in that slot); the same state when nothing changes. */
export function holdSlot(state: GameState, slot: HandSlot | null): GameState | null {
  const p = state.player;
  if (slot !== null && (!isHandSlot(slot) || !ownedPiece(p.gear, slot))) return null;
  if ((p.equipped?.hand ?? null) === slot) return state;
  return { ...state, player: { ...p, equipped: { ...cleanEquipped(p.equipped), hand: slot } } };
}

/** Armor on or off, shown or not. Null = refused (no armor owned). */
export function setArmor(state: GameState, change: { on?: boolean; show?: boolean }): GameState | null {
  const p = state.player;
  if (!ownedPiece(p.gear, 'armor')) return null;
  const now = cleanEquipped(p.equipped);
  const armor = change.on ?? now.armor;
  const showArmor = change.show ?? now.showArmor;
  if (armor === now.armor && showArmor === now.showArmor) return state;
  return { ...state, player: { ...p, equipped: { ...now, armor, showArmor } } };
}

/** The gear that counts in a run: everything owned, without the armor while it is taken off. */
export function activeGear(p: Pick<Player, 'gear' | 'equipped'>): readonly GearId[] {
  if (p.equipped?.armor !== false) return p.gear;
  return p.gear.filter((id) => ownedPiece([id], 'armor') === null);
}

/** The clothing ids that WORK: what the look wears, or with Keep my look the pieces put on since (only while still in the wardrobe). */
export function workingClothing(p: Pick<Player, 'wardrobe' | 'equipped'>, look: Parameters<typeof wornClothing>[0]): string[] {
  if (p.equipped?.keepLook !== true) return wornClothing(look);
  const power = cleanPieces(p.equipped.power);
  return WORN_FIELDS.map((f) => power[f]).filter((id): id is string => id !== undefined && clothingCount(p, id) > 0);
}

/** The hotbar id of a tool: its slot, so an upgrade keeps its place. */
export const toolBarId = (slot: ToolSlot): string => `tool:${slot}`;

/** The slot of a hotbar tool id, or null for anything else. */
export function toolBarSlot(id: string): HandSlot | null {
  const slot = id.startsWith('tool:') ? id.slice(5) : '';
  return isHandSlot(slot) ? slot : null;
}

/** The hotbar ids of every tool the player has. */
export function toolBarIds(gear: readonly GearId[]): string[] {
  return HAND_SLOTS.filter((s) => ownedPiece(gear, s) !== null).map(toolBarId);
}
