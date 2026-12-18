# PLAN: A BARE LAND AND A SPLICE TREE (17 Dec 2026, proposal)

Owner, 17 Dec: "I liked that block world better, more empty, like Growtopia, Pixel Worlds and Minecraft: you start with 10 or 20 blocks
and make hundreds of blocks out of them." Packs may hold fewer splice blocks but stay a big pack. The current block seed look stays.
Rare things must look rare. Patterns only from the five games, never names or art.

Read against the code of main, 17 Dec (docs only, nothing run). Every number is a proposal for the manager.
No new web research: RESEARCH-SEEDS-16DEC, PLAN-LEGENDARY-SPLICE section 1 and STUDY-GROWTOPIA / PIXEL-WORLDS already cover the pattern
(always two seeds, low tiers multiply, depth = rarity, the middle of the tree is the market).

## 0. What exists today (checked)

- 80 block types in shared/data/blocks.json. 10 are `basic` (multiply, grow 30-45 s): dirt clay thatch planks stone brick + sandstone
  hay_bale wicker rich_soil. 37 hand-made block recipes in splice.json (78 recipes in all); the legendary road (Hearthstar, Moonwell) is built.
- THE TREE IS FLAT. Almost every block is depth 0 or 1; four are depth 2-3. 25 blocks are simply bought in the catalog. The general hash
  rule (spliceRule.ts) makes every pair "work", which gives width but no road (same finding as PLAN-LEGENDARY-SPLICE 2).
- LOOKS ARE ALREADY DATA. client/src/three/blocks/blockLooks.ts: a look = pattern (54 painters in blockTextures.ts) + overlay (6) +
  palette colours + glow / opacity / shine + a rarity effect from the rank. A block without a line gets a look from its name. Blocks
  with the same look share one texture and one instanced mesh. Icons are baked from the real mesh by a dev tool (blockIconBake.ts).
- SEEDS ARE ALREADY DATA. fx/seedLooks.json: one pip, two colours, one of 13 patterns, one of 6 tree silhouettes; the grown tree shows
  three copies of the real block. This is the look the owner likes.
- THE LAND. New saves get generator 2 (a designed 96 x 96 island: hills, lake, river, regions, sites, paths, groves). naturalLand.ts
  already strips the built scenery on arrival and granite.ts adds veins as an ordinary diff (BV1a). Generator 1 (frozen, golden test)
  is the early simple land: bedrock, stone, 2 dirt, grass, low hills, lava pockets. Generator 3 is the flat plate (built, flag off).
  Forage, landmarks, lantern hunt, natural water and regions all return nothing unless gen is 2.
- ROADMAP BV1 (owner 16 Dec) already says: bare natural land, veins away from the spawn, collect seeds, cross them, packs as a second
  source, keep existing worlds, splice results, pack odds and ownership. BV1a-d are partly built. This plan is BV1 made big.

Four hard facts that shape the design:
1. FROZEN PAIRS. Adding a seed to the general rule's pool moves old results (RL1 warning, golden test in spliceRule.test.ts). So every
   new block is `specialOnly` (out of the pool) and no recipe is ever written for a pair of two OLD seeds.
2. OLD CLIENTS DESTROY WHAT THEY DO NOT KNOW. saveRepair.ts drops unknown block ids and unknown plants, and resets a realm it cannot
   read; terrain.ts throws on an unknown generator. A stale phone build that loads a newer cloud save and saves again loses things.
   The only guard that exists is SAVE_VERSION (client and server both answer too_new).
3. A LAND HOLDS AT MOST 255 KINDS (Uint8 cells, palette append-only, stairs and roofs take 4 kinds each; grid.ts throws
   'realm palette full'). Fine at 80 blocks, a real limit at 300.
4. SEED LOOK TEST: no two seeds may share pattern + base colour. 13 patterns x 32 colours = 416 places; about 135 are taken.

## 1. THE BARE LAND

### 1.1 What it is
A new generator 4, "the field": the gen 1 recipe made flatter and emptier, with strata that ARE the base block set.
- 64 x 64 footprint, start window 40 (manager number). Completely flat within 12 of the door, at most +1 at the far edges.
- Layers: y 0 bedrock. y 1-2 deep stone with lava pockets (never within 12 of the door). y 3-5 stone with three kinds of seam:
  granite (rose, exists), chalk (pale, new), flint nodules (dark, new). y 6-7 dirt, with a clay lens and a sand ring by the pond.
  y 8 grass.
- ONE pond of at least 16 surface cells (so bare casts and pond bait both work, MI-12), FOUR wild trees (wood), the tavern front and
  garden door where they are today. Nothing else: no hills, river, regions, sites, paths, groves, forage, finds, landmarks, critters.
- The land is the starter pack: dirt, stone, granite, chalk, flint, sand, clay, wood. With thatch, planks and brick (existing first
  recipes) that is the "10 to 20 blocks" the owner means. No starter crate. The BV1b rule (the first dirt and stone seed within five
  wild breaks) is extended to gen 4, and each seam kind gets the same first-find rule.

### 1.2 What goes, what stays
GOES (on the field only, mostly for free because those systems already ask `gen === 2`): hills, river and lake, regions and their
ground kinds, sites, paths, shaft house, groves, forage, daily finds, landmarks, lantern hunt, folk and critters.
STAYS (same code): codec, place / punch / undo, plants and splicing, placed water and the bucket, pond fishing, trees and saplings,
walk / jump / stairs, tools, drops, REALM_PLANT_CAP 120, the sky clock, the garden door.
Not touched: the tavern, hotel, square, park, mine, crypt.

### 1.3 Existing players: nothing moves, nothing is lost
No migration of builds. The island stays byte for byte.
- `GameState.realm` stays the ACTIVE land. A new optional field `landKept` holds the PARKED land (same RealmState shape).
- A returning player gets one card, in the style of the kitchen offer: "Keep my island" (nothing changes) / "Try the bare field"
  (the island is parked, a fresh field becomes active). The Travel sheet then shows a small "Other land" row to swap, any time.
- A swap is one pure function (two fields trade places; drops on the ground fly to the bag first). Plant timers are absolute times,
  so parked plants keep growing at no cost.
- One economy rule: REALM_PLANT_CAP counts both lands together, so a second land is room to build, never a second farm.
- New saves start on the field and never see the island.
Why not "move everything to the new land" (the PLAN-LAND-PLATE S3 idea): it needs a moving crate, plant re-homing and an item-count
proof, and the owner's own save is an old island. Parking is loss-free by construction and about a tenth of the work.

### 1.4 Save and server
- Gen 4 and `landKept` need SAVE 57 (identity migration): without the bump an old build resets a gen 4 realm it cannot read. Server
  first (tools/deploy.sh), as for every bump.
- The land is not online, so no protocol change. Land visits (O9) later read the active land only.
- Gen 4 gets its own golden-hash test like gen 1; once shipped it is frozen (saved lands are diffs against it).

## 2. THE SPLICE TREE: 16 BASES TO ABOUT 310 BLOCKS

### 2.1 The idea: MATERIAL x WORK (+ DYE, + SHAPE), always two seeds
Hundreds of hand-made recipes cannot be learned or drawn. Minecraft's answer is the one to borrow: a small set of materials and a
small set of TREATMENTS that mean the same thing on every material (stone, stone bricks, mossy stone bricks, polished granite).
Growtopia's answer for learning is "one seed on another". Together:

    MATERIAL seed + WORK seed  ->  the worked material        (stone + mortar = stone bricks)
    worked seed   + another WORK seed -> second work          (stone bricks + lichen = mossy stone bricks)
    dyeable seed  + PIGMENT seed -> the coloured one          (plaster + madder = red plaster)
    pigment + pigment -> the mixed pigment                    (madder + weld = orange)
    material + FORM seed -> the shape                         (granite + tread = granite stairs)
    two finished things -> a SPECIAL (hand-made, as today)    (the toys, lanterns, the legendary road)

The player learns about 12 verbs, not 300 recipes. Each verb is a real block of its own that you find or make.

### 2.2 The four lists (final ids fixed per slice; names are original)
BASES, tier 0 (16): dirt, stone, granite, clay, planks, thatch, brick, sandstone, hay_bale, wicker, rich_soil (all exist) + sand,
chalk, flint (slice 1) + slate, peat (later). All common and `basic` (they multiply). Found in the field and in the Block Seeds Pack.

MATERIALS, about 44 in six families. Existing ids are reused, never duplicated:
- soil: dirt, rich_soil, clay, sand, peat, pale_gravel
- stone: stone, granite, sandstone, chalk, flint, slate, basalt, marble, quartz, obsidian, cobblestone
- wood: planks, birch_planks, oak_log, thatch, hay_bale, wicker, bog oak, driftwood
- made: brick, terracotta, limewash (plaster), glass, roof_tiles, copper_plate, iron plate, bronze
- nature: hedge_block, moss_block, snow_block, flower_bed, reed, ice
- cloth: woven_rug, banner_block, canvas, felt

WORKS, 10. Each is a seed + a look transform that changes more than colour:
| Work | Agent block (new id) | Agent comes from | Look transform (code) | Rank floor |
| --- | --- | --- | --- | --- |
| bricks | mortar | sand + chalk | pattern -> brick / ashlar courses in the material's ramp, pale joints | keeps |
| polished | grit | sand + flint | pattern -> large tile, shine 0.6, lighter top | keeps |
| mossy | lichen | chalk + dirt, also a wild find | overlay moss, green top edge | keeps |
| tiles | (slice 2) | | small squares / mosaic, two tones of the ramp | keeps |
| carved | (slice 2) | | relief band or rune pattern, darker recess | rare |
| weathered | (slice 2) | | cracks overlay, chipped corners (bevel off on two edges) | keeps |
| chequer | a second POLISHED material | | two-material check: marble + obsidian, chalk + slate | rare |
| frosted | rime (rare seed) | | frost overlay, white top, shine | rare |
| ember | cinder (ultra seed, by lava) | | glowing cracks: emissive mask on the joint colour, a real light | ultra rare |
| gilded | gilt (ultra seed, deep vein) | | gold trim on the edges, twinkle | ultra rare |

PIGMENTS, 8: red, yellow, blue found (plants on the field / seed stall), white = chalk, black = soot; orange, green, purple are
mixed from two pigments (colour mixing as a splice: new x new, free to define). Dyeable materials only: plaster, painted planks, roof
tiles, cloth, glazed brick (glass already has its 8).

FORMS, 3 (slice 4): tread -> stairs, ledge -> slab, stake -> post / fence. They reuse the `shape` field and shapeGeo / stairGeo.

### 2.3 Counts and ranks
| Layer | New blocks | Running total |
| --- | --- | --- |
| today | | 80 |
| S1 stone works (bases, 3 agents, bricks / polished / mossy) | 24 | 104 |
| S2 wood + made + tiles / carved / weathered | about 40 | 145 |
| S3 pigments and dyed families | about 45 | 190 |
| S4 shapes on about 17 materials | about 50 | 240 |
| S5 rare works: chequer, frosted, ember, gilded | about 50 | 290 |
| S6 new specials and a deeper legendary step | about 20 | 310 |

RANK = DEPTH, like Growtopia's rarity sum, but simple: rank = the higher of the material's rank and the work's rank floor; a second
work on top lifts a common to rare. Tier 0-2 common, tier 3 rare, the three rare works rare / ultra rare, legendary only by the road.
Grow times follow the rank as built (2 min / 20 min / 3 h / 12 h; basics 30-45 s). SCARCITY comes from the agent: only bases multiply;
rime, cinder and gilt seeds do not, so every gilded block cost one gilt seed. Rare is rare by supply, not by a drop roll.

### 2.4 Why it will not feel like recolour filler
1. TWO-CHANNEL RULE. A new block must differ from every block of the same material AND of the same work in at least two of: pattern
   geometry, top face, relief or trim or glow, shape. Hue alone is allowed only in the dyed families, where the colour is the point,
   and those are capped at about 15% of the list.
2. EVERY MATERIAL HAS A SIGNATURE that survives every work: its ramp, its grain scale (course height, speckle size) and its top.
   Granite bricks read as granite first, bricks second.
3. AN ALLOW-LIST, NOT A FULL GRID. 44 x 10 is 440 cells; only cells that make a believable thing exist (no polished chalk, no mossy
   glass). The empty cells are what makes the full ones feel chosen.
4. RARE LOOKS RARE BY CONSTRUCTION. Common = matte. Rare = sheen + a trim or relief. Ultra rare = an emissive mask or twinkle and a
   real light for ember. Legendary keeps its own painters. The rank effect in BlockLook already exists; the works add the trim.
5. A MACHINE CHECK, in Node: no two ids share a look key; two looks with the same pattern + overlay differ by a set palette distance
   in base or detail. And a HUMAN CHECK per slice: one baked contact sheet of the whole wave next to the 80 old blocks, artist + critic
   before merge (owner rule: art quality first).

### 2.5 Making the looks cheaply
- blockLooks.ts gains `derivedLook(material look, work, pigment)`: a pure data -> data transform, tested in Node. Slice 1 needs NO new
  painter: bricks = the existing brick / ashlar pattern, polished = tile + shine, mossy = the moss overlay.
- A new MATERIAL costs one line in blockLooks.json. A new WORK costs one transform and at most one painter or overlay. After that
  every allow-listed cell costs nothing.
- Seeds: `derivedSeedLook`: pip pattern by WORK (bricks -> 'bricks', polished -> 'diamonds', mossy -> 'spots'), colours from the
  material, tree silhouette by material family. Same pip, same trees, so it is the look the owner likes. The seed test relaxes from
  "pattern + base colour" to "pattern + both colours + tree", and 4 seed patterns are added in S2 (fact 4).
- Icons: one run of the existing block icon bake per slice (e2e/tools/block-icon-bake.mjs), no hand drawing.

### 2.6 Data format
blocks.json stays the hand-written list of 80 and is not reordered. New file shared/data/blockFamilies.json:

    {
      "materials": { "granite": { "family": "stone", "rank": "common", "hardness": 5, "value": 5 }, ... },
      "works":     { "bricks": { "agent": "mortar", "name": "{M} bricks", "rankFloor": "common", "hardness": 1, "value": 2 }, ... },
      "pigments":  { "red": { "agent": "madder", "name": "Red {M}" }, ... },
      "forms":     { "stairs": { "agent": "tread", "name": "{M} stairs", "shape": "stairs" }, ... },
      "cells": [
        { "id": "stone_bricks",        "m": "stone",        "w": "bricks" },
        { "id": "mossy_stone_bricks",  "m": "stone_bricks", "w": "mossy" },
        { "id": "mossy_stone",         "m": "stone",        "w": "mossy", "existing": true }
      ]
    }

- shared/src/blockFamilies.ts (pure) expands the cells into BlockType rows (appended after the 80, order = file order) and into
  SpliceRecipe rows (material seed + agent seed -> cell seed) that join the SPECIAL map, so spliceResult needs no change.
- Every expanded block is `spliceOnly` + `specialOnly`: out of the general pool, out of packs unless `inPack`.
- An `existing` cell only places an old id in the Book grid. It keeps its old recipe and gets no second, cheaper route.
- A pair with a new seed and no recipe still goes to the general rule ("any two seeds make something" stays true).

THREE LOCK FILES, each with a test, written once from main before slice 1:
- blockIds.lock.json: every id ever shipped with its rank and seed id; a test fails when one disappears or changes. This is also
  the registry the server uses when it owns items (EC1) and trading starts.
- splice.lock.json: the result of all current pairs (about 3,100). The test proves no old pair ever changes. This is the RL1 promise.
- gen4.lock: the golden hash of the field.

### 2.7 Discovery and the Book
- First time is found by play, as today: the splice dialog shows rank and grow time, the clue ladder stays (category after 1 try,
  silhouette after 2).
- NEW: LEARN THE VERB. After the first block of a work is harvested, the Book opens that work's RULE CARD: "Mortar makes bricks of
  stone (done), granite ?, sandstone ?, chalk ?". Names of undiscovered cells stay "???", but the player now knows what to try.
  This is the fix for what Growtopia leaves to a wiki.
- A new Book tab "Block works": one grid per family (rows = materials, columns = works). A known cell pins both parents (the D21
  pin exists). Its own completion steps, so the percentages of the old tabs, and rewards already paid, never move.
- Completion rewards are decor and titles per finished row or column. No gems (block seeds pay none; LR1 stays as it is).

### 2.8 Packs
- Random Blocks keeps its price, its rolls and its rank odds. The pool goes from 33 to about 45: all bases, the work agents, the
  found pigments and the showpiece specials. Worked blocks (cells) are NOT in it: the tree is the way to them. Fewer splice blocks,
  a bigger pack. The card shows every item and its chance (BV1c exists).
- Block Seeds: bases + the three slice 1 agents' parents (sand, chalk, flint). Rare agents (rime, cinder, gilt) never come from a pack.
- Per-item chances inside a rank change when the pool grows. The card shows the new numbers; no timers, no limited offers.

### 2.9 Save, server, old clients
- EVERY CONTENT WAVE BUMPS SAVE_VERSION (identity migration, a test that old saves load unchanged). It is the only way an old build
  refuses a newer save instead of dropping the new blocks (fact 2). Server first, as always. Slice 1 and the field share SAVE 57.
- The server imports shared/, so it knows new ids after its deploy; gifts check "common, not bound" against the same data.
- Room visits: a visitor on an old build may meet an unknown block id. Check that the visit view draws a plain cube for it and
  never throws (to verify in code; not read for this plan).
- No change to the GameState shape for the tree itself: blocks are bag materials, discoveries are recorded as today.
- PALETTE (fact 3), slice 4 at the latest: compact unused palette entries on load (keep the base and every `t:` kind, granite.ts
  relies on those), and turn 'realm palette full' into a spoken refusal ("This land already holds 250 kinds of block").
- Balance: every new `basic` seed goes through the K2 gate (maxBasicSeedRatio) and the closed-loop test; `npm run simulate` and
  `simulate:legendary` are recorded per slice. The pair loops in balance.test.ts grow with the square of the seed count: time it.
- Performance: looks are shared per key, but the realm chunk mesher has a fixed list of painted atlas rows (realmMeshCore.ts
  PAINTED). Check how placed blocks reach the atlas before 300 looks land on one screen (not read in depth).

## 3. BUILD SLICES, IN ORDER

Two lanes with no shared files, except the one SAVE bump (lane A owns it).

### S1 (lane A, one batch): THE FIRST BRANCHES, 24 blocks
BUILT 17 Dec on feat/splice-s1 (SAVE 58, not 57: 57 shipped first as the old-client guard). Data shared/data/blockFamilies.json, expander
shared/src/blockFamilies.ts, locks shared/data/locks/ (tools/write-locks.ts), looks blockLooks.ts derivedLook + seedLooks.ts derivedSeedRow,
rule card in the Book Splice tab, terrain finds config REALM_TERRAIN_SEEDS, icons baked, sheet docs/art-sheets/splice-tree-s1-blocks.png. Open: artist + critic look at the sheet, a play check in a browser (NOTES SPLICE TREE S1).
Machinery: blockFamilies.json + expander + tests; the three lock files; derivedLook + derivedSeedLook; rule card line in the existing
Book Splice tab (the grid tab is S2); icon bake; packs pool flags; SAVE 57; NEWS, NOTES, BRIEF, ROADMAP BV1.
Sources on TODAY's islands, so it ships before the field: terrain stone has a small chance of a chalk or flint seed, terrain sand of
a sand seed (config table beside REALM_BLOCK_DROPS; the kinds keep their old block drop), plus the Block Seeds Pack.

| # | id | Name | Made from | Rank | Look |
| --- | --- | --- | --- | --- | --- |
| 1 | sand | Sand | found, pack | common, basic | soil pattern, sand / tan, soft ripple top |
| 2 | chalk | Chalk | found, pack | common, basic | stone pattern, white / cream, bands overlay |
| 3 | flint | Flint | found, pack | common, basic | cobble pattern, ink / slate, shine 0.5 |
| 4 | mortar | Mortar | sand + chalk | common | plain, cream, speckle |
| 5 | grit | Grit | sand + flint | common | gravel pattern, slate / sand |
| 6 | lichen | Lichen rock | chalk + dirt | common | stone pattern, moss overlay, lime top |
| 7 | stone_bricks | Stone bricks | stone + mortar | common | derived: bricks |
| 8 | granite_bricks | Granite bricks | granite + mortar | common | derived |
| 9 | sandstone_bricks | Sandstone bricks | sandstone + mortar | common | derived |
| 10 | chalk_bricks | Chalk bricks | chalk + mortar | common | derived |
| 11 | flint_wall | Knapped flint | flint + mortar | common | derived (cobble in pale joints) |
| 12 | marble_bricks | Marble bricks | marble + mortar | rare | derived, veins kept |
| 13 | polished_stone | Polished stone | stone + grit | common | derived: polished |
| 14 | polished_granite | Polished granite | granite + grit | common | derived |
| 15 | polished_sandstone | Polished sandstone | sandstone + grit | common | derived |
| 16 | polished_flint | Black flint | flint + grit | common | derived, shine 0.8 |
| 17 | polished_marble | Polished marble | marble + grit | rare | derived, shine 0.9, sheen |
| 18 | mossy_granite | Mossy granite | granite + lichen | common | derived: mossy |
| 19 | mossy_sandstone | Mossy sandstone | sandstone + lichen | common | derived |
| 20 | mossy_chalk | Mossy chalk | chalk + lichen | common | derived |
| 21 | mossy_stone_bricks | Mossy stone bricks | stone_bricks + lichen | rare | derived twice |
| 22 | mossy_granite_bricks | Mossy granite bricks | granite_bricks + lichen | rare | derived twice |
| 23 | granite_tiles | Granite tiles | granite_bricks + grit | rare | derived twice, small squares |
| 24 | chalk_tiles | Chalk tiles | chalk_bricks + grit | rare | derived twice |

Existing cell shown in the grid only: mossy_stone (stone + dirt, as today). Every pair above holds at least one new seed, so no old
pair changes. Depth reached: 3 (sand -> mortar -> stone bricks -> mossy stone bricks), from a tree that was depth 1.
Done when: tests + typecheck green, both lock tests green, a contact sheet of the 24 beside the old stone blocks is approved, one
fresh save and one veteran save each make stone bricks from found seeds and place, break and pick them up on land and in a room.

### L1 (lane B, same or next batch): THE FIELD
Generator 4 + golden test, first-find rule for the seams, the choice card, `landKept` + swap + the shared plant cap, Travel row,
guide check (the land chapter of guideV2 must still point at real things on a field; TUTORIAL rule). New saves start on the field.

### S2: wood and made materials, three more works (tiles, carved, weathered), the "Block works" Book tab with rule cards, 4 seed patterns.
BUILT 18 Dec on feat/splice-s2 (SAVE 59), 39 blocks: bases kaolin (wild clay) and bog oak (wild dirt), made material terracotta (clay +
kaolin), agents glaze (kaolin + sand) = tiles, whetstone (kaolin + flint) = carved (rare floor), rock salt (kaolin + chalk) = weathered;
33 cells on planks, birch, oak log, bog oak, stone, granite, sandstone, chalk, marble, terracotta, brick, roof tiles, copper, kaolin and
S1 / S2 cells. Every recipe holds an S2 seed (S1 pairs are locked). The old works on OLD materials (planks + grit ...) are locked pairs,
so they stay out. Details NOTES SPLICE TREE S2.
### S3: pigments and the dyed families (colour mixing).
BUILT 18 Dec on feat/splice-s3 (SAVE 62), 40 blocks: found pigments madder (red), weld (yellow), woad (blue) = basic, wild grass (one roll
0.02 / 0.015 / 0.015) + both block packs; mixed (spliceOnly, in no pack) marigold = madder + weld, sap green = weld + woad, mulberry =
madder + woad, gall ink (black) = a secondary + the primary it lacks (3 recipes). Seven pigment works (`dye`) on five materials: mortar
(plaster), planks, woven rug, roof tiles (no red on these two, they are red already), porcelain (rare: a second work); 33 cells. WHITE is
the undyed material (chalk pairs with old materials are locked, so no white pigment). Details NOTES SPLICE TREE S3.
### S4: forms (stairs, slab, post) + palette compaction and the spoken refusal.
### S5: the rare works (chequer, frosted, ember, gilded) with their scarce agents: the part that must look and be rare.
BUILT 19 Dec on feat/splice-19dec (SAVE 66), 23 blocks, chequer NOT built: chequer = polished + a second polished material, and every pair of
two S1-S4 seeds is locked (splice.lock.json), so it needs a new agent seed (owner pick). Agents are FOUND only (no recipe, never multiply,
no pack, WILD_SEEDS): rime (rare) on wild stone / granite with air above, cinder ('Live cinder', ultra rare; cinder_block was taken) beside
lava, gilt (ultra rare) at y <= 2, on the same one terrain roll after REALM_TERRAIN_SEEDS (config REALM_AGENT_FINDS). Work 'frosted' makes
'rimed_*' (frosted_stone is a BIG-LAND-4 wild find): stone, granite, slate, chalk, marble, glass, stone bricks; ember: stone, granite, slate,
flint, brick, stone bricks; gilded: marble, granite, porcelain, obsidian, slate, bog oak, terracotta. Ember and gilded get minHardness 7 (the
old ultra rare range). Book grid family 'rare' (Rare works). Details NOTES SPLICE TREE S5.
### S6: new specials on top of worked blocks and one deeper legendary step (RL1: never cheaper than Hearthstar and Moonwell).
Each of S2-S6 is one batch, one SAVE bump, one contact sheet.

## 4. OPEN QUESTIONS (at most three)
1. THE LAND: is the bare field what you meant by "that block world" (flat grass, dirt and stone below, one pond, four trees, nothing
   else), and may your island stay beside it as a second land you can swap to? Recommendation: yes to both.
2. SHAPES: stairs, slabs and posts by splicing with a form seed (about 50 more blocks, one verb for everything), or one chisel tool
   that turns any block into its shapes (no new blocks, a smaller bag, but a bigger change in the code)? Recommendation: splice.
3. THE PACK: Random Blocks stays the same size and price with about 45 possible things (bases, work seeds, showpieces), and worked
   blocks come only from splicing. Is that the "fewer splice blocks, still a big pack" you meant? Recommendation: yes.
