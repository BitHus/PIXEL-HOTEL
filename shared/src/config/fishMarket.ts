// THE FISHMONGER (owner 29 Dec 2026: 'a way to simply sell the fish, like in Pixel Worlds: you buy bait there, you fish, you buy new bait and you
// have a profit'). Rules: shared/src/fishMarket.ts, bait data: shared/data/fishBaits.json, gate: balanceFishMarket.test.ts. FISH ONLY: every
// other item stays unsellable (owner 13 Dec).

/** A fish of middling size pays FACTOR x its value (fish.json baseValue) ^ POWER, in gems: a dear fish pays more, but less than its value says,
 *  so the best rod does not run away from the rest of the game (an hour of fishing stays under an hour in the mine). */
export const FISH_PRICE_FACTOR = 0.36;
export const FISH_PRICE_POWER = 0.85;
export const FISH_SIZES = ['small', 'medium', 'large', 'huge'] as const;
export const FISH_SIZE_NAMES = { small: 'Small', medium: 'Medium', large: 'Large', huge: 'Huge' } as const;
/** A size class starts this far up the kind's own range (minCm 0 .. maxCm 1), and pays this many times the middling price. */
export const FISH_SIZE_FROM = { small: 0, medium: 0.3, large: 0.7, huge: 0.93 } as const;
export const FISH_SIZE_PAY = { small: 0.6, medium: 1, large: 1.5, huge: 3 } as const;
/** One tap at the counter buys this many of a bait at most. */
export const BAIT_BUY_MAX = 25;
