// THE BLOCK REALM (B1, docs/PLAN-REALM-B1.md): pure rules on plain data. S1 = grid, terrain, codec, walk, reach, target.
export * from './grid.ts';
export * from './granite.ts';
export * from './terrain.ts';
export * from './codec.ts';
export * from './walk.ts';
export * from './reach.ts';
export * from './target.ts';
// W-B3 / DC11 = the real jump and the airborne place.
export * from './jump.ts';
// S2 = the saved realm (state), kinds, place, punch, plants, drops.
export * from './state.ts';
export * from './kinds.ts';
// OWN WORLDS: the saved worlds and the lens the rules see them through (the rules: ../worlds.ts).
export * from './worldState.ts';
export * from './place.ts';
export * from './grass.ts';
// W-B7 DC16 = take the last placed line back.
export * from './undo.ts';
export * from './punch.ts';
// GP3-5 = tool sweeps (the line of one swing).
export * from './sweepHit.ts';
export * from './plants.ts';
// FV9 = giant crops (a ripe 3 x 3 merges, derived from the plants).
export * from './giantCrops.ts';
export * from './hoeRow.ts';
export * from './drops.ts';
// W1 = the tavern plot rule.
export * from './plots.ts';
// The ways in and out of the land: openings in the ground and the garden gate, never a house (owner 23 Dec).
export * from './landEntrance.ts';
export * from './naturalLand.ts';
// LAND PLATE S1 = gen 3, your own flat plate (flag REALM_PLATE_ENABLED off, trial ?plate=1 in a sandbox).
export * from './plate.ts';
// W6 = the pond by the tavern (water kind, cast cells, the pond's water type).
export * from './pond.ts';
export * from './pondFish.ts';
// WG1 = tree entities (wild from the seed, chop, regrow, saplings).
export * from './trees.ts';
export * from './gen2/land.ts';
export { type Piece, world2 } from './gen2/world.ts'; // WARM LAND 23 DEC: the client's welcome plan reads where the seed's trees and pieces are
export * from './gen4/world.ts'; // OWN WORLDS: gen 4 (the terrain, the find)
export * from './gen4/wonders.ts'; // the giants by the landmark (look + walk solids)
export { WORLD_KINDS, type WorldKind } from './gen4/config.ts';
// LW9 = the road data of a gen 2 island (path map, door, claim, sites) for the client's road life.
export * from './road.ts';
// WG4 + WG5 = water blocks (basin rule, bucket) and fishing any water.
export * from './water.ts';
export * from './waterFlow.ts';
export * from './waterFish.ts';
// WA4 = the surroundings (biome) of a water body: what the place brings to the hook.
export * from './waterBiome.ts';
export * from './pondStock.ts';
// WG8b = pond charm (garden view appeal, pond renown one-offs).
export * from './pondCharm.ts';
// C3 = toy blocks on the realm grid (song notes, the spring under the feet).
export * from './toys.ts';
// PK1 = a parkour course on your land (banner start, lantern checkpoints, call bell finish; nothing paid).
export * from './landCourse.ts';
// WG12 = first landmarks (fixed list, found once each, xp + one decor piece).
export * from './landmarks.ts';
// DC2 = the Surveyor's tasks (six pure checkers over the own land, the one-time chain; config/surveyor.ts comes with surveyor.ts).
export * from './surveyChecks.ts';
export * from './surveyor.ts';
// DC15 = lantern hunt (5 hidden glimmers, cosmetic).
export * from './lanternHunt.ts';
// G6 = wild forage patches (seeded spots, real-time regrow, existing crops only).
export * from './forage.ts';
// LW3 = daily wild finds (3 seeded spots a UTC day, items only); LIVELY WORLDS flags (?life=1).
export * from './dailyFinds.ts';
// BIG-LAND-4 = wild finds by biome (seeded, punch to take, regrow) and the mushroom ring.
export * from './wildFinds.ts';
export * from './lifeFlags.ts';
// LW7 = sky clock + weather (real local hour, seeded weather per 3 h block; looks only).
export * from './sky.ts';
// LW2 = land jobs: the job card's direction line (the quests are data in quests.json).
export * from './landJobs.ts';
// WA3 rare critter of the weather; WA2 the 'Today on the land' card lines.
export * from './rareCritter.ts';
export * from './landToday.ts';
export * from './api.ts';
export * from './paletteCompact.ts';
