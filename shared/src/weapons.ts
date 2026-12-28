// WEAPONS IN THE HAND (28 Dec, owner: 'echt wapens die je kan gebruiken'; data shared/data/weapons.json). Swords, axes, maces and spears made at
// the Forge from bars and things you bring home, kept in Player.gear BESIDE the sword ladder (basic, copper, iron, mithril) and never replacing it.
// - BALANCE: a weapon has no numbers of its own. The best SWORD you forged says how hard every weapon of yours hits (dungeon/run.ts combatStats
//   reads ownedWeapon = the ladder), so all of them are equally strong, none gets old, and the crypt simulation plays exactly as before.
//   The kind changes the swing you see (people/pose3d.ts), not the rule.
// - `needs` = the sword tier you must have (or a better one) before it can be made.
// - Which one is in the hand: Equipped.weapon (missing = the ladder sword; read tolerantly). Pure: the time is passed in.
import data from '../data/weapons.json';
import { cleanEquipped } from './equipped.ts';
import type { GameState } from './gameState.ts';
import { GEAR_PIECES, ownedWeapon } from './gear.ts';
import type { Icon } from './icons.ts';
import { applyChange } from './ledger.ts';
import type { Equipped, GearId, MaterialId, Player, Rank, WeaponId } from './types.ts';

export type WeaponKind = 'sword' | 'axe' | 'mace' | 'spear';

export interface HandWeapon {
  id: WeaponId;
  name: string;
  kind: WeaponKind;
  /** The sword tier (or better) you need first. */
  needs: GearId;
  cost: Partial<Record<MaterialId, number>>;
  rank: Rank;
  line: string;
  icon: Icon;
}

export const HAND_WEAPONS = data.weapons as readonly HandWeapon[];

export function getHandWeapon(id: string): HandWeapon | undefined {
  return HAND_WEAPONS.find((w) => w.id === id);
}

export const isWeaponId = (id: string): id is WeaponId => getHandWeapon(id) !== undefined;

const LADDER: readonly GearId[] = GEAR_PIECES.filter((g) => g.slot === 'weapon').map((g) => g.id);

/** The hand weapons the player has, in the order of the data. */
export function ownedHandWeapons(gear: readonly string[]): HandWeapon[] {
  return HAND_WEAPONS.filter((w) => gear.includes(w.id));
}

/** Why a weapon cannot be made now, or null when it can. */
export type WeaponProblem = 'unknown' | 'owned' | 'no_sword' | 'missing';

export function weaponProblem(state: { player: Pick<Player, 'gear' | 'materials'> }, id: string): WeaponProblem | null {
  const w = getHandWeapon(id);
  if (!w) return 'unknown';
  const { gear, materials } = state.player;
  if (gear.includes(w.id)) return 'owned';
  const have = ownedWeapon(gear);
  if (!have || LADDER.indexOf(have.id) < LADDER.indexOf(w.needs)) return 'no_sword';
  return Object.entries(w.cost).every(([k, n]) => (materials[k as MaterialId] ?? 0) >= n) ? null : 'missing';
}

/** Makes a weapon: what it costs goes through the ledger, the id joins Player.gear. Null if it cannot. */
export function forgeWeapon(state: GameState, id: string, at: number): GameState | null {
  if (weaponProblem(state, id) !== null) return null;
  const w = getHandWeapon(id)!;
  const used = Object.fromEntries(Object.entries(w.cost).map(([k, n]) => [k, -n]));
  const paid = applyChange(state, { reason: 'forge', materials: used, note: `forged ${w.id}` }, at);
  if (!paid) return null;
  return { ...paid, player: { ...paid.player, gear: [...paid.player.gear, w.id] } };
}

/** The hand weapon chosen and still owned, or null = the sword of the ladder. */
export function wieldedWeapon(p: Pick<Player, 'gear' | 'equipped'>): HandWeapon | null {
  const id = p.equipped?.weapon;
  return id !== undefined && p.gear.includes(id) ? (getHandWeapon(id) ?? null) : null;
}

/** Takes this weapon in the hand: a hand weapon, or the id of the ladder sword. Null = refused (not owned); the same state when nothing changes. */
export function wieldWeapon(state: GameState, id: GearId): GameState | null {
  const p = state.player;
  if (!ownedWeapon(p.gear)) return null;
  const extra = getHandWeapon(id);
  if (extra ? !p.gear.includes(extra.id) : ownedWeapon(p.gear)!.id !== id) return null;
  const now = cleanEquipped(p.equipped);
  if (now.hand === 'weapon' && now.weapon === extra?.id) return state;
  const { weapon: _old, ...rest } = now;
  const equipped: Equipped = { ...rest, hand: 'weapon', ...(extra ? { weapon: extra.id } : {}) };
  return { ...state, player: { ...p, equipped } };
}
