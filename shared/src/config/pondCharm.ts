// WG8b POND CHARM + THE ANGLER (docs/PLAN-WORLD-GAMEPLAY.md 3.4; shared/src/realm/pondCharm.ts, shared/src/visitors.ts). Every number is a
// PROPOSAL (OWNER OPEN). Nothing here pays gems or gold: appeal (the guest rate, gated in pondCharm.test.ts under the 88% house share),
// renown one-offs and a fishing tip.

// ---------- GARDEN VIEW (tavern appeal from a made pond near the tavern door) ----------
/** A made pond (placed water, 4-joined columns) of at least this many surface columns counts as a garden view. */
export const POND_CHARM_MIN_SURFACE = 16;
/** ... when one of its columns is within this many columns (Chebyshev) of the tavern door on your land. */
export const POND_CHARM_DOOR_R = 10;
/** Appeal of the garden view itself (OWNER OPEN: it moves the guest rate). */
export const POND_CHARM_VIEW = 2;
/** +1 appeal per this many stocked kinds in that pond. */
export const POND_CHARM_KINDS_PER = 2;
/** +1 appeal when a plant grows on the bank (next to the water; stands in for lilies and reeds until those exist). */
export const POND_CHARM_BANK = 1;
/** +1 appeal with a pier or bridge: a placed wood-family block over the water or at the water's edge. */
export const POND_CHARM_PIER = 1;
/** The garden view adds at most this much appeal (inside the tavern's appeal cap of 100). */
export const POND_CHARM_MAX = 6;

// ---------- POND RENOWN (once each; never gems or gold) ----------
/** Renown once each: the first made pond that fishes, the first stocked kind, a pond holding 5 kinds, a record fish caught in your own pond. */
export const POND_RENOWN = { first_pond: 30, first_stock: 20, five_kinds: 60, home_record: 40 } as const;
/** Kinds in one pond for the five_kinds renown. */
export const POND_RENOWN_KINDS = 5;

// ---------- THE ANGLER (a named visitor; visitors.ts) ----------
/** The Angler comes only while a pond on your land holds stocked fish, at most once per this much real time. */
export const ANGLER_COOLDOWN_MS = 2 * 86_400_000;
/** From this renown rank (1) the Angler may come (any tavern with a stocked pond, early on). */
export const ANGLER_FROM_RANK = 1;
/** Renown when the Angler got the fish dish he asked for (OWNER OPEN; never gems or gold). */
export const ANGLER_RENOWN = 15;
