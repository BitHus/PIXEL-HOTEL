// ---------- CRYPT TIERS (vault 'Crypte - blijven spelen', idea 4; 27 Dec 2026) ----------
// Five harder crypts you choose yourself at the door. Each tier keeps the rules of the tiers below it and adds ONE new one, and pays ONE
// prize, once, for the first Bone King felled there. No extra gems, nothing lost, a lower tier stays open.
// Rules: shared/src/dungeon/cryptTiers.ts. Gate: cryptTiers.test.ts; `npm run simulate:dungeon -- 200 2 tiers-only`.

/** Tier I needs one Bone King (config/elders.ts ELDER_TIER_ENABLED / ELDER_TIER_UNLOCK_KIND); tier N needs tier N - 1 cleared. */
export const CRYPT_TIERS_MAX = 5;
/** Every hit you take is this much harder in tier I, II, III, IV, V (before armour; traps too). The king keeps his 60 hp: a tier asks you to
 *  dodge better, it does not make the fight longer. Without it good armour made all five tiers feel the same (simulate, 27 Dec). */
export const TIER_HIT_PLUS: readonly number[] = [1, 2, 4, 6, 8];
/** Tier II and up: the stairs heal this share of what they usually do (STAIRS_HEAL 0.3 -> 0.15). */
export const TIER_STAIRS_HEAL_MULT = 0.5;
export const TIER_STAIRS_FROM = 2;
/** Tier III and up: this many more spike plates and dart walls on every floor (as far as they fit; the safe rules of traps.ts stay). */
export const TIER_TRAPS_FROM = 3;
export const TIER_TRAP_SPIKES_PLUS = 3;
export const TIER_TRAP_DARTS_PLUS = 1;
/** Tier IV and up: the Bone King no longer keeps a fixed order from his second phase on (never the same blow twice in a row). */
export const TIER_KING_MIX_FROM = 4;
/** Tier V: this many elder skeletons stand beside the king. */
export const TIER_GUARDS_FROM = 5;
export const TIER_KING_GUARDS = 2;
/** The guards stand this far (px) from the king. */
export const TIER_GUARD_GAP_PX = 56;
/** GATE: a tier floor's threat (dailyTwists.ts floorThreat) may be at most this times the same floor of an ordinary run, on average. */
export const TIER_THREAT_MAX = 2.2;
