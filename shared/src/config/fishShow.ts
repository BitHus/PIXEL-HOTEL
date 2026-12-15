// D14 FISH TO SHOW (ROADMAP D14, IDEAS K3 K5 K7): look-only numbers for the aquarium, the held-up catch and the near-record line.
// Nothing here pays, gives or takes anything.

/** At most this many of YOUR caught species swim in one fish tank (draw budget: each fish is a few small meshes). */
export const AQUARIUM_FISH_MAX = 3;
/** At most this many fish tanks in one room show your fish (the rest keep only their model's own fish). */
export const AQUARIUM_TANKS_MAX = 2;
/** A catch at least this share of your best of that species (and below it) is a near record: the card says 'So close'. */
export const NEAR_RECORD_SHARE = 0.92;
/** Size stars on the catch card: the share of the species' size range (minCm..maxCm) a catch needs for 2 and for 3 stars. */
export const SIZE_STAR_STEPS: readonly [number, number] = [0.4, 0.8];
/** How long the avatar holds a fish up (ms) by rank: rarer fish are shown off a little longer. */
export const HOLD_UP_MS = { common: 1400, rare: 1800, ultra_rare: 2200, legendary: 2800 } as const;
