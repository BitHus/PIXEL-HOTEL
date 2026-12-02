# PLAN-MINE-CAVES: the mine becomes cave floors (owner decision 1 Dec)

Status: PLAN (planner 1 Dec, saved by the cloud manager). The owner decided the dig mine (full blocks in a 48 x 64 cave) becomes CAVE FLOORS. Block digging moves to the player's own block realm (docs/PLAN-REALM-B1.md). Patterns only (Stardew-like cave floors): original art, names and numbers. (OO) = owner open; section 6 holds the manager's choices.
Key finding: the dig mine's rules already turn broken "kinds on cells" into floor, so a cave floor is the SAME RULES ON A DIFFERENT MAP: open caves with breakable nodes standing on the floor, and the ladder cell is a node, so the exit cannot be reached until that rock breaks. Almost nothing in step.ts changes.

## 1. Design
LAYOUT (a depth = one floor): reuse the dig mine's ORGANIC cave generator, not the crypt one.
- New shared/src/dungeon/caveGen.ts generateCaveFloor(seed, depth): DigPlan on CAVE_COLS x CAVE_ROWS = 40 x 40. Reuses mineGen.ts rollChambers / growCaves / regions / wigglePath (export them; size parameters instead of DIG_COLS/DIG_ROWS). 3-5 chambers from mineCaves.json (entry cave = spawn), joined by OPEN tunnels 2 blocks wide.
- Not the crypt layout.ts (square rooms read as a crypt), not legacyLayout.ts (old rock mine: rectangles, 1-wide L corridors, no cave types).
- Every non-cave cell = 'bedrock' (the RIM: unbreakable, drawn low and dark); a cave floor cell is open floor ('').
- NODES = existing mineBlocks.json kinds standing ON floor cells (map.blocks 'wall', DigState.kinds = kind); they block walking like a solid prop. Never on the spawn or within 2 blocks of it, never on a tunnel cell; grid.ts floorStaysConnected keeps the floor one piece.
NODE KINDS (hits unchanged at first, 400 ms pickaxe): rock = stone (2 hits, filler, sometimes a stone: DIG_FILLER_DROP_CHANCE); clods = dirt / clay (1 hit), most of the floor. Ore = coal 3, copper 3, iron 5, mithril 8 (steel pickaxe); crystal 6, gold vein 7, diamond 12 = rare (glint, Ore sense). Optional mineBlocks.json "node": { weight, weightPerDepth } for rock and clods, read via mineBlocks.ts nodeWeights(depth).
DENSITY (config/mine.ts): CAVE_NODE_FILL 0.16 of floor + 0.01 per depth (max 0.26); ore share CAVE_ORE_SHARE 0.15 + 0.02 per depth (max 0.35); ore kinds from veinWeights(depth); each cave type's blockMix = extra nodes of that kind (Crystal Vault iron + mithril, Mushroom Grotto dirt); rares 0..DIG_RARE_MAX per floor, never in the spawn cave; 30% of nodes grow a 2-3 node clump.
THE LADDER DOWN: always hidden under one ROCK node (stone or clod; never hard, ore or rare). map.exit = that cell, DigState.ladder = cell; the cell is 'wall' until broken, so the existing exit check (standing on map.exit) only fires after the rock breaks. mineStep.ts swing() pushes {t:'ladder_found', cell}. Placement: a rock at walking distance >= CAVE_LADDER_FAR_FRAC 0.5 of the farthest floor cell (BFS on floor).
HINT: DigState.broken counts rocks + ore broken this depth; after LADDER_HINT_NODES 10 or LADDER_PITY_MS 180 s on the depth the ladder rock glints and the HUD edge arrow shows (runPortalHint -> runLadderHint, same PortalHint shape); killing every enemy of a floor also starts it.
ENEMIES: the same mineCaves.json mobs (slime, bat), none in the spawn cave or within DIG_SPAWN_CLEAR; Attack + Dodge (combat.ts) unchanged; later the B4 roster (Pebble Mite = a fake ore node, Glint Beetle).
CAVE-INS: keep, from depth 2 only. LIGHT: no timer; DIG_LIGHT_BLOCKS + Lantern skill, cave-type lights, fog memory.
SKILLS unchanged (Ore sense, Double strike, ore qty, gem chance, Careful step); Blaster's 3 x 3 breaks neighbouring rock nodes (no drops) but breaks the ladder rock normally so the event fires.
FIRST VISIT (build order 3.4): depth 1 entry cave holds >= 3 ore nodes (copper or coal) within 4 blocks of the spawn (CAVE_FIRST_ORE 3, CAVE_FIRST_ORE_RADIUS 4); depth-1 hint after 4 broken nodes (LADDER_HINT_NODES_FIRST); xp.json "rocks": { every 5, xp 1 } (new xpFor {t:'rocks'}); ore 1 per ore, rareBlock 10, mineExit 5 (the ladder counts as the exit).
LIFT (3.5): after first ARRIVING at depth 4 or 7, the mine entry offers "Start at depth 1 / 4 / 7"; "Deepest: N"; free; DIG_DEPTH_MAX stays 10.
TAVERN hooks (own slices later): 3.6 METALWORKS (coal finally used: copper tankard rack, iron chandelier, brass tap front, coal brazier, hanging iron sign, crystal display case; looks + appeal only, balance gates); 3.7 SUPPER (Mushroom Grotto 1-hit forage node cave_mushroom; slime gel; a safe return with both unlocks a dish page).

## 2. Rules (shared/)
- caveGen.ts returns DigPlan with dig.cave true and map.dig true; optional DigState cave?, ladder?, broken?, rocksXp?, DungeonMap cave? (a saved run without them stays an old dig run).
- run.ts newCaveRun(o & { depth? }); step.ts deeper() dispatches r.dig?.cave ? generateCaveFloor : generateDigMine (an old saved dig run works until it ends).
- mineStep.ts: replace DIG_COLS uses (digCellCenter, blast) with r.map.cols (digCellCenter takes the run); new ladder_found, broken counter + rocks xp, runLadderHint; digInput / digWalkTarget / hold-dig unchanged.
- bank.ts: startMine(state, seed, depth = 1) uses newCaveRun behind config MINE_CAVES (false until slice 3); finishRun sets player.mineDeepest (slice 4); retireDigRun(state, now): an OLD dig run in progress ends SAFELY on load like Rope up (sweepDrops + bankBag, status 'left', finishRun, nothing lost, toast "Your mine visit was ended; everything you carried is kept"), called from localGameAPI open before showResume. Pure + tested.
- SAVE: slices 1-3 need no bump (optional fields, old run retired on load); slice 4 bumps to the next free SAVE_VERSION (Player.mineDeepest backfill).
- OLD ROCK MINE (newMineRun, Rock, click_rock, ROCK_*, MINE_LANTERN_MS, legacyLayout mine branch): not reused (off-grid rocks, 3 kinds, no hold-dig, no skills); delete in a cleanup slice (keep DungeonRun.rocks [] and the 'rock' gem source id). generateDigMine is deleted only after retireDigRun has shipped one release.
- BALANCE: new shared/src/dungeon/caveSim.ts = seeded greedy bot (nearest node, then the ladder, real walk speed + cooldown, no fights) measuring old dig mine vs caves on the same seeds (ore/h, ore-gem drops/h, rocks/h, xp/h). Gate in balance.test: cave ore per focused hour within +-15% of the old dig baseline, wallet 'mine' share unchanged. If caves pay more, lower CAVE_ORE_SHARE first, never hits. Then update balance.ts mine lines + XP_ASSUME (xp 40% source gate and "mine from level 3" must hold); npm run simulate prints the cave line.

## 3. 3D (client/src/three/mine/)
- mineLayout.ts (pure, tested): rimCells(run, seen) (bedrock touching floor), nodeCells (kinds on floor), seenCells for old runs; cutsView not used for caves.
- mineMap3d.ts cave mode: FLOOR on every floor and node cell; RIMS low dark stone lips RIM_H 0.3, ink tops, merged per 8 x 8 chunk (room/mergeStatic.ts); NODES one InstancedMesh per kind, low irregular rocks (h 0.45-0.6, hashed yaw + scale), ore = grey rock + ore studs in mineLooks.json colours, crystals = emissive prisms; punches, crack stages and glints kept; LADDER = a dark hole with a wooden ladder top + soft light on 'ladder_found' (replaces the portal arch); hint glint + hud.arrow from runLadderHint; cave-type lights + a warm floor pool at the avatar.
- mine3d.ts: zoom about 1.0 in caves; node tap = diggableCell path; entry text "Break rocks for ore. The ladder down hides under one of them..."; HUD depth + "Deepest: N" + lift choice (slice 4); ui/infoPanel "Mine, depth N".
- Unchanged: mineMobs3d, fight buttons, tickTrail, drops. Draw calls like the crypt (<= ~66 phone). Art original, family colours.

## 4. Slices (each: npm run check exit 0)
1. RULES (shared only, MINE_CAVES false): caveGen + mineGen exports, node weights, mineStep map.cols + ladder_found + broken + runLadderHint, newCaveRun, deeper dispatch, caveSim baseline. Tests caveGen.test (same seed same floor; one piece; ladder under a non-hard rock, reachable; no node on spawn/tunnels; depth-1 3 ore within 4; ore share rises with depth over 50 seeds; no rares in the spawn cave; enemies/cave-ins away from spawn) + mineStep.test (exit only after the ladder rock; hint after N nodes / pity / all enemies dead; Blaster never eats the ladder silently).
2. 3D CAVE LOOK (client only, debug toggle starts newCaveRun): mineLayout helpers + tests, mineMap3d cave mode, ladder reveal, HUD arrow, zoom; shots docs/art-sheets/mine-caves.png, 0 console errors.
3. SWITCH ON + FIRST VISIT + BALANCE: MINE_CAVES true, xp rocks + xpFor, retireDigRun on load (+ test with a saved dig run), balance numbers from caveSim with the gates, CLAUDE.md 10c + NOTES MINE CAVES + NEWS, guide mine step text.
4. LIFT (3.5) DONE 2 Dec (SAVE 53): SAVE bump + migration test, Player.mineDeepest, startMine depth 1/4/7 when reached, entry choice in 3D.
Later: 3.6 metalworks, 3.7 supper, old rock mine + generateDigMine cleanup, mine mobs M6.
MUST NOT CHANGE: crypt generation/step/combat numbers, the mine death rule (carried out, half of each ore lost), Rope up, run bag slots, ground-drop magnet, skill node ids, ledger reason mine_bank, DUNGEON_TICK_MS, the crypt 3D.

## 5. Risks
R1 income drift (caveSim gate); R2 old dig run in progress (retire on load); R3 a missed DIG_COLS use breaks digging on 40 wide (tests on 40 x 40); R4 nodes blocking walking (connectivity + no nodes on tunnels; digWalkTarget behind others); R5 stone 2 hits x 400 ms may feel slow with ~40 rocks; R6 ladder deterministic vs chance per rock; R7 cave-ins; R8 SAVE number clash with the claw: take the next free number at merge time.

## 6. Manager decisions (1 Dec; owner: "do what is best for the whole game"; owner may overrule)
R1 band = old dig mine +-15%. R2 retire on load (nothing lost). R5 keep stone 2 hits for slice 1, then measure with caveSim and the tester; clods 1 hit. R6 deterministic ladder + hint (testable, save-stable). R7 keep cave-ins from depth 2. Lift free; veterans' backfill: mineDeepest 4 when mineVisits >= 10, else 1. Names: forage node "cave mushroom", dishes "cave mushroom stew" and "slime pudding" (placeholders until the menu writer).
</content>
</invoke>
