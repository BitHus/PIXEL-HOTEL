# PLAN ONE WORLD: one block world, one path 0-100, one economy (draft 30 Nov 2026, for the owner)

OWNER UPDATE 30 Nov: basic block seeds multiply (about 1.1+ back; grown or placed blocks pay no gems); all items tradeable later; the basic seeds pack price adjusts to the economy (same for all); the livelier tavern comes before more of this plan. Manager suggestion, not yet decided: a thirsty traveller by tutorial step 5-6 (docs/ROADMAP.md COMBO ROADMAP).

Status: PROPOSAL. Nothing built. The owner approves or changes it. The newest owner answers win over this file.
Owner, 30 Nov: "the tutorial needs a big rework, like the highlights. finish the whole 3d game." / "i like the growtopia world, where you spawn on a world with dirt, stone, lava blocks etc. and nothing more. then u can splice those into different things. keep the beginning minimal. so you start from 0 and go to 100 throughout the tutorial" / "see how you can implement all these aspects in game and make it one game and one economy" / "wouldnt it be more fun to have the world more like cubic castles, the block world? it also was isometric" / "alongside the normal, travellers rest, growtopia and pixelworlds that i like".
The blend (patterns only; names, art and designs stay ORIGINAL): the cozy tavern heart (Travellers Rest), break / splice / trade / show off (Growtopia, Pixel Worlds), an isometric block realm you own (Cubic Castles).

## 1. THE PITCH
- Minute 1: you stand on a small, bare island of blocks: grass on dirt, stone below, a little pond, a glowing lava pool. Your bag is empty. One block glows: punch it.
- Minute 10: you have punched seeds out of the ground and spliced your first new block. A turnip patch grows on your rich soil and a small tree is coming up.
- Minute 60: your own block-built tavern stands on the island. Guests walk in, you pour your first ale, and gems come in. You fish in the pond you dug.
- Day 3: the island is twice as big and fully built: a cellar dug under the tavern, a home, a mine shaft down to the lava, and a crypt gate. You chase rare splices to show off.
- Always: a cozy tavern is the heart of your block island. You splice, build, show off and (later) trade around it. One world, one bag, one gem wallet.

## 2. THE WORLD: YOUR REALM
- One isometric block island per player, the REALM. Same fixed view as now; PC right-drag turning stays.
- Layers top to bottom: grass, 2 dirt, stone (a few coal and copper spots), lava near the bottom, unbreakable bedrock. Water fills a pond. Generated from a seed, the same on every device.
- Edges are fog and sea. Proposal: start 24 x 24 cells, grow with LAND (gems) up to 64 x 64. Dig 8 down, build 8 up. All numbers OWNER OPEN.
- Everything is a block column you can dig and build: terrain, paths, walls, fences, floors.
- Pillars on the realm:
  - FARM: no separate room. Plant on any dirt or rich soil on the realm.
  - LAKE: any water of at least 3 x 3 blocks is fishable. Trees grow from seeds and are chopped for wood.
  - TAVERN: a BUILDING on the realm (a door plus a front of your own blocks). Walk in and the existing tavern room loads: bar, kitchen, guests. Today's tested rules stay.
  - CELLAR: dug under the tavern; the door down opens the existing cellar room.
  - HOME (the hotel room): a building entered the same way. Your bed sets where you spawn.
  - MINE: a shaft you open by digging through the stone; it leads to the deep dig mine, a run as today.
  - CRYPT: a half-buried old gate near the lava. Dig it free; it starts crypt runs (key as today).
- KEEP OR REPLACE THE ROOMS? Recommendation: HYBRID. Farm and lakeside dissolve into the realm; tavern, cellar and home stay interiors you walk into; mine and crypt stay runs behind portals. Why: interiors reuse much tested code (guests, serving, kitchen), each interior is its own small scene (good for phone fps), runs keep their deterministic step(). Other options: (a) one fully open world = biggest scope and fps risk; (b) separate rooms as now = not the "one world" the owner asked for.

## 2a. FOUR GAMES, ONE BLEND (patterns only, never their art, names or designs)
| From | Pattern we take | Where it lives in our game |
|---|---|---|
| Travellers Rest | cozy tavern sim: brew, cook, serve, decorate, warm light | THE HEART: the tavern building, busiest place, main gem income; the tutorial builds toward it (steps 13-18) |
| Growtopia | spawn on bare blocks, punch, seeds, splice, rare-hunting | the realm start and steps 1-12; splicing feeds every pillar |
| Pixel Worlds | every activity pays gems; a rare trade money; a market later | ONE ECONOMY (section 4): gems from everything, gold rare and off until the server owns it |
| Cubic Castles | your own isometric block realm to grow, build on, open to visitors | THE WORLD (section 2): realm, land, buildings, later visits (question 6) |
When they clash: the tavern's cozy feel wins on looks and light (warm medieval palette, not bright plastic); block play wins on freedom (build anything around the tavern); the economy stays ECON-1; trading and showing off grow in solo play first (Book, showpieces, limited items), real trading after the server owns saves.

## 2b. CUBIC CASTLES LESSONS (from docs/RESEARCH-CUBIC-CASTLES.md; patterns only)
- Camera: their #1 complaint is builds and trees hiding the avatar. We MUST fade/cut away blocks between camera and avatar (risk 3) from day one.
- Start: a deed claims your realm spot in minute 1 (we: the island is yours at once, step 1). Their tutorial is called weak and the quest log is hidden: ours is the always-visible 0-100 line with 3D highlights.
- Realms: small ones are a complaint ("4-5 blocks deep"): our dig 8 / build 8 and land growth answer it. Visitors, build permissions and rented stalls come with the server (question 6).
- Interactive blocks (bumpers, music notes, dice, registers) are loved: later, tavern-flavoured interactive blocks (dice table, bell, music block, bounce barrel).
- Economy: one currency that is also sold for money + pay-first trading = scams. We keep gems earned only, and trading later is a safe two-sided trade window.
- Also good: level-up pick 1 of 3 perks (fits our skill tree), a Realm/Tavern showcase board, a self-filling recipe book (our Book), light parkour in the garden.
- Their look is bright toy plastic; ours stays warm medieval (2a clash rule).

## 3. THE 0-100 PATH (this IS the tutorial; replaces guide.json's tavern tour)
The path runs from Growtopia-style bare blocks to a Travellers Rest-style tavern: the tavern is the first big goal (40%), not a side room. One step at a time, a 0-100% bar at the top. Each step: a 3D highlight (glowing outline on the block, cell or object + a bouncing arrow) and a short line on the folded card. You can skip ahead; steps tick when the event happens. Steps 1-10 teach (~4% each), later ones are goals. Percents and gem gifts are OWNER OPEN proposals.

| # | Step | Highlight in 3D | Unlocks |
|---|------|-----------------|---------|
| 1 | Tap to walk across the grass | a cell ring | 2% |
| 2 | Punch the glowing dirt block (hold to keep hitting) | outline on the block | 4% |
| 3 | Pick up the dirt; place it back | hotbar slot, then the ghost cell | 6% |
| 4 | Punch more until a dirt seed drops | the seed on the ground | 8% |
| 5 | Plant the dirt seed on dirt | the target cell | 10% |
| 6 | Punch stone, get a stone seed | a stone block | 12% |
| 7 | Splice: put the stone seed on the young dirt plant | the plant | 15% |
| 8 | Harvest your first spliced block: clay | the ripe plant | 18% (first gems +10) |
| 9 | Splice dirt + water seed: rich soil | the pond edge | 22% |
| 10 | Splice grass + dirt: a turnip seed; plant it on rich soil | the soil | 26% |
| 11 | Splice grass + rich soil: a tree sapling; chop it for wood | the tree | 30% |
| 12 | Splice tree + stone: plank block | the hotbar | 34% |
| 13 | Build a tavern front: 6 plank blocks + a door | ghost outline of the plot | 40%, the TAVERN |
| 14 | Walk in: the empty bar and the barrel are yours | the barrel | 44% |
| 15 | Brew root ale from your turnips | the barrel | 48% |
| 16 | Load the tap, pour for the first guest (hold) | the tap stand, the guest | 52%, guests pay GEMS |
| 17 | Cook a roasted turnip, put it in the hatch | the stove | 56% |
| 18 | Set prices on the menu (register) | the register | 60% |
| 19 | Dig a 3 x 3 pond or use the lake; craft a rod; catch a fish | the water | 64%, FISHING |
| 20 | Build your home (door + 4 walls), put a bed in it | the plot | 68%, HOME + spawn |
| 21 | Buy your first pack or catalog piece with gems | the gem pill | 72%, CATALOG + PACKS |
| 22 | Decorate: hang a wall piece in the tavern | the back wall | 75% |
| 23 | Level 2: dig the cellar under the tavern (300 gems as today) | the cellar spot | 80%, CELLAR |
| 24 | Level 3: dig into stone, find the mine shaft | the shaft block | 85%, MINE + forge |
| 25 | Dig free the crypt gate by the lava; first run (key) | the gate | 92%, CRYPT |
| 26 | Buy one more strip of LAND | the realm edge | 100%: "Your realm is yours." |

Needed: NEW BLOCKS grass, water, lava, each with a seed, as STARTER seeds (not spliceOnly), so the frozen general splice pool (spliceRule.ts) does not change. NEW SPECIAL RECIPES in splice.json: dirt+stone=clay, dirt+water=rich_soil, grass+dirt=turnip, grass+rich_soil=tree sapling, tree+stone=planks, stone+lava=obsidian. Lava hurts a little and drops nothing; water is not walkable. The first plant grows in ~20 s during the tutorial (proposal; normal times stay).

## 4. ONE ECONOMY (ECON-1 kept: gems everyday, gold rare trade money, buying gold stays OFF)
| Pillar | Into the bag | Gems from | Feeds |
|---|---|---|---|
| Realm (punch) | blocks, seeds | NEW 'terrain': only blocks the realm made, never placed ones | splicing, building |
| Farm (on realm) | crops, seeds | harvest, splice | brewing, cooking |
| Lake (on realm) | fish, wood | fish, tree | dishes, planks, rods |
| Tavern | coins as gems | guests, tips | everything |
| Mine portal | ore | mine | forge, gear |
| Crypt portal | loot | runs, chests, kills | gear, crafting |

Sinks (all gems): catalog, room upgrades, cellar 300, NEW LAND strips, packs, keys, forge fees, potions, respec, gold (when on).
balance.ts changes (each gate tested): NEW source 'terrain' under maxWalletSourceShare 0.45 and the gem-drop maxSourceShare 0.4; NEW gate realmTotalGems (digging the whole start realm pays at most ~1 h of mixed play, OWNER OPEN); KEPT maxBoughtBlockGemReturn 0.2, placed blocks pay 0 (closes the place-and-break loop); seed ratios for grass/water/lava under 0.85; firstHour target re-derived (tavern opens ~minute 15-20; tutorial gifts fill the gap, OWNER OPEN); firstPackMaxMin 45 kept; NEW land price curve (proposal 24->32 for 500 gems, then 1,500 / 4,000 / 10,000, OWNER OPEN); tutorial gifts ~100 gems total replace START_GEMS 100 (OWNER OPEN).

## 5. WHAT CHANGES IN CLAUDE.md, AND THE SAVES
- Section 4: the pixel world line becomes realm cells (x, z ground, y height). Interiors keep the cell rooms.
- Section 5: add Realm { seed, size, columns }; kinds 'farm' and 'lakeside' retired (contents move to the realm); tavern, cellar, home become buildings with a door cell. New player = realm only; the tavern is built at step 13.
- BLOCK_STACK_MAX (3) becomes REALM_DIG_DEPTH and REALM_BUILD_HEIGHT (proposal 8 / 8). Indoor rooms keep 3.
- Section 7: placeIn gets 'realm' for outdoor pieces; pieces stand on top of a block column.
- Section 9: START INVENTORY 0 gems, 0 gold, empty bag (today 100 gems, 4 wood, 2 cloth, 2 turnip, 1 potato); terrain source and land sink added; createNewPlayer makes a realm, not rooms.
- Sections 10b, 10c, 10d: farm, mine entry and lakeside texts move to the realm. Sections 1 and 12 updated at the switch.
- SAVE 46 (3D save key ph3d: only; players keep everything): every save gets a generated realm; its tavern, home and cellar become buildings near spawn with the same rooms, items, guests, taps, casks; the old farm's soil, plants, blocks are copied onto a farm patch (timers continue); the lakeside becomes the pond + 8 tree spots; bag, gems, gold, xp, skills, Book, quests untouched; tutorial marked done, an optional 3-step "Realm tour" offered. Tests: 45->46 for fresh, mid and late saves; a backup before migrating.

## 6. RISKS, AND WHAT THE PROTOTYPE ANSWERS (client/voxel.html, being built now)
1. Phone fps with thousands of blocks: a 32 x 32 x 16 realm at 360 x 780 with 4x CPU throttle: 30 fps, under 150 draw calls (chunk meshes, hidden faces dropped, one texture atlas).
2. A punch must not stutter: one chunk rebuild under 8 ms.
3. Builds hide the avatar: blocks above the avatar's floor in front of it are cut away or see-through, an avatar silhouette behind walls, at the fixed angle and all 4 PC turns.
4. Tapping on tall columns: a tap picks the face hit; a punch hits that block; hold-slide moves to the next block.
5. Walking on heights: 1-block steps walkable, 2+ block the way; water and lava not walkable, lava hurts. A* stays in shared/.
6. Scope (biggest): the hybrid keeps interiors and runs as they are; only the outdoors is new. Each batch ships; the old Worlds menu stays until B4.

## 7. BUILD ORDER (each batch ships; at most 3 workers; ONLY one main.ts editor)
- B0 PROTOTYPE (now): voxel.html answers risks 1-5 with numbers. Go / no-go for B2.
- B1 RULES (shared/, serial, tests first): realm.ts (generation, columns, dig/place, height nav), grass/water/lava + seeds, special recipes, terrain + land gates, SAVE 46 migration.
- B2 REALM PLAYABLE: realm renderer from the prototype (three/realm/), punch/place/plant/splice/harvest on the realm, cutaway camera, spawn.
- B3 TUTORIAL 0-100: new guide.json schema (targets block, cell, plot, building), progress bar, 3D highlights, realm-only new game.
- B4 BUILDINGS: tavern, home and cellar doors load the interiors; farm and lake move onto the realm; old Worlds cards retired; old saves migrated and checked in a browser.
- B5 PORTALS + ECONOMY: mine shaft, crypt gate, land buying; npm run simulate passes the new gates; owner approves numbers.
- B6 POLISH + PHONE: S24 pass, sounds, juice, then live (one revertable commit).

## 8. OWNER QUESTIONS (recommended answer first)
1. Farm and lake become part of your realm; tavern, cellar and home stay rooms you walk into from it? YES (hybrid).
2. A new game starts with 0 gems and an empty bag; the tutorial gives ~100 gems on the way? YES.
3. Realm size: start 24 x 24, buy land with gems up to 64 x 64; dig 8 down, build 8 up? YES (numbers can change later).
4. Lava hurts a little; you respawn at home and lose nothing? YES.
5. Camera: fixed angle, blocks in front of you cut away; PC right-drag turning stays? YES.
6. Later, with the server: visit other players' realms and trade there? YES, after server-owned saves.
7. When block freedom and tavern coziness clash (e.g. very bright blocks): cozy looks win in shared spaces, your own builds stay free? YES.
