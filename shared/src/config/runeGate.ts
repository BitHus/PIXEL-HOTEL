// ---------- C5 CRYPT RUNE GATE (docs/PLAN-DEPTH-14DEC.md C5, RESEARCH-GROWTOPIA-PIXELWORLDS #10, COMBO-COVERAGE 18) ----------
// Rules: shared/src/dungeon/runeGate.ts. Only a crypt LIFE run started with runes (bank.ts startRun passes RUNE_GATE_ENABLED) gets them:
// older saved runs, the mine, the tests and the simulation's old columns play as before. Every floor with a way DEEPER holds rune keys
// in its rooms; the stairs DOWN stay sealed until all are picked up (walk over one). LEAVING through the stairs is never sealed, so the
// player is never trapped: the keys are the price of going deeper. Never gold, gems, items or xp. Numbers are PROPOSALS (OWNER OPEN).

/** Kill switch: false = new crypt runs have no rune keys and the stairs down are always open (as before). BUILT, OFF (18 Dec): the rune
 *  gate sat in ROADMAP 7 MAYBE; ON since BIG-CRYPT-1 (18 Dec, the owner's BIG plan names 'a rune gate'), now ONE gate floor a run
 *  (RUNE_GATE_ONE_FLOOR) that asks a small choice when it opens. false = back to no gate. */
export const RUNE_GATE_ENABLED = true;
/** BIG-CRYPT-1: true = only ONE floor of a run (seeded: never the last floor) is the RUNE GATE FLOOR with keys; the other floors' stairs
 *  are open. false = every floor with a way deeper has keys (the C5 rule). */
export const RUNE_GATE_ONE_FLOOR = true;
/** BIG-CRYPT-1 GATE CHOICE (gateChoice.ts): standing within this many blocks (Chebyshev) of the open stairs the gate asks its choice. */
export const RUNE_GATE_PICK_BLOCKS = 3;
/** 'ward': if you fall later this run, this many of your best finds (by base value, one each) stay yours, on top of the caches. */
export const RUNE_WARD_ITEMS = 3;
/** 'mend': this share of max hp comes back at once. */
export const RUNE_MEND_HEAL = 0.5;
/** Rune keys per floor (one per main room, never the spawn room or the arena); fewer rooms = fewer keys (never unsolvable). */
export const RUNE_KEYS_PER_FLOOR = 3;
/** Walking within this reach (px, feet to the key's middle) picks a key up. */
export const RUNE_PICK_PX = 22;
/** A key never lies within this many blocks (Chebyshev) of the spawn / arrival stairs, nor within 1 block of the stairs down. */
export const RUNE_SPAWN_SAFE_BLOCKS = 4;

// ---------- BIG-CRYPT-1 FLOOR MOOD RULES (shared/src/dungeon/floorMood.ts moodRuleOf, data shared/data/floorMoods.json 'rule') ----------
/** Kill switch: true = new crypt life runs get each floor mood's small rule (Candle-lit, Damp, Glowing, Chilled, Echoing); false = moods
 *  are look only again. Items only, never gold or gems. Numbers are PROPOSALS (OWNER OPEN). */
export const FLOOR_MOOD_RULES_ENABLED = true;
