// ECON-1 (owner 30 Nov, docs/PLAN-3D-ECONOMY.md BALANCE PROPOSAL 1): GOLD is the rare trade money, a wallet field of
// its own. It is bought in the store with gems (GOLD_PRICE_GEMS per 1 gold), ONE WAY: gold never turns back into gems
// and nothing is sold to the game. Buying stays off (GOLD_BUY_ENABLED) until the server owns the wallet. Pure.

import type { GameState } from './gameState.ts';
import { GOLD_BUY_ENABLED, GOLD_PRICE_GEMS } from './config.ts';
import { applyChange } from './ledger.ts';

/** The gems `qty` gold costs. */
export const goldPriceGems = (qty: number): number => qty * GOLD_PRICE_GEMS;

/**
 * Buys `qty` gold for gems through the ledger (reason 'buy_gold'). Null when buying is off, qty is not a whole number
 * of at least 1, or the gems are short. `enabled` is for tests; the game passes nothing (the config flag).
 */
export function buyGold(state: GameState, qty: number, at: number, enabled: boolean = GOLD_BUY_ENABLED): GameState | null {
  if (!enabled || !Number.isInteger(qty) || qty < 1) return null;
  return applyChange(state, { reason: 'buy_gold', gems: -goldPriceGems(qty), gold: qty, note: `bought ${qty} gold` }, at);
}
