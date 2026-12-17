// ---------- C5 CRYPT RUNE GATE (docs/PLAN-DEPTH-14DEC.md C5, RESEARCH-GROWTOPIA-PIXELWORLDS #10, COMBO-COVERAGE 18) ----------
// Rules: shared/src/dungeon/runeGate.ts. Only a crypt LIFE run started with runes (bank.ts startRun passes RUNE_GATE_ENABLED) gets them:
// older saved runs, the mine, the tests and the simulation's old columns play as before. Every floor with a way DEEPER holds rune keys
// in its rooms; the stairs DOWN stay sealed until all are picked up (walk over one). LEAVING through the stairs is never sealed, so the
// player is never trapped: the keys are the price of going deeper. Never gold, gems, items or xp. Numbers are PROPOSALS (OWNER OPEN).

/** Kill switch: false = new crypt runs have no rune keys and the stairs down are always open (as before). BUILT, OFF (18 Dec): the rune
 *  gate sits in ROADMAP 7 MAYBE (the owner picks, KEUZE-14DEC), so it waits for the owner's yes before it changes every crypt run. */
export const RUNE_GATE_ENABLED = false;
/** Rune keys per floor (one per main room, never the spawn room or the arena); fewer rooms = fewer keys (never unsolvable). */
export const RUNE_KEYS_PER_FLOOR = 3;
/** Walking within this reach (px, feet to the key's middle) picks a key up. */
export const RUNE_PICK_PX = 22;
/** A key never lies within this many blocks (Chebyshev) of the spawn / arrival stairs, nor within 1 block of the stairs down. */
export const RUNE_SPAWN_SAFE_BLOCKS = 4;
