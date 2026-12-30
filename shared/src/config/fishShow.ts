// D14 FISH TO SHOW (ROADMAP D14, IDEAS K3 K5 K7): look-only numbers for the aquarium, the held-up catch and the near-record line.
// Nothing here pays, gives or takes anything.

/** At most this many of YOUR caught species swim in one fish tank (draw budget: each fish is a few small meshes). */
export const AQUARIUM_FISH_MAX = 3;
/** At most this many fish swim in all the tanks of one room together (every fish is a draw of its own; as many as before 30 Dec: 2 x 3 and 8 x 1). */
export const AQUARIUM_ROOM_FISH = 14;
/** A catch at least this share of your best of that species (and below it) is a near record: the card says 'So close'. */
export const NEAR_RECORD_SHARE = 0.92;
/** Size stars on the catch card: the share of the species' size range (minCm..maxCm) a catch needs for 2 and for 3 stars. */
export const SIZE_STAR_STEPS: readonly [number, number] = [0.4, 0.8];
/** How long the avatar holds a fish up (ms) by rank: rarer fish are shown off a little longer. */
export const HOLD_UP_MS = { common: 1400, rare: 1800, ultra_rare: 2200, legendary: 2800 } as const;
/** Fish YOU put in are always drawn, up to this many in one room; your best catches fill up by themselves to AQUARIUM_ROOM_FISH. */
export const AQUARIUM_ROOM_CHOSEN = 24;
/** THE WALL TROPHY (30 Dec, owner): a fish of at least this share of its species' longest length gives one. */
export const TROPHY_SHARE = 0.95;
/** A species that grows at least this long hangs on the big board. */
export const TROPHY_BIG_CM = 100;
/** HOW BIG A FISH LOOKS (30 Dec, owner: "a heavier fish must really look bigger"): 0 = nothing, 1 = this many grams; the fourth root keeps a fish of 10 g
 *  readable while each doubling of the weight still shows. */
export const FISH_LOOK = { fullG: 80_000, power: 0.25 } as const;
