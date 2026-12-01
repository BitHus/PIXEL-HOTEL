# PLAN B1: THE BLOCK REALM ON THE SAVE (technical planner, 1 Dec 2026)

Sources: CLAUDE.md 3/5/9/SAVING; docs/PLAN-BLOCKS-CUBIC.md B1; docs/PLAN-ONE-WORLD.md; docs/RESEARCH-BLOCK-FEEL.md; docs/OWNER-DECISIONS.md (Q52 yes, Q53 keep room blocks max 3 for now, 56-59).
Folded in: B4 fade ships with B2 (the prototype cut-away tube comes along in B1); automatic ledge stop, no sneak; auto-hop off 300 ms after a place; start 24 x 24, 16 up, 8 down; Quick break setting; block digging leaves the dig mine (the mine becomes cave floors, PLAN-MINE-CAVES). B1 does not touch the mine.

Break times already fit: a break takes hardness x BLOCK_HIT_COOLDOWN_MS (250 ms): dirt (1) 0.25 s, stone (4) 1.0 s, brick (5) 1.25 s, only ultra-rare obsidian/cinder (8) 2 s. Reuse hardness + cooldown; Quick break = ceil(hardness / 2) hits, a flag into the rule (a setting, never paid).

## 1. Data model
- Coordinates in blocks: x, z ground, y up. y 0 = bedrock (never breaks). y 1..8 dig zone (stone, 2 dirt, grass top at y 8). Base stand level 9; build up to y 24 (16 up): REALM_H = 25. Hills at most +2 inside the build space.
- Terrain is defined over the MAX 64 x 64 footprint in absolute coordinates; the playable area is a centred window `size` (24 at start). Growing land only widens the window: terrain already seen never changes.
- Chunks: 16 x 16 columns over the full height (16 x 25 x 16), mesher CHUNK = 16.
- Cell kinds: a palette per realm, index 0 = air. Realm-only kinds: `bedrock` (never breaks), `lava` (not solid, never stood in, can be filled), `grass` (dirt with a grass top, hardness 1, breaks as dirt, may drop dirt_seed). Every other entry is a blocks.json id: placed = "<id>", stairs "<id>@<0-3>", terrain "t:dirt", "t:stone". The origin stays visible forever, so a later 'terrain' gem source can never pay for placed blocks; breaking terrain dirt and putting it back stores "dirt".
- GameState.realm: RealmState { gen: 1, seed, size, palette: string[] (append-only), chunks: Record<"cx,cz", string> (DIFF vs the seeded base, RLE; absent = untouched), plants: Record<"x,y,z" of host, Plant> (room.ts Plant), cracks: Record<string, { hits, hitAt }> (pruned after BLOCK_HEAL_MS), drops: RealmDrop[] (RoomDrop + lvl), spawn: {x,y,z} | null }. `gen` versions the generator (gen-1 saves keep gen-1 code).
- Codec: chunk = runs of "same as base" and palette indices as a short string; decoded at load into RealmGrid { w, h, d, cells: Uint8Array, kinds flags } (an API cache, never saved); only a changed chunk is re-encoded.
- Size: lightly edited chunk 0.2-2 KB; start realm max 4 chunks; worst case 64 x 64 fully changed about 200 KB; plants cap REALM_PLANT_CAP 120 (~7 KB); drops ROOM_DROP_CAP 40 (~6 KB). Cloud cap 1 MB (PB_SAVE_MAX_BYTES): a test keeps a fully churned 64 x 64 realm under 300 KB.
- SAVE migration (next number after the current; plan written at 50 -> 51): every save gets realm = newRealm(seedFrom(player.id, player.name), REALM_START_SIZE) (pure string hash, no rng), empty chunks/plants/cracks/drops, spawn null (findSpawn on first entry). Rooms, bag, wallet untouched. createNewPlayer gets the seed from rng/config. saveRepair: a damaged realm resets to a fresh one with the same seed (counted in dropped).

## 2. Pure rules: shared/src/realm/ (each file + .test.ts, exported via shared/src/index.ts)
- grid.ts: RealmGrid, REALM_H, REALM_MAX, cellAt, setCell, isSolid, isLava, inside (active window), topSolid, kindOf. Replaces the prototype Realm class.
- terrain.ts (from voxel/world.ts): baseCell(gen, seed, x, y, z) pure per cell (no stored base); heightMap, rngOf, hash2, noise, makeBaseChunk, findSpawn, nearLava. Lava: a few deep pockets + at most one small surface pool away from spawn.
- codec.ts: encodeChunk(g, cx, cz, base), decodeRealm(state.realm), paletteIndex(realm, kind) (appends).
- walk.ts (voxel move.ts + path.ts moved): standable, steps, findPath (heap), MAX_DROP 3, hop 1, fits, levelAt, moveStep, settle, standCell, bodyColumns, bodyCells. New moveStep opts: ledgeStop (refuse a drop of 2+ while the stick push < REALM_LEDGE_PUSH 0.4), noHop (client sets it REALM_HOP_PAUSE_MS 300 after a place). Stick maths stays in client three/core/moveMode.ts.
- reach.ts: REALM_REACH { side 3, up 2, down 2 } (research: try side 4); inRealmReach(feet, cell, bonus) (Long arms via blockReachOf).
- target.ts (voxel target.ts + actions.ts): Face { x, y, z, n }, placeCellOf(face), intentOf(feet, face, tool), pickTarget (the ONE target for the Action button).
- place.ts: realmPlaceProblem -> outside | too_high (y > 24) | taken | avatar | empty | reach | stairs; placeIn ignored in the realm. placeRealmBlock(...) ledger 'block_place', note realm@x,y,z.
- punch.ts: hitRealmBlock(state, g, cell, at, lastHitAt, rng, body, { quick }); bedrock/lava 'no_block', plant host 'planted'; cooldown blockHitCooldownOf; cracks shaped like BlockCell (hitsNow/crackStage reuse); last hit rolls blockDrops (gems 0 for terrain AND placed, K2); ledger 'block_break' (quests as today); drops pop as realm drops. realmHardness(kind, quick).
- plants.ts: realmPlantProblem (solid non-stair host with air above; food seeds need dirt/grass/rich_soil (soilHost, grass counts); lava, bedrock, REALM_PLANT_CAP refused); plantRealmSeed, spliceRealmSeed, hitRealmPlant reuse farm.ts pure parts (harvestPlant, isRipe, readyInMs, growMsScaled, seedGrowMs, spliceGrowMs, recipeFor, grantXp). Pull harvestToState(state, plant, roll, at, where) out of farm.ts first; room hitPlant keeps exact behaviour and tests.
- drops.ts: RealmDrop = RoomDrop & { lvl }; x, y = (b + 0.5) * BUILD_CELL so drops.ts physics is reused; addRealmDrops, popRealmBreakDrops, stepRealmDrops(state, body, dtMs, now) on spawnDrops/stepDrops/magnetStep + takeRoomDrop ('pickup'); pickup only within |lvl - body.y| <= 2. roomDrops.ts: bankExpiredDrops also banks realm.drops; new dropLying(state, item) replaces the inline check in farm.ts hitPlant.
- land.ts (stub): realmWindow(size), REALM_START_SIZE 24, REALM_MAX 64. Buying land = B5 (owner price).
- Config: shared/src/config/realm.ts, re-exported from config.ts.
- Stick in the realm: the CLIENT steps moveStep per frame and calls api.realmStand(body) at most every 150 ms and on stop; the API checks fits/settle and distance <= MOVE_SPEED * dt + 1 and answers the accepted body (the reach origin). Tap-walk: api.realmWalk(cell) -> findPath. Room stickWalk / GameAPI.walk untouched.

## 3. GameAPI, LocalGameAPI, 3D client
- api.ts adds: getRealm(), enterRealm(), leaveRealm(), realmStand(body), realmWalk(to), realmPlace(face, blockId, facing?), realmHit(cell, quick?), realmPlant(host, seed), realmDropsStep(dtMs). RealmResult mirrors BlockResult (placed, cracked, broken, planted, spliced, harvested, unripe, walk, refused) + changed: {cx, cz}[].
- LocalGameAPI: new client/src/api/realmApi.ts (blocksFarmApi pattern); the class keeps realmGrid (lazy) + realmBody; lastBlockHitAt shared with rooms; commit -> save(); update() steps realm drops only in the realm; a 'reach' answer returns walk toward a stand cell in reach (like walkCloser).
- 3D: move voxel mesher.ts, chunks.ts, fx.ts, camera.ts into client/src/three/realm/ (realmMesher, realmChunks with one atlas, AO and the cut-away tube, realmFx, realmLooks reusing three/blocks/blockLooks.json colours); add realm3d.ts (mine3d.ts pattern: own scene, createCameraRig, active, frame, askEnter, done), realmInput3d.ts, realmDrops3d.ts. main.ts: places.registerRun('realm', { status: 'Build and dig your own land', locked: () => null, go: () => realm.askEnter() }) and the frame hook. travelPanel: Place 'realm', card "My realm" on top. Input: hotbar tool (block places on the tapped face, fist/seed punch or plant), rayBlock -> intentOf, hold repeats at the cooldown, the 3D stick; ledge stop + hop pause into moveStep. client/src/voxel keeps only page glue, deleted after B3. Door to the tavern = B7 (palette kind door_tavern -> places.open(tavernId)); in B1 you leave via Worlds.

## 4. Slices (each passes npm run check)
- S1 pure core, no save change: grid, terrain, codec, walk, reach, target; move voxel.test terrain/path/move tests to shared/src/realm; new tests (baseCell deterministic in every window size, codec round-trip, untouched chunk = no entry, ledgeStop, noHop, y 0 unbreakable, 64 x 64 churn < 300 KB). The voxel prototype imports from shared and plays the same.
- S2 SAVE bump + rules + API: place, punch, plants, drops, harvestToState, dropLying, migration, newPlayer, saveRepair, GameState.realm, GameAPI + realmApi. Tests: migration fresh/mid/late, every refusal, terrain dirt break = 0 gems + dirt + seed by BLOCK_DROPS, placed flips the origin, basic seed multiplies, food seed refused on stone, drops bank after DROP_LIFE_MS, realmAPI place -> hit -> harvest -> pickup with a fixed clock/rng, reload keeps the realm. New balance gate realmStartYield (the whole 24 x 24 dig zone at expected drop rates <= about 1 h of mixed play); seed ratios unchanged.
- S3 3D realm: three/realm/*, realm3d, Worlds card, main hook. Tests: mesher face counts, AO, stairs facing; chunk rebuild touches the neighbour; e2e smoke (open from Worlds, punch, place, reload, block still there). Measure: draw calls < 150, chunk rebuild < 8 ms (phone throttle).
- S4 (optional): realm drops in 3D, crack overlay from realm.cracks, Quick break pref (prefs.quickBreak -> realmHit). Docs: CLAUDE.md 5 BLOCKS (realm rule; rooms keep max 3), SAVE line, NOTES "REALM B1", NEWS.
- Must NOT change: room blocks (BLOCK_STACK_MAX 3, blocks.ts/farm.ts behaviour + tests), tavern rules, BALANCE_TARGETS and existing gates (only the new gate), ledger reasons 'block_break'/'harvest', mine and crypt runs, GameAPI.walk/stickWalk in rooms, the frozen 2D game, older save migrations.

## 5. Risks
1. Phone fps: 16 chunk meshes at 64 x 64; merge lava per chunk; no shadows on Low; keep the fade tube small (discard costs fill rate).
2. Save size and the 1 MB cloud cap: diff-RLE + the 300 KB test; check that 'block_place' folds in the ledger fold.
3. Authority: client-stepped movement is trusted loosely locally; the server must re-run moveStep per input, so keep it deterministic (quantised inputs later).
4. Generator drift: freeze terrain per gen; pin with a golden-hash test.
5. harvestToState extraction touches tested code: run plantsOnBlocks and roomDrops tests first, unchanged.
6. Two engines: delete the voxel page after B3.

## 6. Decisions (manager, 1 Dec, owner: "do what is best for the whole game"; owner may overrule)
- (a) grass, lava, bedrock are realm-only kinds in B1 (no bag items); their seeds later with balance gates.
- (b) reach side 3 (config; test 4 in a tester run).
- (c) REALM_PLANT_CAP 120.
- (d) start terrain flat-ish 24 x 24 (2 dirt over stone, one small lava pool), plus the research starter plot (3 x 3 with a marked door cell, 20 blocks); deep ore kinds come in B1b.
- (e) terrain never pays gems in B1; the realmStartYield gate at about 1 h of mixed play.
- (f) a new game still starts in the tavern; the realm is a Worlds card until the 0-100 tutorial.
- (g) lava only blocks in B1 (no damage).
- (h) mine digging: the mine becomes cave floors (decided); deep ore in realm terrain = B1b.
</content>
</invoke>
