// TOOLS 21 DEC (vault 03 Ontwerp 'Toolsysteem, spec', AREA-QUEUE TOOLS SPEC DONE): fishing, chopping a tree and starting a mine visit NEED
// the tool in its slot (Player.gear). The first tier (basic_rod, basic_axe, basic_pickaxe in forge.json) costs no bars: the player takes it
// once with one tap (api.forge). Blocks still break by fist. Pure rule: shared/src/toolNeed.ts.

/** Kill switch: false = no tool is needed anywhere (the game before 21 Dec). */
export const TOOLS_REQUIRED = true;

/** A save written before this moment (its savedAt) gets every empty rod, axe and pickaxe slot filled with the basic tier on load
 *  (save.ts readSave -> toolNeed.ts grantLegacyTools), so nobody who played before the release is ever locked out. No SAVE bump.
 *  Moved to 29 Dec 2026 00:00 UTC (manager, after the Fable review: about a week past the deploy, so old cached clients and returning players still get the silent grant). */
export const TOOLS_RELEASE_AT = Date.UTC(2026, 11, 29);
