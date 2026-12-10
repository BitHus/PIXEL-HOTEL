# PLAN: YOUR PLATE (own land = building and farming; owner 9 Dec). Proposal, not built.

Based on the 9 Dec planner (L5 realm rework + L1 baseplate + farm to land). Numbers are proposals.

## The land
One flat studded plate of your own, floating in a soft sky: no hills, underground, lava or wild trees. Two jobs: BUILD and FARM.
Generator 3 ("plate"): y 0 never breaks, build y 1..16, same codec / walk / reach / place / punch / plants / water / undo.
Tavern front on the north edge. Start 24 x 24, grows in rings of 8 to 64 (renown + gem fee). Caps 120 crops + 60 seed trees.

## Rules
Food crops need a soil block you place; seed trees grow on the plate or any block. Ponds = a basin you build, then pour water.
Splicing, grow times and the legendary road as built.
BREAK DROPS AND PRECIOUS BLOCKS: the owner's 9 Dec rules win (random drops with gems, ultra rare / legendary cannot be picked up
and are mostly lost; see docs/PLAN-LEGENDARY-SPLICE.md and the build notes). The planner's older lines on this are void.

## Moving (SAVE bump, nothing lost)
Placed blocks go back to the bag, plants move to the plate with their timers, farm room moves too, a moving crate holds overflow,
a "Moving day" card lists it, the old realm is kept one version. Pure migration with a fast-check item-count test.

## Start / later
New player: tavern front, 3 x 3 dirt bed with turnips, one ripe dirt tree, starter crate, signpost.
Day 2: ripe trees, first free growth ring, a builder's card (decor rewards). Day 20: legendary block on a plinth, bigger plate.
Visits later: read-only, door setting, one heart per visitor per day, max 8 visitors.

## Budgets
120 draw calls / 90k tris. Main risk: seed trees (80 plants of 12 kinds = 197 calls today); merge them in slice 4.

## Slices
STATUS 10 Dec: S1, S2, S4 BUILT (flag off, trial ?plate=1); S3 next. S4: seed trees on the plate (y 0) or any block, food crops need a placed
soil block, nothing grows in the tavern footprint, a built basin holds poured water, caps REALM_PLATE_CROP_CAP 120 + REALM_PLATE_SEED_TREE_CAP 60
(plate only, OWNER OPEN); client PlantBatch merges still plants: full plate (180 plants, every kind) 58-66 calls / 64-69k tris (was 215-227).
S1 plate generator (M, shared, flag off) -> S2 plate look (M) -> S4 farm + tree budget (M) -> S3 migration (M) -> S5 growth + show (S-M) -> S6 visits (L).

## Owner questions (recommendation)
1. Old builds back to the bag (yes). 2. Farm upgrade gold becomes the first free growth ring (yes). 3. No digging (yes).
4. Wild things (forage, finds, landmarks, critters): park for now (yes). 5. Growth in square rings first (yes).
