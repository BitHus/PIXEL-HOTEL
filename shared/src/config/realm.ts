// ---------- The block realm (B1, docs/PLAN-REALM-B1.md) ----------
// Coordinates in blocks: x, z on the ground, y up. Terrain is defined over the REALM_MAX x REALM_MAX footprint; the playable area is a
// centred window of `size` columns (REALM_START_SIZE at the start).

/** GEN 2 SWITCH (2 Dec, docs/PLAN-WORLD-GAMEPLAY.md 1.2): NEW games (newPlayer, the SAVE 52 migration, a realm reset) get the gen 2 island.
 * ON since 3 Dec (water, trees, pieces, claim/wilds, worldStartYield gate, headless budget green; NOTES REALM GEN 2 ON). Old realms always keep
 * the generator they were made with (RealmTerrain.gen): nothing in a saved realm changes. Kill switch: set false (new games get gen 1 again). */
export const REALM_GEN2_ENABLED = true;
/** The terrain generator version NEW realms get (a saved realm keeps the generator it was made with). */
export const REALM_GEN = REALM_GEN2_ENABLED ? 2 : 1;
/** Height in blocks: y 0 bedrock, y 1..8 the dig zone (grass top at REALM_GROUND_Y), build up to y REALM_H - 1. */
export const REALM_H = 25;
/** The widest the land can ever grow (columns per side). */
export const REALM_MAX = 64;
/** A new realm's window (columns per side, centred in REALM_MAX). */
export const REALM_START_SIZE = 24;
/** Chunk width (x and z) for the save diff and the mesher; a chunk spans the full height. */
export const REALM_CHUNK = 16;
/** The grass top of the flat ground (the base stand level is one above). */
export const REALM_GROUND_Y = 8;
/** Dirt layers under the grass (the rest down to y 1 is stone). */
export const REALM_DIRT_LAYERS = 2;
/** Hills rise at most this many blocks above the flat ground. */
export const REALM_HILL_MAX = 2;
/** The middle of the land stays flat within this radius (blocks) for the spawn and the starter plot. */
export const REALM_FLAT_RADIUS = 5;
/** Deep lava pockets in the stone over the whole 64 x 64 footprint. */
export const REALM_LAVA_POCKETS = 6;
/** L6 (3 Dec): no lava (pool or pocket, edge included) within this many blocks (horizontal) of the middle (door / spawn) in gen 1. */
export const REALM_LAVA_FREE_RADIUS = 12;
/** The one small surface lava pool's centre sits this far (blocks) from the middle: its near edge stays past REALM_LAVA_FREE_RADIUS (L6, was 6..8). */
export const REALM_POOL_DIST = { min: 14, max: 17 } as const;
/** Its radius (blocks). */
export const REALM_POOL_R = 1.6;
/** The biggest drop one step may take (blocks). */
export const REALM_MAX_DROP = 3;
/** SWIM 26 DEC (owner): the share of the walking speed in water, and how high a bank a swimmer pulls itself onto. It never WALKS into water deeper down
 *  than that, so it always gets out where it went in. */
export const REALM_SWIM_SPEED = 0.6;
export const REALM_SWIM_CLIMB = 2;
/** Half the body's width (blocks). */
export const REALM_BODY_R = 0.3;
/** Walking speed in blocks per second at full stick (the game's 128 px/s = 4 blocks). */
export const REALM_MOVE_SPEED = 4;
/** How far the avatar reaches to punch or place, from its feet cell (blocks). Research: try side 4 in a tester run. */
export const REALM_REACH = { side: 3, up: 2, down: 2 } as const;
/** LEDGE STOP: with the stick pushed less than this (0..1) a drop of 2 or more blocks is refused (no sneak button). */
export const REALM_LEDGE_PUSH = 0.4;
/** The drop a soft push still takes (a deeper one needs a full push). */
export const REALM_LEDGE_SOFT_DROP = 1;
/** AUTO-HOP PAUSE: the client sets moveStep's noHop for this long after a place made STANDING STILL (no hopping onto the block just put
 * down); a place made while moving or in the air sets no pause (W-B3 / DC11 G3: was 300 ms after every place). */
export const REALM_HOP_PAUSE_MS = 120;

// ---------- W-B3 / DC11: the real jump (shared/src/realm/jump.ts; RESEARCH-DEEP-CUBIC-CASTLES G1/G3/G4, owner Q52) ----------
/** PROPOSAL (owner may change): the jump's apex above the take-off level (blocks): clears a 1-block ledge, never 2. */
export const REALM_JUMP_APEX = 1.3;
/** PROPOSAL: gravity (blocks/s^2); with the apex it sets the take-off speed sqrt(2 g apex) and about 0.3 s up, 0.6 s in the air. */
export const REALM_GRAVITY = 30;
/** The fastest fall (blocks/s). */
export const REALM_FALL_MAX = 20;
/** COYOTE TIME: a Jump still works this long after walking off a ledge. */
export const REALM_COYOTE_MS = 100;
/** JUMP BUFFER: a Jump pressed this long before landing fires on landing. */
export const REALM_JUMP_BUFFER_MS = 120;
/** S2: plants in one realm at most (decision c). FV17 (18 Dec): on a land that is not a plate this is now the SEED TREE cap (every plant
 *  that is not a food crop), so nobody loses room; the crops count apart (REALM_CROP_CAP) and both together stop at REALM_LAND_PLANT_CAP. */
export const REALM_PLANT_CAP = 120;
/** FV17 OWN CAP FOR CROPS (FV-Q7 yes, plan proposal 120): food crops on a land at most. Never above REALM_PLANT_CAP, so the crop gem
 *  ceiling (balanceFarm.test.ts, basicFarmRate) cannot grow. */
export const REALM_CROP_CAP = 120;
/** FV17: crops + seed trees together on a land that is not a plate (= a full plate's 120 + 60, the plant batch budget plantBatch.test.ts
 *  proves). A land full of seed trees still takes 60 crops; a land full of crops still takes 60 seed trees. */
export const REALM_LAND_PLANT_CAP = 180;
/** SPLICE TREE S4: on load a land's palette is compacted (realm/paletteCompact.ts) only once it holds at least this many kinds (of at most
 *  255): below it a save reloads to exactly the state that was written (the palette stays append-only while you play). */
export const REALM_PALETTE_COMPACT_AT = 200;
/** S2: a realm drop is picked up only by a body standing within this many levels of the drop's level. The punch reaches 2 up and a plant's
 *  crop lies one above its host: 3, plus one for a hop (24 Dec; was 2: a tree on a raised bed left its blocks and seed out of reach). */
export const REALM_DROP_LEVELS = 4;
/** S2: QUICK BREAK (a setting, never paid): a block takes ceil(hardness / REALM_QUICK_DIV) hits. */
export const REALM_QUICK_DIV = 2;
/** S2: the stand check of realmStand: a body may move at most REALM_MOVE_SPEED * dt + this many blocks between two reports. */
export const REALM_STAND_SLACK = 1;
/** S2: terrain (the seeded base) pays no gems in B1 (decision e); a later terrain gem source changes this number and the realmStartYield gate. */
export const REALM_TERRAIN_GEMS = 0;
export const REALM_GRASS_MS = 3 * 60_000;
export const REALM_GRASS_CAP = 10;

// ---------- W1: the tavern plot (docs/PLAN-WORLD-BLEND.md 4; all sizes are PROPOSAL, owner may change) ----------
/** PROPOSAL: the tavern's footprint on the land, columns (w across, d deep), just north of the window centre; the doorstep is the centre cell. */
export const REALM_TAVERN_PLOT = { w: 9, d: 5 } as const;
/** PROPOSAL: the shaft plot (columns per side), about 7 cells south-east of the doorstep. */
export const REALM_SHAFT_PLOT = 3;
/** PROPOSAL: the pond plot (columns per side), west of the doorstep. */
export const REALM_POND_PLOT = 4;
/** A plot keeps this far (blocks, from the pool's edge to a plot cell centre) from the surface lava pool (the flat ring of the terrain). */
export const REALM_PLOT_POOL_GAP = 2;

// ---------- W6: the pond by the tavern (docs/PLAN-WORLD-BLEND.md W6; shared/src/realm/pond.ts) ----------
/** The ring of columns round the pond plot that is protected too (the rim: the cast cells stay put). */
export const REALM_POND_RIM = 1;
/** The water surface height inside its cell (the rim's grass top is 1: the surface sits a little lower, like a real bank). */
export const REALM_POND_WATER_TOP = 0.8;
// ---------- GEN 2: the designed island (shared/src/realm/gen2/; RESEARCH-ONE-WORLD-DESIGN R1-R9, PLAN-WORLD-GAMEPLAY 1.2) ----------
/** PROPOSAL: the gen 2 footprint (columns, x and z): an island of 6 x 6 chunks. Integer maths only in gen 2 (RESEARCH-ONE-WORLD-TECH). */
export const REALM_ISLAND_W = 96;
export const REALM_ISLAND_H = 96;
/** PROPOSAL: the sea ring round the island (no land within this many columns of the footprint edge). */
export const REALM_ISLAND_SEA = 6;
/** PROPOSAL: the coast moves inward by up to this many columns (integer noise), so the coastline is irregular. */
export const REALM_ISLAND_WOBBLE = 4;
/** PROPOSAL: the owned centre of a gen 2 island (columns per side, centred): data only for now (the claim rules are a later slice). */
export const REALM_ISLAND_CLAIM = 48;
/** PROPOSAL: hills rise at most this many blocks; within REALM_HOME_HILL_R of the door at most REALM_HOME_HILL_MAX. */
export const REALM_GEN2_HILL_MAX = 5;
export const REALM_HOME_HILL_R = 16;
export const REALM_HOME_HILL_MAX = 2;
/** PROPOSAL: the flat homestead pad blends into the hills over this many columns (no hard ring). */
export const REALM_PAD_BLEND = 5;
/** PROPOSAL: no tree within this many columns of the tavern door. */
export const REALM_TREE_DOOR_GAP = 6;
/** OWNER L6 (3 Dec): no lava at any height within this many columns (Chebyshev) of the realm door. Gen 2 keeps its only lava (the far
 * vent) 30+ columns away, so this holds by construction; gen2Land.test.ts guards it over many seeds. */
export const REALM_GEN2_LAVA_FREE_R = 12;
/** PROPOSAL: the generator's check pass retries with the next detail seed at most this many times. */
export const REALM_GEN2_TRIES = 8;

/** PROPOSAL (owner may change): how far (blocks, from the body's middle to the water's edge) a cast from the bank may stand. */
export const REALM_POND_CAST_REACH = 1.3;
/** PROPOSAL (owner may change): CATCH-RATE GATE: a pond bite waits this much longer than a lake bite, so fish per hour from the pond stay
 * below the lakeside's (balancePond.test.ts). 1.25 = about 20% fewer bites per hour of waiting. Never under 1. */
export const REALM_POND_WAIT_MULT = 1.25;

// ---------- GEN 3: YOUR PLATE (docs/PLAN-LAND-PLATE.md S1; shared/src/realm/plate.ts) ----------
/** FLAG (off): new realms stay REALM_GEN. The trial ?plate=1 shows a plate in a SANDBOX (client three/core/plateTrial.ts: nothing is
 * written to the device or the cloud). Switching new games or old saves to the plate is slice S3 (SAVE bump + migration), not this flag. */
export const REALM_PLATE_ENABLED = false;
/** The plate's generator number (RealmTerrain.gen). */
export const REALM_GEN_PLATE = 3;
/** PROPOSAL: the widest a plate can grow (columns per side); the footprint is this square. */
export const REALM_PLATE_MAX = 64;
/** PROPOSAL: a new plate's window (columns per side, centred in the footprint). */
export const REALM_PLATE_START = 24;
/** PROPOSAL: a plate grows in rings of this many columns (4 on each side); the look's tile seams fall on every ring edge. */
export const REALM_PLATE_RING = 8;
/** PROPOSAL: the highest y a block may be placed at on a plate (build y 1..16). */
export const REALM_PLATE_BUILD_TOP = 16;
/** OWNER Q3 (no digging, recommended): breakable dirt layers on top of the plate. 0 = the plate (y 0, never breaks) is the ground and the
 * stand level is y 1. Raising it puts that many dirt layers at y 1..N (stand level N + 1) and changes the golden hash (a new generator). */
export const REALM_PLATE_DIG_LAYERS = 0;
/** S4 OWNER OPEN (plan proposal): food crops on a PLATE at most (plates only; other realms keep REALM_PLANT_CAP for all plants). Equal to
 * REALM_PLANT_CAP, so the crop gem ceiling (balanceFarm.test.ts) cannot grow. */
export const REALM_PLATE_CROP_CAP = 120;
/** S4 OWNER OPEN (plan proposal): SEED TREES on a plate at most (every plant that is not a food crop: block, furniture, clothes, drink and
 * dish splice seeds), counted apart from the crops. Block-seed harvests pay no gems (LR1); the client batch keeps a full plate in budget. */
export const REALM_PLATE_SEED_TREE_CAP = 60;
