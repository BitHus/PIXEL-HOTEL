# ROADMAP (3D, one clean list; rebuilt 2 Dec 2026)
PC 18:00 (owner 3 Dec): start with docs/team/PC-HANDOVER-3DEC.md (auto deploy secrets, deploy, real-phone look, deeper research). PC research queue (verify cloud research on real wiki pages, host list): docs/team/PC-RESEARCH-QUEUE.md.

The 2D game is frozen; its phases, history and idea pools, plus the old K0-K5 text, are in docs/ROADMAP-2D-ARCHIVE.md.
This file is the LIST OF RECORD. docs/PLAN-BUILD-ORDER.md holds the per-item detail (checked files, tests, lanes); ids match. Specs: PLAN-WAVE-C (C1-C12), PLAN-WORLD-BLEND (W1-W14, P), PLAN-REALM-B1, PLAN-MINE-CAVES, PLAN-ONLINE-3D (O1-O9), PLAN-FUN-MINIGAMES (F1-F4), PLAN-TAVERN-DEEP, PLAN-CONTROLS-MOBS.
Line format: [x] built (where) / [~] part built / [ ] open, id(s), what, size (S under a day, M a few days, L a week+), layer (shared / three / art / server), Q = owner question still open (numbers at the bottom), "Q no" = nothing blocks it.
MERGED lines list every source id (GT = Growtopia, PW = Pixel Worlds, DC/FCC = Cubic Castles, DH/FH/H2 = Habbo, D-TR/F-TR = Travellers Rest, EON/EUI/AF/EE = theme studies, GX/G/TCH = gap studies 2 Dec, DP/AU/CP/FA/FB = 1 Dec studies, VS/GA/GP/IT/TC/HB = 30 Nov studies). Search an id to find its one line.
New research: file it HERE (merge into an existing line when it is the same idea), never as a second list.

## OWNER DECISIONS 3 DEC LATE (look + world; the manager keeps this section current every day)
- [ ] L1 ONE LEGO-STYLE BASEPLATE: one studded plate is the ground under every room, the world and every preview; no separate podiums or shadow discs. Spec: docs/ART-ONE-WORLD-LOOK.md (Fable, in progress). M, art+three. Q no.
- [ ] L2 START IN A TOWN: the castle square (CS1-CS5, flag CASTLE_SQUARE_ENABLED false, ?square=1) becomes the start hub with NPC life, more stalls, first steps there; tavern/plot and build worlds from it. Coders running 3 Dec. M, shared+three. Q flag switch after phone check.
- [ ] L3 ONE VISUAL LANGUAGE: one panel family (Catalog/Book/Avatar wood frame vs flat Menu tiles vs flat bag drawer must match), matching sizes and corner radii, icons rendered from our own 3D models. Spec in progress. L, ui+art.
- [ ] L4 GEM ICON REDO (done when sheet gem-r1 passes), THUMBS_3D pipeline (flag ?thumbs3d=1), AVATAR EAR symmetry fix + test. Workers running 3 Dec. S.
- [~] L6 STATION TIMERS (owner 3 Dec, Travellers Rest style): a small round ring timer, no numbers, only above the brewing barrel / stove / oven; fills while working, green + pop when ready, tap to collect. Worker running 3 Dec. S, three+shared.
- [ ] L7 DODGE ENEMIES (owner 3 Dec: "enemies die schieten, met lasers, die je moet ontwijken"): (a) M4 Ash Bowman archer (PLAN-CONTROLS-MOBS: keeps 4-5 blocks away, 700 ms red aim line on the floor, slow arrow, projectiles in step()); (b) LASER SENTINELS: crypt/mine ruin eye that charges 800 ms with a thin warning line, then fires a beam along a row/column or a slow sweep you roll through (dodge i-frames, 250 ms roll); (c) laser ROOMS in the dungeon (2-3 beams on a rhythm, a safe lane, a lever or gap to stop them) and 'bullet pattern' bosses (Bone King phase 2: radial bursts with gaps); rules: every attack telegraphed (red line / floor glow / sound cue), counter obvious, damage readable, fair on a phone with the stick + dodge button; pure rules in shared (projectile + beam step, deterministic with rng passed in), colour-blind-safe cues (shape + sound, not colour only), accessibility 'slow telegraph' option. Needs docs/PLAN-PHONE-CONTROLS-RUNS.md first (dodge on the phone). M-L, shared+three+art. Q no (balance numbers OWNER OPEN).
- [ ] L8 GUEST-FIRST ACCOUNTS (owner 3 Dec, for online): a new player starts PLAYING AT ONCE as a guest ('noob') account (no signup wall, no password), progress saved on the server under a hidden guest id + this device; a gentle 'Save your game' prompt later (after the first tavern night / first pack / level 3, never blocking) upgrades the SAME account to a real username + password (nothing lost, same items and ledger); guest limits (e.g. no trading/chat until upgraded, quiet rate limits) to keep abuse low; guest cleanup after N days of inactivity; recovery = a one-time recovery code shown at upgrade. CORE RULES STAY (CLAUDE.md 13): username + password only, no email/real name/birthday, ages 13+ ONE checkbox (shown at first start in one line, or at upgrade at the latest: decide with the owner), no real money for gems/packs, safety filters. Fits PLAN-ONLINE-3D O-steps; needs a short design (guest token, device binding, merge on upgrade, abuse limits) before building. M-L, server + shared + three. Q: age-checkbox timing.
- [ ] L9 RESUME (stopped 3 Dec for PC load, restart later one at a time): (a) HAIR + EYEBROWS options sheet A current / B no brows + simple hair / C no brows no hair (FIXLIST O22); (b) START-UP FLOW audit + update to the one look (boot, title, login, character creation, intro, first-steps card, letter; FIXLIST O23). Prompts: see the manager's task text in docs/team/WORKERS-RESUME.md.
- [x] L10 SKILL ICONS R2 (DONE 3 Dec: 92 nodes each its own shape + one accent, fx/skillCharms3d.ts, test re-enabled, Blacksmith tab = sword; sheet docs/art-sheets/skills-icons-r2.png): the 92 node icons + 7 branch emblems were reverted 3 Dec (critic 5/10, silhouettes repeat: eye x3, boot x4, coal dark, copper=iron rock, flame like onion). Keep tools/ores/tab icons. Rebake with e2e/tools/icon-bake.mjs after giving each node its own shape + one accent colour; then re-enable the skills part of iconCharms3d.test.ts. Also: workshopPanel 'Blacksmith' uses the potion icon (wrong).
- [ ] L11 OWNER DECISIONS 3 Dec late: (a) NO HAIR AND NO EYEBROWS on the characters (jolly style; = option C of FIXLIST O22; hair removed from the look and the character maker, hats stay, old saves keep their ids but draw nothing; ear symmetry test stays); supersedes L9(a). (b) Panel width on phone: wait, keep 288/340. (c) Block stack max STAYS 3 (tall is fun). (d) Phone controls: ALL 5 questions answered YES (owner 3 Dec late): build T2-T8 behind ?controls=thumbs, one worker at a time in order T2 -> T3+T4 -> T5,T6 -> T8 -> T7. BUILT 3 Dec (coder, NOTES TWO THUMBS T2-T8): T2-T7 done, T8 spec written (PB_URL only, not run yet); open: ladder Down + chest Use on ACTION, enemy ring + cone; next = owner try-out pocketbarrel.com/?controls=thumbs, then default.
- [ ] L5 REALM REWORK: the random block-terrain world is replaced by a baseplate you build on (G2-2 island looks PARKED: docs/ART-ISLAND-LOOKS.md, reuse trees/landmarks/found-marker/tap card later). Needs the owner's pick of what the baseplate world does. M.

## IDEAS 3 DEC: GAME + PROCESS (manager proposal, owner "zet alles in de roadmap en doe maar")
GAME
- [ ] I1 REAL PLAYTEST EVENING: 2-3 friends play 20 min while the owner watches; watch list docs/team/PLAYTEST-WATCHLIST.md (manager wrote it). Owner.
- [x] I2 FIRST 10 MINUTES POLISH: one worker only on letter -> first guest -> first block -> first seed, after tester 3 Dec B. DONE 3 Dec (8 small fixes, NOTES I2 FIRST 10 MINUTES). Follow-ups below (I2a-I2d).
- [ ] I2a FIRST LAND VISIT: Your land opens on grass with an empty hotbar and no hint where dirt is (the grass top hides it): a one-time arrival line + highlight of a punchable dirt edge, and the punch target glow from the forced steps for plant_dirt / stone_seed. S. shared+three. Q no.
- [ ] I2b BREW WAIT: the first brew is 8 minutes with nothing pointed at in between; show the barrel's countdown in the guide card and point at cook meanwhile (now automatic by order). S. three. Q no.
- [ ] I2c HOTBAR EMPTY AT START: the first minutes show 6 empty hotbar slots (only the punch toggle); starter seeds land in the bag, not the hotbar. Auto-put the first seed/block gained into a free slot. S. three. Q no.
- [x] I2d GUIDE ROUND BUTTON (DONE 3 Dec, owner: the card stays open until the first pour; guideV2HoldOpen, a panel still folds it): after the forced steps the guide folds to a small icon (top-left under the player chip) with a red dot that new players did not open; the "Next:" toast now covers it, owner to decide whether the card stays open until the first pour. Q (owner taste).
- [ ] I3 AMBIENT SOUND: tavern murmur, rain/wind outside, fire crackle, coin tick, soft room tones by place; volume in Settings; off with sound off. sonnet. RUNNING.
- [x] I4 PHOTO MODE "MY PLACE": Menu tile Photo: hides the HUD, a few framing presets, saves a PNG (download/share sheet), optional caption card with tavern name; a "Snapshots" page in the Book keeps the last 12 locally. No upload until online. DONE 3 Dec (NOTES I4 PHOTO MODE).

- [x] I3 AMBIENT SOUND: tavern murmur, rain/wind outside, fire crackle, coin tick, soft room tones by place; volume in Settings; off with sound off. DONE 3 Dec (rain waits for a weather state; see NOTES I3 AMBIENT SOUND).
- [ ] I4 PHOTO MODE "MY PLACE": Menu tile Photo: hides the HUD, a few framing presets, saves a PNG (download/share sheet), optional caption card with tavern name; a "Snapshots" page in the Book keeps the last 12 locally. No upload until online. sonnet. RUNNING.
- [x] (DONE 3 Dec: chalkboard line marketNote) I5 WEEKLY SMALL THING: one calm weekly change players can expect (cravings week + market front table + one commission theme), shown on the chalkboard; no countdown pushing buying. Mostly exists (cravings, CS2 front table): tie together after CS2.
- [~] I6 ONLINE EARLIER: plan to test trading/visiting with 2 accounts step by step on server.pocketbarrel.com. PLAN DONE 3 Dec: docs/PLAN-ONLINE-TEST-2ACC.md (S0 harness + tester gate, S1 presence in one shared space, S2 suite visit read-only (=O5), S3 live chat + safety, S4 SERVER POUCH for a few server-minted kinds, S5 real 2-person trade (pouch only, both confirm, one transaction + ledger), S6 audit / reverse / kill switches; owner D1-D5). Build next: S0.
PROCESS
- [ ] P1 AUTO DEPLOY: workflow ready; owner adds secrets on the PC (PC-HANDOVER-3DEC step 1).
- [x] P2 PREVIEW LINK PER BATCH: cloud/ branches built to pocketbarrel.com/preview/<branch>/ (same workflow style, inert until secrets) so the owner checks a feature on the phone before main. sonnet. DONE 3 Dec (preview-pocketbarrel.yml, api/previewStorage.ts, docs/OPS.md PREVIEW LINKS; needs the 3 secrets to go live).
- [ ] P3 WEEKLY "KIJK & KIES": docs/team/OWNER-WEEKLY-PICKS.md, the manager fills it every Monday: max 5 owner choices with pictures, answer ja/nee/nummer.
- [x] P4 SCREENSHOT TEST IN CI: fixed screens (tavern first view, bag, realm spawn, menu) at 412x915 compared to stored baselines on every push; a diff over the threshold fails with the images attached. sonnet. DONE 3 Dec (e2e/visual/run.mjs, npm run visual, ci.yml job visual; docs/OPS.md SCREENSHOT TEST).
- [ ] P5 E2E CLEANUP: 100+ throwaway e2e/_*.mjs scripts: keep the useful ones as named helpers in e2e/tools/, delete the rest (list in NOTES). haiku. RUNNING.

## FIXED OWNER DECISIONS (do not reopen without the owner)
1. COMBO OF FIVE GAMES (30 Nov): Travellers Rest + Growtopia + Pixel Worlds + Cubic Castles + Habbo, patterns only, original names and art; blocky rounded characters; moving (stick / WASD) is separate from acting.
2. THE TAVERN IS THE HEART (30 Nov, Q46 rule): every new feature names what it gives the tavern (menu, seats, looks or renown) before it is built.
3. ONE WORLD BLEND (Q88, PLAN-WORLD-BLEND): your LAND is block world (realm; the farm moves onto it); tavern, cellar, hotel suite stay furniture rooms joined by door pairs; mine + crypt (+ the lake for now) stay trips.
4. MONEY RULES (ECON-1, Q87): gems = everyday money, shown as "coins"; gold = rare trade money, hidden until the server owns items; real money never buys gems or packs; no gambling, streaks, expiry or paid chance (CLAUDE.md 13); all items tradeable once the server owns them.
0. FREE TO CHANGE (owner 2 Dec): anything from all five games may be built and existing elements may be replaced or changed freely (original art/names, money + safety rules, tavern focus and safe saves still hold).
5. SCOPE RULE (Q86): three things deep first (the tavern, your land, showing off); everything else is a pool; at most 3 NEW systems a month (the manager counts).
6. CASTLE SQUARE (L3, 3 Dec): buying moves to market stalls with NPC sellers on a castle square (the hub; the Grand Hotel stands on it); the in-menu Shop keeps only packs (+ gold rows later). Spec docs/PLAN-CASTLE-SQUARE.md, lines CS1-CS8.

## TOP PRIORITY (owner 2 Dec, audit docs/AUDIT-2DEC.md): ART QUALITY + HUD CUT
A. 3D FURNITURE + ITEM ART REDO (owner: 'very important', above features): audit sheet, art spec, worst ~20 pieces first, before/after sheets (artist fable, docs/art-sheets/furniture-r1.png). Then the rest.
B. ICONS: R7 drinks/dishes DONE, R8 soft outline DONE (uncommitted until deploy); next: 99 skill icons, 3D mug/plate/tray models.
C. HUD CUT live: no rotate buttons, no stick ring, minimal right column (compass + Worlds + Shop + Build), no light/magnifier button (memory hud-owner-rules-hard). Deploy + check at 412x915 and 360x780.
D. Unfiled studies to file: RESEARCH-CONTROLS-CAMERA, RESEARCH-INVENTORY-HUD, RESEARCH-CHAT-UI. Midwinter Lights decide by 8 Dec (Q41).

## NEXT 10 (rebuilt 3 Dec late by the planner; fun per effort, no owner blocker, not built; the old 'must give something to the tavern' rule is RETIRED (owner 3 Dec); no new HUD buttons)
Previous NEXT 10: all 10 DONE (2.7, D-TR1, EC3+EC4, 2.26, 2.13, C6, W-B3, C3, 3.1, 3.15b). Three LANES run in parallel (no shared files between lanes at the same time).
LANE A GEN 2 FINISH (three/realm + art): 1. [x] G2-1 CHUNK CULLING (island under 90k tris / 120 calls on phone; realmChunks, water3d, instancedParts, realmTrees3d; DONE 3 Dec: phone worst 94k -> 70k, PERF-2DEC G2-1) M opus -> 4. G2-2 ISLAND LOOKS (giant crown green, willow art, landmark models + found markers, tappable pieces) M opus artist -> 7. I2a+I2c FIRST LAND VISIT + HOTBAR FILL S sonnet.
LANE B TOOLS + CRAFT (shared rules): 3. WG10 TOOLS + BLOCK FAMILIES + SHOVEL (single-block, faster; family field; tap saving <= 2) S-M opus -> 6. SH7 WORKBENCH DISCOVERY + GP3-3 BENCH HINTS M sonnet -> 9. WG11 TREE FAMILY (logs per kind, tinted planks) M opus.
LANE C TAVERN + EVENT: 1. EV-T MIDWINTER TICKETS (plain bag item, no visible cap, merge by 12 Dec; RUNNING) -> 5. C5 CATCH PLAQUE + CURIO SHELF S-M opus -> 10. WG8b POND CHARM + THE ANGLER guest S-M sonnet -> 8. G5 TAVERN CREST S-M sonnet + artist.
Not in these lanes (owner/SAVE blocked): legacy embed of gen 1 lands, world size 128, ore pockets, chunk streaming. Later: WG9 pond pieces, 3.14 storage chests, D-TR3 wicks, W-B6 block shapes, C9 cogworks. Cleanup: RESEARCH INBOX has duplicate ST3/GP3 rows, I4/W-B7/W-B8 appear open and done.

## DONE: PREVIOUS NEXT 10 (kept for history)
### (old) NEXT 10 (fun per effort, no owner blocker, not built; open wave 1 fixes still go first for any free ui worker)
Done from the previous NEXT 10 (2 Dec, NEWS): 2.27 round on the house (shared/src/onTheHouse.ts), C1 Lantern Glass (shared/src/inspect.ts), G4 regulars (shared/src/regulars.ts), W1 + W2 tavern plot + front (shared/src/realm/plots.ts, three/realm/tavernFront3d.ts).
1. 2.7 NIGHT CARD WHY LINES (FB2, CR-1): best seller, what ran out, who left unhappy, each a tap to the fix. S-M. shared+three. DONE 2 Dec (shared/src/tavernNightWhy.ts).
2. D-TR1 WAITING BENCH + DOOR LINE: guests with no seat queue; benches lengthen it. S-M. shared+three+art. DONE 2 Dec (shared/src/queue.ts, waiting_bench).
3. EC3+EC4 ECONOMY GATES + 3D SIMULATE (ECONOMY block): anti-inflation gates for every new faucet + npm run simulate over the 3D loops. S-M. shared+tools. DONE 2 Dec (shared/src/balanceFaucets.ts + .test.ts, simulate section EC3/EC4; NOTES EC3 ANTI-INFLATION GATES).
4. 2.26 GX7+EUI9 COIN CHIPS BY SIZE + MONEY FEEDBACK (pairs with EC14 gem stacks). S. three. DONE 2 Dec (three/fx/moneyChips.ts + moneyFly3d.ts, tavern pay gems; NOTES 2.26 COIN CHIPS; crypt/mine/realm wiring = hook GemField.onArrive).
5. 2.13 RIDDLE ORDERS, then THE WHOLE ROUND (GP2; Q30 decided). M each. shared+three. DONE 2 Dec (shared/src/riddle.ts, riddleGuess.ts, wholeRound.ts, three/tavern/riddle3d.ts).
6. C6 LOUD SINGER + NOTABLE GUESTS (+GT9 botanist, FH3 house critic, NC-1; Q80 decided). S-M. shared+three. DONE 2 Dec (shared/src/song.ts, notables.ts, visitors.ts, guestKinds.ts; three/tavern/visitors3d.ts; NOTES C6 SINGER + VISITORS; looks + plaque art open).
7. W-B3 = DC11 REAL JUMP + AIRBORNE BUILD (B3, CC gaps G1/G3/G4; Q52 decided). S-M. shared+three. DONE 2 Dec (shared/src/realm/jump.ts; not seen in a browser).
8. C3 TOY BLOCKS (+FCC1 chime tiles, IT8; Q28 decided): song block, spring cushion, bell, lantern; never dice. M. shared+three+art. DONE 2 Dec (shared/src/toyBlocks.ts, realm/toys.ts, three/realm/realmToys3d.ts; NOTES C3 TOY BLOCKS; second set + tap-to-change-note not built).
9. 3.1 TRIP LINE + EXIT CARD + HAUL VALUE (DP9, PW10, FPW4). S. shared+three. DONE 2 Dec (shared/src/tripLine.ts, three/core/tripCard3d.ts).
10. 3.15b ITEM CARD EVERYWHERE + LONG-PRESS TIP (PW14, EUI5, FA5). S. three. DONE 2 Dec except hotbar slots + 3D drops (hooks listed in NOTES ITEM TIP).

## WAVE 1: FIX WHAT IS BROKEN OR RISKS SAVES
- [x] 1.1 SAFE LOAD (CP1): backup only after the game runs, damaged saves kept, recovery card. S-M. shared+three. (NEWS 1 Dec SAFE LOAD, three/core/bootError.ts)
- [x] 1.2 STORAGE CARE (CP4): failed write told once, old keys cleaned, newer save never touched. S. shared. (same batch)
- [x] 1.3 SAVE FILE IN THE 3D MENU (FA3): export / import. S. three. (three/core/saveFile3d.ts)
- [x] 1.4 NO SILENT BLACK SCREEN (CP12): context-loss card. S. three. (three/core/contextLoss3d.ts)
- [x] 1.5 AVATAR MEMORY BOUNDED (CP2, Q38): LRU of 32 looks + dispose. S-M. three. (refLru.ts, NEWS 2 Dec CODE HEALTH 4+5)
- [x] 1.6 DISPOSE THE REST (CP3): markers, poofs, drops, InstancedMesh, farm grass texture. S. three. Q no.
- [x] 1.7 MEASURE FIRST (CP13): debug stats overlay; one run on the owner's S24 still wanted. S. three. (three/core/debugStats3d.ts)
- [x] 1.8 DO NOT WAIT FOR body.glb (CP6). S. three. (core/boot.ts loads it only when BLOCKY_CHARACTERS is off)
- [x] 1.9a RUN 3D-5 #3 walk ring + arrow on the sill or a tree. S. three. Q no.
- [x] 1.9b RUN 3D-5 #5 lakeside cast leaves the avatar standing in the water. S. shared. Q no.
- [x] 1.9c RUN 3D-5 #8 crypt chest: avatar ends inside the chest on the far side. S. three. Q no.
- [x] 1.9d RUN 3D-5 #9 + TESTER 2 DEC #10 phone first view: bar, taps, stove off screen; steam cubes read as dice. S. three. Q no.
- [x] 1.9e RUN 3D-5 #10 crypt readability (wall caps read as floor, slimes in the void). S-M. three. Q no. (coder 2 Dec: dark cut-away cap on low walls, enemies only in line of sight; not seen in a browser)
- [x] 1.9f RUN 3D-5 LOW #12-#14, #16-#18: guests inside the avatar, white hood box, dim avatar at the door, double roast turnip, night card seat name, old-guide key. S each. three/shared. Q no. (coder 2 Dec, all six by code + tests; not seen in a browser)
- [x] 1.9g RUN 3D-5 #4 near-black ground drops: re-check after the AU1 colour fix. S. three. Q no. (coder 2 Dec: itemColor fixed it for crops; dark items lifted by readableColor; not seen)
- [x] 1.11 TESTER 2 DEC #9: camera not centred after realm -> tavern on a phone. S. three. Q no. (coder 2 Dec: phone arrival zoom centres the avatar; not seen)
- [x] 1.13 FREE CAMERA ROTATION (owner 2 Dec): twist + rotate control + free right-drag + Z / C, Settings Camera Free / Snap, yaw per session (core/yawCtl.ts, rotateControl3d.ts; d865ff6). S. three. Q no. Feel on a real phone = owner. Review fixes running 2 Dec (docs/REVIEW-2DEC-CAMERA.md).
- [~] 1.12 UI PASS 1 Dec OPEN 1-8: rank-up toast over panels, tan guide/menu buttons, small .btn, Account group in the 3D menu, 4 px item card, tray chip 10 px, long Taps lines. S each. three. Q no. (2 Dec: 2/4/6/7 done, NEWS SMALL 3D+UI FIXES; 1/3/5/8 open)
- [ ] 1.10 OPS: VPS security updates + reboot; redeploy the server for SAVE 53 before the next live push. S. server. Q no (a few minutes of downtime).
- [ ] 1.14 OPS STANDING CHECKLIST (incident 2 Dec, docs/OPS.md INCIDENT): before every domain renewal and once a quarter: registrar CONTACT VERIFICATION done (a failed one parks the domain), A records pocketbarrel.com / www / server = the VPS IP, cert expiry, off-box backup. S. owner+ops. Q no (owner holds the registrar login).
- [x] 1.15 TEAM TOOLING: npm run verify:snapshot, npm run shots (visual regression, one browser worker), npm run icon-sheet (docs/TOOLS.md TEAM TOOLING, NEWS 2 Dec). S. tools. Q no.
- [x] DP1 TUTORIAL DEAD END: 15 guide steps the 3D game cannot do yet are hidden (guide v2 available false), stuck players freed. S. shared+three. Q no. (NEWS 1 Dec, three/game/guideSenders.test.ts)
- [~] DP18 ROD LINE: the fishing line is drawn from the rod in 3D (three/game/lakePlay3d.ts); the tester check is still open. S. three. Q no.
- [~] AU2 FAMILY ICONS IN 3D: the 10 gear family pictures are live (three/core/familyIcons.ts); the other families follow with 4.5. S. three+art. Q no.

## WAVE 2: FIRST MINUTES AND TAVERN FUN (the 1st "deep" thing)
- [x] 2.1 STEP TIMINGS (DP17): debug list of when each guide step ticked. S. three. Q no.
- [x] 2.2 FIRST POUR IN ABOUT 3 MINUTES (DP3, Q31): guide v2 pours right after the walk; the start=bar trial pours in ~16 s. (NEWS 1 Dec guide; 2.15 measures it)
- [ ] 2.3 THE GUIDE ENDS AT TOMORROW'S DOOR (FA6): last steps open Quests, the board and the craving (guideV2.json has none). S. shared. Q no.
- [x] 2.4 WELCOME BACK CARD (DP4 = EE1 = VG-9): ready things, tap to go, no gift. (three/game/welcomeBack3d.ts, shared awaySummary)
- [x] 2.5 PUNCH TOGGLE IN 3D (FA1, OB-4): pickaxe button; matters on the land after W4. S. three. Q no.
- [x] 2.6 + 2.17 BLOCK FEEL (FA4, FB7, B2-lite, B5): exact ghost incl. stairs, material voices, pitch, crack stages. (NEWS 1 Dec)
- [x] 2.7 NIGHT CARD WHY LINES (FB2 = CR-1 closing report). S-M. shared+three. Q no. (shared/src/tavernNightWhy.ts, three/tavern/night3d.ts; NOTES NIGHT WHY LINES)
- [~] 2.8 CONTROLS IN RUNS (Q8-Q10, FA9): dodge + attack button + stick/WASD in crypt and mine built (shared/src/dungeon/combat.ts, NEWS 2 Dec Q8 PORT); left: FA9 thumb-gap test, ONE TARGET outline. S. three. Q no.
- [~] 2.9 PHONE QUALITY TIER (CP7): DPR 1.5 + 1024 shadow, "Low" = no shadows; after the S24 numbers. S. three. Q39. (2 Dec: built, core/quality3d.ts + qualityStage3d.ts + stage.ts, Settings Effects 'Quality: Auto / High / Medium / Low', auto = PC High, phone Medium, weak Low + startup probe, FLAG QUALITY_AUTO_ENABLED OFF until the owner judges Medium; numbers docs/PERF-2DEC.md. OPEN: a real S24 run, the realm's own sun shadow not tiered yet)
- [x] 2.10 FEWER SAVE WRITES (CP11): 500 ms coalesce + flush on hide. (SAVE_COALESCE_MS, NEWS 2 Dec)
- [x] 2.11 ONE FRAME LOOP (CP14): guide loops tick in the one loop. (NEWS 2 Dec MAIN SPLIT, core/frameLoop3d.ts)
- [x] 2.12 MIDWINTER LIGHTS THIN (EVENTS 3, FB4 food stays, FB5 guests dress up; Q25 thin): DATE-BOUND, starts 15 Dec, skip if not ready by 8 Dec. M. shared+art. Q41. DONE 3 Dec (owner L4 + L5, NOTES MIDWINTER LIGHTS): EV3-1 loop (5 warm serves, 3 realm lanterns, a pine bough), Pinewarm cider (event-only), limited lantern string + stamp 2026, season look ST3-1 + ST3-2 (snow tops, cool tint, warm lanterns; outside only), Menu tile card, kill switch MIDWINTER_ENABLED, ?season=midwinter. POLISH DONE 3 Dec (lantern string model, 4 icons, falling snow, table candles, dressed guests). Open: CS7 square part.
- [x] 2.13 RIDDLE ORDERS (1 in 8 guests, +25% tip), then THE WHOLE ROUND (GP2; Q30 decided). M each. shared+three. Q no. (2 Dec: riddle.ts + data/riddleTags.json + riddleGuess.ts, wholeRound.ts, three/tavern/riddle3d.ts; NOTES RIDDLE ORDERS + WHOLE ROUND. OPEN: whole-round gem tip 0 (renown only, EC3 new-stage ceiling), owner may want one; not seen in a browser)
- [~] 2.14 K1 LEFTOVERS: seat line, edge chips, compact renown cards done (NEWS 1 Dec); left: 12-guest phone check. S. three. Q36 (commission caps).
- [ ] 2.15 TESTER "FIRST 10 MINUTES" (FB1 tavern share, FB9 order/tap colours, FB10 nothing covers the room), after the owner's play day. S. tester. Q46.
- [x] 2.16a F1 TAVERN CLAW (SAVE 51) + F2 MUG TOWER + BARREL BOWLING. (shared/src/claw.ts, three/tavern/claw3d.ts, mugTower.ts, barrelBowling.ts)
- [ ] 2.16b F3 MINIGAME BOARD: chalkboard of your bests; guests play for show (Q62 decided). S. three. Q no.
- [ ] 2.16c F4 CELLAR RATS = FPW7 NIGHT INTRUDER: one skill round in the cellar on tavern night, worst loss one mug. S-M. shared+three. Q no.
- [ ] 2.16d F4 BARD'S BEAT (+PT-1 pastimes) and DARTS 2.0 (aim + power swipe). S-M each. three. Q no.
- [x] 2.18 BLOCK REALM S1-S4 (B1): realm on the save (SAVE 52), 3D realm, drops, cracks, Quick break. (shared/src/realm, three/realm, NEWS 2 Dec). Next slices: wave W.
- [x] 2.19 COMPACT HUD (EUI1 bag drawer slides up, EUI2 chat drawer slides down). (NEWS 2 Dec, core/chatDrawer3d.ts)
- [~] 2.20 TRADE WINDOW (EUI4): pure rules + debug panel (shared/src/trade.ts, three/game/trade3d.ts), TRADE_ENABLED false; real trades = EC7 (ECONOMY block). L. Q no.
- [~] 2.21 Q84 CONTROLS BY PLACE: trial built (?controls=place / Settings); the owner plays both and picks. S. three. Q84.
- [~] 2.22 Q85 START BEHIND YOUR BAR: trial built (?start=bar, shared/src/startBar.ts); the owner picks. S. shared+three. Q85.
- [x] 2.23 Q86 SCOPE RULE: standing rule (header 5).
- [~] 2.24 Q87 MONEY WORD "coins" (= EC12): ONE constant client/src/ui/moneyWord.ts (MONEY_WORDS, now "coins"; flip it to change every text), pill says Coins (core/hud.ts), claw uses free tries (no token wallet); left: sweep every 3D player text through moneyWord. S. three. Q no (owner may flip coins / gems later).
- [~] 2.25 Q88 ONE WORLD: door trial built (W0); the rest is wave W.
- [x] (done 2 Dec, tavern; runs via GemField.onArrive still to wire) 2.26 GX7 COIN CHIPS BY SIZE + EUI9 MONEY FEEDBACK: fixed colour/size per 1/5/10/50/100, +N chip flies into the pill; use the EC14 gem denominations (1/5/25/100/500) so ground and HUD match. S. three. Q no.
- [x] 2.27 GX1+G1 ROUND ON THE HOUSE (solo): treat from the tray, cheer, renown max 3 a night; visitors = 5.13. S-M. shared+three. Q no.
- [x] 2.28 D-TR9 LANTERN EYE (one-tap needs view, V key). (three/tavern/lanternEye.ts, lanternEye3d.ts) HUD button removed by owner 2 Dec, code kept behind a flag (LANTERN_EYE_BUTTON_ENABLED=false).
- [x] 2.29 C2 EMOTES + PHRASE WHEEL IN 3D. (three/game/emotes3d.ts, emotes3dModel.ts, chat drawer phrases); guests cheering back: check in play.

## WAVE W: YOUR LAND (one world blend, PLAN-WORLD-BLEND; realm slices B2-B7 of PLAN-BLOCKS-CUBIC; the 2nd "deep" thing)
- [x] W0 ONE WORLD DOOR TRIAL (Q88): ?world=one, tavern back door <-> realm door. (three/game/oneWorld.ts, realm/realmPortal.ts)
- [x] W1 TAVERN PLOT RULE: protected footprint, doorstep = spawn, shaft house + pond plots. S. shared. Q no.
- [x] W2 TAVERN FRONT ON THE LAND (+TCH13 DOORSTEP: crest sign, season flowerbed, snow, warm windows; B7). M. three+art. Q107.
- [x] W3 TRAVEL PANEL in one-world mode (Worlds -> Travel: runs, lakeside). S. three. Q no.
- [x] W4 NO BLOCKS IN ROOMS rule ("Blocks go on your land"), flag. S. shared+three. Q no (Q88 decided). (2 Dec: ROOM_BLOCKS_ENABLED + 'not_here', one-world sets it off; room blocks move out at P.)
- [ ] W5 FARM ON THE LAND: farmToRealm rule + migration code (shipped in P). M. shared. Q104.
- [~] W6 POND BY THE TAVERN (+GA5 your pond shapes which fish bite): fish/h capped at the lakeside's. S-M. shared+three. Q103. (2 Dec: rules, water look, API and gate DONE (NOTES W6 POND); open: wire lakePlay3d place.pond into realm3d/realmInput3d; GA5 open)
- [x] W7 SHAFT HOUSE on the land: mine lift picker + crypt sign. S-M. three+art. Q no.
- [ ] W8 GUIDE "YOUR LAND" CHAPTER (+FCC2 deed moment): re-enable punch/seed/plant steps on the real plot; delete build_tavern. S. shared. Q no.
- [~] H1-H6 SMALL HUB (H1 Travel map + Rooms tab DONE 2 Dec; H2 = GH1-GH3 lobby + lift plate + 2 landings + suite main door DONE 2 Dec, NOTES GRAND HOTEL LOBBY; rest open) (PLAN-OVERWORLD): Travel map + Rooms tab (W3 folded in), Grand Hotel lobby + lift + corridors, townsfolk rooms + read-only visit scene, lobby life + events; no walkable town (maybe later). H2 + H3 (+ H4, H5) coder-ready spec: docs/PLAN-GRAND-HOTEL.md (slices GH1-GH10: H2 = GH1-GH3, H3 = GH4-GH6). Owner 2 Dec: small hub confirmed (no walkable town); W2 front done. M-L. shared+three+art. Q OV1-OV9, G1-G10 (GH1 may start on the recommended answers).
- [~] W9 LAND FEEL: realm sound bed + footsteps (DC18 = CC gap G7), outside-only day light (AF9, Q95). S each. three. Q no. (2 Dec: wind + birds by day / crickets by night outdoors and footsteps by surface built; game/soundWire3d.ts still to be called from main.ts; day light open)
- [x] W-B3 = DC11 REAL JUMP + AIRBORNE BUILD (B3, CC G1/G3/G4; Q52 decided, replaces Q11 "no jump yet"). S-M. shared+three. Q no. (2 Dec: jump.ts stepMotion apex 1.3 / gravity / coyote 100 / buffer 120, tower move under the feet, hop pause 120 ms only after a still place; NOTES REALM JUMP W-B3; browser feel check open)
- [ ] W-B4 NOTHING HIDES YOU for BLOCK STACKS (4.1 part 2, B4, Q57); the furniture fade is built (three/core/occlusion.ts). M. three. Q no.
- [ ] W-B5 DC12 INSTANT FEEL (CC G2/G5): predict crack/thock, roll back on refusal, queue 2 hits. S-M. three+shared. Q no.
- [ ] W-B6 BLOCK SHAPES (B6, IT1, IT3): slabs, posts, rails, roofs, doors, hatches, windows (stairs built: shared/src/stairs.ts). M each. shared+three+art. Q no.
- [x] (DONE 3 Dec; no quest counts block_place, checked) W-B7 DC16 UNDO LINE (last hold-line, 6 s; CC G6). S. three. Q no.
- [ ] W-B8 BASIC TERRAIN GROWS IN 30-45 s + ripe count + hardness per block (GP3, GP6). S. shared. Q (numbers).
- [ ] W-B7 DC16 UNDO LINE (last hold-line, 6 s; CC G6). S. three. Q no.
- [x] W-B8 BASIC TERRAIN GROWS IN 30-45 s + ripe count + hardness per block (GP3, GP6). S. shared. Q (numbers).
- [ ] OW1-OW15 ONE BIG SEEDED ISLAND, GEN 2 (owner 2 Dec "too random", "square block"; docs/RESEARCH-ONE-WORLD-DESIGN.md R1-R15): 96 x 96 island with a sea ring, own the centre 3 x 3 chunks, buy any touching 16 x 16 chunk (feeds W10); anchors first (flat homestead pad + 5-block blend, lake 60-120 cols 10-14 from the door, stream, 2-wide paths, 4-6 prefab landmarks, lava only at a far vent), noise second (wavelength 40 + 16, not 9 + 4), tree groves (5-7, 6-14 trees each), soft biome borders, validator retry; seamless door (250 ms wipe, same yaw/zoom, face away); 3 seed previews at the start; gen 1 saves keep terrain + a "move to a new island" card. M-L. shared+three. Q (owner: sizes, chunk prices, move card).
- [ ] W-P PROMOTE ONE WORLD TO DEFAULT: tester pass + the owner's 10 minutes; SAVE 54 room blocks out, SAVE 55 farm to land, CLAUDE.md 5 rewrite. M. shared+three. Q109.
- [ ] W10 LAND BUYING + PLOT PREVIEW (DC5 land by renown + gem fee, Q67 decided; DC17 = CC G8). S. shared+three. Q no (numbers through simulate).
- [ ] W11 delete farm-room + room-block code paths and /voxel.html (after P). S. shared+three. Q no.
- [ ] W13 ONE DESCENT: mine + crypt joined (REVIEW C6). L. shared+three. Q no.
- [ ] W14 retire the lakeside (only on the owner's word). S. Q103.
- [ ] DC1+GT6+C11a SKY, WEATHER AND WINDOW VIEWS: one mood/view table (realm moods, window views, rain/snow at the windows; mood only, earned never bought; Q78, Q82 decided). S-M. shared+three. Q no.
- [ ] DC2 SURVEYOR'S TASKS: 6 land jobs that teach the blocks (pairs with W8). S-M. shared+three. Q no.
- [ ] DC3 SPRING PAD AND GLAZE (after the jump; pushes, never hurts, Q68). S-M. shared+three. Q no.
- [ ] GT5+PW8+DC6 WAYSTONES / HOPSTONES: paired warps inside your own land and rooms only; earned, never in a pack (Q78). M. shared+three. Q no.
- [ ] DC4+FPW8+EE4+K4+GP9+TC19+F4 SKY-BLOCK RACE = PARKOUR LANE: start, checkpoints, finish, best-time ghost, trophy only (Q68). M. shared+three. Q no (after the jump).
- [ ] DC7 CORK POPPER + SWEEP BAR: timed hazards that push, never hurt. M. shared+three. Q no.
- [ ] DC15 LANTERN HUNT: 5 seeded hidden glimmers, cosmetic, no chance (with 3.11). S-M. shared+three. Q no.
- [ ] GT10 PLANTER BOX 3 x 3 (counts 9 against the plant cap). M. shared+three. Q no.
- [ ] FCC6 SMALL STORY REALM: 3 signs, a gate, a recipe chest (after C9). M. shared+three. Q no.
- [ ] G6 WILD PATCHES: 6-8 forage spots regrow (herbs, berries, mushrooms), dish/brew inputs only; the season picks which. S-M. shared+three+art. Q no.
- [ ] SM-1+GX4+G8+5.3 SLOW MAKERS ON THE LAND: hen yard (eggs, later milk), beehive, cheese press on a 1 h / 8-12 h / 24 h / 3 d ladder; nothing spoils, NO care meters. M. shared+three+art. Q112.

## WORLD GAMEPLAY W-G (owner 2 Dec: one BIGGER designed-random world with tavern, farm, fishing, trees together; trees spawn, fish in water blocks, build your own ponds; "too random" + "tavern to a square block" fixed; spec docs/PLAN-WORLD-GAMEPLAY.md; part of the 2nd "deep" thing, 2 new systems: trees, water)
Existing lines this wave leans on stay where they are (not repeated here): W5 farm to land, W6 pond, W8 guide, W10 land strips, W14 lakeside, W-P promote, W-B5 feel, W-B6 shapes, G6 wild patches, DC1 weather, DC2 surveyor, DC15 lantern hunt, C5 catch plaque, C6 notables, 3.9 / 3.10 / 3.10b fishing, 3.24 dish packs, 3.33 peddler, SM-1 slow makers, O9 land visits, EC10 sinks.
- [x] WG1 TREE RULES: tree entities on the realm (wild trees computed from the seed, also on gen 1 lands; chop, regrow 20 min, saplings plant + grow, cap), 0 gems, wood/h <= the lakeside's (new balanceWorld.ts). M. shared+api. NO SAVE bump (optional realm.trees). Q WG-Q4. DONE 2 Dec (coder): NOTES WG1 TREE RULES; OPEN: walk collision with trunks (HOOK for WG2/three), gen 2 wild trees, kind extras (bark, cones, berries).
- [ ] WG2 TREE ART + 3D: 5 wild kinds x 3 stages + stump, instanced, leaf burst; art sheet + critic first. M. art+three. Q no. ART DONE 2 Dec (artist r1): client/src/three/models/trees.ts + gallery ?trees=1 + docs/art-sheets/trees-r1.png, NOTES WG2 TREE ART; 3D DONE 2 Dec (coder): three/realm/realmTrees3d.ts (one InstancedMesh per look in view, chunk view test, sway, jiggle + leaf burst, 600 ms fall, tap/hold chop via realmChop, sapling via realmPlantTree, trunks solid for the walk: shared walk.ts setRealmTrunks), NOTES WG2 TREES 3D, sheet docs/art-sheets/trees-in-game.png. OPEN: airborne jump ignores trunks (jump.ts), willow own art, owner look of the gold giant crown.
- [x] WG3 SEAMLESS DOOR: 300 ms push-through tavern <-> land (no black cut, same yaw and light, doorstep first view, window snapshot); also the shaft house. S-M. three. Q WG-Q2. DONE 2 Dec (coder): push-through + preload + night/zoom match + 400 ms music fade + reduced-motion cut; e2e/tools/doorpush.mjs 0 black frames in 5 round trips. OPEN: window snapshot, shaft house / cave mouth push, first-visit homestead camera (NOTES WG3 SEAMLESS DOOR).
- [x] WG4 WATER BLOCK (shared rules + bucket + API DONE 2 Dec, no SAVE bump: optional realm.water/bucket; 3D water mesh + bucket UI DONE 3 Dec, NOTES REALM WATER 3D): saved water kind, forged bucket, BASIN RULE (no fluid sim: water only in a closed cell, a holding block cannot be punched), bodies, caps; pond.ts -> water.ts. M. shared+three. SAVE bump (guard). Q WG-Q4.
- [x] WG5 FISH ANY WATER (shared + API + gates DONE 2 Dec; 3D cast at any water DONE 3 Dec, NOTES REALM WATER 3D): the lake reel in every body of 6+ surface cells, table by size / depth / region (legendary only in natural water), every tier <= lakeside fish/h. S-M. shared+three. Q no. (extends W6)
- [ ] WG6 GEN 2 WORLD (CORE GENERATOR DONE 2 Dec, coder: shared/src/realm/gen2/ + data/worldLayouts.json, 96 x 96 island; GEN 2 ON 3 Dec for NEW games (REALM_GEN2_ENABLED true: wild trees from the island, pieces drawn, claim + wilds rules, worldStartYield gate, sea edge face, L6 12-cell lava-free door zone; NOTES REALM GEN 2 ON); NOTES REALM GEN 2. OPEN: legacy embed + key shift (SAVE WORLD 2), 128 size, 3D water/trees/gate/streaming, regions ground blocks art, ore pockets): 128 x 128, claim (40 -> 96) + wilds, 5 layout templates, terraces, lake, river, HOMESTEAD stamp (path, fenced garden, pond, framing trees, well, signpost), road + gate; gen 1 lands embedded (keys shifted 2 chunks, nothing lost); chunk streaming, phone budget 120 calls / 80k tris. L. shared+three. SAVE bump WORLD 2; golden hash per template (gen 1 hash untouched). Q WG-Q1, WG-Q5.
- [ ] WG7 REGIONS: meadow + 3 of 5 (birchwood, pine heights, marsh, heath, orchard dell): ground, tree kinds, fish, one SIGNATURE INGREDIENT each (WG-I1); carries G6. M. shared+art. Q WG-Q5.
- [~] WG8 POND STOCKING + POND CHARM (= GA5 of W6): STOCKING BUILT 3 Dec (shared/src/realm/pondStock.ts, Menu tile Pond, shadows; NO SAVE bump: optional RealmState.pondStock); CHARM (garden view appeal, renown one-offs, the Angler) still open: release caught fish (they swim; stocked kinds bite more within their rank), garden view appeal max +6, renown one-offs, the Angler guest. S-M. shared+three. SAVE bump. Q WG-Q4. [RESEARCH-NEXT-BUILDS-3DEC Q2: release keeps size, stock only changes the bite table, no death or feeding, cap 6 per pond]
- [ ] WG9 POND PIECES + LIFE: lilies, reeds, stepping stones, pier plank, spout, fireflies, frog (WG-I9). M. art+three. Q no (with W-B6).
- [x] WG10 TOOLS + BLOCK FAMILIES: family field (soil, wood, stone, glass, metal; water waits for a water block), the right tool needs fewer hits (tier factor, one block), auto-picked; shovel. S-M. shared. Q no (numbers through simulate). DONE 3 Dec (NOTES WG10 TOOLS + FAMILIES); OPEN: 3D crack/hand hooks (lane A), shovel value on 1-hit soil (owner).
- [ ] WG11 TREE FAMILY: fruit trees only from sapling splice, log blocks, plank tints. M. shared+art. Q no.
- [~] (PARTLY DONE 3 Dec: rules + toast for well, path pride, mill, stones, hollow oak; no art, no WG-I4/I7) WG12 FIRST LANDMARKS: old well (WG-I2), path pride (WG-I5), guests seen on the path (WG-I4), then mill / standing stones / hollow oak (WG-I3) and 5 secret spots (WG-I7, with DC15); fixed lists, once each. S each + M art. shared+three+art. SAVE bump once. Q no.
- [ ] WG13 = W-P + W5 + W14 PROMOTE: the world is the default, farm and lakeside move in, Travel + gate; CLAUDE.md 5 / 10b / 10d rewrite. M. shared+three. SAVE 54, 55 + lakeside. Q109, WG-Q3.
- [ ] WG14 LATER POOL: terrace seats on the land (WG-I10), pier + lake light (WG-I11), wanderers' camp (WG-I12), seasons (WG-I8), coach card (WG-I13), rain barrel (WG-I14), tavern-in-world embed trial (option B). L each. Q per item.
- Owner questions WG-Q1..Q5 (recommended YES each): claim + wilds on a 128 world; tavern stays a room with a seamless door; lakeside + farm move into the world; no coins from trees / water / ponds (items, appeal, renown only); regions by seed, old lands kept in the middle. Text: PLAN-WORLD-GAMEPLAY 10.

## CASTLE SQUARE CS (owner L3, 3 Dec: a castle square with market stalls run by NPC sellers; the Shop keeps only packs; spec docs/PLAN-CASTLE-SQUARE.md; ONE new system that REPLACES the catalog list; no SAVE bump in CS1-CS5; flags CASTLE_SQUARE_ENABLED + SHOP_PACKS_ONLY default OFF until the owner has seen it)
Leans on (not repeated): H1 Travel map, H2 Grand Hotel lobby, EC8 seeds pack price brake, EC9 player stalls, 3.11 festival frame, 3.33 peddler, EC5/EC6 gold rows.
- [x] CS1 THE SQUARE + 2 STALLS (done 3 Dec, coder; the square's data lives in shared/data/stalls.json `square`, no square.json): fixed data room (22 x 14 cells), castle backdrop, well, south arch, Travel pin; The Seed Barrow (seeds) + Plank & Peg (carpenter) with sellers and the stall panel; 6 covered stalls; shared/src/square.ts stallOfItem / stallStock + tests; GameAPI getSquare; catalog untouched; budget 120 draw calls / 90k tris. M. shared+three+art. Q no.
- [x] CS2 SQUARE LIFE + HOTEL DOOR: seller lines (squareLines.json; craving / tap-low / renown aware, banned-word test), 4-6 browsing townsfolk, weekly front table with next week shown, notice board, Grand Hotel front door on the square. DONE 3 Dec (coder, NOTES CASTLE SQUARE CS2; + SH14 dressing: lanes, fenced flower beds, lamp posts; 57 calls / 83k tris). S-M. shared+three. Q CQ2, CQ3.
- [x] CS3 THE OTHER STOCK STALLS: DONE 3 Dec (worker, NOTES CASTLE SQUARE CS3; flag still off; soft cap 20 + fixed lists OWNER OPEN). cooper (working tavern pieces), block mason (blocks + styles), weaver (hats), smith (Forge panel + potion / key shelf), Parcel Counter (packs, odds on the card); every inCatalog thing in exactly one stall (test). M. shared+three+art. Q no. [RESEARCH-NEXT-BUILDS-3DEC Q4: 6-8 fixed rows + 1 weekly row, basics never sold out, soft cap 20 per day]
- [x] CS4 SHOP SHRINK: Shop = Packs + Find it (which stall sells X); guide first-buy step via the square; Build list link (+ re-order, CQ1); buyAtStall wrapper for P5; default ON only after a tester pass + the owner's 10 minutes. S-M. shared+three. Q CQ1, CQ5. DONE 3 Dec behind SHOP_PACKS_ONLY (off; ?packsonly=1 with ?square=1; NOTES CASTLE SQUARE CS4 CS5): Packs + Find it, buyAtStall (every stall buy goes through it), Build pieces 'More at the square'; the guide's spend step needs no rewire (the coin pill opens Packs). OPEN: re-order from Build (CQ1), default ON (CQ5: tester + owner).
- [x] CS5 THE ODD SHELF: weekly shelf of 6 from other stalls (spotlight only, normal prices), hosts the peddler (3.33) + the claw cabinet. S. shared+three. Q117. DONE 3 Dec (flag still off): Pim's stall open (claw cabinet fixed + 6 weekly picks + next week named, squareShelf.ts). OPEN: the peddler (3.33 not built).
- [x] CS6 PRICE LINE on the Basic Seeds Pack card + the seed seller's line (display; moving numbers arrive with EC8). S. shared+three. Q no.
- [ ] CS7 SQUARE EVENTS: festival dressing hooks + Midwinter Lights look on the square (with 3.11). M. three+art. Q41.
- [ ] CS8 LATER: TRADERS' ROW = player stalls on the square (= EC9, after EC1 + EC7). L. server+shared+three. Q no.
- Owner questions CQ1..CQ5 (advice: yes / yes / yes / later / yes): re-order from Build mode; small fixed square with the hotel door; weekly spotlight only, everything always for sale; new plain goods at stalls later via simulate; shrink default after tester + owner. Text: PLAN-CASTLE-SQUARE 6.

## WAVE C: COMBO PICKS (PLAN-WAVE-C specs + original content; decisions 79-83; showing off = the 3rd "deep" thing)
- [x] C1 LANTERN GLASS inspect (GT wrench): shared/src/inspect.ts + three/tavern/lanternGlass3d.ts (NEWS 2 Dec; not seen in a browser). S. shared+three. Q no. HUD button removed by owner 2 Dec, code kept behind a flag (LANTERN_GLASS_ENABLED=false).
- [x] C3 TOY BLOCKS (= old 3.17 slice, K2 "blocks that do things", IT8 sound + light blocks, FCC1 chime tiles, B6 part; Q28): song block, spring cushion, bell, lantern. M. shared+three+art. Q no.
- [ ] C4 PRESS AND MILL (TC16, Q79 decided, 90 gems): flour, oil, syrup for dishes and brews; balance gate first. M. shared+three. Q no.
- [ ] G7 COCKTAIL TABLE + STATION LADDER (pairs with C4): mix two finished drinks, pitcher stand, press + still as renown gifts. M. shared+three. Q111.
- [ ] C5+D-TR12+VS18+GP8+HB7+DROPS11 SHOWCASE PIECES: mannequin, curio shelf (3 items out of the bag, Q83), Collection Hall pedestals, CATCH PLAQUE for a record fish. S-M. shared+three+art. Q no.
- [x] C6+GT9+FH3+NC-1 LOUD SINGER + NOTABLE GUESTS (done 2 Dec, NOTES C6 SINGER + VISITORS; open: 3D looks per visitor, critic plaque piece, tune at low volume, avatar cheer on Join) (12 notables in PLAN-WAVE-C; botanist pays a recipe hint, house critic writes a review; Q80). S-M. shared+three. Q no.
- [ ] C7+EE3+VS19+FPW6 TAVERN POSTCARD: framed picture, name, rank, date; file only, 12 kept; postcards on Worlds cards; a time-capsule card with Export. S. three. Q no.
- [ ] C8+D-TR5+EON11+JR-1+DC8 LEVEL-UP PICK 1 OF 3 + RECIPE PAGES: station / recipe page / clothing at 4, 8 ... 24, never points; pages open only NEW variants (Q75, Q79); locked recipes as silhouettes. M. shared+three. Q no.
- [ ] C9+DH3+H7+PW16+HB1 COGWORKS LITE: plate, lever, bell, lamp, timer linked by two taps; 12 pieces / 16 links, phrase cards, no items or money move (Q64); guests may step on plates (Q83). M + M. shared+three. Q no (after C3).
- [ ] C10+D-TR10+DH6+TC13+7.1 HIRED HANDS THAT FETCH: refill taps and hatch only, never pour; from renown rank 2, 2 gems a refill, max ~10% of guest income (Q81); traits with a funny quirk (Q74); then staff jobs + uniforms. M-L. shared+three. Q no (balance gate).
- [ ] C11b HEARTH NIGHT: 1 wood = 10 min, seats within 4 cells +4 comfort (Q82). S-M. shared+three. Q no.
- [ ] C12+DH4+EON8+EON9+TB-1 TRADE BADGES + BADGE SHELF + TITLES: 7 branches as trades with a level, derived badges (quests, Book, renown, records), pin up to 8, one title; never buyable, xp only (Q89). M. shared+three. Q no.
- [~] DH2 BUILD HELPERS: align guides + pieces list built (three/build/alignGuides3d.ts, piecesList3d.ts); left: stack lift. S. three. Q no.
- [x] DH1 ROOM THEMES (solo part: data, appeal cap 2, Room-panel line; shared/src/roomThemes.ts); left: tint + guest lines. S. three. Q no.

## WAVE 3: DEPTH (crypt, mine, lake, day 2, items)
- [x] 3.0 MINE = CAVE FLOORS (Q55; slices 1-4) incl. 3.4 FIRST VISIT NOT A SLOG and 3.5 MINE LIFT (DP5, SAVE 53). (shared/src/dungeon caves, NEWS 2 Dec)
- [x] 3.2 CRYPT ROUND 2 (DP2): ON since 2 Dec (DUNGEON_ROUND = 2, shared/src/config/dungeon.ts; Q33: the owner may switch it back).
- [~] 3.2b NEW MONSTERS (PLAN-CONTROLS-MOBS part B, Q12): Twin Ooze wired (2 Dec); Wickling, Rattlebones, Ash Bowman, Tomb Ram, Gloom Bat, Lid Warden, Bell Keeper still models only. M. shared+three. Q no.
- [x] 3.1+DP9+PW10+PW10b+FPW4 TRIP LINE + EXIT CARD + HAUL VALUE: "what this trip is for" at entry, "worth about N cooked or forged" at exit. S. shared+three. Q no. (2 Dec: shared/src/tripLine.ts, three/core/tripCard3d.ts; NOTES TRIP LINE; PW10 field notes stay with D-TR11)
- [ ] 3.3 KEEPSAKES (DP14 first-defeat trophies, DP15 lake keeper, FA7 deed stars): certain one-time decor on a shelf or wall. S-M per slice. shared+art. Q42.
- [ ] 3.6 METALWORKS + TAP FRONTS (DP6, FB8; coal, gold nugget, diamond get a use). M. shared+art. Q34, Q43.
- [ ] 3.7 SUPPER FROM THE TRIP (DP16): cave mushroom + slime gel unlock a dish page. M. shared. Q no (balance gate).
- [ ] 3.8+FCC5 PLACES THAT DIFFER: cave landmarks, room questions, biome pockets with one local find (DP10, DP13). M-L. shared+three. Q no.
- [ ] 3.9 FISH ON THE CHALKBOARD (DP8): cravings + commissions name a fish dish. S-M. shared. Q35.
- [ ] 3.10+FH5 FISH SIGNATURES, READ THE WATER (fish shadows), MESSAGE IN THE REEL = LAKE BOTTLES (fixed list), LAST TAP NEVER LOST (DP12, DP7, DP11, GA4). M each. shared+three. Q35.
- [ ] 3.10b PW5 BAIT FROM THE KITCHEN + PW6 RIVAL ANGLERS WEEK + FH6 BITING HOUR (no streak). S-M each. shared. Q no.
- [ ] 3.10c perfect reel lifts a quality tier (DROPS 12). S. shared. Q no.
- [ ] 3.11+EV1+FB3+FB6+GT8+EE7 FESTIVAL FRAME v2: kept progress, waved tasks, holiday visitor, each return adds one new thing, stamp book that never expires, off switch. M. shared+three. Q41.
- [ ] 3.11b F-TR2 FEAST TICKETS + F-TR3 COOK-OFF GUEST + EE2 TRAVELLING CALLER + FGT1 BINGO CARD (festival content). S-M each. shared+three. Q no.
- [ ] 3.11c GX11 TRADE DAYS: 12 monthly one-tweak days (Brewer's, Digger's, Cellar). S each. shared. Q no.
- [ ] 3.12+PW12 SWAP ONE DAILY + BIG DAILY POOL (FB11): 40+ tiny dailies, 3 shown, no streak. S-M. shared. Q44.
- [ ] 3.12b GX3 SPOTLIGHT TRADE OF THE DAY: one branch "in the lamp", xp bonus, no gems. S. shared. Q no.
- [ ] 3.13+GX5 WHAT'S NEW CARD + OLD HANDS' GUIDE PAGE (FB12). S. three+data. Q no.
- [ ] 3.13b GT14+EON6 GUIDE AS "THINGS TO TRY" + HINT BUTTON (lessons on demand). S. three. Q no.
- [ ] 3.14+IT4 STORAGE CHESTS 12/24/48 + SEED DRAWER (Q29 decided), before item counts grow. M. shared+three. Q no.
- [x] 3.15 ITEM CARD in the bag (made from / used in / found in). (client/src/ui/itemCard.ts, itemLinks.ts)
- [~] 3.15b PW14+EUI5+FA5 ITEM CARD EVERYWHERE + LONG-PRESS TIP (trade, catalog, board, chip; not-tradeable reason). S. three. Q no.
- [ ] 3.16 KEEP MARK (FA8): first check if a bulk action can eat a rare stack. S. shared. Q45.
- [ ] 3.18+PW11+GP2 PINNED WISH = TRACKED ORDER PIN (2 pins, top-bar progress + marker). S. shared+three. Q no.
- [ ] 3.18b GP2 PATRON TALES + PATRON'S NOOK; later Spill Run, Grand Supper, named giant fish. M. shared+three. Q no.
- [ ] 3.19 GP4 CRYPT RUNE GATE (3 keys open the stairs) + PW2 CRYPT SEALS (tier 1-3, Q70) + PW3 EMBER TINKER + PW4 WARDEN CONTRACT. M each. shared+three. Q no.
- [ ] 3.20 PW1 TRIP TRINKETS (Rescue Pocket, Wick Charm, Long Line, Sure Pick). S-M. shared+three. Q no.
- [ ] 3.21 GP5 KITCHEN BUFFS for land work (growing, punching, fishing). M. shared. Q (numbers).
- [ ] 3.22 PW9 SEALED STONES: only with the outcome shown before the fixed fee (Q72). S-M. shared. Q no.
- [ ] 3.23 FPW3 MOOD SIGNPOST at the door: what suits tonight, what the tavern lacks. S-M. shared+three. Q no.
- [ ] 3.24 G3 DISH + DRINK DEPTH PACKS (+IQ-1 later): +12 dishes, +8 drinks each from spliced/rare crops, data + balance gate. S per pack. shared+art. Q no.
- [ ] 3.25 IT2+IT6+IT10 collectible tankards guests hold, maker's-mark casks, guild sets per activity (needs its own set rule). M. shared+art. Q no.
- [ ] 3.26 GT1 SEED NOTEBOOK (splice ledger, silhouettes) + GT2 TIER TIMES (+15% a generation, Q76) + GT3 MASH COMPOST (Q77) + deeper splicing (owner 20 Nov, PLAN-SPLICING first) + TUT-3 splice step with gift seeds. M each. shared+three. Q no.
- [ ] 3.27 GT4 PERFECT STIR at the stove (plain / hearty / feast). M. shared+three. Q no.
- [ ] 3.28 GT11 POPPER + FGT4 FILLED PINATA (own items burst as room drops). S-M. shared+three. Q no.
- [ ] 3.29 PW7+GA8 PET OUTINGS / THE CAT FINDS (after cat art; capped, no care meters, Q71) + PW13+5.1 SHUFFLE-BAG COMPANIONS + F-TR1 TALKING PERCH + F-TR7 DOG DIGGER. M each. shared+three+art. Q (F-TR7 only).
- [ ] 3.30 BALANCE GATES -> moved to EC2 (ECONOMY block). Q100 (parity only).
- [ ] 3.31 GX13 HEARTH LEGEND CHAIN (20 level-gated tavern steps, signature untradable piece). M. shared+art. Q119.
- [ ] 3.32 GX12 CHALLENGE HOUR (2 h window walking round the clock, NPC rivals, floor reward, replayable). M. shared+three. Q118.
- [ ] 3.33 GX10+5.6 TRAVELLING PEDDLER (twice a month, 10 min, 3 fixed oddities for gems, local only). S-M. shared+three. Q117.
- [ ] 3.34 GX8 FAIRGROUND WEEKEND (monthly, games pay by SCORE, stubs from spare goods). M. shared+three. Q116.
- [ ] 3.35 GX9 RUNWAY NIGHT (theme card, 3 NPC judges, fixed rubric, plaque). S-M. shared+three. Q no.

## WAVE D: TAVERN LIFE AND HOME POOL (deep + gap research; pick by the scope rule after the NEXT 10)
- [x] D-TR1 WAITING BENCH + DOOR LINE. S-M. shared+three+art. Q no. (shared/src/queue.ts, furniture waiting_bench, models/tavern.ts; NOTES DOOR LINE; numbers OWNER OPEN)
- [x] D-TR2 HOUSE CHEER gauge (floor 30, capped upside; joins 2.7). S-M. shared+three. Q no. (coder 3 Dec, NOTES HOUSE CHEER + PACKED HOUSE; display only, numbers OWNER OPEN)
- [ ] D-TR3+VG-10 DUSK LIGHT + WICKS (lit table +1 comfort, candles burn down). M. shared+three. Q no.
- [x] D-TR4+CL-1 WIPE-DOWN (crumbs, bonus only, never required). S. shared+three. Q no. DONE 3 Dec: tableTidy.ts, +1 renown next guest at a wiped seat, no gems (gate).
- [x] D-TR6 HOUSE SIGNATURE dish from a word list. S-M. shared+three. Q no. DONE 3 Dec: signature.ts + data/signature.json, +1 renown a sale, no gems (gate).
- [x] D-TR7+EE6+EV2 TAVERN CALENDAR WALL + WEEKLY ROUND-UP (2 weeks of cravings + festivals, Monday recap). S-M. shared+three. Q no. (3 Dec: shared/src/tavernCalendar.ts, GameAPI getTavernCalendar, lines on the cravings chalkboard; NOTES TAVERN CALENDAR WALL; no 3D wall prop yet)
- [ ] D-TR8+SE-1 SEASONS LITE: tint + one season craving per month, nothing expires (Q73). M. shared+three. Q no.
- [x] D-TR11+PW10+PW10a BOOK COUNTS + FIELD NOTES (killed / caught / served, best-of line, stamps). S. shared+three. Q no. (3 Dec: shared/src/bookCounts.ts + seen.ts recordServed, Book panel; NOTES BOOK COUNTS; stamp CSS open)
- [ ] D-TR13 BOOTH SEAT 2 x 2. M. shared+three+art. Q no.
- [x] D-TR14 AISLE CHECK in build mode (shared/src/aisleCheck.ts + build/aisleTint3d.ts, 3 Dec; advice only). S-M. shared+three. Q no.
- [x] D-TR15+FGT3 PACKED HOUSE MARKS + FULL-HOUSE PARTY (confetti, no gems). S. shared+three. Q no. (coder 3 Dec, NOTES HOUSE CHEER + PACKED HOUSE; xp only)
- [ ] D-TR16+GP-1 HOUSE PROJECTS / GRAND PROJECTS (3-step decor goals after rank 6, gift + renown). M. shared+three. Q no.
- [ ] F-TR4 WALL DRESSING + F-TR5 TABLE DRESSING (inside the comfort cap). S-M each. shared+three+art. Q no.
- [ ] F-TR6 BIGGER TRAY (3 -> 5) + TCH14 PITCHER ROUND (one pour serves a table of 3+). S-M. shared+three. Q no.
- [ ] F-TR8 SQUEAK TABLE: rowdy guest, hold to calm, ignoring costs only the tip. M. shared+three. Q no.
- [ ] G2 MENU BOARD SLOTS (start 4, +1 per renown rank). S. shared. Q110.
- [x] G4+RG-1+GT-1 REGULARS (2 Dec, NOTES REGULARS): 6 named locals with a favourite order; tip + Book entry. S-M. shared+three. Q no.
- [ ] G5 TAVERN CREST (shield, 2 colours, symbol; sign, banner, apron, postcard). S-M. shared+three. Q no.
- [ ] G9+VG-8 HAND ITEM + TOAST emote (carry a mug, guests cheer). S. three. Q no.
- [ ] G10 HAGGLE TAP on commission hand-in (inside the day cap). S. shared+three. Q no.
- [ ] G11+TC-rentals+7.1 GUEST BED: rent the hotel room, breakfast from the tavern, haggle sets the rate. L. shared+three. Q113.
- [ ] TCH12+FH2 ROOM KIT + LAYOUT CARD (fixed-contents kit for gems, ghost placer; save a layout, rebuild from your bag). S-M. shared+three. Q no.
- [ ] HB2+HB11+FGT6 ROOM PURPOSE (gallery, game hall, alehouse, infirmary desk) changes what guests do. M. shared+three. Q (FGT6 weak source).
- [ ] DH5 HOSTED EVENING (solo, NPC guests, 4 skill formats, plaque + badge; Q65). M. shared+three. Q no (after C9, C6).
- [ ] FH1 OUTFIT SLOTS (4 saved looks). S. shared+three. Q no.
- [ ] FH4+TC10 SALVAGE COUNTER / MELT-DOWN BENCH: spares in, fixed shown milestones out. S. shared+three. Q no.
- [ ] FH7 HEARTH YEARS save-age marker. S. shared. Q no.
- [ ] FGT2 HEARTH SPIRIT (heart meter fed with dishes, decor unlocks). S-M. shared+three. Q (unlock list).
- [ ] FGT5 STEADY HANDS node (perfect pour window, capped). S. shared. Q (the cap).
- [ ] EE5 GUEST BOOK lectern (fixed lines). S. shared+three. Q no.
- [ ] EON7 FIRST GOAL CARD + EON12 WHAT'S NEXT SHELF after 100%. S-M. shared+three. Q no.
- [ ] EON10 STARTER FURNITURE GIFT (chair + candle, Q90). S. data. Q no.
- [ ] GX2 TOOL SKINS (3-5 looks per tool, earned only). S-M. shared+three+art. Q no.
- [ ] GX6+GT13+FH8+FGT8 TRUST CARDS: economy promise, trade safety + receipts, staff-never-asks, trade school. S. three. Q no (receipts with EC7).
- [ ] TF-10 + SLOT PIECES (owner 19 Nov): bigger tap stands with 3-4 slots, mixed drink+food pieces. S-M. shared+art. Q no.
- [ ] WRITABLE SIGNS (owner 19 Nov; FGT7 wants sign = pick-an-item variant): filtered text, bubble when near. M. shared+three (+server view). Q no.

## WAVE E: FEEL, SOUND, UI (theme studies 1 Dec)
- [x] AF2+AF3+AF4+AF5 PARTICLE KIT, STEAM, TAP FOAM + DRIPS, PLACE SETTLE (Effects Full/Light, Q96). (three/core/particles3d.ts, NEWS 2 Dec)
- [ ] AF1 RARE SHIMMER (+ candy-gloss rank materials, STYLE FIVE slice 9). S-M. three. Q no.
- [ ] AF6 WORN EFFECTS (auras, trails; earned, Q94). M-L. shared+three. Q no.
- [ ] AF7+IT9 BACK ITEMS + NEW WEAR SLOTS (pack, cape, apron, boots, small wings). M. shared+three+art. Q no.
- [ ] AF8 AMBIENT LIFE + AF11 EMOTE BURSTS. M / S-M. three. Q no.
- [ ] AF10 HIT FEEL STEP-UP (hit-stop, nudge, no shake in the tavern). S. three. Q no.
- [ ] AF12 LIQUID LOOPS (water, lava, fountain). M. three. Q no.
- [x] EON1+AU-1+Q91 ROOM BED (murmur scales with guests). S-M. three. Q no. (2 Dec: murmur by SEATED guests + hearth crackle, chatter, laughs; three/audio/ambience3d.ts; Settings > Sound Ambience; not heard by the owner yet)
- [~] EON2+EON3+EON4+EON5 SOUND CUES: ready earcon per station, rising pitch on holds, rank collect chime, music duck + sting. S each. three. Q no. (2 Dec: pour gurgle rises with the fill, ka-ching, mug clink, cheer on On the house / perfect pour, night bell, level/rank fanfare, toast chime + error buzz, voice limiter 12 (three/audio/cues3d.ts); OPEN: a different ready earcon per station, music duck + sting, and the HOOKS: game/soundWire3d.ts is not called from main.ts yet (integrator), so most cues and the outdoor bed are still silent in play)
- [ ] OB-9 MUSIC + SFX: music rebuilt 21 Nov (the owner must listen); more and better SFX; SFX default volume. S. three. Q (listen).
- [x] PC MOUSE FEEL: right-drag orbit, left/middle-drag pan with glide, eased wheel + pinch zoom. (three/core/mouseFeel.ts, NEWS 2 Dec; feel not judged yet)
- [ ] EUI3 PLAYER CARD (online actions greyed). S-M. three. Q no.
- [ ] EUI6 HIDE UI. S. three. Q no.
- [ ] EUI7 BUILD PALETTE BAR (trial, Q92). M. three. Q no.
- [x] EUI8 TOAST LANE. (NEWS 2 Dec welcome-back + toast lane)
- [ ] EUI10 WORLDS LIST v2 (thumbnail, owner, stars, search). M. three. Q no.
- [ ] EUI11 HAND SETTING (left mirror; later, Q93). S-M. three. Q no.
- [ ] EUI12 EMPTY-STATE HINTS. S. three. Q no.

## WAVE 4 + ICONS/ART: ONE LOOK (style lock first; artists run in parallel)
- [x] A1 ROUND BUTTONS + ICON FAMILY (51 live) + GEAR ICONS + ICONS R4 (gems, coins, purse, emotes, gear cog). (NEWS 30 Nov, 1 Dec, 2 Dec)
- [~] A2 ART + ICONS QUALITY FIRST (owner 2 Dec): R4 + R5 + R6 + R7 (all 58 drinks/dishes/cask tiers) + R8 (owner 2 Dec: 1 px lit selective outline replaces the 2 px black ring on every HUD + family icon, docs/RESEARCH-ICON-STYLE.md; punch/jump/dodge PNGs drawn, wiring HOOK) done (R5: 9 ui icons, glass + board, potato/turnip/onion/cloth, 13 crop seed sacks; art-src/ui-icons/r5.mjs, docs/art-sheets/ui-icons-r5.png); left: the 24 basic block seed icons, dirt block + coin code shapes (art-src/ui-icons/r5-codeshapes.ts), item icons for every family (joins 4.5), a facade art pass (tavern front, shaft house, Grand Hotel). M. art. Q no (one-look lock = Q32 for the rest).
- [~] A2b 3D FURNITURE QUALITY (owner 2 Dec): round 1 done = audit of 152 types, spec docs/ART-FURNITURE-3D.md, 46 type ids rebuilt chunky (models/chunky.ts, sheet docs/art-sheets/furniture-r1.png); round 2 done = 63 more ids (models/chunky2.ts, sheet furniture-r2.png: shelving, tables, benches, small props, wall pieces, renown gifts, claw prizes, rod builds), tap gauges, door barrels, bed under 2500 tris; round 3 done = candy line, gold coins, brick oven, heartwood throne, stair pieces, light chair (624 tris), drop shapes per item kind (fx/dropShapes.ts), calmer room block textures; round 4 + 5 done (chunky4.ts, chunky5.ts: fireplace, pillar, curtains, candy settles, rugs, runners, claw cabinet; SH13 feast_long_table + feast_long_bench); left: realm block colours with the WG2 trees, wall pieces seen in game, the never-rebuilt older builds. M. art.
- [x] STYLE FIVE slices 1-4, 6-8: block bevel, toy-bright realm, radius tokens, ramps, value test, stair blocks + pieces; furniture lift (27 of 29 pass). (NEWS 1 Dec)
- [x] 4.1 NOTHING HIDES YOU, furniture (FA2). (three/core/occlusion.ts; block stacks = W-B4)
- [ ] 4.2 SURFACE COLOURS ON PALETTE RAMPS + test (AU9; roomDrops3d still has its own rank hexes). M. three. Q no.
- [ ] 4.3 RENOWN PIECES GET HAND MODELS (AU14) + renown gift art. S. art+three. Q no.
- [ ] 4.4 STYLE SHEET + 40-ICON PILOT (AU7, AU3, AU4; rulebook R1-R16). M. art+three. Q32.
- [ ] 4.5 AFTER THE LOCK: renders (AU5), the ~209 old painterly item icons (AU6, ICON-AUDIT), char-maker thumbs (AU10), own mugs/plates/fish (AU11), blocky trees + drop chunks (AU12), skill icons (AU13), tool icons (OB-5). M-L. art+three. Q32.
- [~] 4.6 LIGHT PRESETS + LIGHT POOL (AU8, CP5, STYLE FIVE slice 5): 4-6 real lights, before/after shots. M. three. Q40. (2 Dec: LIGHT POOL built, core/lightPool3d.ts: Medium 6 / Low 4 pooled lights stand in for the room's point lights that matter most to the view, High unchanged; presets not done)
- [~] 4.7 SHADOWS ONLY ON CHANGE (CP8). M. three. Q no. (2 Dec: core/shadowDirty3d.ts, the room's sun shadow redraws only when a caster changed, Medium/Low at most 30 Hz; in the tavern the idle avatar and candle cones change every frame, so High still redraws every frame: next = static/dynamic split, docs/PERF-2DEC.md)
- [ ] 4.8 SMALLER FIRST LOAD (CP9, CP10): PixiJS out of 3D, dynamic imports. M. three. Q no. (2 Dec measured: three.html loads 2.6 MB JS / 800 kB gzip, PixiJS ~85 kB gzip of it, docs/PERF-2DEC.md)
- [ ] 4.9 Vite plugin uses the real outDir (CP15 part). S. three. Q no.
- [ ] 4.10 AVATAR: connected Blender body + head/hair (ship together after the picture); blocky variant B is live; DOLL variants A/B/C (Cubic Castles style "little dolls, clothes are the star") built behind BLOCKY_DOLL_VARIANT (2 Dec, sheets docs/art-sheets/dolls-r1.png / r2, owner picks; recommended A; r3 2 Dec: guest wardrobe + colour-clash rule (guestDress3d.ts, wiring hook open), hair under hats, 8 new free pieces, sheet dolls-r3.png; CLOTHING R1 2 Dec: every piece audited front/side/back, worst-first rebuild, rare+ visibly special, 2 new free pieces, char maker tiles framed per piece, legs a bit longer, sheet clothing-r1.png). M. art+three. Q (avatar style lock).
- [ ] 4.11 STYLE FIVE slice 10 icon render pilot (with 4.4) + coffin_table and twin_lanterns value fix. S-M. art+three. Q32.
- [ ] 4.12 TAVERN FLOOR art (OB-9; RESEARCH-FLOOR-MUSIC recipe, max 31 generations). S. art. Q no.
- [ ] 4.13 OPEN ART HOOKS that 3D still lacks: low-stock marker, CEL-6 cask chips, CEL-8/9 cellar art + decor, cat art, steampunk jellyfish (owner idea: ask for the reference). S each. art. Q no.

## ECONOMY (owner 2 Dec: "the economy / gold system must still be built further"; ECON-1 + Q87 + Q22 rules hold; specs PLAN-3D-ECONOMY, PLAN-TRADE, PLAN-ONLINE-3D; research RESEARCH-GAPS 3.1, RESEARCH-DEEP-GROWTOPIA, -PIXEL-WORLDS, -HABBO)
Built so far: ECON-1 two wallets (SAVE 45; gems everyday, gold rare), one ledger (shared/src/ledger.ts applyChange + ledgerFold.ts), gold buy rule (shared/src/goldBuy.ts, tested, OFF), packs (shared/src/packs.ts), trade rules + test partner (shared/src/trade.ts, 2.20), balance gates (shared/src/balance*.ts: wallet source share, seed ratio, bought block return, gold per gem, realm, pond, cellar, tavern deep), simulate (tools/simulate-economy.ts incl. mine caves). Order: EC1 gates EC5-EC9 and EC15; EC2-EC4, EC11-EC14 are solo and can run now.
- [ ] EC1 SERVER OWNS WALLET + ITEMS (P5, PLAN-ONLINE P4/P5, Q23): the server is authoritative for gems, gold, bag and ledger; the client only sends requests; solo items reissued once by the server; every ECON flag below stays OFF until this ships. L. server+shared. Q no (Q101: after the land + toy blocks are solo-playable).
- [ ] EC2 = 3.30 + GT7 + CF1 + D-TR18 BALANCE GATES: GT7 LEDGER CONSERVATION AUDIT (sources - sinks = holdings, one test per ledger reason; required before EC7), CF1 MOOD PARITY (every loop pays about the same per hour, GP12), D-TR18 TAVERN SINK AUDIT. S each. shared. Q100 (parity only).
- [x] EC3 (done 2 Dec: shared/src/balanceFaucets.ts + balanceFaucets.test.ts, 36 gates) ANTI-INFLATION GATES in balance.test for every faucet added since ECON-1: regulars tip (G4), On the house renown (2.27), claw prizes, realm drops, crypt round 2 + cave gems, gem stacks keep totals (EC14), commission caps (Q36), exchange lossless (EC6); plus a faucet / sink ratio per stage and a gems-per-hour ceiling. S-M. shared. Q no.
- [~] EC4 SIMULATION TOOLING: npm run simulate over the 3D loops: realm (balanceRealm.ts) + mine caves (caveSim) + pond (balancePond.ts) partly in; 2 Dec: crypt round 2, regulars, On the house, tavern night, claw, commissions, gem stacks, sinks + ceiling in (simulate section EC3/EC4; the model plays the LIVE DUNGEON_ROUND at every stage, balance.ts cryptRound); left: peddler (3.33 not built) and trade bots for the EC8 price brake. M. shared+tools. Q no.
- [~] EC5 GOLD BUY SWITCH: GOLD_BUY_ENABLED (shared/src/config/economy.ts, false) over the built goldBuy.ts (50 gems -> 1 gold, one way, ledger buy_gold); left: the store row with confirmBuy, a gold day cap, account-age gate, a balance gate (gold never buys back gems). S. three+server. Q no (after EC1).
- [~] EC6 GOLD EXCHANGE FURNITURE (Habbo coin-furni pattern, original art): bronze coin 1 / silver coin 5 / gold bag 20 / gold bar 50 / gold stack / vault; gold in, piece out and back, LOSSLESS both ways, placeable decor and tradeable, ledger 'exchange'; flag off until EC1. Being built 2 Dec. M. shared+three+art. Q no. BUILT 2 Dec (OFF, GOLD_FURNI_ENABLED false): shared/src/goldFurni.ts (+property test), data/furniture/gold.json (7 pieces 1/5/10/20/50/200/1000, PROPOSAL ladder), ledger exchange, 3D models/gold.ts, three/ui/goldExchange3d.ts panel + Settings > Debug row; left: owner OK of the ladder, switch on with EC1.
- [~] EC7 = 5.4 TRADE WINDOW LIVE (2.20 rules built): server sessions, escrow, one SQLite transaction, trades table, report on the Trade done card; NEW-ACCOUNT LIMITS (TRADE_NEW_ACCOUNT_MS 3 days, Q122 trade pass, storage limits), TRADE_DAILY_MAX 20, legendary off; LOGS (one 'trade' ledger row per side) + RECEIPTS (GX6 trust card); UNDO WINDOW (a reported trade can be reversed by an admin from the trades table within 24 h; PROPOSAL); SCAM GUARDS built in trade.ts (look-alike lock, value-gap warning, no drop trading, no wagers, no finds from trades) + FGT8 trade school card; HB4 item passport, PW15 no-pickup flag, FPW1 worth hint, FPW2 fee by renown. L. server+shared+three. Q122 (+ new Q: gems in trades?).
- [ ] EC8 = 5.5 BASIC SEEDS PACK PRICE BRAKE (K5, GA1-2, Q22 decided): the price follows the economy, the SAME for everyone, at most 5% a week, 170-340 gems, price line shown on the pack card; bots in EC4 first. M. server+shared. Q no.
- [ ] EC9 = 5.11 MARKET: STALLS / VENDING / PRICE BOARD (Growtopia vending, FCC8 shop window, FGT7 wants sign; RESEARCH-GAPS 3.1): a stall in your own land or tavern sells while you are away, quantity 0 = closed, 15 s warm-up after a price change, confirm screen with the item card, max per sale; a price board = median price per item from the trades table (EC15). Server-gated. M-L. server+shared+three. Q no (after EC7).
- [ ] EC10 GEM + ITEM SINK LADDER: one named sink per stage so gems never pile up: land strips (W10), cosmetics for gems (dyes, outfit pieces, tool skins stay earned), 3D room upgrades (300 / 800 path), peddler (3.33), press fee (C4), salvage bench as the item sink (FH4); priced through EC4. S-M each. shared+three. Q no.
- [ ] EC11 DAILY / WEEKLY CAPS TABLE: one place for every capped faucet (commission day cap 12 / 25 / 30 = Q36, On the house 3 a night, claw free tries, TRADE_DAILY_MAX, gold buy day cap) + a test that any faucet without a natural limit has a cap; never a streak or expiry. S. shared. Q36 (numbers).
- [~] EC12 = 2.24 MONEY WORD constant (client/src/ui/moneyWord.ts; owner decides coins vs gems). S. three. Q no.
- [ ] EC13 WHAT IS SHOWN WHEN: one visibility table + test: gold (wallet pill, gold prices, exchange furniture) hidden until GOLD_BUY_ENABLED / EC1, Trade tile hidden until TRADE_ENABLED, market until EC9, pack price line only with EC8; a trust card (GX6) explains the money rules. S. shared+three. Q no.
- [x] EC14 GEM DENOMINATIONS + DROP MAGNET (owner 2 Dec): gem drops lie as 1 blue / 5 green / 25 violet / 100 orange / 500 red pieces, at most GEM_STACK_MAX_PIECES 12, totals exact (a boss never drops 50 loose gems): shared/src/gemStacks.ts, crypt/mine gem piles + 'gem' drops split, instanced 3D gems (three/fx/gems3d.ts, gemLook.ts), ONE pull radius DROP_MAGNET_PX 112 for every ground thing incl. gem piles, eased fly-in + collect pop in crypt, mine, rooms, realm (NOTES GEM STACKS + ONE MAGNET). Open: the pickup 'tick' sound hook in crypt3d/mine3d, boss gems still go straight to the bag. S-M. shared+three. Q no.
- [ ] EC15 ECONOMY WATCH (server, PLAN-TRADE 3 + slice 4): median price per item, alarms on spikes and dupes (EC2 audit over both ledgers), per-item trade switch, kill switches TRADE_ENABLED / GOLD_BUY_ENABLED / exchange. M. server. Q no (after EC7).
- ALSO ECONOMY, kept in their own wave: 2.20 trade window rules, 2.26 coin chips, 3.22 sealed stones, 3.33 peddler, W10 land buying, C4 press, C10 hired hands cap, FH4 salvage, GX6 trust cards, 5.6 drop party.

## WAVE 5: ONLINE-GATED (server owns items; protections first; PLAN-ONLINE-3D)
- TWO-ACCOUNT TEST PATH (I6, 3 Dec): docs/PLAN-ONLINE-TEST-2ACC.md S0-S6 = the shortest safe order through O5/O6/O7/O8 + a server pouch (before EC1) + EC7 for pouch items only; all flags OFF, testers only.
- [x] O1 SAVE-bump safety, O2 3D cloud save (flag off), O3 chat filter, O4 visit by name + door states. (NEWS 1-2 Dec, server/)
- [ ] O5+DH7+FA11+5.2 3D READ-ONLY VISIT + VISIT LOG with one-tap undo; visitors never take or build. L. three+server. Q48.
- [ ] O6+EE12+H2-3+5.1 MODERATION: reports, sanction ladder + "why" card, delete account, privacy page, a named report reader. M. server. Q97.
- [ ] FPW5 SHARP EYE PLAQUE: bug report with steps, room screenshot, build; a confirmed report pays decor, never gems. S. server+three. Q97 (where reports go).
- [ ] O7+O8+H2-5 WS HUB + LOBBY + 3D lobby: remote avatars, bubbles, report from the line, new-device check. L + L. server+three. Q no (after O6).
- [ ] FA10+FB14+H2-1+H2-2+DC13+GT12+GT15+FCC4+DC9 ACCESS AND DOOR RULES: private by default, contents lock, owner room control (kick, timed ban), hide where I am, realm access card + build trail, realm keys, helper key, host tools, passphrase door. M each. server+three. Q121.
- [ ] O9+W12 LAND VISITS read-only (the land takes the old garden slot; the tavern inside stays closed). M. server+three. Q105.
- [ ] 5.3 NO-CHANCE PRIZE RULE in CLAUDE.md 13 (FB15) before any player-hosted event. S. doc. Q47.
- [ ] 5.4 TRADING BASICS (K5, GA5, HB4, PW15, H2-4, FPW1, FPW2, Q23) -> moved to EC1 + EC7 (ECONOMY block). Q122.
- [ ] 5.5 BASIC SEEDS PACK PRICE BRAKE -> moved to EC8 (ECONOMY block).
- [ ] 5.6 DROP PARTY in your own land, legendary broadcast (same room), weekly lake board + GA6 weigh-in, drop log (DROPS 7, 9, 10, 14). M. server. Q no.
- [ ] 5.7 DH8+EE9+GT16+DC10+FCC3+DC14 FEATURED PLACES: staff picks (person-picked), showcase vote, tavern of the day, tour stamps, realm card + tags, landing stone + road board. L. server+three. Q no (after moderation).
- [ ] 5.8 DH9+EE10+H2-6 PLAYER-HOSTED EVENTS + EVENT SIGN (no stake; after 5.3). L. server. Q no.
- [ ] 5.9 EE8+GX14+D-TR17 FRIENDS BY CODE + FRIEND STONE + FRIEND HAND (one fixed gift card a day, Q99). M-L. server. Q120.
- [ ] 5.10 DH10+EE11 HOUSE CLUBS + TOWN CASK (last). L. server. Q no.
- [ ] 5.11 FCC8+FGT7 SHOP WINDOW / WANTS SIGN / stalls -> moved to EC9 (ECONOMY block).
- [ ] 5.12 RECIPE ROOM public space (owner 19 Nov; after visits): admin public-space flag, recipe cards from data. L. server+three. Q no.
- [ ] 5.13 GX1 ROUND ON THE HOUSE for visitors. S. server. Q115.
- [ ] 5.14 RELEASE (legal 13+, Windows app, Steam page) only when playable end to end. L. Q no.

## RESEARCH INBOX (studies waiting to be folded into a wave; one row each)
- [ ] THREE-GAMES RESEARCH 2 (3 Dec, PC; docs/RESEARCH-THREE-GAMES-3DEC2.md: Pixel Worlds + Travellers Rest 12 findings each read from real pages, Cubic Castles + Habbo thinner [snippet]) CANDIDATES, ranked fun per effort, all tavern-giving: R1 RENOWN RECEIPT + price-grumble toast (S, K1 add-on: per-guest breakdown of the reputation pay, TR formula = base + 0.4/comfort + 4/menu item); R2 CRAVED-CROP INGREDIENT BOOST (S, cravings: a craved crop lifts dishes that use it); R3 BOARD MARK ON RECIPES (S, icon on stove/barrel recipe rows when a commission matches); R4 STAFF WITH A FIXED QUIRK (M, C10/D-TR10: one per role, 5 candidates twice a week, perks + 1 permanent quirk, wages; numbers need owner); R5 BUILD ACCEPT / REVERT-ALL with cost total (M, build mode safety net); R6 UNLOCK-DRIP TOAST per renown rank (S); R7 POND CUP TIERS (M, weekly fishing contest, 3 skill tiers, fixed prize for everyone, fits EE9/EV3); R8 TRADE-RIGHTS TRACK + new-account limits (M, PLAN-TRADE). Do NOT take: PW paid-return shop, Habbo credits-for-money, anything selling bag slots. Check use-line ids against this file before building.
- [ ] ST3-1..ST3-15 STYLE RESEARCH 3 DEC (docs/RESEARCH-STYLE-3DEC.md; the 12 owner pictures + thin web, fetches blocked): ST3-5 slot grammar (+SH2), ST3-13 event pennant, ST3-4 ground jitter + decals on the land, ST3-3 nameplates with declutter (none exist in three/), ST3-1 + ST3-2 season skin kit + snow/leaf top-face cover (before Midwinter 15 Dec, pairs with 2.12/CS7); then ST3-6 icon families (dyes), ST3-7 glass look, ST3-8 lamp posts/pillars, ST3-9 water farm look, ST3-10 tablescape kit, ST3-14 bag frame warmth, ST3-11 guide portrait, ST3-12 outfit gallery, ST3-15 five-game contact sheet. S-M each. three+art. Owner Q: seasons for everyone (suggested yes), nameplates near players only (suggested yes). [ST3-3 nameplates DONE 3 Dec (people/nameplate3d.ts; sources: square sellers, lobby players later); RESEARCH-NEXT-BUILDS-3DEC Q5: Names Near/All/Off in Settings, max 8, fade 6-12 cells]
- [ ] GP3-1..GP3-14 GAMEPLAY LOOPS 3 DEC (docs/RESEARCH-GAMEPLAY-3DEC.md): best fun per effort GP3-2 make-max buttons, GP3-1 try-next card, GP3-6 chain pitch, GP3-4 splice clue ladder, GP3-5 tool sweeps; then GP3-12 loop arrows, GP3-10 pairings, GP3-3 bench near-miss; GP3-7 companion rows, GP3-8 cave guardian + lodes, GP3-9 kitchen bait, GP3-11 splice lineage, GP3-13 errand box; GP3-14 free box (server). No new faucet, no chance, nothing new on the HUD. 3 owner questions at the end of the doc. [GP3-5 sweeps: RESEARCH-NEXT-BUILDS-3DEC Q3: line of 1/2/3 by tier, no drop multiplier, ghost + Sweep Off]
- [x] RESEARCH-NEXT-BUILDS + EVENTS verified 3 Dec (PC, only travellersrest.wiki.gg + growtopiawiki.com reachable; fandom 402, PW/CC/Habbo/Reddit/Steam unreachable) | EV3-1/9/10/11: keep events data-driven, a thin or skipped year must cost nothing (TR skipped Halloween 2025); EV3 frame/EE7/EV3-8: event currency per-event, non-tradeable, capped + kill switch (GT rolled back twice for a dupe bug; a ticket wallet conflicts with the no-second-wallet rule: OWNER decided 3 Dec: event tickets are a plain ITEM in the bag, no wallet, so no conflict; owner 3 Dec: NO visible earn cap, boring; limit = small NPC shop stock + price + hidden kill switch + a gate test, bonus tickets for streaks/full house); GP3-5: tool upgrade = consume old tool + materials, sweep tools are our own design; SH1/SH4: 8 base dyes from crops, no random pack; CS3+: basics never sell out + weekly seeded special, no opening hours; EV3-9: normal/event version toggle; WG8 pond = own design |

- [ ] ST3-1..ST3-15 STYLE RESEARCH 3 DEC (docs/RESEARCH-STYLE-3DEC.md; the 12 owner pictures + thin web, fetches blocked): ST3-5 slot grammar (+SH2), ST3-13 event pennant, ST3-4 ground jitter + decals on the land, ST3-3 nameplates with declutter (none exist in three/), ST3-1 + ST3-2 season skin kit + snow/leaf top-face cover (before Midwinter 15 Dec, pairs with 2.12/CS7); then ST3-6 icon families (dyes), ST3-7 glass look, ST3-8 lamp posts/pillars, ST3-9 water farm look, ST3-10 tablescape kit, ST3-14 bag frame warmth, ST3-11 guide portrait, ST3-12 outfit gallery, ST3-15 five-game contact sheet. S-M each. three+art. Owner Q: seasons for everyone (suggested yes), nameplates near players only (suggested yes). [ST3-3 nameplates: RESEARCH-NEXT-BUILDS-3DEC Q5: Names Near/All/Off in Settings, max 8, fade 6-12 cells]
- [ ] (GP3-2 make-max DONE 3 Dec) GP3-1..GP3-14 GAMEPLAY LOOPS 3 DEC (docs/RESEARCH-GAMEPLAY-3DEC.md): best fun per effort GP3-2 make-max buttons, GP3-1 try-next card, GP3-6 chain pitch, GP3-4 splice clue ladder, GP3-5 tool sweeps; then GP3-12 loop arrows, GP3-10 pairings, GP3-3 bench near-miss; GP3-7 companion rows, GP3-8 cave guardian + lodes, GP3-9 kitchen bait, GP3-11 splice lineage, GP3-13 errand box; GP3-14 free box (server). No new faucet, no chance, nothing new on the HUD. 3 owner questions at the end of the doc. [GP3-5 sweeps: RESEARCH-NEXT-BUILDS-3DEC Q3: line of 1/2/3 by tier, no drop multiplier, ghost + Sweep Off]

- [ ] ST3-1..ST3-15 STYLE RESEARCH 3 DEC (docs/RESEARCH-STYLE-3DEC.md; the 12 owner pictures + thin web, fetches blocked): ST3-5 slot grammar (+SH2), ST3-13 event pennant, ST3-4 ground jitter + decals on the land, ST3-3 nameplates with declutter (none exist in three/), ST3-1 + ST3-2 season skin kit + snow/leaf top-face cover (before Midwinter 15 Dec, pairs with 2.12/CS7); then ST3-6 icon families (dyes), ST3-7 glass look, ST3-8 lamp posts/pillars, ST3-9 water farm look, ST3-10 tablescape kit, ST3-14 bag frame warmth, ST3-11 guide portrait, ST3-12 outfit gallery, ST3-15 five-game contact sheet. S-M each. three+art. Owner Q: seasons for everyone (suggested yes), nameplates near players only (suggested yes). [ST3-3 nameplates: RESEARCH-NEXT-BUILDS-3DEC Q5: Names Near/All/Off in Settings, max 8, fade 6-12 cells]
- [ ] GP3-1..GP3-14 GAMEPLAY LOOPS 3 DEC (docs/RESEARCH-GAMEPLAY-3DEC.md): best fun per effort GP3-2 make-max buttons, GP3-1 try-next card [DONE 3 Dec: Menu tile, shared/src/tryNext.ts], GP3-6 chain pitch, GP3-4 splice clue ladder, GP3-5 tool sweeps; then GP3-12 loop arrows, GP3-10 pairings, GP3-3 bench near-miss; GP3-7 companion rows, GP3-8 cave guardian + lodes, GP3-9 kitchen bait, GP3-11 splice lineage, GP3-13 errand box; GP3-14 free box (server). No new faucet, no chance, nothing new on the HUD. 3 owner questions at the end of the doc. [GP3-5 sweeps: RESEARCH-NEXT-BUILDS-3DEC Q3: line of 1/2/3 by tier, no drop multiplier, ghost + Sweep Off]

- [ ] ST3-1..ST3-15 STYLE RESEARCH 3 DEC (docs/RESEARCH-STYLE-3DEC.md; the 12 owner pictures + thin web, fetches blocked): ST3-5 slot grammar (+SH2), ST3-13 event pennant, ST3-4 ground jitter + decals on the land, ST3-3 nameplates with declutter (none exist in three/), ST3-1 + ST3-2 season skin kit + snow/leaf top-face cover (before Midwinter 15 Dec, pairs with 2.12/CS7); then ST3-6 icon families (dyes), ST3-7 glass look, ST3-8 lamp posts/pillars, ST3-9 water farm look, ST3-10 tablescape kit, ST3-14 bag frame warmth, ST3-11 guide portrait, ST3-12 outfit gallery, ST3-15 five-game contact sheet. S-M each. three+art. Owner Q: seasons for everyone (suggested yes), nameplates near players only (suggested yes). [ST3-3 nameplates: RESEARCH-NEXT-BUILDS-3DEC Q5: Names Near/All/Off in Settings, max 8, fade 6-12 cells]
- [ ] GP3-1..GP3-14 GAMEPLAY LOOPS 3 DEC (docs/RESEARCH-GAMEPLAY-3DEC.md): best fun per effort GP3-2 make-max buttons, GP3-1 try-next card, GP3-6 chain pitch, GP3-4 splice clue ladder, GP3-5 tool sweeps; then GP3-12 loop arrows, GP3-10 pairings, GP3-3 bench near-miss; GP3-7 companion rows, GP3-8 cave guardian + lodes, GP3-9 kitchen bait, GP3-11 splice lineage, GP3-13 errand box; GP3-14 free box (server). No new faucet, no chance, nothing new on the HUD. 3 owner questions at the end of the doc. [GP3-5 OWNER CHANGED 3 Dec: single-block tools, faster instead: every tier hits ONE block (lines and the wide hoe row off behind kill switches, wide hoe not forged), pickaxe hits copper 75% / iron 60% / steel 50%, axe tiers 5/4/3/3 swings (NOTES GP3-5 TOOL SWEEPS, OWNER OPEN numbers)]
- [ ] EV3-1..EV3-17 EVENTS OF THE FIVE GAMES + OUR CALENDAR (docs/RESEARCH-EVENTS-3DEC.md, 3 Dec): 10 yearly events (Midwinter Lights thin, Thaw of the Book, Two Mug Week, Spring Blossom, Hidden Crocks, Open Door Build Days, Still Waters, Summer Fair, Lantern Hollow, Harvest Feast) + weekly happenings, all cosmetic, fixed prizes, Back Room for missed ones; fetches were blocked, search summaries only; 3 owner questions.
  - [x] EV3 TICKETS + MIDWINTER STALL (coder 3 Dec, owner 3 Dec: ticket = plain bag item, no visible earn cap; NOTES MIDWINTER TICKETS): serve during Midwinter Lights = tickets (1, warm +1, streak of 5 +2), Wren Hollybright's stall on the festival card sells 5 limited decor pieces (stock per player = the limit), kill switch MIDWINTER_TICKETS_ENABLED, gate balanceFaucets midwinterTicketGate; 14 Dec update letter. OPEN: square stall NPC (CS1 off), full-house bonus, Midwinter tint/models.

- [ ] SH1-SH14 OWNER SCREENSHOTS 3 DEC (docs/RESEARCH-SHOTS-3DEC.md, pictures in docs/research-shots/): [x] SH2 slot badges (new/worn/favourite), [x] SH3 hotbar row in the bag + Sort, [x] SH10 ready ! badge on Menu (3 Dec, NOTES SH2 SH3 SH10); SH13 feast tables, [x] SH14 square dressing (CS2, 3 Dec); [x] SH1 dyes + SH4 stained glass (3 Dec, NOTES SH1 SH4; dyeing furniture/clothes = follow-up); SH7 workbench discovery (craft / craft max); SH5 water farm, SH6 outfit styles, SH8 fishing spot together, SH9 one reel button, SH11 grown collection wall, SH12 portal pillars. [SH1 dyes + SH4 glass: RESEARCH-NEXT-BUILDS-3DEC Q1: 8 base dyes from crops, mix to 14, 1 dye per item, free Wash]
- [ ] OW1-OW10 ONE BIG WORLD TECH (docs/RESEARCH-ONE-WORLD-TECH.md, 2 Dec): feasible on phones at 128 x 128 columns (64 chunks) with a worker mesher, chunk streaming (radius 3, 1 upload/frame, fog), InstancedMesh props, IndexedDB per-chunk saves and gen 2 terrain (integer maths; gen 1 is tied to REALM_MAX 64); tavern/cellar/suite stay interiors (tavern = 8-10x the realm's frame cost). Diff save measured about 1 byte/edit (27 KB after 40 h). Slices OW1 worker mesher (M three), OW2 chunk-map grid (S-M shared), OW3 streaming (M three), OW4 instancing (S-M three), OW5 IndexedDB (M client), OW6 gen 2 (M shared), OW7 migration (M shared, with W5/W-P), OW8 lake + trees on the land (M), OW9 interior preload (S three), OW10 server chunks (L server). Q: world size 128 (owner).
  - [x] OW1 WORKER MESHER (coder 2 Dec, NOTES OW1 WORKER MESHER): realmMeshCore.ts (pure) + realmMeshWorker.ts + realmMeshPool.ts; packed 19 bytes/vertex, transferred; 1 edit batch on screen per frame; main-thread fallback (no Worker, load error, 3 s stuck, ?mesh=main); golden test vs the frozen old mesher (gen 1, gen 2 island, fast-check) + A/B screenshot 0.21% (animated parts only). Main-thread ms per chunk rebuild at CPU x4: 4.1 -> 0.7 (p50), 12.2 -> 2.5 (max).
  - [x] OW4 INSTANCING (coder 2 Dec): instancedParts.ts = one InstancedMesh per (geometry, material) for realm plants and drops (proxies, per-instance colour for the drop glow): 100 plants 672-913 -> 51 draw calls. Trees: realmTrees3d.ts (WG2, another worker) instances per look already.

## REJECTED OR PARKED (one line why)
- Paid gems or packs, VIP, sold speed-ups, casinos, prize wheels, ad spins, random recycler, wager games, luck-decided fair prizes, unlisted sealed stones: CLAUDE.md 13.
- PvP, mounts and vehicles, pet care meters, cleaning or temperature penalties, punishing staff wages, item level gates, private messages and friend requests in v1: not wanted (Q102).
- TCH15 floorplan sketch (free hotel cell edits): not now, the land covers free building (Q114).
- FB13 today's specialty (overlaps cravings). AU15 PixelLab polish (parked). CP15 common/ move (until 2D is deleted). Old painterly PNGs in 3D (mixed style).
- BAR_GUESTS stay off (Q27). Hades-style stacked difficulty: parked until the 15 mobs exist.

## OWNER QUESTIONS OPEN (deduplicated; numbers = docs/OWNER-DECISIONS.md; recommended answer first)
- 84 / 85 (pick after playing): controls by place; start behind your bar. Recommended: keep both if they feel right.
- 32 style lock: one look, a 40-icon test sheet first. YES after the sheet.
- 33 crypt round 2 is ON since 2 Dec: keep it? YES.
- 34 + 43 metalworks for the tavern; tap fronts looks only. YES, YES.
- 35 fishing: shadows, fights, fish dishes on the boards. YES, in small steps.
- 36 commission day caps 12 / 25 / 30 instead of 20 / 50 / 70. KEEP 12 / 25 / 30 until play tests.
- 39 phone resolution 1.5x + a Low setting, after an S24 measurement. YES.
- 40 4-6 real lights, before/after shots first. YES.
- 41 Midwinter thin: food stays for coins, a few dressed guests, off switch, skip if not ready by 8 Dec. YES.
- 42 keepsakes shelf. YES. 44 swap one daily. YES. 45 keep mark only if a check finds a risk. YES.
- 46 "what it feeds" as a hard gate + the tester measures tavern time. YES. 47 no-chance prize rule into CLAUDE.md 13. YES. 48 rooms private by default, visitors never take. YES.
- 97 who reads player reports (gate for friends, showcase, open house)? Recommended: the owner, a helper later.
- 100 mood parity balance test. YES. 101 server work starts after the land and toy blocks are solo-playable. YES. 102 drop PvP, mounts and pet care meters for good. YES.
- 103 keep the lakeside trip + a small pond by the tavern. YES. 104 farm upgrade gems back on the move. YES. 105 tavern inside closed to visitors. YES. 106 a new game keeps 100 coins + the start bag. YES. 107 fixed tavern front on the land. YES. 108 suite stays behind the suite door. YES. 109 promote one world only after a tester pass + your 10 minutes. YES.
- 110 menu board slots. YES. 111 cocktail table + pitcher stand (balance gate). YES. 112 hen yard without care meters. YES. 113 guest bed (rent the hotel room), after the smaller tavern items. YES. 114 floorplan sketch. NO.
- 115 round on the house for visitors. YES. 116 fairground stubs per weekend, prizes by score. YES. 117 peddler prices (gem sink gate). YES. 118 challenge hour with a replayable floor. YES. 119 hearth legend chain, level gate. YES. 120 friend stone share code. YES (server, after moderation).
- 121 owner room control (kick 10 min, ban 1 h / 1 day / for good). YES. 122 trade pass numbers (account age or renown + 1 commission + safety card read). YES.
- 123 fight wind-ups slime 900, skeleton/mimic 650, Bone King 900 ms. YES. 124 full blocks stay climbable without stairs. YES.
- NEW (2 Dec, no number yet) gems in player trades (EC7)? Recommended: NO, gold is the trade money (ECON-1); gems stay earned.
- NEW (2 Dec) hub questions OV1-OV9 (docs/PLAN-OVERWORLD.md) and G1-G10 (docs/PLAN-GRAND-HOTEL.md): answers and recommendations in those files.
- Numbers to confirm when built: basic terrain grow time (W-B8), kitchen buffs (3.21), hearth spirit unlocks, steady hands cap, music and SFX volume (listen).
