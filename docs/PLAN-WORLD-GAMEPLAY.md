# PLAN WORLD GAMEPLAY (W-G): one big world, trees, water, ponds, and what the blocks are for (planner, 2 Dec 2026)

Status: PROPOSAL, a plan only (no code was changed). Numbers marked PROPOSAL are starting points; every ranked number goes through `npm run simulate` and the gates before it ships.

Owner, 2 Dec (four messages, the newest win):
1. "Plan what we do with the blocks and the other gameplay. More fun if a NEW WORLD spawns random TREES, and you can FISH in WATER BLOCKS. People can eventually build their own PONDS."
2. "More fun to have a random world, a BIGGER MAP. So you can adjust ONE piece with your plot, farm, fishing and tavern all together. The LOBBY, EVENTS and such are different."
3. About the realm today: "the block world feels too random" and "suddenly you go from the tavern to a square block".
4. "You may be creative in this yourself."

Sources read: PLAN-REALM-B1, PLAN-BLOCKS-CUBIC, PLAN-ONE-WORLD, PLAN-WORLD-BLEND (W1-W14, P), ROADMAP (wave W, 3.x, EC, wave 5), NOTES REALM S1-S3 / W1 / W6 / JUMP, PERF-2DEC, COMBO-COVERAGE, RESEARCH-BLOCK-FEEL, RESEARCH-FUN-MINIGAMES; code shared/src/realm/* (terrain, plots, pond, pondFish, kinds, state), woodcut.ts, fishing.ts, fish.json, blocks.json, balanceRealm.ts, balancePond.ts, balanceFaucets.ts, client/src/three/realm/*, three/game/oneWorld.ts.
Rules kept: patterns of the five games only, original names and art; every feature names what it gives the TAVERN; rules pure in shared/ with tests first; no real money, no paid chance; safe SAVE migrations; phone first; art quality is the top priority (an art sheet + critic before any model goes live).

## 0. THE SHORT ANSWER
- ONE WORLD PER PLAYER, 128 x 128 columns (PROPOSAL; today the realm is at most 64 x 64 and starts 24 x 24). Seeded, but DESIGNED: a homestead around the tavern, a road, a river, a lake, 3-4 themed regions each with a landmark. Random picks WHICH design and where; noise only adds detail.
- Inside it: YOUR CLAIM (the "one piece" you shape): tavern, garden (the farm), pond, grove, shaft house. Around it: THE WILDS, where you walk, chop, forage, fish and discover, and where trees and patches grow back.
- The tavern stays a ROOM you walk into (recommended), but the step is seamless: the door opens, the camera glides through, same angle and light, no black cut.
- Trees are seeded per region, drop wood and saplings, grow back; saplings plant anywhere on your claim.
- Water is a block. Any water big enough can be fished with the reel game we have. You dig a hole, pour water from a bucket, and it is a pond: no flowing water, no fluid sim.
- A pond is also decor: stock it with fish you caught, the stocked kinds bite more there, guests like the view (appeal and renown, never money directly).
- The lobby (Grand Hotel), events and visits are OTHER places, reached from the world's GATE at the end of your road (and from the Travel button: a phone never has to walk there).

## 1. THE WORLD

### 1.1 Size, claim and wilds
| Thing | Today | Plan (PROPOSAL) |
|---|---|---|
| World footprint | REALM_MAX 64 | 128 x 128 columns = 8 x 8 chunks of 16; height REALM_H 25 stays |
| What you may dig and build | the window: 24, grows to 64 | the CLAIM: 40 x 40 at the start (holds the whole homestead), grows in strips (W10) to 96 x 96 |
| The rest | fog | the WILDS: walk, chop, forage, fish, discover; no digging or placing; it regrows |
| Edge | fog | a soft rim: hills, sea or forest wall by layout, then fog; the GATE on the south edge |

Why a claim and wilds, not "everything editable": (a) save size: a fully changed 64 x 64 is about 200 KB; 128 x 128 fully changed would pass the 1 MB cloud cap (server PB_SAVE_MAX_BYTES); the wilds store nothing but a few tombstones; (b) structure: the wilds keep the world readable and keep resources coming back; (c) the claim growing outward is a long gem sink (EC10) and a reason to explore first. A claim of 96 x 96 leaves a 16-column wild ring forever (the frame, the road, the gate). Test: a fully churned 96 x 96 claim stays under 600 KB.

### 1.2 Generator: gen 2 "designed seed" (answers "too random")
Gen 1 (frozen, golden hash) = flat ground + noise hills + one lava pool. It has no places. Gen 2 builds the land in LAYERS, each a pure function of (gen, seed):
1. LAYOUT TEMPLATE: the seed picks 1 of 5 hand-made layouts (PROPOSAL: River Bend, Lake Shore, Hill Terrace, Forest Clearing, Cove), then a mirror / quarter turn and small shifts. A template is DATA (shared/data/worldLayouts.json): anchor points for home, lake, spring, gate, 3-4 region centres, landmark slots.
2. HEIGHT WITH SHAPE: terraces (flat steps 1 block high with walkable ramps) from the template's hill masks; noise only moves edges by 1-2 cells. The home area is flat. No random pits.
3. WATER: one LAKE (the old lakeside lives here: at least 60 surface cells, depth up to 3, a pier stub), one RIVER as a line from the spring to the lake or the rim (2-3 wide, 1 deep, one ford and one bridge spot where the road crosses), the homestead POND (the W6 pond). Water sits in a carved bed, banks 1 above.
4. REGIONS (biomes): the home MEADOW in the middle plus 3 of 5 themed regions around it (nearest region centre wins, edges blended over 2 columns): BIRCHWOOD, PINE HEIGHTS, MARSH, HEATH, ORCHARD DELL. A region sets the ground block, the tree kinds, the wild patches, the fish, and one signature ingredient (section 6).
5. THE HOMESTEAD STAMP (answers "a square block"): an authored set piece around the tavern plot, placed whole: doorstep, a gravel PATH from the door to the road, a fenced GARDEN with 6 x 2 soil beds (the farm's start patch), the POND with two reeds, three framing TREES, a well, a signpost, two lantern posts, a woodpile. 3 variants (PROPOSAL), turned to fit the template. Everything in it is made of real blocks and pieces: the player may change all of it except the protected tavern plot (W1).
6. ROAD: door -> signpost -> the GATE; side tracks to each landmark. Roads are path blocks on the ground: they show where to go without a map.
7. LANDMARKS: one per region plus one near home, from a fixed list (section 6): readable silhouettes seen from far.
8. DETAIL: trees in GROVES (clusters inside masks, a lone tree as an accent, never an even scatter), flowers, boulders, forage patches (G6). Lava: deep pockets only; NO surface lava within the claim start.
9. UNDER THE GROUND (claim only matters): stone with clay and gravel near water, and 4-6 small finite ORE POCKETS (copper, coal; iron deeper) as finds, never a faucet: the mine stays the ore loop (gate: all pockets of a land <= 1 mine trip of ore). The shaft house (W7) stands on the claim and is the way down (mine cave floors, crypt; W13 one descent). One CAVE MOUTH landmark in a hill is a second, pretty door to the same runs.

Versioning: REALM_GEN 2. Gen 1 code and its golden-hash test stay untouched forever. Gen 2 gets its own golden hashes (one per template at a fixed seed) and PROPERTY tests over 200 seeds: door, gate, pond, lake and every landmark are reachable on foot without a jump; the claim start has at least 500 flat buildable columns; pond >= 12 and lake >= 60 surface cells; the road never crosses the protected plot; no tree, water or landmark inside the tavern plot; tree, patch and ore counts inside the gate limits (section 7). A later change to gen 2 = gen 3 (never edit a shipped generator).

### 1.3 Chunks and streaming on a phone
- Data: the whole grid is 128 x 128 x 25 bytes = 410 KB in memory; base chunks are generated lazily per chunk (pure makeBaseChunk) and cached; wild chunks never change, so their meshes are built once.
- Draw: chunks whose box touches the camera view plus one ring (about 9-16 chunks at the usual zoom) are meshed; one chunk rebuild per frame, budget 8 ms (today 0.6-2 ms warm); chunks more than 2 rings out are disposed (LRU, at most 25 kept). The fog rim hides the build edge; no far LOD in v1.
- Entities (trees, patches, critters): instanced meshes per kind (1 draw call per tree kind and stage), only for loaded chunks.
- Water: one mesh per loaded chunk (the W6 shader), not per pond.
- BUDGET (phone, Medium tier, measured with e2e/tools/perf3d.mjs before a slice is called done): <= 120 draw calls, <= 80k triangles, frame p95 <= 33 ms on the reference phone, chunk rebuild <= 8 ms, memory for realm meshes <= 40 MB, save <= 600 KB worst case, world entry <= 1.5 s. Today the realm uses 14-24 draw calls and under 11k triangles, so there is room; the tavern (200-280 calls) stays the heavy scene, which is one more reason to keep it a separate room.
- Visits (1.6) send the seed + the diff, never meshes: the visitor's phone builds the same world.

### 1.4 Where the tavern sits, and inside or outside (recommendation)
- The tavern stands in the middle of the home meadow on its protected plot (W1 rule, W2 front). The plot is sized once for the level 3 room (PROPOSAL 11 x 7 instead of 9 x 5) so an upgrade never moves anything outside.
- RECOMMENDED: the interior STAYS A ROOM (option A). Reasons: guests, seats, bar and kitchen rules are tuned and tested on the cell grid; the tavern is already the heaviest scene; the cellar and the suite hang off it. The cost of A is the cut between scenes, which we remove (below).
- Option B (later, behind a flag, only if A still feels like two games): draw the tavern room INSIDE the world scene with a lift-off roof when you step in (rules unchanged, 1 room cell = 1 block). L, fps risk; decide after the quality tiers are judged on the owner's phone.
- SEAMLESS DOOR (answers "suddenly a square block"), for option A:
  1. One yaw, zoom and light for both scenes (core/cameraPrefs already shares yaw); the world's light at the doorstep matches the room's door light at that hour.
  2. Walking into the door plays a 300 ms PUSH-THROUGH: the door swings, the camera keeps moving along the walk line, the two scenes cross-dissolve (both drawn for those frames; the other scene is prepared while you approach within 4 cells). No black, no card, no Worlds hop.
  3. You arrive ON the doorstep facing the path, with the homestead in frame: garden left, pond right, trees behind, the road ahead (the stamp is composed for this first view; a first-visit camera like the tavern's FIRST VIEW).
  4. From inside, the tavern's windows and open door show the land (C11a window views: a cheap baked snapshot, refreshed on entry). From outside, lit windows, chimney smoke and the OPEN sign show the tavern's state; guests walk up the path and in (IDEA 6.6).
  5. The same push-through for the shaft house and the cave mouth (into a run) keeps one grammar for every door.

### 1.5 How the old places move in (nothing is lost)
| Place today | Becomes | How (pure migration, test: every item, plant, timer and record is found again or in the bag) |
|---|---|---|
| Realm gen 1 (24..64) | the heart of the new world | LEGACY EMBED: gen 2 keeps the gen 1 base inside the player's old window (realm.legacy = its size), blended over a 2-column ring; the old 64 footprint sits at +32, +32 = exactly 2 chunks, so every saved chunk diff, plant, crack and drop only gets its key shifted. Homestead pieces that would land on changed cells are given as a crate in the bag instead |
| Farm room | the garden on the claim | W5 farmToRealm (already specified): plants with their timers onto the garden beds (extra dirt beside them when there are more), soil -> dirt, farm blocks to the bag, upgrade gems refunded (Q104) |
| Lakeside | the LAKE of the world | W14 with the owner's word (question 3): fishRecords, gear, lake furniture and the Book stay; tree stump timers are dropped (trees are simply grown); the fish table moves to water tiers (3.2); legendary fish live in the lake only |
| Hotel room (suite) | stays a furniture room, "upstairs" of the tavern | no data change; its second door stays on the Grand Hotel landing (H2). Room blocks go to the bag (SAVE 54, W-P). A cottage on the land can come later (not in this plan) |
| Cellar | unchanged (under the tavern) | none |
| Mine, crypt | runs behind the shaft house and the cave mouth | none (W7, W13) |
| Worlds panel | Travel (map button) + the GATE | W3 done; the realm, farm and lake cards go at promote |
Order of bumps: SAVE 54 and 55 are reserved by W-P (room blocks out, farm to land). This plan needs three more, numbered when they merge: WORLD 2 (realm gen 2 + legacy + offset + trees + claim), WATER (saved water + the bucket), POND STOCK. Each: MIGRATIONS[n] + a fresh / mid / late save test + saveRepair + the automatic backup before migrating.

### 1.6 Lobby, events, visits (separate places)
- The GATE at the road's end (a coach stop with a notice board) is the world's way out; the Travel button opens the same map anywhere (phone first: walking there is flavour, never a must).
- LOBBY = the Grand Hotel (H2 built; live avatars with O7 + O8). EVENTS = their own grounds on the map (festival frame 3.11, Midwinter Q41), never inside a personal world. Both keep their own scenes and budgets.
- VISIT BY NAME (O4 built, O9 land visits): Travel -> Visit -> a name -> you arrive at THEIR gate and walk their road to their tavern; read-only (visitors never dig, place, chop, fish stock or take; Q48, Q105: the tavern inside stays closed until decided). The server sends seed + gen + diff + entities; fishing and chopping there are off in v1 (no cross-world faucet).
- A visit shows off exactly what this plan adds: the regions, the pond, the landmarks restored, the pier. That is the "showing off" pillar.

## 2. BLOCKS AS THE BASE LOOP
GATHER -> PLACE -> BUILD -> FARM -> TAVERN. Each arrow must be felt in the first 10 minutes on the land:
- GATHER: punch a wild tree in the home grove (wood, a sapling), dig dirt and stone on the claim, pick a forage patch.
- PLACE / BUILD: the first job (DC2 surveyor's tasks, W8 guide chapter) = "mend the fence gap with 3 planks", then "lay 5 path blocks to the signpost". Small, obviously useful, visible from the door.
- FARM: plant turnip seeds in the garden beds (they are 6 steps from the door); a sapling next to the grove.
- TAVERN: the turnips go to the stove, wood to the hearth (C11b), fish to the hatch.

Block families (blocks.json today: 24 blocks; add a `family` field, data only):
| Family | Blocks (today + new) | Sound / break | Best tool |
|---|---|---|---|
| soil | dirt, rich_soil, clay, grass, NEW sand, gravel, mud (marsh), moss turf | soft, fast | shovel |
| wood | planks, stairs, wicker, thatch, hay_bale, NEW log blocks per tree kind, bark planks in 3 tints | knock | axe |
| stone | stone, brick, sandstone, mossy_stone, marble, rune_stone, NEW cobble, river stone | clack, slow | pickaxe |
| glass and glow | glass, lantern_block, amber_block, frost_brick, lava_glass, quartz | chime | any |
| metal and rare | copper_plate, cinder_block, obsidian | ring, slowest | pickaxe |
| water | NEW water (not solid), lily pad, reeds (pieces on water) | splash | bucket |

Tools on the land (PROPOSAL, S-M): the fist always works (nothing is ever locked); the right tool class halves the hits (ceil(hardness / 2)), the wrong one changes nothing. The game picks the best owned tool BY ITSELF for the block you hit (no hotbar swap on a phone; the hand shows the tool). Tools are the forge pieces we have (axe, pickaxe, steel versions) plus NEW shovel and bucket (copper bars: the mine feeds the land). Quick break (a setting) stays.

Break feel: W-B5 (instant crack and thock, queue 2 hits) and B5 (voice per family, rising pitch, chips) come first; this plan only adds the family table they read, leaf bursts for trees and a splash for water.

Rare blocks: (a) the existing splice-only blocks stay the craft path; (b) FINDS: each region hides 1-2 rare natural blocks in the wilds as part of a landmark or secret spot (a rune stone ring, an amber seam, a marble outcrop): you cannot dig them there, but touching one the first time gives its SEED once (fixed list, no chance) so you can grow it at home; (c) ore pockets under the claim (1.2 layer 9).

The seed and splice loop with trees:
- A SAPLING is a seed item (`<tree>_sapling`, seed category `tree`), so the bag, drops, the seed drawer (3.14) and trading treat it like any seed.
- Wild trees give their sapling by chance (PROPOSAL 0.35 per felled tree); a planted tree always gives at least 1 back (trees multiply slowly, like the basic blocks: lineage at most 1.5).
- SPLICE two different saplings in the cell (the BG7 rule, spliceRule.ts with the new category): the result pool is the HOME-ONLY trees (apple, pear, plum, hazel; later silver birch, red maple as looks). Fruit trees never grow wild: an orchard is something you made. Special recipes in splice.json win as today.
- A tree is not a block plant: it becomes a tree ENTITY (3.1). Block seeds, crop seeds and their rules do not change.
- Log blocks -> planks by a craft row (1 log = 2 planks, PROPOSAL); plank tints per tree kind give builders a reason to visit other regions and, later, other players (trade).

## 3. TREES, WATER, FISHING (rules)

### 3.1 Trees (shared/src/realm/trees.ts, data shared/data/trees.json)
- A tree is an ENTITY on a host block (key "x,y,z" like a plant), never voxels: the terrain hash and the chunk codec are untouched; it blocks its cell 2 high; a canopy never blocks. Wild trees are COMPUTED from the seed (wildTrees(gen, seed, chunk)); the save holds only what changed: realm.trees[key] = { kind, hits, felledAt } for a wild tree touched, { kind, plantedAt } for a planted one, { gone: true } for a wild one dug out on the claim.
- Kinds by region (PROPOSAL, original names): meadow OAK, birchwood BIRCH, pine heights PINE, marsh WILLOW (only within 3 cells of water), heath ROWAN; orchard and spliced: APPLE, PEAR, PLUM, HAZEL.
- Density: groves, not scatter (1.2 layer 8). PROPOSAL: about 28 wild trees inside the 40 x 40 start claim's surroundings, 9 of them in the home grove; cap REALM_TREE_CAP 40 planted trees (grows with the claim).
- Chop: the woodcut numbers (TREE_HITS 5, cooldown 400 ms, steel axe 2 per swing, 2-3 wood + the ranked extra: resin, amber, golden acorn), plus the kind's own extra (birch bark, pine cone, rowan berries, fruit). A stump stays; hold-to-repeat as today.
- Growing back: wild trees regrow after REALM_TREE_REGROW_MS (PROPOSAL 20 min; the lakeside's is 5) with only felledAt stored, so it runs while the game is closed. Planted trees grow in 3 stages (sprout, young, grown; PROPOSAL 10 / 30 / 60 min by rank of the kind) and regrow from the stump the same way. Fruit trees give fruit by punching when ripe (a harvest, the tree stays) on their own timer; chopping one is a choice.
- Money: realm trees pay NO gems (items only), like realm terrain (REALM_TERRAIN_GEMS 0). xp: tree felled 2 as today.
- GATES (new shared/src/balanceWorld.ts + test, read by balanceFaucets): wood per hour on the land (start claim, steel axe, steady play) <= the lakeside's wood per hour today; with the tree cap full <= 1.5x; sapling lineage <= 1.5; fruit value per hour inside the crop rows of the mixed hour (no source over 50%); realm trees add 0 gems to gemsPerHour.

### 3.2 Water (shared/src/realm/water.ts; pond.ts becomes a thin caller)
No fluid sim. Water never moves by itself.
- Kinds: natural water is part of the gen 2 BASE (computed, never saved, like the W6 pond today); PLACED water is a saved palette kind `water` (not solid, never stood in, drawn by the water mesh).
- THE BUCKET (forge: 2 copper bars, PROPOSAL): fill it at any water (natural water never runs out; a placed cell is removed), pour it into a cell. Carries 1; a later barrel cart carries 8. Water is never bought.
- THE BASIN RULE (the whole "flow" model): a cell may hold water only if the block under it is solid or water, and each of its four sides is solid or water. Checked when pouring ('leaks': "Close the hole first", with the open side highlighted). Punching a block that holds water in is refused ('holds_water': "Scoop the water first"). So water can never spill, there is nothing to simulate, and the server check is one cell.
- Depth up to 3 (pour on water in a deeper hole). A WATER BODY = water cells joined side to side and up-down (flood fill, capped at 400 cells); its facts: surface cells, depth, region, natural or made.
- Limits: REALM_WATER_CAP placed surface cells per claim (PROPOSAL 64 at the start, +32 per land strip, max 256); one made body at most 100 surface cells; never in the tavern plot or on the road cell at the door. Lava + water side by side makes one obsidian-like rim block (IDEA, S, charm only).
- Looks and decor (pieces, not rules): lily pads and reeds (on water), stepping stones, a plank pier (W-B6 shapes), a spout (a wall piece that DRAWS falling water into a basin, cosmetic), a small bridge.
- Walking: water is not walkable (as W6); bridges and stepping stones cross it. No swimming in v1 (decided here by the planner; cheap to revisit).

### 3.3 Fishing in any water (reuses fishing.ts whole: dip, reel, records, weights)
- Cast: the W6 cast rules generalised from "the pond plot" to "any water body": a stand cell on a bank next to a water column, at most 2 above it; tap water -> walk to the nearest cast cell by path -> cast. The reel bar, the catch card and fishRecords are the lake's, unchanged.
- WHAT BITES (pure waterFishTable(body, hourOfDay)):
| Body | Surface | Bites | Bite wait vs the lake today |
|---|---|---|---|
| puddle | under 6 | nothing: "Too small to hold fish" | - |
| small pond | 6-15 | common fish, things | x1.4 |
| pond | 16-39 | + rare | x1.25 (the W6 number) |
| big pond | 40+ and depth 2+ | + ultra rare | x1.1 |
| the lake / river (natural) | - | all ranks; legendary only here | x1.0 |
- Region: each region moves 2 fish to the front of its waters (marsh: moss catfish, pond loach; pine heights river: copper trout, stripe pike; ...) and later adds 1 new fish of its own (data + art, section 5 WG12).
- Time: 3.10b BITING HOUR is the hook (dawn and dusk shift weights, no streak, the clock is passed in).
- Records: fishRecords as today; a record in your own pond says so on the card ("caught at home"); the catch plaque (C5) shows it in the tavern.
- GATES: fishPerHour of EVERY body tier <= the lakeside's today (balancePond extended over the table, plus real seeded sessions); expected value per catch per tier <= the lake's; a made pond never yields a legendary; walking time between bodies is counted for the lake.
- TAVERN: fish dishes exist (grilled perch, carp stew, eel pie); 3.9 fish on the chalkboard and commissions name them. Fishing 6 steps from your door between two orders is the point of the homestead pond.

### 3.4 Player-built ponds: stocking and charm (GA5 "your pond shapes which fish bite")
- Dig a hole (basin rule), pour water: from 6 surface cells it fishes.
- STOCK: release a caught fish from the bag into a body (ledger 'stock', the item is spent). A body holds 1 kind per 6 surface cells, at most 8 kinds. Stocked fish SWIM there (shadows by size, a jump now and then: the show), and stocked kinds get a bigger share of that body's bites WITHIN their own rank (the rank odds and fish per hour never change, so stocking is taste, not a faucet). Legendary fish cannot be stocked. Take a kind out again any time (it comes back to the bag once).
- POND CHARM (what the tavern gets), pure pondCharm(realm):
  - GARDEN VIEW: a body of 16+ surface cells within 10 cells of the tavern door gives tavern appeal +2, +1 per 2 stocked kinds, +1 with lilies or reeds, +1 with a pier or bridge: at most +6 (PROPOSAL), inside the existing appeal cap of 100, shown as one line in the Room panel.
  - RENOWN, once each (ledger 'renown', no gems): first pond 30, first stocked kind 20, a pond with 5 kinds 60, a record fish from your own pond 40.
  - A notable guest THE ANGLER (C6 list) comes only to a tavern with a stocked pond: asks for a named fish dish, tells where a region's rare fish hides.
- GATES: appeal with a full pond keeps the guest share under the 88% house gate; pond renown one-offs are in the EC3 one-off list; stocking in and out is lossless (property test).

## 4. WHAT THE WORLD GIVES THE TAVERN (the Q46 check, one line each)
- Trees: wood for the hearth (C11b) and furniture, fruit for cider and pies (3.24 depth packs), plank tints for the terrace and front.
- Water and ponds: fish for the menu, appeal (garden view), renown one-offs, the Angler.
- Regions: one signature ingredient each -> one signature drink or dish each (variety bonus, cravings, commissions).
- Landmarks: each restored landmark unlocks a station, a recipe or a guest moment (section 6).
- Homestead + seamless door: the tavern finally "stands somewhere"; guests arrive by the path.

## 5. OTHER GAPS FROM THE FIVE GAMES, RANKED BY FUN PER EFFORT
Existing roadmap ids are only referenced (one line of record stays in ROADMAP); new ones are marked NEW.
| # | What | From | Size | Gives the tavern | Id |
|---|---|---|---|---|---|
| 1 | Instant break feel + sounds per family | CC, GT | S-M | nothing direct: it makes every other item feel good | W-B5 |
| 2 | Wild forage patches by region and season | TR | S-M | dish and brew inputs | G6 |
| 3 | Surveyor's tasks that teach the land | CC | S-M | first jobs end at the tavern (fence, path, garden) | DC2 + W8 |
| 4 | Catch plaque + read the water (fish shadows) | PW, TR | S-M | a wall piece, fish dishes | C5, 3.10 |
| 5 | Block shapes: fence, gate, slab, pier plank, bridge | CC, HB | M | terrace and pond looks | W-B6 |
| 6 | Toy blocks (bell, song block, spring cushion, lantern) | GT, PW | M | guest fun, night mood | C3 |
| 7 | Slow makers: hen yard, beehive | TR | M | eggs, honey: mead and dishes | SM-1 |
| 8 | Parkour lane with a best-time ghost | PW, CC | M | a trophy for the wall | DC4 |
| 9 | Lantern hunt / secret spots | CC | S-M | a rare seed, a decor piece | DC15 + WG-I7 |
| 10 | Stalls on your road for visitors | GT, HB | L (server) | sells your brews while away | EC9 |
| 11 | Hopstones between landmarks | GT, PW | M | less walking on a big map | GT5 |
| 12 | Weather and sky moods | CC | S-M | window views, rainy-night guests | DC1 |
| 13 | NEW critters as life: fireflies at water, frogs, birds at a feeder (no catching, no care) | TR, HB | S | mood at the terrace, seen from windows | WG-I9 |
| 14 | NEW terrace: seats on the land by the door count as tavern seats in fair weather | TR | L | more seats, the garden view pays off | WG-I10 |

## 6. IDEAS (planner's own, original; the cheap, charming ones first)
Each: why, size, what the tavern gets. All fixed lists, no chance, nothing bought with money, nothing expires.
- WG-I1 IDEA SIGNATURE INGREDIENT PER REGION (S-M, data + 5 icons). Why: gives each region a taste and a reason to walk there (and later to visit or trade with a player who has the regions you lack). Birchwood: birch sap -> Birch beer. Pine heights: pine honey -> Pine mead. Marsh: bog berries -> Bogberry tart. Heath: heather -> Heather ale. Orchard dell: apples -> cider and pie. Tavern: 5 new menu items across packs 3.24, variety bonus, cravings.
- WG-I2 IDEA THE OLD WELL at the homestead (S). Why: the first landmark is at your door and teaches "restore it". Mend it with 6 stone + 2 planks: it becomes a free bucket fill point and brewing with well water marks that brew "clear" (a name tag and +1 renown per first brew of each drink; no price change). Tavern: brewing flavour, renown.
- WG-I3 IDEA LANDMARKS TO RESTORE, one per region (S each rule, M art each; fixed 3-stage material lists): RUINED MILL (birchwood) -> works as the mill of C4; STANDING STONES (heath) -> at night they hum, the lantern hunt DC15 starts here, a rune stone seed once; HOLLOW OAK (meadow edge) -> a secret spot + an owl that hoots when a notable guest is on the way; OLD BEE TREE (orchard dell) -> the first hive of SM-1; SUNKEN BOAT (lake) -> lake bottles 3.10; LOOKOUT CAIRN (pine heights) -> the map draws the whole world. Tavern: stations, recipes, guest warnings; each restored landmark = renown once + a framed sketch for the wall.
- WG-I4 IDEA GUESTS ARRIVE BY THE PATH (S-M, three only, draw only). Why: the cheapest way to make the world and the tavern one thing. While you are outside and the sign says OPEN, the guests the tavern rule already spawned are shown walking the road to the door (no rule change; they wait inside as today). Tavern: you see business coming and go in.
- WG-I5 IDEA PATH PRIDE (S). Why: a first building goal with a clear end. A continuous path of path blocks from door to gate = renown once (40) and the signpost shows your tavern's name; lantern posts along it light at night. Tavern: renown, looks.
- WG-I6 IDEA THE PEDDLER'S CART ON THE ROAD (folds into 3.33, +S). Why: the peddler becomes an event you SEE: a cart rolls in from the gate and parks at the signpost for 10 minutes. Tavern: its oddities are tavern decor; it buys nothing (no selling rule).
- WG-I7 IDEA SECRET SPOTS (S-M, with DC15). Why: exploration needs prizes that are certain. 5 seeded spots per world (behind the waterfall rock, the island in the lake, under the hollow oak ...), each gives one rare seed or decor piece ONCE from a fixed list; the spot then stays a pretty nook. Tavern: rare crops for dishes, decor.
- WG-I8 IDEA SEASONS THAT CHANGE WHAT GROWS WILD (S-M, with G6 + DC1; the real calendar, a 4-week season, passed in as time). Why: the same walk is different next month. Only wild patches, fruit and looks change; crops in your garden never fail. Tavern: seasonal dishes for the chalkboard.
- WG-I9 IDEA LIFE AT THE WATER (S, three + art). Fireflies at dusk over ponds with reeds, a frog on a lily pad, birds at a bird table. No catching, no meters. Tavern: seen through the windows; a pond with life counts as "with lilies or reeds" for garden view.
- WG-I10 IDEA THE TERRACE (L, shared + three; after W-P). Outdoor tables on a marked terrace by the door are tavern seats in fair weather (guests path on the land with a small voxel npcGrid). Why: the Travellers Rest heart steps outside and the pond view matters. Tavern: seats (inside the guest limit), seat comfort from land decor.
- WG-I11 IDEA A PIER AND A LIGHT TO BUILD (M + M art). A staged project at the lake: pier (40 planks) -> boathouse -> lake light (glass, lantern blocks, stone). Each stage is visible from afar. The finished light is lit by hand at night (1 wood per hour, optional): while lit, one BOAT GUEST per tavern night comes up from the pier with a tale (3.18b) and a fish-dish wish. Tavern: a notable guest, renown per stage, the best view in the game.
- WG-I12 IDEA WANDERERS' CAMP (M). At the camp ring by the road a wanderer sits some evenings (fixed weekly rota, C6 pattern). Sit down: a short tale that points at a secret spot, a fish or a recipe page. Bring the dish they name: they become a regular (G4). Tavern: regulars, recipe hints.
- WG-I13 IDEA THE ROAD TO THE LOBBY (S, three). Leaving by the gate shows a 2-second coach ride card with the destination's name instead of a menu fade; arriving visitors step off the same coach. Why: one grammar for all travel. Tavern: none directly (it is glue; allowed because it replaces a loading card).
- WG-I14 IDEA RAIN BARREL (S). A barrel piece outside fills when it rains (DC1): 4 free bucket fills. Why: weather that hands you something, never a penalty. Tavern: water for the pond by the terrace.

## 7. BALANCE GATES (all in tests before the 3D work of a slice starts)
New file shared/src/balanceWorld.ts (+ test), read by balanceFaucets.ts and printed by `npm run simulate`:
1. worldStartYield(seed) over 50 seeds replaces the single-seed realmStartYield for gen 2: everything diggable on the START claim + every wild tree and patch once <= about 1.5 h of mixed play in item value; gems 0.
2. Regrowing sources per hour (wood, forage, fruit, fish) each <= their trip twin today (lakeside wood, lakeside fish) and no source over 50% of the mixed hour (BALANCE_TARGETS).
3. gemsPerHour ceiling and WORST hour of EC3 unchanged with the world on (trees, water, stocking, landmarks, secret spots add 0 gems; renown one-offs listed).
4. Closed loops stay closed: sapling lineage <= 1.5, tree splice results are not basic (seed ratio < 0.85), water is free in and free out (no value), stocking lossless, log -> planks never beats the plank seed ratio.
5. Appeal: garden view (max +6) and landmark pieces keep the guest share <= 88%.
6. Ore pockets of a whole claim <= one mine trip; legendary fish only in natural water.
7. Save size: churned 96 x 96 claim + caps (trees, plants 120, water 256, drops 40) < 600 KB.
8. Land strips (W10 prices) stay a sink: a strip's regrowing value per hour never pays its price back in under 10 h.
If a gate fails, a game number changes (owner), never the gate.

## 8. BUILD ORDER (slices)
Rule for every slice: shared rule + tests + gates FIRST (a red gate stops the slice), then three, then art with a sheet and a critic pass; flags default OFF until seen on a phone; one main.ts editor at a time; `npm run check` green before merge. Sizes: S under a day, M a few days, L a week or more. This wave deepens "your land" (the 2nd deep thing); it adds 2 new systems (trees, water) and counts as such under the 3-a-month rule.

| Slice | What | Size | Layer | Files owned | SAVE | Gates / tests first |
|---|---|---|---|---|---|---|
| WG1 | TREE RULES: tree entities, wild trees for gen 1 lands too (computed, tombstones for touched columns), chop, regrow, saplings plant and grow, cap; GameAPI realmChop / realmPlantTree; ledger 'chop' | M | shared + api | shared/src/realm/trees.ts, shared/data/trees.json, config/realm.ts (tree block), balanceWorld.ts, client/src/api/realmApi.ts | bump (realm.trees {}) | wood/h <= lakeside; lineage; 0 gems; migration fresh/mid/late; no tree on a plot or a changed column |
| WG2 | TREE ART + 3D: 5 wild kinds x 3 stages + stump, instanced, sway, leaf burst, falling; art sheet + critic before live | M | art + three | three/realm/realmTrees3d.ts, three/models/trees.ts, docs/art-sheets/trees-r1.png | no | draw calls +<= 12, tris budget, phone shot |
| WG3 | SEAMLESS DOOR: push-through, matched light and yaw, doorstep first view, window snapshot; same for the shaft house | S-M | three | three/game/oneWorld.ts, three/realm/realmPortal.ts, three/core/doorPush3d.ts (new) | no | e2e: no black frame, 5 round trips, 0 errors |
| WG4 | WATER BLOCK: saved water kind, bucket, basin rule, bodies, caps; pond.ts calls water.ts; water mesh per chunk | M | shared + three | shared/src/realm/water.ts, pond.ts, grid.ts (kind), forge.json (bucket, shovel), three/realm/pondWater3d.ts | bump (guard for older builds; data unchanged) | every refusal; no leak possible (property test); codec round trip; cap; churn size |
| WG5 | FISH ANY WATER: table by body, cast anywhere, "caught at home" | S-M | shared + three | shared/src/realm/waterFish.ts, pondFish.ts, balancePond.ts, three/game/lakePlay3d.ts (hook) | no | fish/h and value per tier <= lake; 2000 seeded sessions |
| WG6 | GEN 2 CORE: 128 world, claim + wilds, layout templates, terraces, lake, river, homestead stamp, road, gate; legacy embed + key shift; streaming | L | shared + three | shared/src/realm/gen2/*.ts, shared/data/worldLayouts.json, plots.ts, codec.ts, three/realm/realmChunks.ts | bump WORLD 2 | golden hash per template; 200-seed property tests; worldStartYield; size < 600 KB; perf budget measured |
| WG7 | REGIONS: 3 of 5 per world, ground blocks, tree kinds by region, signature ingredient (WG-I1), forage patches (= G6) | M | shared + art | shared/data/regions.json, gen2/regions.ts, crops/food/drinks data | no | no source over 50%; variety bonus cap unchanged |
| WG8 | STOCKING + POND CHARM (= GA5) + the Angler | S-M | shared + three | shared/src/realm/pondStock.ts, pondCharm.ts, appeal hook, notables.json | bump POND STOCK | lossless; guest share <= 88%; fish/h unchanged by stock |
| WG9 | POND PIECES + LIFE: lilies, reeds, stepping stones, pier plank, spout, fireflies and frog (WG-I9) | M | art + three (+ W-B6) | three/models/pond.ts, furniture/blocks data | no | art sheet; appeal copies rule |
| WG10 | TOOLS + FAMILIES: family field, auto tool, shovel; feeds W-B5 sounds | S-M | shared (+ three hand) | blocks.json, shared/src/realm/kinds.ts, toolClass.ts | no | break-time table; start yield minutes |
| WG11 | TREE FAMILY: fruit trees, sapling splice, log blocks, plank tints | M | shared + art | trees.json, spliceRule.ts (category), blocks.json | no | splice closed loops; fruit value/h |
| WG12 | FIRST LANDMARKS: old well (WG-I2), path pride (WG-I5), guests on the path (WG-I4), then mill, stones, hollow oak (WG-I3), secret spots (WG-I7) | S each, M art | shared + three + art | shared/src/realm/landmarks.ts, data/landmarks.json | bump once (realm.landmarks) | one-off list in EC3; fixed lists only |
| WG13 | PROMOTE (= W-P with W5, W14): world default, farm and lakeside move in, Travel + gate, CLAUDE.md 5 / 10b / 10d rewrite | M | shared + three | save.ts, farmToRealm, docs | 54, 55 + lakeside | full migration suite; tester pass; the owner's 10 minutes |
| WG14 | LATER: terrace (WG-I10), pier + light (WG-I11), wanderers' camp (WG-I12), seasons (WG-I8), land visits (O9), option B embed trial | L each | all | - | per slice | per slice |

Order and lanes:
- NOW, in parallel (no file overlap): WG1 (shared coder A), WG3 (three coder), WG2 art sheet (artist; goes live when WG1 lands). These three answer the owner's two complaints and his first wish at once: trees in the world, and no more "square block" jump.
- THEN: WG4 -> WG5 (shared coder A; water and fishing), WG6 design + data in parallel (shared coder B: gen2/ is a new folder, touches plots.ts and codec.ts only at the end), WG10 (small, any free coder).
- THEN: WG6 3D streaming + WG7 regions, WG8, WG9, WG12 well + path first.
- LAST: WG11, WG13 promote, WG14.
- Old lands in between: WG1 and WG4 work on gen 1 (trees are entities, water is placed), so nobody waits for gen 2 to chop a tree or dig a pond.

## 9. RISKS
1. Generator scope creep: 5 templates x 3 homestead stamps is the cap for v1; a template is data, so more come later without a new gen only if they are new template ids for NEW worlds.
2. Legacy embed seam: the blend ring may look odd next to player builds: the ring never changes a changed column (test), and a "tidy my border" button can come later.
3. Phone fps with 16 chunks + instanced trees + water: measured per slice against 1.3; shadows off for trees on Low; wild chunk meshes cached.
4. Two scenes drawn during the push-through: 300 ms only, the tavern at its cheapest tier for those frames.
5. Save size and the cloud cap: gate 7; trees and water store only diffs.
6. Wood and fish inflation from a bigger map: gates 2 and 8; wild regrow is slower than the lakeside's on purpose.
7. Art volume (trees, water life, landmarks): art slices are separate and never block rules; code-drawn placeholders stay behind flags, never live (owner: art quality first).
8. Server authority later: the basin rule, chop and stock are single-cell checks; wild trees are derivable from the seed on the server.

## 10. OWNER QUESTIONS (recommended answer first)
WG-Q1. World shape: ONE world of 128 x 128, where you may dig and build on YOUR CLAIM (40 x 40 at the start, growing to 96 x 96 with land strips) and the rest is wilds you explore, chop, fish and discover but cannot dig up? RECOMMENDED: YES (keeps saves safe and the world readable; the claim is the "one piece" with tavern, farm, pond and trees together). Alternative: everything editable, world at most 96 x 96.
WG-Q2. The tavern inside: keep it a ROOM you walk into, with a seamless door (camera glides through, no black cut, guests seen walking up the path), and try "the tavern drawn inside the world with a lift-off roof" only later behind a flag? RECOMMENDED: YES, room + seamless door now.
WG-Q3. The lakeside and the farm room go INTO the world at promote (the lake becomes the world's lake with the legendary fish, the farm becomes the garden by the door; records, plants, timers, gear all kept; farm upgrade gems refunded)? RECOMMENDED: YES (this is the "one piece" you asked for; it answers Q103 with "retire the lakeside trip").
WG-Q4. Money: trees, water, home ponds, stocking, landmarks and secret spots pay NO coins by themselves; they pay in wood, fruit, fish, appeal (garden view at most +6) and renown, and all coins still come through guests? Water is free with a forged bucket and capped by land size. RECOMMENDED: YES.
WG-Q5. Regions: every world gets the meadow + 3 of the 5 themed regions by its seed (you do not pick; later you visit or trade for the others), and a player whose land is still untouched may re-roll once? Existing lands keep everything they built in the middle of the new world. RECOMMENDED: YES.
