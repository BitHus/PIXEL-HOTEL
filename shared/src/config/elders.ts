// ---------- C-C ELDER VERSIONS (RESEARCH-PIXELWORLDS-NETHER-FISH-MINE C-C = NW3, 19 Dec) ----------
// Deep crypt floors hold an ELDER: an old, bigger version of a slime, skeleton or bat (the same model, paler, with a glowing crest).
// It has more hp, hits one harder and changes ONE move (data: shared/data/elders.json). Felling it always drops a find from its kind's
// own table (items only, never gems or gold: its gem roll is the kind's usual one) and gives more xp.
// Every number here is a PROPOSAL (OWNER OPEN). Rule: shared/src/dungeon/elders.ts. Gate: `npm run simulate:dungeon 300 2 elders-only`.

/** Kill switch: false = no run gets elders (bank.ts startRun passes it; the simulation's 'before' column plays without). */
export const ELDER_ENABLED = true;
/** Elders per crypt floor 1, 2, 3 (deeper floors use the last). Floor 1 never: new players meet the plain kinds first. */
export const ELDERS_PER_FLOOR: readonly number[] = [0, 0, 1];
/** An elder's xp = its kind's xp times this. */
export const ELDER_XP_MULT = 2;
/** THE ELDER CRYPT (harder run tier, 19 Dec C): kill switch. Open once the player has felled this kind (the Book's kill count). */
export const ELDER_TIER_ENABLED = true;
export const ELDER_TIER_UNLOCK_KIND = 'bone_king';
