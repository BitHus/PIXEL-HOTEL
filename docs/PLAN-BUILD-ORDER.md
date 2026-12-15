# PLAN: ONE BUILD ORDER (lead planner, 1 Dec 2026)

**15 Dec update.** Start with [team priorities](ROADMAP.md#team-priorities-for-15-dec). For each task, use the matching [play check](COMBO-COVERAGE.md). The wave numbers below are the original planning references. New work starts with T14-2 and FH-B verification, then KITCHEN readiness and D15 at one table. Defer online work until its named gates pass.

Owner (1 Dec): "check with a team how you can put this in the roadmap", "make sure it is actually implemented, so it is not all for nothing".
Sources: RESEARCH-DEPTH (DP), -ART-UNIFORM (AU), -CODE-PERF (CP), -FIVE-GAPS-A (FA = its idea table, section 4), -FIVE-GAPS-B (FB = its idea table, section 4), plus the open items of ROADMAP.md (K0-K5, EVENTS) and OWNER-DECISIONS 1-36.
This file is the ORDER. ROADMAP.md stays the list of record: each item here names its roadmap line. When an item is done, tick it in ROADMAP and here.

## How to read
- Waves run in order: 1 broken / save risk, 2 first minutes + tavern fun, 3 depth, 4 looks at scale, 5 online-gated. Inside a wave: top first.
- Checked = I read the code on 1 Dec (file:line). Study = the study's claim, not re-checked by me. Line numbers drift: a coder is editing.
- Size: S under a day, M a few days, L a week+. Model: Haiku simple, Sonnet default, Opus only where named.
- LANES (who may run at the same time):
  - L-S: ONE coder on shared/, client/src/api/, game logic, guide data. Strictly one item at a time.
  - L-3D: ONE render coder or ui worker on client/src/three/ files that L-S does not touch (named per item).
  - L-ART: artists on art-src/ and assets/ (no game code).
  - L-T: ONE tester (browser). Never two browser workers.
  - three/main.ts, three/contract.ts, package.json, docs: integrator (manager) only; workers ask.
- Owner rules applied to every item: gives the tavern something; vibes, fun, smooth first; one uniform look; no gambling, no streaks, no expiry, no paid chance.

## MERGED DUPLICATES (2 Dec, roadmap rebuild; build each group ONCE, under the first id; docs/ROADMAP.md shows one line per group)
- Waystones GT5 = PW8 = DC6. Cogworks C9 = DH3 = H7 = PW16 (= HB1). Badges C12 = DH4 = EON8 (+ EON9 titles). Sky and window views DC1 = GT6 = C11 weather part. Hired hands C10 = D-TR10 = DH6. Parkour DC4 = FPW8 = EE4 = K4 (= F4 Sky-Block Race). Round on the house G1 = GX1. Level picks C8 = D-TR5 (+ EON11 recipe reveal).
- Also: welcome back 2.4 = EE1; drawers 2.19 = EUI1 + EUI2; item card everywhere PW14 = EUI5 = FA5 rest; postcard C7 = EE3 (+ FPW6); showcase C5 = D-TR12 (catch plaque); trip line 3.1 + PW10 exit card + FPW4; calendar D-TR7 = EE6; festival frame 3.11 = GT8 = EE7 (stamp book); cellar rats F4 = FPW7; notable guests C6 + GT9 + FH3; daily pool 3.12 = PW12; pinned wish 3.18 = PW11; what is new GX5 + 3.13; guide task list GT14 = EON6; trust cards GX6 = GT13 + FH8 + FGT8; coin chips GX7 = EUI9; slow makers SM-1 = GX4 (+ G8 hen yard); peddler GX10 = old 5.6 merchant; packed house D-TR15 = FGT3; house projects D-TR16 = GP-1; lake bottles DP11 = FH5; pets PW7 + GA8.

## WAVE 0: STATE (manager review, 1 Dec ~06:45)
- [x] Tutorial dead end (DP1), rod line (DP18), 3D item colours (AU1), family icons in 3D (AU2): LIVE beb1541, check green; not yet seen by the tester.
- [x] K1 slices 5+6 and the gear icons: LIVE beb1541, site + server SAVE 50. New screens not yet seen by the tester.
- [x] Tester RUN 3D-5 done (FIXLIST top): see 1.9.
- [~] Running: coder = 1.1 + 1.2; ui worker = the phone bag overlap and clipped panels of 1.9.

## WAVE 1: FIX WHAT IS BROKEN OR RISKS SAVES (hand out today)
1.1 [x] (1 Dec, NEWS SAFE LOAD) SAFE LOAD (CP1). Sources CP1, CP12 part, FA3 dependency. Impact: a bad save no longer destroys the backup or freezes the game forever. S-M. L-S, Sonnet. Owner: no.
  - Checked: localGameAPI.ts:116 writes the raw save over SAVE_BACKUP_KEY BEFORE the game is built; :129 does the same for an old versioned key; three/main.ts:621 is `void start();` with no catch.
  - Do: build the game first, write the backup only after it built; wrap readSave + open in try/catch and return a problem instead of throwing (study probes: `rooms:[null]`, `guests:[null]`, unknown furniture id throw); fall back to the backup; in 3D boot catch a failed start and show a recovery card (Restore backup / Export save / New game).
  - Tests: probe saves from CP section 3 + a fast-check fuzz "readSave never throws" (fast-check is a dev dependency, study) + one stored fixture per recent SAVE version.
  - Files: client/src/api/localGameAPI.ts, api/savesApi.ts, shared/src/save.ts (isGameState), three/core/boot.ts; main.ts catch via the integrator.
1.2 [x] (1 Dec, with SAFE LOAD) STORAGE CARE (CP4, CP rollback note). Impact: no silent progress loss. S. L-S after 1.1 (same files), Sonnet. Owner: no.
  - Checked: `save()` ignores the false from storage.set (localGameAPI.ts:434 vs saveStorage.ts set returns false on throw); no save key is ever removed (only cloud/prefs keys in api/).
  - Do: toast "Could not save on this device" (once per minute) when set fails; after a good migration delete older versioned keys (keep SAVE_BACKUP_KEY); on boot, if a key NEWER than SAVE_VERSION exists, say so instead of loading an older key (rollback case). Tests.
1.3 [x] (1 Dec, three/core/saveFile3d.ts) SAVE FILE IN THE 3D MENU (FA3). Impact: players can keep their tavern; also the way out of 1.1's recovery card. S. L-3D (ui), Sonnet. Parallel with 1.1/1.2 (other files). Owner: no.
  - Checked: savesApi.ts:40 exportSave exists; the 2D ui/settings panel has Export/Import; nothing under three/ calls it.
  - Do: Menu > Settings: Export save, Import save (ask first), one plain line "Saved on this device, last saved hh:mm". Files: three/core/gameMenu3d.ts (+ a small three/core/saveFile3d.ts).
1.4 [x] (1 Dec, three/core/contextLoss3d.ts) NO SILENT BLACK SCREEN (CP12). Impact: WebGL missing or lost = a message, not black. S. L-3D after 1.3, Sonnet. Owner: no.
  - Checked: no `webglcontextlost` handler under client/src/three (grep empty).
  - Do: WebGL-unavailable card with Export save; on context lost show "Graphics paused, tap to reload" and restore; test with WEBGL_lose_context. Files: three/core/stage.ts, boot.ts.
1.5 [x] (2 Dec, refLru.ts LRU 32 + dispose) AVATAR MEMORY BOUNDED (CP2). Impact: a long phone session stops growing up to ~44 MB per idle hour (study, measured in Node). S-M. L-3D, Sonnet (Opus only if shared-geometry lifetimes get hairy). Parallel with L-S. Owner question 38 (guest look pool size).
  - Checked: three/people/blocky/figure.ts:62-77 caches every look forever ("never dispose them"); no `skeleton.dispose` anywhere in three/.
  - Do: ref-count or LRU (about 32 looks) in blockyFigureOf; dispose on last release; skeleton.dispose() in character setLook and guest removal. Test: 200 guest looks -> cache stays bounded, no geometry in use disposed.
1.6 [x] (2 Dec, core/disposeTree.ts) DISPOSE THE REST (CP3). Impact: flat memory over long play. S. L-3D after 1.5, Sonnet. Owner: no.
  - Study (not re-checked): want markers and tray rebuild meshes (guests3d.ts, ownAvatar.ts:93), kill poofs (cryptMobs3d.ts, mineMobs3d.ts), room drops (roomDrops3d.ts), InstancedMesh without dispose (mineMap3d.ts, blocks3d.ts, world.ts), farm grass CanvasTexture (farmScene.ts:94).
  - Do: pool markers/poofs/drops; dispose InstancedMesh and textures; a debug check of renderer.info.memory over 20 room swaps.
1.7 [x] (1 Dec, debugStats3d.ts; S24 run still wanted) MEASURE FIRST (CP13). Impact: numbers instead of guesses before any light/shadow change. S. L-3D (Haiku is enough), parallel. Owner: one run on the owner's S24 (no approval, just 5 minutes of his time).
  - Do: Debug overlay: renderer.info calls/triangles/geometries/textures/programs + frame time p50/p99. Files: client/src/three/core/ (new debugStats3d.ts), behind Settings > Debug.
1.8 [x] (boot.ts loads it only when BLOCKY_CHARACTERS is off) DO NOT WAIT FOR body.glb (CP6). Impact: earlier first frame, -89 kB. S. L-3D, Haiku. Owner: no.
  - Checked: three/core/boot.ts:26 `await loadBody()` while BLOCKY_CHARACTERS is on. Do: load only when the flag is false; check gallery pages and tests.
1.9 [ ] RUN 3D-5 FIXES (findings and repro in FIXLIST.md).
  - [~] HIGH phone: Worlds / Catalog / Build draw over the open bag; clipped renown panel and Avatar tabs (ui worker running).
  - [x] HIGH tutorial dead end (wave 0). [x] Deploy broke open pages: old assets are now kept 7 days (tools/deploy.sh).
  - [ ] MED walk ring on the sill or a tree; the whole bar is off screen on a new phone game. [ ] MED casting leaves the avatar in the water. [ ] MED ground drops near-black (re-check after the colour fix). [ ] MED chest ends with the avatar inside it; crypt hard to read. [ ] LOW items 12-18. Also re-check RUN 3D-4 #12, #14, #16 (RUN 3D-5 saw the death pose work and no mine judder).
1.10 [ ] OPS: 103 OS security updates on the VPS (STATUS line 4, needs a reboot). Manager. Owner OK for a few minutes of server downtime (cloud flag is off, so players do not notice).

## WAVE 2: FIRST MINUTES AND TAVERN FUN (2.1-2.6 can be handed out today)
2.1 [x] (2 Dec, three/game/stepTimings3d.ts) STEP TIMINGS (DP17). Impact: we time the first 10 minutes instead of guessing; feeds 2.2 and the FB1 report. S. L-3D after the running coder releases progress3d.ts, Sonnet. Owner: no.
  - Do: Debug view lists when each guide step ticked (local only, nothing sent). Files: three/game/progress3d.ts, client/src/debug.
2.2 [x] (1 Dec guide v2: pour right after the walk; start=bar trial ~16 s; 2.15 measures) FIRST POUR IN ABOUT 3 MINUTES (DP3). Impact: the player learns what the game is about at once. S-M. L-S, Sonnet. Owner question 31.
  - Note: the running coder hides the realm steps (available:false), so the tavern steps may already come first. Measure with 2.1 first; then reorder guideV2.json so walk -> tavern -> load tap -> pour for the traveller comes before splicing. Files: shared/data/guideV2.json, shared/src/guideV2.ts + test, config/guideV2.ts.
2.3 [ ] THE GUIDE ENDS AT TOMORROW'S DOOR (FA6). Impact: the tutorial hands the player to the daily loop. S. L-S right after 2.2 (same files), Sonnet. Owner: no.
  - Checked: guideV2.json has no quest, daily, commission or craving step (grep). Do: last steps open Quests, point at the commission board and the craving (say what unlocks a locked board).
2.4 [x] (2 Dec, three/game/welcomeBack3d.ts; = EE1) WELCOME BACK CARD (DP4; same as old VG-9 away-report). Impact: day 2 starts with something to do. S-M. L-S after 2.3, Sonnet. Owner: no.
  - Checked: no awaySummary / "welcome back" in shared/src, three/, ui/ (grep).
  - Do: pure shared/src/awaySummary.ts (+ test): ready brews and dishes, ripe plants, regrown trees, new commissions, this week's craving; one card in 3D after a gap of N hours; tap a line = go there. No gift, nothing lost. Files: shared/src/awaySummary.ts, api/localGameAPI.ts (expose), three/game/welcomeBack3d.ts.
2.5 [x] (2 Dec, three/game/punchToggle3d.ts; realm not wired) PUNCH TOGGLE IN 3D (FA1; OB-4 decided). Impact: decorating and serving never break your own build by accident. S. L-3D, Sonnet. Parallel with L-S. Owner: no (decided 21 Nov).
  - Checked: punchMode/punchToggle exist only in 2D (shared/src/punchMode.ts, ui/punchToggle.ts); none in three/. Do: pickaxe button at the hotbar's left end in 3D, st.punchMode read in three/game/blockPlay3d.ts.
2.6 [x] (1 Dec cloud, B5: rooms; the mine gets it with the cave look) DIGGING AND BUILDING THAT SOUND RIGHT (FA4 + FB7, merged). Impact: calmer, nicer long building sessions. S. L-3D (audio files only), Sonnet. Parallel. Owner: no (our own sounds).
  - Checked: three/audio/audioMap3d.ts:35-36 maps every punch to 'hit' and every break to 'pop'; audio3d.ts:91 block(kind) passes no progress.
  - Do: pass hit progress (pitch rises per hit, as in 2D); voices by material (wood, stone, soil, glass, leaf) from block data; a soft miss / out-of-reach tick; small variation; quiet repeats.
2.7 [ ] NIGHT CARD "WHY" LINES (FB2). Impact: each night teaches the next menu. S-M. L-S after 2.4, Sonnet. Owner: no (no money).
  - Checked: shared/src/tavernNight.ts:22-34 keeps served, gems, tips, extra, perfect, bestSeat only. Do: add best seller, what ran out (tap/stash empty), guests who left unhappy; each line one tap to the fix (taps panel, stove, menu).
2.8 [~] (1-2 Dec: dodge + attack button + stick/WASD in crypt and mine DONE; left: FA9 thumb-gap test, ONE TARGET outline) CONTROLS M1 IN RUNS (ROADMAP K0 lines 27, 30; owner Q8, Q9, Q10 = yes) + THUMB SAFETY RULE (FA9). Impact: moving never shares a finger with acting; dodge makes fights fair; gate for crypt round 2. M. L-S (dodge in step.ts, DungeonInput) then L-3D (crypt/mine stick, Action button). Sonnet. Owner: decided.
  - Checked: DungeonInput has no dodge (DP section 1, study). Do: dodge roll (250 ms safe), Action button aims at the nearest enemy and hold repeats at weapon pace, red ground marks; FA9 checklist test: Action / Dodge / Potion never overlap, minimum gap, main button largest, tried at 360 and 412 px wide.
2.9 [ ] PHONE QUALITY TIER (CP7). Impact: about 44% fewer pixels at DPR 1.5 (arithmetic), smoother phone. S. L-3D after 1.7 numbers, Sonnet. Owner question 39.
  - Checked: stage.ts:49 DPR min(dpr, 2); stage.ts:37 shadow 2048. Do: phones DPR 1.5 + 1024 shadow; Settings "Low" = no shadows.
2.10 [x] (2 Dec, SAVE_COALESCE_MS 500) FEWER SAVE WRITES (CP11). Impact: less jank (study: 1526 full writes per idle hour). S. L-S after 2.7 (localGameAPI.ts), Sonnet. Owner: no.
  - Do: coalesce about 500 ms; flush on visibilitychange and pagehide. After 1.1/1.2 only.
2.11 [x] (2 Dec, MAIN SPLIT: guide loops in core/frameLoop3d.ts) ONE FRAME LOOP (CP14). Impact: small GC and layout saving. S-M. L-3D after 2.1 (progress3d.ts), Sonnet. Owner: no.
  - Checked: progress3d.ts:315 polls every 250 ms, :469 every 400 ms, :505 every 5 s. Do: fold guide loops into the main loop, events instead of polls, reuse scratch vectors.
2.12 [ ] MIDWINTER LIGHTS, THIN (ROADMAP EVENTS 3; owner Q25 = thin version) + FESTIVAL FOOD STAYS (FB4) + GUESTS DRESS UP light (FB5). DATE-BOUND: starts 15 Dec. Impact: the first festival players see. M. L-S (quests/event data) + L-ART (lantern decor, 1-2 festive guest layers). Sonnet. Owner question 41.
  - Do: lantern decor, 1 recipe sold for ordinary gems that stays after the event, 1 keepsake, an off switch; some guests wear a festive layer. Skip if 2.2-2.8 are not done by 8 Dec (then wait a year, as Q25 said).
2.13 [ ] TAVERN FUN ALREADY DECIDED (ROADMAP K1 line 52, owner Q30 yes): Riddle Orders (1 in 8 guests, +25% tip), then The Whole Round. M each. L-S, Sonnet. Owner: decided.
2.14 [~] (1 Dec cloud: build-mode seat line (main) + off-screen tag edge chips + compact renown cards DONE; left: 12-guest phone check) K1 LEFTOVERS (ROADMAP K1 lines 45, 47, 51): build-mode seat line in 3D, off-screen tag edge, 12-guest phone check. S each. L-3D, Sonnet. Owner Q36 (commission caps) still open.
2.15 [ ] TESTER RUN "FIRST 10 MINUTES" after 2.2-2.5: time to first pour (target about 3 min), nothing optional covering the room (FB10), order-marker / chip / tap colour match per drink after AU1 (FB9), share of time in the tavern (FB1). L-T, Sonnet.

2.16 [x] (1 Dec: Tavern Claw SAVE 51, Mug Tower, Barrel Bowling DONE; left: F3 minigame board, guests playing for show) OWNER 1 Dec FUN: F1 Tavern Claw (after Q49-50), F2 Mug Tower + Barrel Bowling, F3 minigame board (docs/PLAN-FUN-MINIGAMES.md). M / S-M. L-S + L-3D.
2.17 [x] (1 Dec: B2-lite ghost + B5 voices/cracks DONE) OWNER 1 Dec BLOCK FEEL quick wins in rooms: B2-lite exact ghost incl. stairs, B5 block voices + pitch + crack stages (= 2.6) (docs/PLAN-BLOCKS-CUBIC.md). S-M. L-3D.
2.18 [x] (S1-S4 done 2 Dec; B2-B7 continue as ROADMAP wave W) (1 Dec: S1 pure core DONE, S2 save+rules+API DONE; 2 Dec: S3 3D realm in the game DONE + S4 drops/cracks/Quick break, NOTES REALM S3; next B2-B7) OWNER 1 Dec BLOCK WORLD (tech plan: docs/PLAN-REALM-B1.md, slices S1-S4, decisions in its section 6; research: docs/RESEARCH-BLOCK-FEEL.md; B4 fade ships WITH B2; ledge auto-stop, no sneak; jump + place under feet; auto-hop off 300 ms after a place; break times dirt ~0.3 s, stone ~1 s, common max 2 s; Quick break setting): B1 realm on the save, B3 hop/jump, B4 fade, B6 shapes + toy blocks, B7 tavern building (after Q52). L. L-S + L-3D, Opus for B1.

2.19 [x] (2 Dec merged: bag drawer + chat drawer = EUI1, EUI2) OWNER 1 Dec night: COMPACT HUD LIKE GROWTOPIA / PIXEL WORLDS: inventory = bottom drawer that slides UP (peek = hotbar row, full = tabs + grid + item card + Drop), chat = top drawer that slides DOWN (peek = last line; open = log + input + phrase wheel; local log of system lines and emotes until the lobby exists). L-3D, Sonnet. Running.
2.20 [~] (1 Dec: rules + debug panel DONE, TRADE_ENABLED false; real trades wait for the server) OWNER 1 Dec night: TRADE WINDOW like Growtopia / Pixel Worlds (our own look): shared/src/trade.ts pure rules (offer lists, lock, both accept, cancel on change, untradeable/noDrop refused, ledger 'trade' in ONE change, caps for new accounts) + the 3D trade panel against a local test partner; the real trade waits for the server (PLAN-ONLINE-3D P4/P5, guard rails RESEARCH-DROPS-RARITY, GT7 ledger audit). L-S + L-3D, Opus. Running (rules first).

2.21 [~] (trial built: ?controls=place / Settings; owner picks) OWNER Q84 CONTROLS BY PLACE (flag): tavern/hotel = tap to go and do, no stick; realm + mine + crypt = stick + one big action button. Running.
2.22 [~] (trial built: ?start=bar; owner picks) OWNER Q85 START BEHIND YOUR BAR (flag ?start=bar): a shabby tavern, first pour within a minute, a scripted first evening, the land as the reward. Running (trial).
2.23 [x] (standing rule, ROADMAP header) OWNER Q86 SCOPE RULE: three things deep first (tavern, your land, showing off); the rest of the five games is a pool; at most 3 new systems a month (manager applies it when picking work).
2.24 [~] (pill says Coins, free claw tries; left: text sweep) OWNER Q87 MONEY: show the everyday money as "coins" (same numbers, ids stay gems), gold hidden until trading exists, no claw token wallet: free claw tries per day + per tavern night. Running.
2.25 [~] (door trial built 2 Dec, ?world=one; rest = PLAN-WORLD-BLEND W1-W14, ROADMAP wave W) OWNER Q88 ONE WORLD: the tavern stands on your land (door out = realm), blocks leave tavern/hotel (refund to the bag), the farm moves to the land, mine + crypt one descent later. After realm S3: first the door trial (flag REALM_AT_DOOR).

## WAVE 3: DEPTH (after wave 2; inside: crypt, mine, lake, day 2)
Crypt
3.1 [x] (2 Dec: shared/src/tripLine.ts + three/core/tripCard3d.ts, with FPW4 haul value and the PW10 exit card) TRIP LINE (DP9). "What this trip is for" at mine/crypt entry and on the exit card ("Iron sword: 3 of 5 bars"). S. L-S (pure helper + test) then L-3D (mineHud3d.ts, cryptHud3d.ts). Sonnet. Owner: no.
3.2 [x] (2 Dec: DUNGEON_ROUND = 2, Twin Ooze wired; other new mobs open, ROADMAP 3.2b) CRYPT ROUND 2 (DP2) + NEW MONSTERS (ROADMAP K3 line 80). After 2.8. Impact: 3 floors, more enemies, mimic, boss; makes enemy drops and their recipes reachable. S-M then M. L-S (config, balance, simulate:dungeon) + L-3D (crypt). Sonnet. Owner question 33.
  - Checked: shared/src/config/dungeon.ts:3 DUNGEON_ROUND = 1.
3.3 [ ] KEEPSAKES (merged: DP14 first-defeat trophies, DP15 lake keeper's milestones, FA7 deed stars, DROPS-RARITY 11 trophy plaque). One rule: certain, one-time decor rewards on a tavern shelf or wall; no money, no power. S-M per slice. L-S (book.ts, bookRewards.json, quests) + L-ART models. Sonnet. Owner question 42.
  - Checked: quests.json has 21 ids incl. flat achievements with gem pay; no star total.
Mine
3.0 [x] (slices 1-4 DONE 2 Dec: caves ON, lift SAVE 53) MINE = CAVE FLOORS (owner 1 Dec; docs/PLAN-MINE-CAVES.md slices 1-4: rules + caveSim, 3D cave look, switch on with first-visit pacing + balance, lift). Folds in 3.4 and 3.5. Next shared/ slot after the claw, parallel to realm S1 only if files do not overlap (dungeon/ vs realm/: they do not).
3.4 [x] (folded into caves slice 3: first-visit pacing, xp per 5 rocks, ladder) FIRST MINE VISIT IS NOT A SLOG (RUN 3D-4 #9, open). Ore within a few blocks of the depth-1 spawn, a little xp per N blocks, portal hint from the start. S. L-S (mineGen.ts, xp.json). Sonnet. Owner question 37.
3.5 [x] (2 Dec, SAVE 53 Player.mineDeepest) MINE LIFT (DP5). Starts at depth 4 and 7 after reaching them; "deepest: N". M, SAVE bump. L-S then L-3D entry panel. Sonnet. Owner question 34.
  - Checked: run.ts:387 every dig visit starts at depth 1; no saved deepest depth in shared/src (grep).
3.6 [ ] METALWORKS FOR THE TAVERN (DP6) + TAP FRONTS AS STATUS (FB8, merged as one recipe family). Spare ore -> tankards, chandelier, tap front, brazier, sign, display case; looks and appeal only; tap capacity stays a separate numbers question. M + art. L-S (recipes.json, furniture.json, balance.test.ts) + L-ART models. Sonnet. Owner question 34.
  - Checked: coal, gold nugget and diamond appear in no recipes.json / food.json / forge.json entry (grep count 0).
3.7 [ ] SUPPER FROM THE TRIP (DP16). Safe return with certain finds unlocks a dish page (cave mushroom, slime pudding). M. L-S. Owner: balance gate (part of Q34/Q42 style yes; ask with 3.5).
3.8 [ ] PLACES THAT DIFFER (DP10 cave landmarks, DP13 room questions). After 3.2. M-L. L-S + L-3D. Owner: yes (ask when 3.2 ships).
Lake
3.9 [ ] FISH ON THE CHALKBOARD (DP8). Some cravings and commissions name a fish dish after its first catch. S-M. L-S (cravings.ts, commissions.ts). Owner question 35.
3.10 [ ] FISH SIGNATURES (DP12), then READ THE WATER (DP7, fish shadows; also PLAN-3D-BUILD lake gap "no fish shadows"), then MESSAGE IN THE REEL (DP11, fixed list, no random loot), with GA4 "last tap, never lost for being slow" (ROADMAP K2 line 73). M each. L-S (fishing.ts, fish.json) + L-3D (lakePlay3d.ts). Owner question 35.
Day 2 and festivals
3.11 [ ] FESTIVAL FRAME v2 (ROADMAP EVENTS 1) with WAVED TASKS (FB3) and HOLIDAY VISITOR (FB6). M. L-S. Owner: yes (part of question 41).
3.12 [ ] SWAP ONE DAILY (FB11). Once a day, same pay band, no streak. S, save field. L-S. Owner question 44.
3.13 [ ] OLD HANDS' GUIDE PAGE (FB12). Optional pinned-guide page for systems added after a player started; no reward. S-M. L-S (guideV2) + L-3D. Owner: no.
Block world and items (already decided, ROADMAP K2)
3.14 [ ] Storage chests 12/24/48 + seed drawer (Q29 yes), BEFORE item counts grow. M, save bump. L-S.
3.15 [x] (1 Dec cloud: bag item card with made from / used in / found in, client/src/ui/itemCard.ts + itemLinks.ts) ITEM CARD (ROADMAP K2 line 75, IT 7) opened from every listing (FA5). Checked: no itemCard in client/ or shared/ (grep). M then S. L-3D + L-S for "made from / used in" data helper.
3.16 [ ] KEEP MARK (FA8): FIRST a one-hour check which bulk actions can eat a rare stack (fill, splice, hand-in, melt-down); build only if one can. Checked: no keep/lock rule in shared/src. S check, S-M build + save bump. L-S. Owner question 45.
3.17 [ ] Blocks that do things (Q28 yes), showcase pieces, block shapes, basic terrain grow time (owner numbers): ROADMAP K2 lines 67-75, unchanged order.
3.18 [ ] GP2 Pinned Wish, Patron Tales (ROADMAP K1 line 52); K3 rune gate, kitchen buffs. Unchanged; after 3.1-3.6.

## WAVE 4: LOOKS AT SCALE (style lock first; artists can start the pilot in parallel with wave 2)
4.1 [x] (furniture done 2 Dec, block stacks open) NOTHING HIDES YOU (FA2; PLAN-3D-BUILD risk 3, PLAN-ONE-WORLD). Fade furniture and stacks in front of the avatar. M. L-3D, Sonnet. Owner: no. Can move up into wave 2 if RUN 3D-5 shows it.
  - Checked: three/room, blocks, world have no fade code (only a smoke opacity at world.ts:266).
4.2 [ ] SURFACE COLOURS ON PALETTE RAMPS + test against new off-palette surfaces (AU9). No lock. M. L-3D, Sonnet. Parallel with wave 2.
  - Checked: three/game/roomDrops3d.ts:13 own rank glow hexes instead of RANK_COLORS.
4.3 [ ] RENOWN PIECES GET HAND MODELS (AU14). No lock. S. L-ART/L-3D (three/models), Sonnet. Parallel any time.
4.4 [ ] STYLE SHEET + 40-ICON PILOT (AU7 + AU3 + AU4). One page rule; 10 furniture rendered from our models with a pixel + 2 px outline step, 30 flat goods by the family painter; one sheet next to HUD icons. M. L-ART (art-src/ui-icons) + L-3D (new three/core/itemThumbs3d.ts). Sonnet. Owner question 32 (style lock).
4.5 [ ] AFTER THE LOCK: other renders (AU5), about 83 painter icons (AU6), char-maker thumbs (AU10), own mugs/plates/pies + fish stand-ins (AU11), blocky trees and drop chunks (AU12), skill icons (AU13). M-L. L-ART + L-3D. Owner: covered by Q32.
4.6 [ ] LIGHT PRESETS + LIGHT POOL (AU8 + CP5, merged: same files). One presets file; fixed pool of about 4-6 PointLights moved to the nearest flames; never toggle light.visible; ACES vs Neutral shots. M. L-3D, Opus (risk of breaking the approved warm look; needs careful before/after). Needs 1.7 numbers. Owner question 40.
  - Checked: 3 lamps (stage.ts:98), hearth (world.ts:190), block lights at intensity 0 (blocks3d.ts:83), one per lit item (kit.ts:98); ACES at stage.ts:26.
4.7 [ ] SHADOWS ONLY ON CHANGE (CP8). After 4.6. M. L-3D, Sonnet. Owner: no (before/after shot).
4.8 [ ] SMALLER FIRST LOAD (CP9 + CP10). Take PixiJS out of 3D (split pure canvas icon code from Pixi wrappers); dynamic import for mine, crypt, lake, char maker, title; `vite:preloadError` reload. Load only FAMILY PNGs in 3D, never the old painterly ones (AU rule wins over CP9's "load the PNG overrides"). M. L-3D, Sonnet. Owner: no.
  - Checked: loadSprites() is called only by 2D game/core.ts:61,83.
4.9 [ ] Vite plugin uses the real outDir (CP15 part). S. Haiku. Any time.

## WAVE 5: ONLINE-GATED (needs the server to own items; order as ROADMAP K5)
5.1 [ ] Protections first: moderation + a person for reports, access levels and no floor giving (GP 20, 22), CONTENTS HAVE THEIR OWN LOCK (FA10: visitors never take from chests, taps, stash, stove, casks; default Only me), DOOR AND LIST RULES (FB14: private by default, open / doorbell / closed, locked rooms never listed). Owner question 48.
5.2 [ ] VISIT LOG with one-tap undo of one visit's building (FA11). M, server.
5.3 [ ] NO-CHANCE PRIZE RULE written before any player-hosted event (FB15): skill, judged, or same gift for all; no entry fee. S doc. Owner question 47.
5.4 [ ] Trading basics, pack price brake (Q22), storage AND trade limits for new accounts (FA warning: new accounts as warehouses), weigh-in, drop party: ROADMAP K5 as written. (2 Dec: trading, price brake and stalls now live in the ROADMAP ECONOMY block EC1-EC15; detail in the ECONOMY section at the end of this file.)

## WAVE C: COMBO PICKS (manager, 1 Dec) (coder-ready specs + content: docs/PLAN-WAVE-C.md; decisions 79-83)
Source: docs/COMBO-COVERAGE.md (feature-by-feature check of the five games; ranking and owner flags there). Run AFTER wave 2 core (2.1-2.8) and in parallel with wave 3 where lanes differ. Every pick feeds the tavern. Patterns only, original names and art.
C1 [x] (2 Dec, shared/src/inspect.ts + three/tavern/lanternGlass3d.ts) INSPECT "Lantern Glass": second hand tool, tap anything for a small info card (rank, grow time, seat comfort, made from, guest wish). S. L-S (pure card data) + L-3D.
C2 [x] (three/game/emotes3d.ts + phrases in the chat drawer; guest cheer: check) EMOTES + PHRASE WHEEL in 3D: wire emotes.ts to the 3D avatar, 8 preset lines, guests cheer back. S. L-3D (shared/emotes.ts exists).
C3 [ ] TOY BLOCKS (= 3.17 slice, Q28): song block, spring cushion, bell, lantern; no dice. M. L-S then L-3D, L-ART for 4 models.
C4 [ ] PRESS AND MILL: slow station makes flour, oil, syrup for dishes and brews; balance gate first. M. L-S (food.json, recipes, balance) + L-3D model. Owner: numbers.
C5 [ ] SHOWCASE PIECES: mannequin, curio shelf, Collection Hall pedestals for Book finds, record-fish plaque. S-M. L-S + L-3D + L-ART.
C6 [ ] LOUD SINGER + NOTABLE GUEST: join or hush a song; a named traveller on the chalkboard at renown ranks. S-M. L-S (tavern.ts, renown) then L-3D (guests3d).
C7 [ ] TAVERN POSTCARD: one-tap framed screenshot with name, rank, date; file only, no upload. S. L-3D.
C8 [ ] LEVEL-UP PICK 1 OF 3: stations, recipe pages or cosmetics at set levels (pairs with C4). M. L-S (skills.json, SAVE bump) + L-3D card. Owner: touches the skill tree.
C9 [ ] COGWORKS LITE: plate, lever, bell, lantern, timer linked by two taps; no item or money moves. M. L-S (pure rules + test) then L-3D. After C3.
C10 [ ] HIRED HANDS THAT FETCH: refill taps and hatch from the bag, never pour or hand over; paid per task in gems. M-L. L-S. Owner: pay numbers, balance gate.
C11 [ ] WEATHER VANE + HEARTH NIGHT: mood-only rain and snow at the windows; lit hearth burning wood adds a small capped evening comfort. S-M. L-3D (mood) + L-S (cap). Owner: the cap.
C12 [ ] TRADE BADGES: the 7 skill branches show as trades with a level and a cosmetic each, on the player chip. S-M. L-S + L-3D (hud). Runners-up: crackers, pet treats, house purpose, rune gate (fold into 3.2).

## WAVE D-HB: HABBO PICKS (research 1 Dec)
Source: docs/RESEARCH-DEEP-HABBO.md section 4 (all numbers are PROPOSALS). Run after wave 2 core; lanes as in wave C. Every pick feeds the tavern; no gambling, no chance prizes, no free text on pieces.
DH1 [x] ROOM THEMES (2 Dec, solo part: data, rules, appeal cap 2, Room-panel Theme line; tint + guest lines open): data-driven theme cards, small capped appeal bonus, badge; extends roomScore themes. S-M. L-S + L-3D tint.
DH2 [~] (align guides + pieces list built: three/build/alignGuides3d.ts, piecesList3d.ts; stack lift open) BUILD HELPERS: align-to-centre, pieces-in-room list with jump-to, stack lift (max 3). M. L-S (placeHelpers.ts) + L-3D build panel.
DH3 [ ] COGWORKS KIT + PHRASE CARDS (= C9 + H7): closed vocabulary, 12 pieces / 16 links, loop cut; no item or money effects. M + M. After C3.
DH4 [ ] BADGE SHELF: badges derived from quests, Book, renown, records; never buyable; pin up to 8. S-M. After C12.
DH5 [ ] HOSTED EVENING (solo, NPC guests): 4 skill formats on top of tavernNight, plaque + badge only. M. After DH3 and C6. Owner Q2.
DH6 [ ] STAFF JOBS AND UNIFORMS: roles, uniforms, shift board for NPC staff; fetching is C10. M. After C10 numbers.
DH7 [ ] (server) VISITS WITH A DOORMAN: as 5.1 + 5.2; visitors may trigger plates, never edit or take. With wave 5.
DH8 [ ] (server) STAFF PICKS BOARD, person-picked, not likes. M. Owner Q3.
DH9 [ ] (server) PLAYER-HOSTED EVENTS under the no-chance rule (5.3). After DH7, DH8.
DH10 [ ] (server, last) HOUSE CLUBS: 12 members, notice board, decor-only build right, no club chat. L.

## WAVE D-CC: CUBIC CASTLES PICKS (research 1 Dec)
Source: docs/RESEARCH-DEEP-CUBIC-CASTLES.md section 3 (sources are search snippets; PocketBarrel numbers are proposals). Realm-fitting, original, every one feeds the tavern. After B1 S3 unless noted.
DC1 [ ] REALM MOODS: sky, fog, light presets unlocked by renown and Book, cosmetic. S-M. L-S (realm/moods.ts) + L-3D. Save: optional Realm.mood.
DC2 [ ] SURVEYOR'S TASKS: 6 realm-building jobs that teach the blocks (pairs with the B3 0-100 tutorial). S-M. L-S + L-3D.
DC3 [ ] SPRING PAD AND GLAZE: impulse and slide blocks, with C3 toy blocks. S-M. L-S + L-3D. Needs the B3 jump.
DC4 [ ] WAYMARK LANE: waymark, start/finish, void floor, best time; trophy only. M. L-S + L-3D. Owner question 2.
DC5 [ ] LAND BY RENOWN: realm grows 24-64 by renown rank plus gem fee (= B5 numbers). S. L-S. Owner question 1.
DC6 [ ] HOPSTONES: paired local warps with a safe landing rule. M. L-S + L-3D. Reuses the C9 link UI.
DC7 [ ] CORK POPPER AND SWEEP BAR: timed hazards that push, never hurt. M. L-S + L-3D. After DC4.
DC8 [ ] BLUEPRINT HINTS: the bench shows a recipe family's slots after one discovery. S. L-S (crafting.ts). Fold into 3.17 or C4.
DC9 [ ] PASSPHRASE DOOR: owner-set phrase gate, hash only, throttled. S. Server-gated (Wave 5.1).
DC10 [ ] TOUR FLAGS + STAMP BOOK + THEME WEEK SHOWPIECE: guided tour ending at the tavern door; judged weekly showpieces, same thank-you for all, no fee (FB15). M. Server-gated. Owner question 3.

ROUND 2 DEC (docs/RESEARCH-DEEP-CUBIC-CASTLES.md ROUND 2 DEC; sources = search snippets, page fetches blocked):
DC11 [ ] AIRBORNE BUILD: real jump (coyote 100 ms, buffer 120 ms), place under feet in the air, hop pause 300 -> 120 ms. S-M. L-S + L-3D. With B3, first.
DC12 [ ] INSTANT FEEL: client predicts crack/chip/thock from the pure rule, rolls back on refusal; queue 2 hits not skip. S-M. L-3D + shared helper. With B5, before online.
DC13 [ ] REALM ACCESS CARD + BUILD TRAIL: Only me default, Helper tier (no pick-up, no chests), ban list, edit trail with one-tap revert. M. Server-gated (Wave 5, with DH7). Owner question 1 there.
DC14 [ ] LANDING STONE + ROAD BOARD: visitors land at one owner stone; tavern-door board warps (Sky Map pattern). S-M. Server-gated, with 5.1 and DH8.
DC15 [ ] LANTERN HUNT: 5 seeded hidden glimmers, cosmetic reward, no chance. S-M. L-S + L-3D. With 3.11.
DC16 [ ] UNDO LINE (last hold-line, 6 s). S. DC17 [ ] PLOT PREVIEW (outline + price before land step, into DC5). S. DC18 [ ] REALM SOUND BED (ambient + footsteps per material). S. L-3D.

## WAVE D-PW: PIXEL WORLDS PICKS (research 1 Dec)
Source: docs/RESEARCH-DEEP-PIXEL-WORLDS.md section 6 (original patterns, all feed the tavern; owner questions 1-3 there). Run after the named item.
PW1 [ ] TRIP TRINKETS: 2 slots (Rescue Pocket keeps 25% on death, Wick Charm, Long Line, Sure Pick), crafted from tavern goods. S-M. L-S then L-3D. After 3.1.
PW2 [ ] CRYPT SEALS: crafted tier 1-3, harder floors, flawless tier-3 clear = Hearth Ember; no gem fee. M. L-S. After 3.2. Owner Q1.
PW3 [ ] EMBER TINKER: embers buy recipe pages and non-power decor, no gems, no trade. S. L-S + L-3D. After PW2.
PW4 [ ] WARDEN CONTRACT: 'hunt' commission, fixed miniboss on floor 3, drops a menu ingredient + keepsake. M + art. After PW2.
PW5 [ ] BAIT FROM THE KITCHEN: bait item picks a fish family; makes the dormant bait skills live. M. L-S. After 3.9, with 3.10.
PW6 [ ] RIVAL ANGLERS WEEK: 3 NPC weekly targets, keepsake, no entry fee, no streak, no server. S-M. L-S. With 3.10.
PW7 [ ] PET OUTINGS: send the cat out with a dish for 1/4/8 h, one fixed-table find, no care meters. M. After cat art. Owner Q2.
PW8 [ ] TRAVELLER'S WAYSTONE: named block, jump between your OWN rooms only. M. After block-world S3.
PW9 [ ] SEALED STONES: cave drops whose outcomes are listed before the fixed forge fee. S-M. After 3.6. Owner Q3.
PW10 [ ] FIELD NOTES + EXIT CARD: Book page per creature (decor/recipe rewards only) and a "what is in your bag for" exit summary. S-M. With 3.1 and 3.3.

## WAVE D-TR: TRAVELLERS REST PICKS (research 1 Dec)
Source: docs/RESEARCH-DEEP-TRAVELLERS-REST.md (section 2: rules, files, tests, save impact). Wiki pages were not reachable that session: numbers are proposals. All positive-only, no punishing timers. Run after wave 2 core.
D-TR9 [x] (three/tavern/lanternEye.ts, lanternEye3d.ts) LANTERN EYE: one-tap needs view (taps, hatch, waiting guests, craved stations). S-M. L-S (needsView.ts) then L-3D. No save. First.
D-TR1 [ ] WAITING BENCH + DOOR LINE: arrivals with no seat wait in a short line; benches lengthen it. S-M. L-S then L-3D, 1 model L-ART.
D-TR2 [ ] HOUSE CHEER: rolling mood gauge, floor 30, small capped upside; joins 2.7. S-M. L-S then L-3D.
D-TR7 [ ] TAVERN CALENDAR WALL: 2 weeks of cravings + festivals, read-only. S-M. L-S then L-3D.
D-TR4 [x] WIPE-DOWN: crumbs wiped by a hold or a tray pass, bonus only. S. L-S then L-3D.
D-TR3 [ ] DUSK LIGHT + WICKS: lit table +1 comfort inside the cap; candles burn down while open. M. L-S then L-3D.
D-TR6 [x] HOUSE SIGNATURE: name one dish from a word list, small capped bonus. S-M. L-S then L-3D.
D-TR5 [ ] RECIPE PAGES: fragments unlock dish templates; SAVE bump; decide with C8. M. L-S. Owner Q3.
D-TR8 [ ] SEASONS LITE: 4 seasons by month, tint + one season craving, nothing expires. M. L-S then L-3D. Owner Q1.
D-TR10 [ ] HAND TRAITS (spec for C10): 3 weekly candidates with a quirk, fetch-only. M. L-S then L-3D. Owner Q2.
D-TR11 [ ] BOOK COUNTS: killed/caught/served counts + best-of line per Book entry, cosmetic stamps, no gems. S. L-S then L-3D. Optional Player.counts. (R2 2 Dec)
D-TR12 [ ] CATCH PLAQUE: mount a record catch as wall decor (name, cm, kg). S-M. L-S then L-3D, 1 model L-ART.
D-TR13 [ ] BOOTH SEAT: 2x2 four-seat booth, groups sit together, own comfort. M. L-S then L-3D, 1 model.
D-TR14 [ ] AISLE CHECK: build-mode tint where guest paths pinch; advice only. S-M. L-S (aisleCheck.ts) then L-3D. No save.
D-TR15 [ ] PACKED HOUSE MARKS: whole-room achievements (N seated at once, a night without an unhappy leave). S. L-S.
D-TR16 [ ] HOUSE PROJECTS: after rank 6, 3-step decor goals, gift piece + renown, nothing consumed. M. L-S then L-3D. Owner Q1.
D-TR17 [ ] FRIEND HAND (wave 5, after O4): invited visitor carries trays/refills from owner stocks, cosmetic stamp only. M-L. Owner Q2.
D-TR18 [ ] TAVERN SINK AUDIT: test that every gathered material/crop has a tavern, craft or decor use. S. L-S.

## WAVE D-GT: GROWTOPIA PICKS (research 1 Dec)
Source: docs/RESEARCH-DEEP-GROWTOPIA.md section 3 (numbers are proposals; owner questions there). None is in waves 0-5 or wave C. Each feeds the tavern.
GT1 [ ] SEED NOTEBOOK: splice ledger, silhouettes, glow when both halves are held, depth number. M. L-S + L-3D. SAVE bump. Before B3 farm scale.
GT2 [ ] TIER TIMES: only grow time rises with lineage depth (x1 + 0.15 per generation, max 6). S. L-S. After GT1. Owner Q1.
GT3 [ ] MASH COMPOST: brew and dish scraps give a once-per-plant 25% grow advance. M. L-S + L-3D. SAVE bump. Owner Q2.
GT4 [ ] PERFECT STIR: stove timing ring, plain / hearty / feast, tip inside the house-bonus cap. M. L-S + L-3D. Wave 3 tavern slot.
GT5 [ ] WAYSTONE PAIR: two linked stones warp you inside your realm. M. L-S + L-3D. After B1 S3 (rides the realm save). Owner Q3.
GT6 [ ] WINDOW VIEWS: one cosmetic view per room, unlocked by goals, never bought. S-M. L-S + L-3D. After 4.6. Owner Q3.
GT7 [ ] LEDGER CONSERVATION AUDIT: pure check that nothing appeared from nowhere, plus a test per ledger reason. S. L-S. Any time; required before 5.4.
GT8 [ ] RETURNING FESTIVALS + ALMANAC: every return adds one new thing (tested), old items stay craftable. M. L-S + L-3D. With 3.11.
GT9 [ ] BOTANIST GUEST: a rare named traveller pays in a fixed recipe hint, no money. S-M. L-S + L-3D. After C6 and GT1.
GT10 [ ] PLANTER BOX: 3 x 3 patch, one tap plants and harvests, same drop maths, counts 9 against the plant cap. M. L-S + L-3D. SAVE bump. After B1 S2/S3.
GT11 [ ] POPPER: a harmless crafted confetti item for Night finales. S. L-S + L-3D. With C3.
GT12 [ ] REALM KEYS (round 2 Dec): offer / accept / leave access to your realm; holders touch only their own blocks. S-M. L-S + L-3D. Online only; with B1 follow-up. Owner Q1.
GT13 [ ] TRADE SAFETY CARD + RECEIPTS: 3-line first-trade card, last 20 "Trade done" receipts in the Book. S. L-S + L-3D. With TRADE going live.
GT14 [ ] GUIDE AS TASK LIST: guide v2 as optional "Things to try", only naming the home is gated; merges with EON6 hint. S. L-3D. No save.
GT15 [ ] REALM HOST TOOLS: mute and send-out (10 min) for your realm, reports name the host. M. L-S + server. After online O4.
GT16 [ ] TAVERN OF THE DAY: fair daily rotation of public taverns, ribbon on entry, no money. M. server + L-3D. After moderation. Owner Q2.

## WAVE E-ON: AUDIO + ONBOARDING + PROGRESSION PICKS (research 1 Dec)
Source: docs/RESEARCH-DEEP-AUDIO-ONBOARDING.md section 9 (page fetches were blocked: web = search snippets, rest [memory]; numbers are proposals). Positive-only, no streaks.
EON1 [x] (2 Dec, three/audio/ambience3d.ts; soundWire3d.ts hook pending) ROOM BED: quiet ambience per room, murmur scales with guests. S-M. L-3D (three/audio). No save. Owner Q3.
EON2 [ ] READY EARCON PER STATION: stove, barrel, empty tap, own cue each. S. L-3D. No save.
EON3 [ ] RISING PITCH ON HOLDS: break, pour, reel. S. L-3D.
EON4 [ ] RANK COLLECT CHIME: common..legendary collect sounds. S. L-3D.
EON5 [ ] MUSIC DUCK + STING: perfect pour, level-up, renown rank. S. L-3D.
EON6 [ ] HINT BUTTON + LESSONS ON DEMAND: next guideV2 step on tap. S-M. L-S (nextHint) + L-3D. No save.
EON7 [ ] FIRST GOAL CARD: one priced target after the tavern opens. S-M. L-S + L-3D.
EON8 [ ] BADGE SHELF: tiered small-first badges, xp only. M. L-S + L-3D. SAVE bump. Owner Q1.
EON9 [ ] TITLES: pick one title from renown or skill capstones. S-M. After EON8.
EON10 [ ] STARTER FURNITURE GIFT at build_tavern. S. guideV2 data. Owner Q2.
EON11 [ ] RECIPE REVEAL LIST: locked recipes as silhouettes with the rule. M. L-S + L-3D.
EON12 [ ] WHAT'S NEXT SHELF after 100%: 3 derived mid goals. S-M. L-S + L-3D.

## WAVE E-UI: UI PICKS (research 1 Dec; full text docs/RESEARCH-DEEP-UI.md section 4; sources partly [memory], fetches were blocked)
EUI1 [x] (= 2.19) BAG DRAWER: hotbar peek, drag up = tabbed grid, replaces the bag side panel. M-L. Rides the drawers note; after Wave 2.
EUI2 [x] (= 2.19) CHAT DRAWER: one-line peek, pull down = log + input + phrase wheel. M.
EUI3 [ ] PLAYER CARD: tap an avatar = small card (Wave, Trade, Mute, Report; online ones greyed). S-M.
EUI4 [ ] TRADE WINDOW UI: two columns, 4 slots, stepper, lock + accept, any change clears both (shared/src/trade.ts). M. Moves items only with Wave 5.
EUI5 [ ] LONG-PRESS ITEM TIP: name, rank, one use line, value. S.
EUI6 [ ] HIDE UI: Menu tile, tap to return. S.
EUI7 [ ] BUILD PALETTE BAR: Build swaps the hotbar for a palette bar. M. Owner Q1.
EUI8 [x] (2 Dec) TOAST LANE: panels end above an action toast (FIXLIST UI PASS open 1). S. Quick win.
EUI9 [ ] MONEY FEEDBACK: +N chip flies into the gem pill. S.
EUI10 [ ] WORLDS LIST v2: thumbnail, owner, guests, stars, search, tabs. M.
EUI11 [ ] HAND SETTING: Right / Left mirror of corner stack and stick. S-M. Owner Q2.
EUI12 [ ] EMPTY-STATE HINTS: one line plus action in every empty list. S.

## WAVE E-ART: ART + FEEL PICKS (research 1 Dec; detail: docs/RESEARCH-DEEP-ART.md section 5; owner questions there, max 3)
AF2 [x] (2 Dec, three/core/particles3d.ts) PARTICLE KIT: one pooled instanced Points/Mesh system (chips, dust, coins, confetti, steam, motes), cap 200, Settings Effects Full / Light. M. L-3D. FIRST: AF3, AF5, AF8, AF11 use it.
AF3 [x] (2 Dec) STEAM AND SMOKE over ready dishes, stove, hatch, hot brews. S. L-3D. After AF2.
AF4 [x] (2 Dec) TAP FILL AND FOAM: visible amber level and foam on each tap stand, drips while pouring. S. L-3D. Any time.
AF10 [ ] HIT FEEL STEP-UP: 30-50 ms hit-stop, small camera nudge on a break, rank number pops; no shake in the tavern, off with reduced motion. S. L-3D. Any time.
AF5 [x] (2 Dec) PLACE SETTLE: drop, one bounce, dust puff, soft thud on placing blocks and furniture. S. L-3D. After AF2.
AF1 [ ] RARE SHIMMER LAYER: additive soft quad by rank on owned ranked pieces and drops (no new lights). S-M. L-3D. Pairs with candy-gloss (STYLE-GUIDE-FIVE slice 9).
AF8 [ ] AMBIENT LIFE: window-light motes, a fly at the bar, realm leaves/birds, light rain preset. M. L-3D. After AF2.
AF11 [ ] EMOTE BURSTS: confetti, hearts, rain cloud for people and guests. S-M. L-3D. After AF2.
AF9 [ ] DAY TINT: slow day cycle for windows and outside only; tavern interior rig unchanged. M. L-3D. Owner Q2 first.
AF7 [ ] BACK ITEMS: pack, cape, banner pole, small wings change the silhouette. M. L-3D. Needs clothing data entries.
AF6 [ ] WORN EFFECTS: earned auras and trails as a cosmetic slot, never bought with money. M-L. L-S + L-3D. SAVE bump; owner Q1 first.
AF12 [ ] LIQUID LOOPS: UV scroll or wobble on water, lava, fountain blocks. M. L-3D. Any time.

## WAVE E-ART (3 Dec STYLE ROUND): ST3-1..ST3-15 from docs/RESEARCH-STYLE-3DEC.md (filed in ROADMAP research inbox). Lane L-3D except ST3-6/11 L-ART and ST3-15 L-T. Order: ST3-5, ST3-13, ST3-4, ST3-3, then ST3-1 + ST3-2 (before Midwinter 15 Dec), then the rest. Q: seasons for all, nameplates near players only.

## WAVE E-EV: EVENTS + SOCIAL PICKS (research 1 Dec)
Source: docs/RESEARCH-DEEP-EVENTS-SOCIAL.md (section 4 specs, section 5 calendar; numbers are proposals; sources were search summaries only). Positive only: no streaks, no stakes, no chance prizes. Solo items first; server items wait for 5.1 and a named report reader (owner question 1 there).
EE1 [x] (= 2.4, welcomeBack3d.ts) WHILE YOU WERE AWAY CARD: warm summary after 20+ min, capped, nothing expires. S-M. L-S + L-3D. Optional lastSeenAt. First.
EE6 [ ] WEEKLY ROUND-UP: Monday recap on the tavern board + this week's craving. S-M. L-S + L-3D. Merges with D-TR7.
EE2 [ ] TRAVELLING CALLER: one NPC with a 3-step tavern ask, waits for you, fixed reward. M. L-S + L-3D. With EV1.
EE7 [ ] LANTERN STAMP BOOK: per-festival page, never expires, kept apart from the ledger. M. SAVE bump. Rides EV1.
EE3 [ ] POSTCARD: framed picture of your own room, 12 kept on device. S-M. L-3D. No save.
EE5 [ ] GUEST BOOK: lectern, fixed-line entries from regulars and callers. S. L-S + L-3D.
EE4 [ ] COURSE PLATES: start/checkpoint/finish plates, best-time ghost, ribbon; skill only. M. After C3/C9 plates.
EE12 [ ] MODERATION OPS PACK: report reader, ladder, appeals, rules page, helper role later. M. Server. Gate for EE8-EE11; with O6/O7.
EE8 [ ] FRIENDS BY CODE + fixed gift cards (mutual accept, caps, no decay). M-L. Server. After EE12.
EE9 [ ] SHOWCASE VOTE + STAFF PICK OF THE WEEK: blind pair votes, plaque, no gem pool. L. Server. After EE12 and 5.3.
EE10 [ ] OPEN-HOUSE EVENING: host a course or tasting night, no stake, read-only visitors. L. Server. After 5.1, 5.3, O8.
EE11 [ ] TOWN CASK + CLUB BOARD: tiers for every contributor, carry over. M. Server. After 5.1.
The 12-month calendar (one line each) is in the research file section 5; owner questions (max 3) in section 7.
E-EV 3 Dec: docs/RESEARCH-EVENTS-3DEC.md = our calendar EV3-1..EV3-17 (10 yearly events + weekly happenings; data file shared/data/events.json on the festival frame 3.11+EV1+EE7, effort S-L per event). Order: EV3-1 thin by 8 Dec, EV3-12/13, Spring EV3-4, then Hollow + Feast; build-day and fair after server/EE4. Reshapes section 5 above; no new wave.

## WAVE F-CC: CUBIC CASTLES MEDIA PICKS (1 Dec)
Source: docs/RESEARCH-MEDIA-CUBIC-CASTLES.md (search snippets only; fetches were blocked). Original, each feeds the tavern. Numbers are proposals.
FCC1 [ ] CHIME TILES: note tiles, a tune is a path. S-M. L-S + L-3D. Night finale song.
FCC2 [ ] DEED STONE: the first realm is placed by a deed ritual. S. L-S + L-3D.
FCC3 [ ] REALM CARD AND TAGS: one tag and one-line pitch per realm. S-M. Server-gated.
FCC4 [ ] HELPER KEY: one zone, one hour build permission, badge. S-M. Server-gated, with 5.2.
FCC5 [ ] BIOME POCKETS: themed mine pockets, one local find each for dishes and brews. S-M. L-S + L-3D.
FCC6 [ ] SMALL STORY REALM: 3 signs, one gate, one recipe chest. M. After C9.
FCC7 [ ] NO-FIGHT CAMERA CHECK: tester line, process only. S.
FCC8 [ ] SHOP WINDOW: realm table shows 3 listed items, no buying until 2.20. S-M. Server-gated.

## WAVE F-PW: PIXEL WORLDS MEDIA PICKS (1 Dec)
Source: docs/RESEARCH-MEDIA-PIXEL-WORLDS.md section 4 (search snippets only; original patterns, all feed the tavern).
FPW1 [ ] WORTH HINT ON THE TRADE WINDOW: about-N-gems line, red when one side is under half; both lock then confirm. S. Needs 2.20. Feed: fair prices for tavern goods.
FPW2 [ ] MARKET FEE BY RENOWN: trading post fee falls with renown rank, never with money. S. Wave 5. Feed: rewards running the tavern.
FPW3 [ ] MOOD SIGNPOST AT THE DOOR: three plates (crypt, mine, lake) say what suits tonight and what the tavern lacks. S-M. L-S + L-3D. Feed: trips aim at stock.
FPW4 [ ] HAUL VALUE LINE: whole haul as "worth about N gems cooked or forged" at exit and forge. S. Merge with PW10 if wanted. Feed: ingredients seen as dishes.
FPW5 [ ] SHARP EYE PLAQUE: bug report with steps, room screenshot, build; confirmed report = decor, never gems. S. Owner Q: where reports go.
FPW6 [ ] TAVERN TIME CAPSULE: export also writes a readable card (name, rank, rooms, Book, favourite dish). S. With C7 and Export save.
FPW7 [ ] NIGHT INTRUDER: one slow telegraphed cellar rat king on tavern night, shoo it for renown; worst loss one mug. S-M. Owner Q. Feed: a moment in the night.
FPW8 [ ] OBSTACLE ROOM TIME TRIAL: start and finish plates plus checkpoints in the block world, best-time plaque, no prize. M. After block-world S3. Feed: friends race, tavern is the hub.

## WAVE F-HB: HABBO MEDIA PICKS (1 Dec)
Source: docs/RESEARCH-MEDIA-HABBO.md section 3 (snippets only; pages were blocked). All numbers and names are PROPOSALS. No chance, no wager, nothing bought.
FH1 [ ] OUTFIT SLOTS: 4 saved looks, one-tap swap. S. L-S + L-3D avatar panel. Feeds service apron / crypt cloak / DH6 uniforms.
FH2 [ ] LAYOUT CARD: save a room's pieces and cells, ghost it to rebuild from your own bag. S-M. L-S + L-3D build panel. After DH2.
FH3 [ ] HOUSE CRITIC: rare named guest writes a 3-point review of your tavern, plaque only. S-M. L-S. After DH1.
FH4 [ ] SALVAGE COUNTER: spare pieces in, fixed shown milestones out, no random. S. L-S + L-3D. Cellar bench.
FH5 [ ] LAKE BOTTLES: 10 one-of-a-kind finds while fishing, shelf display, never tradable. S. L-S + L-3D.
FH6 [ ] BITING HOUR: daily short bite-rate window on a sign, no streak. S. L-S. Owner check.
FH7 [ ] HEARTH YEARS: save-age marker by the name, no login needed. S. L-S + HUD.
FH8 [ ] STAFF-NEVER-ASKS CARD: password/off-site/report notice at first online use and in trade. S. Before wave 5.

## WAVE F-GT: GROWTOPIA MEDIA PICKS (1 Dec)
Source: docs/RESEARCH-MEDIA-GROWTOPIA.md (search snippets only; page fetches were blocked). None is in waves 0-5, C or D. Each feeds the tavern.
FGT1 [ ] BINGO CARD: 3 x 3 seasonal card of loop actions, cosmetic reward, no streak. M. L-S + L-3D. With 3.11.
FGT2 [ ] HEARTH SPIRIT: heart meter fed with dishes and mugs, decor unlocks by heart size, leap-for-joy cooldown. S-M. L-S + L-3D. Owner: unlock list.
FGT3 [ ] FULL-HOUSE PARTY: all seats taken for a set time = confetti and a small party-decor chance; no gems. S. L-S + L-3D.
FGT4 [ ] FILLED PINATA: load three own items, hit it, they burst as room drops for guests. S-M. L-S + L-3D. With GT11.
FGT5 [ ] STEADY HANDS: tavern-branch node widens the perfect pour window slightly, capped. S. L-S. Owner: the cap.
FGT6 [ ] INFIRMARY DESK: hotel room purpose that levels with use; rest buff before runs, daily named patient. M-L. L-S + L-3D. Owner call (weak source).
FGT7 [ ] WANTS SIGN: pick-an-item sign, no free text. S-M. L-S. Online-gated (wave 5).
FGT8 [ ] TRADE SCHOOL CARD: skippable safety card before the first trade. S. L-S + L-3D. Online-gated (5.4).

## WAVE F-TR: TRAVELLERS REST MEDIA PICKS (1 Dec)
Source: docs/RESEARCH-MEDIA-TRAVELLERS-REST.md (search snippets only, pages blocked). Gems only, nothing expires, no penalty; kill switches in config/tavernDeep.ts.
F-TR1 [ ] TALKING PERCH: an egg hatches in the hotbar over real hours; the bird on a perch says fixed lines about menu and room; counts as decor. S-M. L-S then L-3D, 1 model L-ART.
F-TR2 [ ] FEAST TICKETS: a festival dish pays non-tradeable tickets that buy festival decor. S-M. L-S. With 3.11.
F-TR3 [ ] COOK-OFF GUEST: a travelling cook, same fixed dish, plain rule decides, keepsake, no penalty. S-M. L-S then L-3D. With 3.11.
F-TR4 [ ] WALL DRESSING: paint one wall section, hang clocks and cupboards; counts for appeal and seat comfort inside the cap. S-M. L-S then L-3D.
F-TR5 [ ] TABLE DRESSING: a tablecloth adds comfort to that table's seats inside the seatComfort cap. S. L-S then L-3D.
F-TR6 [ ] BIGGER TRAY: crafted tray or skill lifts TRAY_MAX 3 to 5; pour queue follows. S. L-S.
F-TR7 [ ] DOG DIGGER: adopt a dog, it digs one small find per room visit, no care meters. S-M. L-S then L-3D. After cat art. Owner Q.
F-TR8 [ ] SQUEAK TABLE: rowdy guest cue and chip, hold to calm, ignoring costs only the tip. M. L-S then L-3D.

## STANDING RULES (no build; the manager applies them)
- WHAT IT FEEDS (FB1): every new side activity names its tavern use before it is built (already the MANAGER RULE in ROADMAP); the tester reports the tavern share of a first session (2.15). Hard gate = owner question 46.
- Do not copy (FA, FB): prize wheels, ad spins, premium wheel, random recycler roll, wager games, decaying ownership, paid lanes, login streaks.
- Owner homework (optional, not a build item): the play checklists in FIVE-GAPS-A section 6 and FIVE-GAPS-B section 5; FB checklist item 9 (show three moments to someone new) is the most useful.

## WAVE D-HB2: HABBO ROUND 2 DEC (online visits and safety)
Source: docs/RESEARCH-DEEP-HABBO.md ROUND 2 DEC (search summaries; habbo help pages and habbox blocked). Proposals. Order: H2-2 + H2-3 + H2-5 with O6-O8, H2-1 with O5, H2-4 before TRADE_ENABLED, H2-6 wave 5. No free text, no chance, 13+ rules.
H2-1 [ ] OWNER ROOM CONTROL (kick, timed ban, list, visit cap). M. server + 3D. H2-2 [ ] HIDE WHERE I AM. S. server. H2-3 [ ] SANCTION LADDER + 'why' card. M. server. H2-4 [ ] TRADE PASS gate. S. shared + server. H2-5 [ ] REPORT FROM THE LINE + new-device check. S-M. 3D + server. H2-6 [ ] EVENT SIGN. M. server.

## REJECTED OR PARKED (one line why)
- AU15 PixelLab polish: parked. About 344 generations left by the ledger (not checked live); painter + renders cover it.
- FB13 Today's specialty: parked. Overlaps weekly cravings and nudges a daily habit.
- CP15 move shared modules to client/src/common/ + delete 2D code and CSS: parked until 2D is retired (study: 118 modules outside three/ are still needed).
- Old painterly PNGs loaded into 3D as a quick icon fix: rejected (AU section 4.6: brings the mixed style back).
- Prize wheels, ad spins, random recycler, wager games (FA 1.5-1.7, section 4 warning): rejected, gambling.
- Hades-style stackable difficulty (DP section 2): not an idea row; park until round 2 and the 15 mobs exist.
- DP1, DP18, AU1, AU2: not new work, running (wave 0).

## DOUBTS
- Wave 0 may already deliver most of DP3: with the realm steps hidden, re-time the guide (2.1) before reordering it (2.2).
- CP numbers (44 MB/h, 1526 writes/h) come from a Node simulation of an idle tavern; served play differs. 1.7 must run on the owner's S24 before 2.9, 4.6, 4.7.
- 2.12 Midwinter is tight: 14 days and the same L-S coder as the guide work. The plan says skip it if wave 2 core slips past 8 Dec.
- 1.5 changes guest variety if a pool is used; LRU of ~32 looks should be invisible, but no one has seen it.
- FIXLIST RUN 3D-5 was not written yet when this plan was made; 1.9 may reorder wave 1.

## NIEUWE OWNER-VRAGEN
Vragen 37-48 staan in docs/OWNER-DECISIONS.md, deel H.

## COVERAGE (study idea -> where it went)
| Idea | Where |
|---|---|
| DP1 guide dead end | wave 0 (running) |
| DP2 crypt round 2 | 3.2 (Q33) |
| DP3 first pour in 3 min | 2.2 (Q31) |
| DP4 welcome back card | 2.4 |
| DP5 mine lift | 3.5 (Q34) |
| DP6 metalworks | 3.6 (Q34, Q43) |
| DP7 read the water | 3.10 (Q35) |
| DP8 fish on the chalkboard | 3.9 (Q35) |
| DP9 trip line | 3.1 |
| DP10 cave landmarks | 3.8 |
| DP11 message in the reel | 3.10 |
| DP12 fish signatures | 3.10 |
| DP13 room questions | 3.8 |
| DP14 first-defeat trophies | 3.3 keepsakes (Q42) |
| DP15 lake keeper's ledger | 3.3 keepsakes |
| DP16 supper from the trip | 3.7 |
| DP17 step timings | 2.1 |
| DP18 rod line | wave 0 (running) |
| DP finding: crypt drops unreachable | 3.2 |
| DP finding: ore dead end | 3.6 |
| AU finding 1 / AU2 icons in 3D | wave 0 (running); 4.8 for loading |
| AU finding 2 / AU1 colours | wave 0 (running) |
| AU3 render pilot | 4.4 (Q32) |
| AU4 painter 30 | 4.4 (Q32) |
| AU5 other renders | 4.5 |
| AU6 83 painter icons | 4.5 |
| AU7 style sheet | 4.4 (Q32) |
| AU8 light presets | 4.6 (Q40) |
| AU9 palette ramps + test | 4.2 |
| AU10 char-maker thumbs | 4.5 |
| AU11 own mugs/plates/fish | 4.5 |
| AU12 blocky trees/chunks | 4.5 |
| AU13 skill icons | 4.5 |
| AU14 renown models | 4.3 |
| AU15 PixelLab polish | parked |
| AU metal look (unverified) | checked in 4.6 shots |
| CP1 safe load | 1.1 |
| CP2 avatar memory | 1.5 (Q38) |
| CP3 dispose rest | 1.6 |
| CP4 storage care + rollback | 1.2 |
| CP5 light pool | 4.6 (Q40) |
| CP6 body.glb | 1.8 |
| CP7 quality tier | 2.9 (Q39) |
| CP8 shadows on change | 4.7 |
| CP9 Pixi out of 3D | 4.8 |
| CP10 dynamic import | 4.8 |
| CP11 coalesce saves | 2.10 |
| CP12 error surface | 1.1 (start catch) + 1.4 |
| CP13 measure | 1.7 |
| CP14 one frame loop | 2.11 |
| CP15 common/ + vite outDir | parked; outDir 4.9 |
| FA1 punch toggle 3D | 2.5 |
| FA2 nothing hides you | 4.1 |
| FA3 save file in 3D menu | 1.3 |
| FA4 digging sounds | 2.6 (merged with FB7) |
| FA5 item card everywhere | 3.15 |
| FA6 guide ends at tomorrow | 2.3 |
| FA7 deed stars | 3.3 keepsakes (Q42) |
| FA8 keep mark | 3.16 (Q45) |
| FA9 thumb safety | 2.8 |
| FA10 contents lock | 5.1 (Q48) |
| FA11 visit log | 5.2 |
| FA warning: storage limits new accounts | 5.4 |
| FA don't-copy list | standing rules / rejected |
| FB1 what it feeds | standing rules + 2.15 (Q46) |
| FB2 night card why lines | 2.7 |
| FB3 waved festival | 3.11 |
| FB4 festival food stays | 2.12 (Q41) |
| FB5 guests dress up | 2.12 (Q41) |
| FB6 holiday visitor | 3.11 |
| FB7 material voices | 2.6 |
| FB8 tap fronts | 3.6 (Q43) |
| FB9 order-to-tap colour test | 2.15 |
| FB10 clear first session | 2.15 |
| FB11 swap one daily | 3.12 (Q44) |
| FB12 old hands' page | 3.13 |
| FB13 today's specialty | parked |
| FB14 door and list rules | 5.1 (Q48) |
| FB15 no-chance prize rule | 5.3 (Q47) |

## WAVE D-PW ROUND 2 (research 2 Dec; docs/RESEARCH-DEEP-PIXEL-WORLDS.md ROUND 2 DEC; snippets only, numbers are proposals)
PW11 [ ] TRACKED ORDER PIN: pin up to 2 commissions/quests/guide steps; top-bar progress + world marker. S. L-S (quests.ts) then L-3D. With 3.12.
PW12 [ ] BIG DAILY POOL: 40+ tiny dailies, 3 shown from a seeded shuffle, 1 weekly; inside the commission cap. M. L-S. Same slot as 3.12.
PW13 [ ] SHUFFLE-BAG COMPANIONS: pets unlock by milestones in a seeded no-duplicate order; no roll, no purchase. S-M. After cat art, before PW7.
PW14 [ ] ITEM CARD EVERYWHERE: one card from bag, trade, catalog, board, recipe, chip; shows not-tradeable reason. S. L-3D. With 2.20.
PW15 [ ] NO-PICKUP FLAG FOR OTHERS: bound/noDrop drops stay owner-only with a lock tag. S. L-S. Before online O4.
PW16 [ ] CAPPED WIRING LITE: lever, lamp/door, repeater, max 12 wires per room, no advantage. M. After block-world S3 and C5.

## WAVE D-GP3 GAMEPLAY LOOPS (research 3 Dec; docs/RESEARCH-GAMEPLAY-3DEC.md; ids GP3-1..14, numbers are proposals)
GP3-2 make-max [S, L-S+L-3D] first; GP3-1 try-next card [S-M, with PW11/SH10]; GP3-6 chain pitch [S, L-3D, with 2.6]; GP3-4 splice clue ladder [S-M]; GP3-5 tool sweeps [S-M, balance gate]; then GP3-12, GP3-10, GP3-3 (with SH7); later GP3-7, GP3-8, GP3-9, GP3-11, GP3-13; GP3-14 server after 5.4.

## ECONOMY (owner 2 Dec: "must still be built further"; ROADMAP ECONOMY block EC1-EC15 is the list of record)
Checked 2 Dec: shared/src/config/economy.ts (GOLD_BUY_ENABLED false, GOLD_PRICE_GEMS 50), shared/src/goldBuy.ts + test, ledger.ts + ledgerFold.ts, packs.ts, trade.ts + config/trade.ts (TRADE_ENABLED false, TRADE_NEW_ACCOUNT_MS 3 days, TRADE_DAILY_MAX 20, TRADE_LEGENDARY_ENABLED false, gap warn 3x / 50), gemStacks.ts + test (GEM_DENOMS 500/100/25/5/1, GEM_STACK_MAX_PIECES 12), balance*.ts (realm, pond, cellar, tavern deep, xp), tools/simulate-economy.ts (mine caves in; no crypt round 2, regulars, On the house, claw, gem stacks yet), client/src/ui/moneyWord.ts. No exchange-furniture or market code yet.
Lanes: EC2, EC3, EC4, EC11 = L-S (one at a time, balance files); EC12, EC13 = L-3D; EC14 = L-S (gemStacks) then L-3D (fx/gems3d.ts); EC6 = L-S rules + L-ART pieces; EC1, EC5, EC7, EC8, EC9, EC15 = server coder after Q101 (land + toy blocks solo-playable).
Order: EC3 + EC4 first (they gate every later number), then EC2 (GT7 before any real trade), EC11, EC13, EC14 finish; EC6 rules may land now behind its flag; server: EC1 -> EC5 -> EC7 -> EC15 -> EC8 -> EC9.
Rules for every EC item: no real money, no paid chance, no streaks or expiry (CLAUDE.md 13); every change through applyChange with its own ledger reason; every new faucet gets a balance gate in the same batch; gold stays hidden (EC13) until EC1.
Open owner points: gems in trades (recommended NO), undo window length (PROPOSAL 24 h admin reversal), Q36 commission caps, Q122 trade pass.
