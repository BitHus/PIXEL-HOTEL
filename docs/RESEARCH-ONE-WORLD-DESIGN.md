# RESEARCH: ONE BIG SEEDED WORLD PER PLAYER (researcher, 2 Dec 2026)

Owner, 2 Dec: one random world per player, bigger, with plot, farm, fishing water, trees and the tavern together, all editable; the LOBBY and EVENTS are separate places. Owner feedback the same day on the current realm: "the block world feels too random" and "suddenly you go from the tavern to a square block".
Builds on (not repeated): PLAN-ONE-WORLD, PLAN-WORLD-BLEND (W1-W14, door pairs), PLAN-REALM-B1, RESEARCH-CUBIC-CASTLES + DEEP-CUBIC-CASTLES (small realms, camera, deed), RESEARCH-GROWTOPIA-PIXELWORLDS + DEEP-GROWTOPIA/PIXEL-WORLDS (locks, access, world of the day), RESEARCH-DEEP-TRAVELLERS-REST, RESEARCH-DEEP-HABBO (presence privacy), PLAN-GRAND-HOTEL (the lobby). PATTERNS ONLY: original names and art.
Tags: [S] = source read this session, [snip] = search summary only, [M] = researcher memory, unverified. Fandom and the Stardew wiki refused automated fetches (402/403); Stardew numbers are [M].

## 0. WHY THE REALM FEELS RANDOM TODAY (code read, shared/src/realm/terrain.ts gen 1)
1. Hills come from value noise with wavelengths of 9 and 4 blocks (`noise(x/9)`, `noise(x/4)`), quantised to 0-2 steps. On a 24-wide window that is 3-6 bumps across: speckle, no shape. Designed-looking maps use a base wavelength of half to a whole map width (redblob [S1]).
2. The flat zone round the spawn is a hard circle (REALM_FLAT_RADIUS 5) with no blend, so the edge of "home" is a ring of random 1-2 steps.
3. The only landmark is a lava pool 6-8 blocks from the door: a hazard as the first sight, at a random angle.
4. No trees, no path, no water shape, no biome: nothing tells the eye where to go or what is "mine".
5. The playable land is a square window that ends in a hard cut. Coming from a warm furniture room, you step onto a 24 x 24 tile of terrain: the "square block" the owner saw.

## 1. FINDINGS PER GAME (what each teaches for one personal world)

### Size of a personal world
- Growtopia: a normal world is 100 x 60 tiles, the bottom 6 rows bedrock (usable 54); TINY 50 x 30, WIDE 200 x 60 are developer-made specials [S2]. 65-100 players per world [S2].
- Pixel Worlds: 80 x 60 with foreground + background layers ([C] in RESEARCH-GROWTOPIA-PIXELWORLDS).
- Animal Crossing New Horizons: 42 acres (7 x 6), an acre = 16 x 16 tiles, so 112 x 96 tiles, about 10,750 tiles [S3]. Older games 16-30 acres [S4].
- Stardew Valley standard farm: about 3,400 tillable tiles, the largest open rectangle 63 x 31 [snip S5]; the full map about 80 x 65 [M].
- Terraria: small 4,200 x 1,200 tiles; medium 6,400 x 1,800; large 8,400 x 2,400 [snip S6]: a different genre (exploration), far too big for us.
- Cubic Castles: realms called "4-5 blocks deep" in reviews, a known complaint (earlier study).
- Palia: the home plot is its own instance; only part of the grid zone is open at first and Writs unlock more; max 3,500 placed items per plot [S7].
- LESSON: cosy personal worlds sit around 5,000-11,000 ground tiles (2D) or 64-112 tiles per side. In 3D blocks the same walk time means fewer: our avatar walks REALM_MOVE_SPEED 4 blocks/s, so 96 blocks across = 24 s, which matches the "walk across Stardew's farm in about 20 s" feel [M].

### How the home base sits in the terrain
- Animal Crossing: generation is random but MANY THINGS ARE FIXED: the airport always on the south shore, Resident Services on the lowest tier, rivers rise on the top tier, fall by waterfalls and leave by two mouths (both south, or one south and one east/west), never narrower than 3 tiles; beaches on three sides, big rocks on the north [S4]. The original game fixed houses in acre B-3 and shops in the A row [S4]. The player picks 1 of 4 offered layouts [snip S3].
- Stardew Valley: every farm is hand-made; the farmhouse, shipping bin and exits are fixed; debris (weeds, stones, twigs, stumps) covers the land at first and regrows a little [snip S5, M].
- Dinkum: islands are random, but the dock is always east and biomes lie in the same general order from the centre; you place your base tent yourself on the map [snip S8].
- Core Keeper: the Core sits at the centre, biomes ring outward at set distances, hand-made scenes/dungeons sit at fixed distances; the 1.0 regen added structured tunnels, rivers and chasms [snip S9].
- Terraria: generation runs in ordered passes (terrain, biomes, ores and liquids, structures, then "Spawn Point" near the horizontal centre and the Guide there, then plants last) [S10].
- Growtopia: the main door is placed at random on the surface with one bedrock under it [S2]; the world is otherwise plain layers (dirt, rock, lava in rows 7-10).
- Palia: the plot has FIXED furniture of the place outside the build zone (gate, visit and tour boards, mailbox, shipping bin, pond, an old mine at the north edge); trees, bushes and rocks inside can be gathered and do not respawn [S7].
- LESSON: "random" worlds that feel designed are ANCHORS FIRST, NOISE SECOND. The home, the arrival point, the water and the exits are placed by rules; noise only shapes what lies between.

### Designed vs random: the generator recipe (Townscaper, redblob, AC)
- Townscaper: "the larger shapes feel very predictable, but the smaller shapes are allowed to vary quite a bit"; detail is decorated on top of structure; the character is in the transitions ("what's important is what happens when things change"); rules have predictable scope (gardens only in enclosed yards) [S11].
- redblob terrain-from-noise: wavelength = map size / frequency; 2-3 octaves with amplitudes 1, 0.5, 0.25; redistribution e^exponent flattens valleys; island falloff d = 1 - (1-nx²)(1-ny²) blended at about 0.5; biomes from elevation x moisture (moisture a second, decorrelated noise); terraces round(e*n)/n; trees by blue noise with a radius per biome (R 1-6), Poisson disc preferred [S1].
- Minecraft settlements are hand-made pieces snapped by jigsaw rules and fitted to terrain [S12]; academic critics still find default villages "meet none" of good-placement criteria (they ignore terrain) [S12]: hand-made pieces need a terrain-aware PLACER.
- AC rivers have rules a player can read (source high, mouths at the shore, min width 3) [S4]: water that has a reason looks designed.

### Water, fishing, trees
- AC: rivers min 3 wide, one or more ponds on the lowest tier, the sea round the island [S4]. Fishing spots are everywhere along water [M].
- Growtopia/Pixel Worlds fish in water blocks you place (earlier studies). Our pond rule (W6) already fishes a computed pond.
- Minecraft LCE forest: 10 trees per 16 x 16 chunk (1 per 26 cells), swamp 2 per chunk [snip S13]. A meadow has 0-1.
- Hay Day: land starts and expands with obstacles (big/small trees, rocks, swamps) that need tools to clear; clearing gives xp [S14].
- Palia: gatherables on the plot never respawn [S7]; Stardew debris does [M]. Both are chores players mod away (CleanFarm, Golden Clock) [snip S5].

### Expansion
- Hay Day: from level 22, expansion needs rare deeds, mallets and stakes, then clearing; players complain the items are too hard to find [S14, snip].
- Palia: Writs bought with renown unlock grid parts; extra plots 50k gold + 25k each [S7].
- AC: the whole island is open from day 1; terraforming (cliffs, rivers) unlocks with a 5-star island [snip S3].
- Cubic Castles / earlier plan: land by renown + gem fee (DC5, Q67 decided).
- LESSON: the whole world should be VISIBLE and walkable from the start (AC), with the building right unlocked in pieces the player CHOOSES (Palia, Hay Day) at a calm, earned price, never rare paid items.

### Protection, visiting, lobby, events
- Growtopia locks, access levels and anti-scam rules: earlier studies. Players enter a world through doors; the white main door is the arrival point and a lock goes above it [S2, snip S15].
- Habbo public rooms were staff-built, not editable, with higher user limits than guest rooms; they existed "to get to know new people" [snip S16].
- Palia: a "Visit other plots" board and a "Home tours" board on the plot itself [S7].
- Growtopia event worlds are developer-owned special worlds [S2]; Pixel Worlds quests live at a hub world [earlier study].
- LESSON: your world is private building space; the lobby is a staff-built, read-only social room; events are their own staff instances. Never put events inside player worlds (load, griefing, fairness).

### Seamless home <-> world
- Stardew and AC load every interior behind a fade [M]; players accept it because the facade matches the room and the fade is short. The Sims and Bethesda modders remove door loads by building homes into the world cell [snip S17].
- Pattern that works on phones: keep both scenes warm in memory, a door swing or iris of 200-300 ms, the avatar appears ON the matching doorstep, facing AWAY from the door, camera yaw and zoom unchanged, same time of day and light, the sound bed crossfades. Collision must exist before control returns [snip S17].
- What breaks it: a facade smaller than the room or not looking like it, the camera snapping to a new angle, arriving in the middle of nothing, and a hard world edge in view.

### Phone fun
- Short walks: everything you use daily within about 5 s of the door (20 blocks at 4 blocks/s).
- Readable landmarks so you never need the minimap; tap targets large; no long chores (debris regrowth is modded away by PC players [snip S5]).

## 2. RECOMMENDATIONS FOR POCKETBARREL (numbers are PROPOSALS for the owner)

R1 WORLD SIZE: generate gen 2 over 96 x 96 columns (6 x 6 chunks of 16; REALM_MAX 64 -> 96), an ISLAND with a round falloff and a 6-block sea ring, so about 70% (6,400 columns) is land. Height: y 8 ground stays; hills up to +5 far from home. 96 across = 24 s walk.

R2 START = SEE ALL, OWN THE MIDDLE: the whole island is drawn and walkable from minute 1 (AC). You OWN the centre 3 x 3 chunks (48 x 48 = 2,304 columns, 4x today's 576); outside them you can walk, chop, fish and pick up, but not place or dig (a soft "wild land" look: no hard cut, no void).

R3 EXPANSION = PICK A CHUNK: buy one 16 x 16 chunk at a time, any chunk touching your land (Palia/Hay Day choice, no rare items). 27 more chunks to the full island. Price curve PROPOSAL (gems, through simulate): 300, 500, 800, then +400 each, renown rank gates every 6th (fits W10, DC5). A marker post at each chunk corner shows the price on tap.

R4 ANCHORS FIRST, NOISE SECOND (fixes "too random"): pure pass order, like Terraria/AC:
  1) island mask; 2) HOMESTEAD PAD placed 0-4 blocks south of centre: tavern plot 9 x 5 + 3-block porch apron + farm field 8 x 6 + yard, all perfectly flat at y 8, blended to the noise over a 5-block smoothstep ring (no step cliffs); 3) WATER: a lake and a stream (R7); 4) PATHS (R6); 5) landmarks (R8); 6) height noise in the gaps; 7) biomes; 8) trees and rocks (R5); 9) a VALIDATOR: every anchor reachable from the door with steps of 1, no lava within 16 blocks of the door, else retry with seed+1 (deterministic, max 8 tries).

R5 TREES IN GROVES, NOT SCATTER: 5-7 grove centres per island (Poisson, min 20 blocks apart), each 6-14 trees inside radius 4-7, tree spacing 2-3 (Poisson r 2.5); lone trees in meadow with r 8; none within 6 blocks of the tavern door, on paths, or in the homestead pad; overall about 1 tree per 45 land columns (~140 trees), forest zone 1 per 12. Two "old giants" (3 x 3 trunk) as landmarks. Chopped trees regrow from a sapling drop only when the player plants it (no debris chore).

R6 PATHS SAY "THIS IS DESIGNED": a 2-wide dirt/gravel path from the tavern door to the lake shore, the grove edge, the shaft house and the island's dock (the lobby boat, R10). Paths follow the lowest-cost route on the height map (A* with a slope penalty), drawn as a path block kind the player can break. Fence posts at 4 bends.

R7 WATER WITH A REASON: water about 8% of land (~500 columns). One LAKE of 60-120 columns within 10-14 blocks of the door (3-5 overlapping circles r 3-6, depth 1-2), fishable from every bank cell; one STREAM 2-3 wide from a spring on the highest hill, downhill to the sea, crossed by the path with a plank bridge; the sea ring fishes too (sea fish table later). Our W6 pond rule becomes "the lake" (same cast rule). Player ponds: any water of 3 x 3+ fishes (PLAN-ONE-WORLD).

R8 LANDMARKS YOU CAN NAME: 4-6 per island from a hand-made list, placed on rules (one per outer sector, 24+ blocks from home, on a hilltop or a shore): standing stones, a ruined wall, a waterfall, an old windmill stump, a sunken boat, the hidden lava vent (lava only here, fenced by stone). Each is a tiny hand-built prefab (5 x 5 to 9 x 9) fitted to the terrain (Minecraft jigsaw idea, terrain-aware [S12]); one may hold a Lantern Hunt glimmer (DC15).

R9 THREE BIOMES, SOFT BORDERS: home meadow (centre), woods (one side), stony hills with ore outcrops and the shaft house (other side); a seeded 4th (birch heath / marsh / pine) per island. Pick by sector angle + a moisture noise with wavelength 48; borders dithered over 3-5 blocks (Townscaper's "transitions carry character"). Noise: height base wavelength 40 blocks (amp 1) + 16 (amp 0.35), redistribution pow 1.4, round to whole blocks (terraces), max +2 inside 16 blocks of home.

R10 SEAMLESS DOOR, OUTWARD: the tavern front on the island must have the interior's proportions (9 x 5 plot today: fine) with a roof line and lit windows; walking out = a 250 ms door-swing wipe (no black fade), avatar on the porch facing away from the door, camera yaw + zoom KEPT (core/cameraPrefs already shares one yaw), realm scene pre-built while in the tavern, sound crossfade 400 ms, the same clock and sky. Inside, the back door opening shows the porch and grass (a painted view plane). The first view outside frames the lake and the path, never the island edge.

R11 ONE WORLD, ONE ARRIVAL: the doorstep is the spawn and the visitor arrival point (Growtopia main door pattern); a visit board + tour board by the door (Palia). Visitors read-only first (O9/W12); later access levels (earlier studies).

R12 LOBBY = THE GRAND HOTEL, EVENTS = OWN INSTANCES: the lobby (PLAN-GRAND-HOTEL) is staff-built and read-only (Habbo public rooms): it shows who is online (presence privacy default from DEEP-HABBO), a "Land of the day" board (staff pick then votes), the event board with the next event's start time, the market board later, and a boat/door "Home". Events are separate staff instances (Growtopia event worlds), entered from the board, with their own rewards; nothing event-related is generated into player islands except a cosmetic (a banner) earned there.

R13 OFFER 3 ISLANDS AT THE START: show 3 seed previews (top-down mini map, 1 tap to pick) like AC's layout choice; a free reroll of the choice only before the first block is changed. Cheap with a pure generator and fixes "my world is ugly" before it starts.

R14 GEN 2 IS NEW TERRAIN, SAVES STAY SAFE: realm.gen 1 keeps its terrain (golden hash). New games get gen 2. Old saves: one free "Move to a new island" card (the tavern, bag and farm plants come along; placed blocks go to the bag; owner question). Diff codec unchanged; test: a fully churned 96 x 96 stays under 600 KB (1 MB cloud cap).

R15 PHONE PERFORMANCE: draw only chunks within 2 chunks of the camera (5 x 5 = 25 at most, measured today 14-22 draw calls at 4 chunks: budget under 150), trees as instanced meshes (one draw per kind), water as one merged mesh per chunk, wild-land chunks without AO.

## 3. RISKS
1. FPS on phones: 36 chunks + 140 trees. Mitigate with R15 and measure at 360 x 780 under 4x CPU throttle before promote.
2. Big = empty (Terraria/Pixel-Worlds "nothing to do" feeling): anchors and landmarks must give a reason within every 16 blocks; Lantern Hunt, wild patches (G6), forage at groves.
3. Save size: 2.25x the area; most chunks stay untouched (diff = nothing stored). Test the worst case.
4. Generator drift and seed failures: freeze gen 2 with a golden hash; the validator retry (R4) is deterministic.
5. Migration anger: never take a built realm away silently (R14 offers, never forces).
6. Economy: more trees and land = more wood and seeds; trees and terrain pay 0 gems (K2), wood per hour gated in simulate (EC3/EC4 gates).
7. Long walks between tavern and work: keep the homestead compact (R2 rule: daily things within 20 blocks of the door); waystones (GT5) later.

## 4. WHAT NOT TO COPY
- Hay Day: expansion behind rare drop items and paid scouting [S14]; obstacle tools as a gem sink.
- Pixel Worlds lock expiry / world decay; Growtopia's random main-door spot and lava near spawn.
- Stardew debris regrowth (a daily chore players mod away); Palia's non-respawning gatherables as the ONLY wood source.
- Terraria-scale worlds and Minecraft's infinite world (empty, heavy, phone-hostile).
- Cubic Castles' shallow 4-5 block realms and its camera hiding the avatar.
- AC's permanent no-reroll map choice (we allow a choice before the first edit); AC's 5-star gate on terraforming (our land is editable from minute 1).
- Black loading screens between tavern and land; a camera that changes angle at a door.
- Events inside player worlds; any staking or chance tied to land (no gambling rule).

## 5. SOURCES
- S1 redblob, Making maps with noise: https://www.redblobgames.com/maps/terrain-from-noise/
- S2 Growtopia wiki, World: https://growtopiawiki.com/w/World
- S3 Nookipedia, Acre: https://nookipedia.com/wiki/Acre ; layout choice: https://www.gfinityesports.com/article/animal-crossing-new-horizons-island-size-map-nintendo-switch , https://game8.co/games/Animal-Crossing-New-Horizons/archives/316298
- S4 Nookipedia, Town: https://nookipedia.com/wiki/Town
- S5 Stardew wiki farm maps / farm (403, search only): https://stardewvalleywiki.com/Farm_Maps , https://stardewvalleywiki.com/The_Farm , CleanFarm https://github.com/tstaples/CleanFarm
- S6 Terraria wiki, World size: https://terraria.wiki.gg/wiki/World_size
- S7 Palia wiki, Housing Plot: https://palia.wiki.gg/wiki/Housing_Plot ; Siliconera second building: https://www.siliconera.com/how-to-add-a-second-building-to-your-plot-in-palia/
- S8 Dinkum: https://dinkum.fandom.com/wiki/Getting_Started , https://www.gamersdecide.com/articles/dinkum-best-base-locations
- S9 Core Keeper: https://core-keeper.fandom.com/wiki/World , https://www.gamedeveloper.com/press-release/core-keeper-1-0-update-introduces-revamped-world-generation-pvp-a-new-biome-much-more-launching-august-27
- S10 Terraria wiki, World generation: https://terraria.wiki.gg/wiki/World_generation
- S11 Game Developer, How Townscaper works: https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making
- S12 Minecraft jigsaw: https://minecraft.wiki/w/Jigsaw_block , https://learn.microsoft.com/en-us/minecraft/creator/documents/structures/introductiontojigsawstructures ; GDMC settlement critique: https://arxiv.org/pdf/1803.09853.pdf
- S13 Minecraft LCE biome decorator docs: https://coah80.github.io/lce-docs/world/biomes
- S14 Pocket Gamer, Hay Day expansions: https://www.pocketgamer.com/hay-day/hay-day-how-to-get-tnt-shovels-pickaxes-and-unlock-expansions
- S15 Gamezebo Growtopia guide (white door): https://www.gamezebo.com/walkthroughs/growtopia-beginners-guide-how-to-survive-the-sandbox/
- S16 Habbo public rooms: https://habbo.fandom.com/wiki/Guest_room , https://habbox.com/guides/habbo2020/navigator
- S17 Door loading patterns: https://forums.unrealengine.com/t/interiors-larger-than-exteriors/2301258 , https://www.pcgamesn.com/starfield/seamless-city-travel-mod , https://pentacogstudios.itch.io/noble-roots/devlog/821585/devlog-102424-transition-script
- Dragon Quest Builders 2 (free-build isle, room = door + 2-high walls, endless-water jug): https://www.pcgamer.com/uk/dragon-quest-builders-2-review/
