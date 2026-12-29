// THE FISHMONGER'S TRADES (owner 29 Dec 2026; data shared/data/fishTrades.json): merrow scales for fishing clothes and a rod, the Drowned Star for
// the one showpiece rod or a pile of gems. Everything goes through the ledger; clothes are real wardrobe items (the ledger's addClothing).
//   ONE EFFECT EACH: a piece of clothing helps only while it is worn (with 'Keep my look': while it is the working piece), a rod while it is yours.
//   THE STAR is asked about twice: the rule refuses it without `sure`, which the counter only sends after the second question.
// Nothing here is bound: scale, star and clothes are plain items, ready for trade between players once the server owns the items.
import tradeData from '../data/fishTrades.json';
import { workingClothing } from './equipped.ts';
import type { GameState } from './gameState.ts';
import { GEAR_PIECES, ownedRod } from './gear.ts';
import { applyChange } from './ledger.ts';
import { bonusesOf } from './skillRules.ts';
import { mergeBonuses, type Bonuses } from './stats.ts';
import type { GearId, MaterialId } from './types.ts';

export interface FishTrade {
  /** The thing you get (a clothing or gear id), or 'star_sale'. */
  id: string;
  kind: 'clothing' | 'rod' | 'sale';
  materials: Partial<Record<MaterialId, number>>;
  /** Gems you pay on top; below 0 = gems you get. */
  gems: number;
  /** What the clothes do while worn. */
  effect?: Bonuses;
  gives: string;
}
export const FISH_TRADES = tradeData as FishTrade[];
export const getFishTrade = (id: string): FishTrade | null => FISH_TRADES.find((t) => t.id === id) ?? null;
/** This trade takes the Drowned Star: it needs the second question. */
export const takesStar = (t: Pick<FishTrade, 'materials'>): boolean => (t.materials.drowned_star ?? 0) > 0;

/** The place of a rod on the ladder (-1 = none). */
const rodStep = (id: string | undefined): number => GEAR_PIECES.filter((g) => g.slot === 'rod').findIndex((g) => g.id === id);

/** Why a trade cannot be made now: 'have' = your rod is this one or a better one, 'short' = too few finds, 'gems' = too few gems. Null = it can. */
export function fishTradeProblem(state: GameState, id: string): 'unknown' | 'have' | 'short' | 'gems' | null {
  const t = getFishTrade(id);
  if (!t) return 'unknown';
  const p = state.player;
  if (t.kind === 'rod' && rodStep(ownedRod(p.gear)?.id) >= rodStep(t.id)) return 'have';
  if (Object.entries(t.materials).some(([m, n]) => (p.materials[m as MaterialId] ?? 0) < (n ?? 0))) return 'short';
  return p.wallet.gems < t.gems ? 'gems' : null;
}

/** Makes a trade. Null = refused, nothing changed. */
export function makeFishTrade(state: GameState, id: string, at: number, sure = false): GameState | null {
  const t = getFishTrade(id);
  if (!t || fishTradeProblem(state, id) !== null || (takesStar(t) && !sure)) return null;
  const materials = Object.fromEntries(Object.entries(t.materials).map(([m, n]) => [m, -(n ?? 0)])) as Partial<Record<MaterialId, number>>;
  const paid = applyChange(state, { reason: 'fish_trade', materials, ...(t.gems !== 0 ? { gems: -t.gems } : {}), ...(t.kind === 'clothing' ? { addClothing: [id] } : {}), note: `traded for ${id}` }, at);
  if (!paid) return null;
  if (t.kind !== 'rod') return paid;
  // As at the forge: the new rod takes the place of the old one, its fittings stay in the gear.
  const old = ownedRod(paid.player.gear)?.id;
  return { ...paid, player: { ...paid.player, gear: [...paid.player.gear.filter((g) => g !== old), id as GearId] } };
}

/** What the fishing clothes you wear do together (every piece once). */
export function fishWear(worn: readonly string[]): Bonuses {
  return mergeBonuses(...FISH_TRADES.filter((t) => t.effect && worn.includes(t.id)).map((t) => t.effect));
}

/** Everything that helps a cast besides the rod and the bait: the skills and the clothes. */
export const fishBonusesOf = (state: Pick<GameState, 'player' | 'look'>): Bonuses => mergeBonuses(bonusesOf(state.player), fishWear(workingClothing(state.player, state.look)));
