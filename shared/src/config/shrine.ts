// ---------- D23 CRYPT SHRINE (ROADMAP D23, docs/PLAN-DEPTH-14DEC.md C2) ----------
// Rules: shared/src/dungeon/shrine.ts, boon list: shared/data/shrineBoons.json. Only a crypt LIFE run (run.life) gets shrines. A shrine
// offers 2 boons, the player takes 1 for the rest of the run. Boons are small and never gold, gems, items or xp. The run state carries
// them (optional fields, no SAVE bump). Every number below is a PROPOSAL (OWNER OPEN).

/** Kill switch: false = no new shrines (boons already taken keep working until the run ends). */
export const SHRINE_ENABLED = true;
/** The chance that floor n (1-based) has a shrine: index n - 1, the last value for deeper floors. Floor 1 always teaches it. */
export const SHRINE_FLOOR_CHANCE: readonly number[] = [1, 0.6, 0.6];
/** At most this many boons in one run (a floor gets no shrine once the run holds this many). */
export const SHRINE_MAX_BOONS = 4;
/** Boons offered at one shrine (the player takes one). */
export const SHRINE_OFFER = 2;
/** The choice is open while the player stands within this many blocks of the shrine's middle. */
export const SHRINE_PICK_BLOCKS = 1.6;

// The boons (ids in shrineBoons.json).
/** 'swift_roll': the roll's cooldown is this share of DODGE_COOLDOWN_MS (800 -> 560 ms). */
export const SHRINE_ROLL_MULT = 0.7;
/** 'long_torch': the torch reaches this much further (look only: the light and the fog; no rule reads it). */
export const SHRINE_TORCH_MULT = 1.3;
/** 'stair_heal': the stairs heal this much more of max hp (STAIRS_HEAL 0.3 -> 0.5). */
export const SHRINE_STAIR_HEAL_PLUS = 0.2;
/** 'iron_skin': the first enemy hit on each floor does this share of its damage (rounded up, at least 1). */
export const SHRINE_IRON_SKIN_MULT = 0.5;
/** 'first_strike': the first hit on an unhurt enemy does this much more damage. */
export const SHRINE_FIRST_STRIKE_PLUS = 3;
/** 'mend': heals this share of max hp at once when taken. */
export const SHRINE_MEND_HEAL = 0.3;
