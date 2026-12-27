// ---------- THE SURPRISE LADDER (V1 rules; vault 03 Ontwerp/Verrassingsladder.md) ----------
// One ladder of four tiers (Bronze, Silver, Gold, Diamond) on pouches, chests and geodes in every mode. A container
// always gives its FLOOR (fixed rolls on useful materials of its mode) and then ONE theme roll (a set piece or decor).
// The ladder never pays gems, gold, tickets or tokens. Sources and odds: shared/data/surprises.json; loot tables:
// shared/data/loot.json (ids ladder_<mode>_<tier>, field "ladder": true). Rules: shared/src/surprise.ts.
// In play: the mine pouches (V3), the mine chest in a vault (R21-CHEST-1c), the crypt run chest (V4), the chest on the fishing line (V5), the event
// chest (events/midwinterChest.ts). Built but switched off by the owner: the tavern pouch and evening chest (V8, tavernGifts.ts).

/** The four tiers, lowest first. Player text: Bronze, Silver, Gold, Diamond. */
export const SURPRISE_TIERS = ['bronze', 'silver', 'gold', 'diamond'] as const;
export type SurpriseTier = (typeof SURPRISE_TIERS)[number];

/** The existing rank each tier maps to (RANK_COLORS, slot ring): no fifth rank value. */
export const SURPRISE_TIER_RANK = { bronze: 'common', silver: 'rare', gold: 'ultra_rare', diamond: 'legendary' } as const;

/** KILL SWITCH for the whole ladder: false = every trigger returns nothing and draws no random number. */
export const SURPRISES_ENABLED = true;

/** One switch per source (ids in surprises.json); false = that source never drops a container. */
export const SURPRISE_SOURCE_ENABLED: Record<string, boolean> = {
  // OWNER 27 DEC 2026: no pouches or chests in the tavern; they belong to the mine, fishing, the crypt and events.
  tavern_pouch: false,
  night_crate: false,
  fish_chest: true,
  mine_pouch: true,
  mine_chest: true,
  run_chest: true,
  seed_pouch: true,
  splice_chest: true,
  buried_chest: true,
  event_chest: true,
};

/**
 * One switch per theme SET: false = its five pieces are not clothing yet (no model, no picture), so nothing may give one. The theme roll then gives
 * a decor piece instead, the first container holds the theme's first decor piece and a rolled diamond counts as gold. The roll, the odds sheet and
 * the Book read the same switch. Missing = on.
 */
export const SURPRISE_SET_ENABLED: Record<string, boolean> = { last_call: false, festival: false };

/**
 * The theme roll per tier (spec section 2), the same for every mode:
 * bronze: `set` chance of the bronze set piece; silver: `set` chance of one silver piece;
 * gold: `top` chance of the gold top piece, else `set` chance of a silver piece, else one decor piece;
 * diamond: always one set piece the player still misses (bronze / silver / gold), plus `top` chance of the diamond piece.
 */
export const SURPRISE_THEME_ROLL = {
  bronze: { set: 0.1 },
  silver: { set: 0.3 },
  gold: { top: 0.35, set: 0.3 },
  diamond: { top: 0.25 },
} as const;

/**
 * The value (baseValue) a set piece will carry per tier, used by the balance rows until V6 adds the 30 pieces to
 * clothing.json; the same as the clothing ranks there (common 20, rare 60, ultra rare 200, legendary 600).
 */
export const SURPRISE_SET_VALUE: Record<SurpriseTier, number> = { bronze: 20, silver: 60, gold: 200, diamond: 600 };

/** Guide value of one container per tier (spec section 2, richtgetal); printed next to the measured value. */
export const SURPRISE_VALUE_GUIDE: Record<SurpriseTier, number> = { bronze: 18, silver: 55, gold: 170, diamond: 520 };

/**
 * Balance GATES of the ladder (test limits, not game numbers; shared/src/balanceSurprise.test.ts):
 * at most `maxPerMixedHour` containers in the mixed hour; ladder value at most `maxValueShare` of the wallet gem-hour;
 * at most `maxPerFocusedHour` containers in a focused hour of one mode; the finite sources (buried chests, splice
 * chests) give at most `maxFiniteDayMinutes` minutes of the mixed gem-hour a day.
 */
export const SURPRISE_GATES = { maxPerMixedHour: 5, maxValueShare: 0.35, maxPerFocusedHour: 8, maxFiniteDayMinutes: 10 } as const;

/**
 * V5 THE CHEST ON THE LINE (shared/src/fishChest.ts; the chance per cast and the tier odds are surprises.json 'fish_chest').
 * `memoryCasts`: a chest that got away (missed or escaped) waits on the line of the next casts at that water this many times.
 * `gravity`: the catch box falls back this much harder than with a fish (a heavier box). `reelRank`: the rank whose bite
 * window and reel numbers (FISH_BITE_MS, FISH_REEL) the chest uses; it never darts, it pulls like a HEAVY fish (FISH_FIGHT).
 * Start numbers (manager choice 3: adjustable).
 */
export const FISH_CHEST = {
  memoryCasts: 3,
  gravity: 1.25,
  reelRank: { bronze: 'common', silver: 'rare', gold: 'ultra_rare', diamond: 'ultra_rare' },
} as const;

/** Client (V2): at most this many closed containers wait for the opening card; the rest open straight into the card. */
export const SURPRISE_QUEUE_MAX = 3;
